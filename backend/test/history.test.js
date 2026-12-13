import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { createMemoryModels } from '../src/models/index.js';
import { COLLECTION_SCHEMAS, ROLES } from '../src/models/schemas.js';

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
      return first.slice(eq + 1).trim();
    }
  }
  return null;
}

test('MongoDB $jsonSchema exists for idea_history collection', () => {
  assert.ok(COLLECTION_SCHEMAS.idea_history);
  assert.equal(COLLECTION_SCHEMAS.idea_history.bsonType, 'object');
  assert.ok(COLLECTION_SCHEMAS.idea_history.required.includes('userId'));
  assert.ok(COLLECTION_SCHEMAS.idea_history.required.includes('messages'));
});

test('IdeaHistoryModel strips NoSQL operator keys and isolates ideas strictly per userId', async () => {
  const models = createMemoryModels();
  const created = await models.history.createForUser('user-1', {
    title: 'Trading site',
    promptText: 'Build a modern trading website quickly.',
    wordAnswers: {
      quickly: 'Within 2 weeks',
      $ne: 'injected',
      'a.b': 'dotted',
    },
    clarityScore: 42,
    messages: [
      { id: 'm1', role: 'user', kind: 'idea', text: 'Build a modern trading website quickly.' },
      { id: 'm2', role: 'assistant', kind: 'analysis', text: 'Found 2 vague phrases.' },
      { id: 'm3', role: 'system_invalid', kind: 'idea', text: 'Should be dropped' },
    ],
  });

  assert.ok(created?.id);
  assert.equal(created.wordAnswers.quickly, 'Within 2 weeks');
  assert.equal(created.wordAnswers.$ne, undefined);
  assert.equal(created.wordAnswers['a.b'], undefined);
  assert.equal(created.messages.length, 2);

  // Strict user isolation
  assert.equal((await models.history.listByUser('user-2')).length, 0);
  assert.equal(await models.history.getForUser('user-2', created.id), null);
  assert.equal(await models.history.updateForUser('user-2', created.id, { title: 'Hijack' }), null);
  assert.equal(await models.history.deleteForUser('user-2', created.id), false);

  // Owner update & delete work
  const updated = await models.history.updateForUser('user-1', created.id, {
    clarityScore: 78,
    messages: [
      ...created.messages,
      { id: 'm4', role: 'user', kind: 'answer', text: 'Oct 15, 2026' },
    ],
  });
  assert.equal(updated.clarityScore, 78);
  assert.equal(updated.messages.length, 3);

  assert.equal(await models.history.deleteForUser('user-1', created.id), true);
  assert.equal((await models.history.listByUser('user-1')).length, 0);
});

test('Authenticated /api/history routes enforce auth, Origin CSRF, RBAC, and user ownership end-to-end', async () => {
  const APP_URL = 'https://clearscope.example.com';
  const models = createMemoryModels();
  let nextProfile = null;

  const app = createApp({
    extract,
    models,
    env: {
      APP_URL,
      GOOGLE_CLIENT_ID: 'test-client-id',
      GOOGLE_CLIENT_SECRET: 'test-client-secret',
    },
    exchangeGoogleCodeFn: async () => nextProfile,
  });

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  async function signInAs(profile) {
    nextProfile = profile;
    const urlRes = await fetch(`${base}/api/auth/url`);
    const { url } = await urlRes.json();
    const state = new URL(url).searchParams.get('state');
    const nonce = extractCookieValue(urlRes.headers.getSetCookie(), 'oauth_state_nonce');
    const cbRes = await fetch(`${base}/auth/callback?code=ok&state=${encodeURIComponent(state)}`, {
      headers: { Cookie: `oauth_state_nonce=${nonce}` },
    });
    return extractCookieValue(cbRes.headers.getSetCookie(), 'clearscope_session');
  }

  try {
    // Unauthenticated rejected
    assert.equal((await fetch(`${base}/api/history`)).status, 401);

    const aliceToken = await signInAs({
      sub: 'g-alice',
      email: 'alice@example.com',
      name: 'Alice Admin',
    });
    const bobToken = await signInAs({
      sub: 'g-bob',
      email: 'bob@example.com',
      name: 'Bob Member',
    });

    // Missing Origin blocked on POST (CSRF)
    const noOrigin = await fetch(`${base}/api/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `clearscope_session=${aliceToken}`,
      },
      body: JSON.stringify({ promptText: 'Build a store' }),
    });
    assert.equal(noOrigin.status, 403);

    // Valid POST creates idea for Alice
    const createRes = await fetch(`${base}/api/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${aliceToken}`,
      },
      body: JSON.stringify({
        idea: {
          title: 'Online store',
          promptText: 'Need an online store that converts fast.',
          clarityScore: 28,
          messages: [
            { id: 'm1', role: 'user', kind: 'idea', text: 'Need an online store that converts fast.' },
          ],
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const { item: created } = await createRes.json();
    assert.equal(created.title, 'Online store');

    // Alice lists and gets her idea
    const listRes = await fetch(`${base}/api/history`, {
      headers: { Cookie: `clearscope_session=${aliceToken}` },
    });
    assert.equal(listRes.status, 200);
    const { items } = await listRes.json();
    assert.equal(items.length, 1);

    // Bob cannot see, modify, or delete Alice's idea
    const bobList = await (
      await fetch(`${base}/api/history`, { headers: { Cookie: `clearscope_session=${bobToken}` } })
    ).json();
    assert.equal(bobList.items.length, 0);

    assert.equal(
      (
        await fetch(`${base}/api/history/${created.id}`, {
          headers: { Cookie: `clearscope_session=${bobToken}` },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${base}/api/history/${created.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Origin: APP_URL,
            Cookie: `clearscope_session=${bobToken}`,
          },
          body: JSON.stringify({ title: 'Tampered' }),
        })
      ).status,
      404
    );

    // Alice updates chat messages via PATCH
    const patchRes = await fetch(`${base}/api/history/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${aliceToken}`,
      },
      body: JSON.stringify({
        clarityScore: 60,
        messages: [
          ...created.messages,
          { id: 'm2', role: 'user', kind: 'answer', text: 'Launch by Nov 1, 2026' },
        ],
      }),
    });
    assert.equal(patchRes.status, 200);
    const { item: patched } = await patchRes.json();
    assert.equal(patched.clarityScore, 60);
    assert.equal(patched.messages.length, 2);

    // Demote Bob to viewer and confirm viewer cannot POST
    const bobMe = await (
      await fetch(`${base}/api/auth/me`, { headers: { Cookie: `clearscope_session=${bobToken}` } })
    ).json();
    await models.users.updateRole(bobMe.user.id, ROLES.VIEWER);

    const viewerPost = await fetch(`${base}/api/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: APP_URL,
        Cookie: `clearscope_session=${bobToken}`,
      },
      body: JSON.stringify({ promptText: 'Viewer idea' }),
    });
    assert.equal(viewerPost.status, 403);

    // Alice deletes her idea
    const delRes = await fetch(`${base}/api/history/${created.id}`, {
      method: 'DELETE',
      headers: {
        Origin: APP_URL,
        Cookie: `clearscope_session=${aliceToken}`,
      },
    });
    assert.equal(delRes.status, 200);
  } finally {
    server.close();
  }
});
