import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { createMemoryModels } from '../src/models/index.js';
import { COLLECTION_SCHEMAS, ROLES, ROLE_PERMISSIONS } from '../src/models/schemas.js';
import { sanitizeHttpsUrl } from '../src/models/User.js';

const extract = async (t) => ({
  items: fallbackExtract(t),
  mode: 'fallback',
  provider: 'rules',
  model: null,
  warnings: [],
});

function extractCookieValue(setCookieHeaders, name) {
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders].filter(Boolean);
  for (const raw of list) {
    const first = raw.split(';')[0] || '';
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(0, eq).trim() === name) {
      return { value: first.slice(eq + 1).trim(), raw };
    }
  }
  return null;
}

test('MongoDB $jsonSchema definitions exist for users, sessions, workspaces, and drafts', () => {
  for (const name of ['users', 'sessions', 'workspaces', 'drafts']) {
    assert.ok(COLLECTION_SCHEMAS[name], `Missing schema for ${name}`);
    assert.equal(COLLECTION_SCHEMAS[name].bsonType, 'object');
  }
  assert.deepEqual(COLLECTION_SCHEMAS.users.properties.role.enum, [
    ROLES.ADMIN,
    ROLES.MEMBER,
    ROLES.VIEWER,
  ]);
  assert.ok(ROLE_PERMISSIONS.admin.includes('admin:roles'));
  assert.ok(!ROLE_PERMISSIONS.viewer.includes('workspace:write'));
});

test('UserModel assigns first user admin, promotes ADMIN_EMAILS, sanitizes picture URLs, and blocks last-admin demotion', async () => {
  const models = createMemoryModels({ adminEmails: 'boss@example.com' });

  assert.equal(sanitizeHttpsUrl('https://lh3.googleusercontent.com/a/avatar'), 'https://lh3.googleusercontent.com/a/avatar');
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpsUrl('http://insecure.example.com/a.png'), null);

  const first = await models.users.upsertFromGoogleProfile({
    sub: 'google-sub-1',
    email: 'first@example.com',
    name: 'First User',
    picture: 'https://lh3.googleusercontent.com/a/1',
  });
  assert.equal(first.role, ROLES.ADMIN);

  const second = await models.users.upsertFromGoogleProfile({
    sub: 'google-sub-2',
    email: 'member@example.com',
    name: 'Member User',
    picture: 'javascript:alert(1)',
  });
  assert.equal(second.role, ROLES.MEMBER);
  assert.equal(second.picture, null);

  const promoted = await models.users.upsertFromGoogleProfile({
    sub: 'google-sub-3',
    email: 'boss@example.com',
    name: 'Boss User',
  });
  assert.equal(promoted.role, ROLES.ADMIN);

  // Demote first admin (allowed since boss is also admin)
  const demoteFirst = await models.users.updateRole(String(first._id), ROLES.VIEWER);
  assert.equal(demoteFirst.error, null);
  assert.equal(demoteFirst.user.role, ROLES.VIEWER);

  // Attempting to demote last remaining admin must fail
  const demoteLast = await models.users.updateRole(String(promoted._id), ROLES.MEMBER);
  assert.equal(demoteLast.error, 'last_admin');

  // Invalid role must fail
  const invalid = await models.users.updateRole(String(second._id), 'superroot');
  assert.equal(invalid.error, 'invalid_role');
});

test('SessionModel hashes tokens with SHA-256 and invalidates revoked sessions', async () => {
  const models = createMemoryModels();
  const user = await models.users.upsertFromGoogleProfile({
    sub: 'google-sess-1',
    email: 'sess@example.com',
    name: 'Session User',
  });

  const { token, expiresAt } = await models.sessions.create(user._id, { userAgent: 'node-test' });
  assert.ok(expiresAt instanceof Date);

  const valid = await models.sessions.findValid(token);
  assert.ok(valid);
  assert.notEqual(valid._id, token, 'Raw session token must never be stored directly');
  assert.equal(valid._id.length, 64);
  assert.equal(valid.userId, String(user._id));

  await models.sessions.revoke(token);
  assert.equal(await models.sessions.findValid(token), null);
});

test('WorkspaceModel strips MongoDB $ operator keys and isolates workspaces per userId', async () => {
  const models = createMemoryModels();
  const savedA = await models.workspaces.saveForUser('user-a', {
    requestTitle: 'Landing Page',
    brief: 'Build a landing page',
    selectedTypes: ['marketing'],
    detectedTypes: ['marketing', 'bogus'],
    replies: [{ id: 'r1', turn: 1, sourceLabel: 'Client reply #1', text: 'Launch Oct 15' }],
    citations: { 'baseline:timeline': { replyId: 'r1', turn: 1, quote: 'Oct 15', start: 7, end: 13 } },
    clarityDiff: { beforeClarity: 20, afterClarity: 45, delta: 25, replyCount: 1 },
    briefValues: {
      scope: 'One landing page',
      $set: 'injected',
      'a.b': 'dotted',
    },
    analysisResult: { baseline: [{ key: 'scope', status: 'covered' }] },
  });

  assert.equal(savedA.briefValues.scope, 'One landing page');
  assert.equal(savedA.briefValues.$set, undefined);
  assert.equal(savedA.briefValues['a.b'], undefined);
  assert.deepEqual(savedA.selectedTypes, ['marketing']);
  assert.deepEqual(savedA.detectedTypes, ['marketing']);
  assert.equal(savedA.replies.length, 1);
  assert.equal(savedA.citations['baseline:timeline'].quote, 'Oct 15');
  assert.equal(savedA.clarityDiff.delta, 25);

  assert.equal(await models.workspaces.getByUserId('user-b'), null);
  const fetchedA = await models.workspaces.getByUserId('user-a');
  assert.equal(fetchedA.requestTitle, 'Landing Page');
  assert.deepEqual(fetchedA.selectedTypes, ['marketing']);
  assert.deepEqual(fetchedA.detectedTypes, ['marketing']);
  assert.equal(fetchedA.replies[0].text, 'Launch Oct 15');
  assert.equal(fetchedA.citations['baseline:timeline'].quote, 'Oct 15');
  assert.equal(fetchedA.clarityDiff.delta, 25);

  // DraftModel sanitizes $ operator keys and preserves Imp 1 & 2 metadata
  const draftId = await models.drafts.save({
    brief: 'Build a landing page',
    selectedTypes: ['ecommerce'],
    detectedTypes: ['ecommerce'],
    replies: [{ id: 'r1', turn: 1, text: 'Stripe checkout' }],
    citations: { 'baseline:payment_gateway': { replyId: 'r1', quote: 'Stripe', start: 0, end: 6 } },
    clarityDiff: { beforeClarity: 10, afterClarity: 30, delta: 20, replyCount: 1 },
    $where: 'malicious',
  });
  const loadedDraft = await models.drafts.load(draftId);
  assert.equal(loadedDraft.$where, undefined);
  assert.deepEqual(loadedDraft.selectedTypes, ['ecommerce']);
  assert.equal(loadedDraft.replies[0].text, 'Stripe checkout');
  assert.equal(loadedDraft.citations['baseline:payment_gateway'].quote, 'Stripe');
  assert.equal(loadedDraft.clarityDiff.delta, 20);
});

test('Google OAuth flow, session cookies, workspace sync, Origin CSRF, and RBAC admin endpoints work end-to-end', async () => {
  const APP_URL = 'https://clearscope.example.com';
  const models = createMemoryModels();
  let nextProfile = {
    sub: 'g-admin-1',
    email: 'admin@example.com',
    name: 'Admin Alice',
    picture: 'https://lh3.googleusercontent.com/a/alice',
  };

  const app = createApp({
    extract,
    models,
    env: {
      APP_URL,
      GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-client-secret',
    },
    exchangeGoogleCodeFn: async ({ code, redirectUri }) => {
      assert.equal(redirectUri, `${APP_URL}/auth/callback`);
      assert.ok(code);
      return nextProfile;
    },
  });

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  async function signInAs(profile) {
    nextProfile = profile;
    const urlRes = await fetch(`${base}/api/auth/url`);
    assert.equal(urlRes.status, 200);
    const { url } = await urlRes.json();
    const parsed = new URL(url);
    assert.equal(parsed.origin + parsed.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
    assert.equal(parsed.searchParams.get('redirect_uri'), `${APP_URL}/auth/callback`);
    const state = parsed.searchParams.get('state');
    assert.ok(state);

    const setCookies = urlRes.headers.getSetCookie();
    const nonceCookie = extractCookieValue(setCookies, 'oauth_state_nonce');
    assert.ok(nonceCookie);
    assert.match(nonceCookie.raw, /HttpOnly/i);
    assert.match(nonceCookie.raw, /Secure/i);
    assert.match(nonceCookie.raw, /SameSite=None/i);

    const cbRes = await fetch(`${base}/auth/callback?code=fake-code&state=${encodeURIComponent(state)}`, {
      headers: { Cookie: `oauth_state_nonce=${nonceCookie.value}` },
    });
    assert.equal(cbRes.status, 200);
    const html = await cbRes.text();
    assert.match(html, /OAUTH_AUTH_SUCCESS/);

    const sessionCookie = extractCookieValue(cbRes.headers.getSetCookie(), 'clearscope_session');
    assert.ok(sessionCookie);
    assert.match(sessionCookie.raw, /HttpOnly/i);
    assert.match(sessionCookie.raw, /Secure/i);
    assert.match(sessionCookie.raw, /SameSite=None/i);

    // State replay must be rejected
    const replayRes = await fetch(`${base}/auth/callback?code=fake-code&state=${encodeURIComponent(state)}`, {
      headers: { Cookie: `oauth_state_nonce=${nonceCookie.value}` },
    });
    assert.equal(replayRes.status, 400);

    return sessionCookie.value;
  }

  try {
    // Unauthenticated guest checks
    const guestMe = await (await fetch(`${base}/api/auth/me`)).json();
    assert.equal(guestMe.authenticated, false);
    assert.equal(guestMe.storageMode, 'local');
    assert.equal(guestMe.callbackUrl, `${APP_URL}/auth/callback`);

    assert.equal((await fetch(`${base}/api/workspace`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/users`)).status, 401);

    // Sign in Admin (first user)
    const adminToken = await signInAs({
      sub: 'g-admin-1',
      email: 'admin@example.com',
      name: 'Admin Alice',
      picture: 'https://lh3.googleusercontent.com/a/alice',
    });

    const adminMe = await (
      await fetch(`${base}/api/auth/me`, { headers: { Cookie: `clearscope_session=${adminToken}` } })
    ).json();
    assert.equal(adminMe.authenticated, true);
    assert.equal(adminMe.user.role, 'admin');

    // Mutation without Origin header must fail (CSRF protection)
    const noOriginPut = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `clearscope_session=${adminToken}`,
      },
      body: JSON.stringify({ requestTitle: 'Blocked' }),
    });
    assert.equal(noOriginPut.status, 403);

    // Mutation with mismatched Origin must fail
    const badOriginPut = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example.net',
        Cookie: `clearscope_session=${adminToken}`,
      },
      body: JSON.stringify({ requestTitle: 'Blocked' }),
    });
    assert.equal(badOriginPut.status, 403);

    // Mutation with trusted Origin succeeds and persists workspace
    const goodPut = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${adminToken}`,
      },
      body: JSON.stringify({
        requestTitle: 'Admin Workspace',
        brief: 'Build a SaaS dashboard',
        analysisResult: { baseline: [{ key: 'scope', status: 'covered' }] },
      }),
    });
    assert.equal(goodPut.status, 200);

    const loaded = await (
      await fetch(`${base}/api/workspace`, { headers: { Cookie: `clearscope_session=${adminToken}` } })
    ).json();
    assert.equal(loaded.workspace.requestTitle, 'Admin Workspace');

    // Sign in second user (member)
    const memberToken = await signInAs({
      sub: 'g-member-2',
      email: 'bob@example.com',
      name: 'Member Bob',
    });

    const memberMe = await (
      await fetch(`${base}/api/auth/me`, { headers: { Cookie: `clearscope_session=${memberToken}` } })
    ).json();
    assert.equal(memberMe.user.role, 'member');

    // Member cannot read Admin's workspace or access admin endpoints
    const memberWs = await (
      await fetch(`${base}/api/workspace`, { headers: { Cookie: `clearscope_session=${memberToken}` } })
    ).json();
    assert.equal(memberWs.workspace, null);

    const memberAdminAttempt = await fetch(`${base}/api/admin/users`, {
      headers: { Cookie: `clearscope_session=${memberToken}` },
    });
    assert.equal(memberAdminAttempt.status, 403);

    // Admin lists users & changes Bob to viewer
    const usersList = await (
      await fetch(`${base}/api/admin/users`, { headers: { Cookie: `clearscope_session=${adminToken}` } })
    ).json();
    assert.equal(usersList.users.length, 2);

    const rolePatch = await fetch(`${base}/api/admin/users/${memberMe.user.id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${adminToken}`,
      },
      body: JSON.stringify({ role: 'viewer' }),
    });
    assert.equal(rolePatch.status, 200);
    assert.equal((await rolePatch.json()).user.role, 'viewer');

    // Viewer cannot write workspace (403)
    const viewerWrite = await fetch(`${base}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${memberToken}`,
      },
      body: JSON.stringify({ requestTitle: 'Viewer Write Attempt' }),
    });
    assert.equal(viewerWrite.status, 403);

    // Logout revokes session
    const logoutBadOrigin = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: `clearscope_session=${adminToken}` },
    });
    assert.equal(logoutBadOrigin.status, 403);

    const logoutOk = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Origin: APP_URL, Cookie: `clearscope_session=${adminToken}` },
    });
    assert.equal(logoutOk.status, 200);

    const afterLogout = await (
      await fetch(`${base}/api/auth/me`, { headers: { Cookie: `clearscope_session=${adminToken}` } })
    ).json();
    assert.equal(afterLogout.authenticated, false);
  } finally {
    server.close();
  }
});
