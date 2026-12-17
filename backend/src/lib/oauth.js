import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'clearscope_session';

export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
export const GOOGLE_SCOPES = 'openid email profile';

const pendingStates = (globalThis.__clearscopeOAuthPendingStates ??= new Map());

export function getAppUrl(env = process.env) {
  const vercelHost = env['VERCEL_PROJECT_PRODUCTION_URL'] || env['VERCEL_URL'];
  const raw = env['APP_URL'] || (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000');
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(env = process.env) {
  return new URL(getAppUrl(env)).origin;
}

export function getRedirectUri(callbackPath = '/auth/callback', env = process.env) {
  return `${getAppUrl(env)}${callbackPath}`;
}

export function isAllowedRequestOrigin(req, env = process.env) {
  const originHeader = req.headers?.origin;
  if (!originHeader || typeof originHeader !== 'string') return false;

  if (env['APP_URL']) {
    try {
      return originHeader === new URL(getAppUrl(env)).origin;
    } catch {
      return false;
    }
  }

  // Fallback for local dev / automated tests when APP_URL is unset
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (!host) return false;
  try {
    const parsedOrigin = new URL(originHeader);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

export function createOAuthState() {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(incomingState, cookieNonce) {
  if (!incomingState || !cookieNonce || typeof incomingState !== 'string' || typeof cookieNonce !== 'string') {
    return false;
  }
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function buildGoogleAuthUrl({ clientId, redirectUri, state }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    state,
    prompt: 'select_account',
    access_type: 'online',
  });
  return `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode({
  code,
  clientId,
  clientSecret,
  redirectUri,
  fetchImpl = fetch,
}) {
  const tokenResp = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  let tokenData = null;
  try {
    tokenData = await tokenResp.json();
  } catch {
    throw new Error('Google token endpoint returned invalid JSON.');
  }

  if (!tokenResp.ok || !tokenData?.access_token) {
    throw new Error(tokenData?.error_description || tokenData?.error || 'Google token exchange failed.');
  }

  const profileResp = await fetchImpl(GOOGLE_USERINFO_URL, {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/json',
    },
  });

  let profile = null;
  try {
    profile = await profileResp.json();
  } catch {
    throw new Error('Google profile endpoint returned invalid JSON.');
  }

  if (!profileResp.ok || !profile?.sub || !profile?.email) {
    throw new Error('Failed to verify Google account profile.');
  }

  return {
    sub: String(profile.sub),
    email: String(profile.email).toLowerCase(),
    name: String(profile.name || profile.given_name || profile.email.split('@')[0]),
    picture: typeof profile.picture === 'string' ? profile.picture : null,
    email_verified: Boolean(profile.email_verified),
  };
}

export function renderOAuthCallbackHtml(success, errorMessage) {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Google sign-in successful. This window will close automatically.'
    : 'Google sign-in failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>ClearScope — Google Sign-In</title></head>
  <body style="background:#0A0A0A;color:#F5F5F5;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = msg.type === 'OAUTH_AUTH_SUCCESS' ? '/' : '/auth';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
