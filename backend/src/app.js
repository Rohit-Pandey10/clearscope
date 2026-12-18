import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { analyze } from './analyze.js';
import { rescanReply } from './rescan.js';
import { ApiError } from './lib/sanitize.js';
import { buildSampleCacheKey } from './lib/samplePrompts.js';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  buildGoogleAuthUrl,
  consumeOAuthState,
  createOAuthState,
  exchangeGoogleCode,
  getExpectedOrigin,
  getRedirectUri,
  renderOAuthCallbackHtml,
} from './lib/oauth.js';
import {
  attachAuth,
  requireAuth,
  requirePermission,
  requireRole,
  requireTrustedOrigin,
} from './middleware/auth.js';
import { createAnalyzeRateLimiter } from './middleware/rateLimit.js';
import { createMemoryModels } from './models/index.js';
import { SESSION_TTL_MS } from './models/Session.js';
import { ROLES, ROLE_PERMISSIONS } from './models/schemas.js';

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/auth/callback',
};

export function createApp({
  extract,
  detect = null,
  suggestCustomSlots = null,
  drafts = null,
  models = null,
  env = process.env,
  exchangeGoogleCodeFn = exchangeGoogleCode,
  analyzeRateLimiter = null,
  rescanRateLimiter = null,
  corsOrigin = '',
  staticDir = '',
}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
  }));

  const configuredOrigins = new Set(
    corsOrigin.split(',').map((s) => s.trim()).filter(Boolean)
  );
  if (env.APP_URL) {
    try {
      configuredOrigins.add(getExpectedOrigin(env));
    } catch {
      /* ignore malformed APP_URL */
    }
  }
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (configuredOrigins.has(origin)) return callback(null, true);
        if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '150kb' }));

  const activeModels = models || createMemoryModels({ adminEmails: env.ADMIN_EMAILS || '' });
  const activeDrafts = drafts || (models ? models.drafts : null);
  const mongodbConnected = Boolean(models?.connected);
  const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const trustedOriginGuard = requireTrustedOrigin(env);

  app.use(attachAuth(activeModels));

  app.get('/api/health', (_req, res) =>
    res.json({
      ok: true,
      drafts: Boolean(activeDrafts),
      mongodb: mongodbConnected,
      googleAuth: googleConfigured,
    })
  );

  // --- Google OAuth 2.0 Authentication (Google login only) ---
  app.get('/api/auth/url', (_req, res) => {
    const clientId = env.GOOGLE_CLIENT_ID;
    const clientSecret = env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(503).json({
        error: {
          code: 'google_oauth_unconfigured',
          message: 'Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings > Secrets.',
        },
        callbackUrl: getRedirectUri('/auth/callback', env),
      });
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const url = buildGoogleAuthUrl({
      clientId,
      redirectUri: getRedirectUri('/auth/callback', env),
      state,
    });
    return res.json({ url });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query?.error === 'string' ? req.query.error : undefined;
    const code = typeof req.query?.code === 'string' ? req.query.code : undefined;
    const state = typeof req.query?.state === 'string' ? req.query.state : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME];

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      return res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state.'));
    }

    try {
      const profile = await exchangeGoogleCodeFn({
        code,
        clientId: env.GOOGLE_CLIENT_ID || '',
        clientSecret: env.GOOGLE_CLIENT_SECRET || '',
        redirectUri: getRedirectUri('/auth/callback', env),
      });

      const userDoc = await activeModels.users.upsertFromGoogleProfile(profile);
      const { token } = await activeModels.sessions.create(userDoc._id, {
        userAgent: req.headers['user-agent'] || null,
      });

      res.cookie(SESSION_COOKIE_NAME, token, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: SESSION_TTL_MS,
      });
      return res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      // Avoid 502/503/504: AI Studio Nginx proxy intercepts them with warmup.html.
      return res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Google sign-in failed. Please try again.'));
    }
  });

  app.get(['/api/auth/me', '/api/auth/status'], (req, res) => {
    return res.json({
      authenticated: Boolean(req.user),
      connected: Boolean(req.user),
      user: req.user || null,
      storageMode: req.user ? (mongodbConnected ? 'mongodb' : 'server-memory') : 'local',
      mongodbConnected,
      googleConfigured,
      callbackUrl: getRedirectUri('/auth/callback', env),
      roles: ROLE_PERMISSIONS,
    });
  });

  app.post('/api/auth/logout', trustedOriginGuard, async (req, res, next) => {
    try {
      if (req.sessionToken) {
        await activeModels.sessions.revoke(req.sessionToken);
      }
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      return res.json({ ok: true });
    } catch (e) {
      return next(e);
    }
  });

  // --- Authenticated Workspace Sync (MongoDB) ---
  app.get('/api/workspace', requirePermission('workspace:read'), async (req, res, next) => {
    try {
      const workspace = await activeModels.workspaces.getByUserId(req.user.id);
      return res.json({ workspace });
    } catch (e) {
      return next(e);
    }
  });

  app.put(
    '/api/workspace',
    trustedOriginGuard,
    requirePermission('workspace:write'),
    async (req, res, next) => {
      try {
        const body = req.body?.workspace ?? req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new ApiError(422, 'invalid_input', 'Send a valid workspace JSON object.');
        }
        const saved = await activeModels.workspaces.saveForUser(req.user.id, body);
        return res.json({ workspace: saved });
      } catch (e) {
        return next(e);
      }
    }
  );

  app.delete(
    '/api/workspace',
    trustedOriginGuard,
    requirePermission('workspace:write'),
    async (req, res, next) => {
      try {
        await activeModels.workspaces.clearForUser(req.user.id);
        return res.json({ ok: true });
      } catch (e) {
        return next(e);
      }
    }
  );

  // --- Authenticated User Idea History & Chat Threads (MongoDB) ---
  app.get('/api/history', requirePermission('workspace:read'), async (req, res, next) => {
    try {
      const items = await activeModels.history.listByUser(req.user.id, { limit: 100 });
      return res.json({ items });
    } catch (e) {
      return next(e);
    }
  });

  app.get('/api/history/:id', requirePermission('workspace:read'), async (req, res, next) => {
    try {
      const ideaId = typeof req.params?.id === 'string' ? req.params.id.trim() : '';
      if (!ideaId) throw new ApiError(400, 'invalid_id', 'Invalid idea id.');
      const item = await activeModels.history.getForUser(req.user.id, ideaId);
      if (!item) throw new ApiError(404, 'not_found', 'Idea not found.');
      return res.json({ item });
    } catch (e) {
      return next(e);
    }
  });

  app.post(
    '/api/history',
    trustedOriginGuard,
    requirePermission('workspace:write'),
    async (req, res, next) => {
      try {
        const body = req.body?.idea ?? req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new ApiError(422, 'invalid_input', 'Send a valid idea JSON object.');
        }
        const created = await activeModels.history.createForUser(req.user.id, body);
        if (!created) {
          throw new ApiError(422, 'invalid_input', 'Provide a non-empty promptText to save an idea.');
        }
        return res.status(201).json({ item: created });
      } catch (e) {
        return next(e);
      }
    }
  );

  app.patch(
    '/api/history/:id',
    trustedOriginGuard,
    requirePermission('workspace:write'),
    async (req, res, next) => {
      try {
        const ideaId = typeof req.params?.id === 'string' ? req.params.id.trim() : '';
        if (!ideaId) throw new ApiError(400, 'invalid_id', 'Invalid idea id.');
        const body = req.body?.idea ?? req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new ApiError(422, 'invalid_input', 'Send a valid idea update object.');
        }
        const updated = await activeModels.history.updateForUser(req.user.id, ideaId, body);
        if (!updated) throw new ApiError(404, 'not_found', 'Idea not found or update invalid.');
        return res.json({ item: updated });
      } catch (e) {
        return next(e);
      }
    }
  );

  app.delete(
    '/api/history/:id',
    trustedOriginGuard,
    requirePermission('workspace:write'),
    async (req, res, next) => {
      try {
        const ideaId = typeof req.params?.id === 'string' ? req.params.id.trim() : '';
        if (!ideaId) throw new ApiError(400, 'invalid_id', 'Invalid idea id.');
        const deleted = await activeModels.history.deleteForUser(req.user.id, ideaId);
        if (!deleted) throw new ApiError(404, 'not_found', 'Idea not found.');
        return res.json({ ok: true });
      } catch (e) {
        return next(e);
      }
    }
  );

  // --- Authorization (RBAC) Admin Routes ---
  app.get('/api/admin/users', requireAuth, requireRole(ROLES.ADMIN), async (_req, res, next) => {
    try {
      const users = await activeModels.users.listUsers({ limit: 100 });
      return res.json({ users, roles: ROLE_PERMISSIONS });
    } catch (e) {
      return next(e);
    }
  });

  app.patch(
    '/api/admin/users/:id/role',
    trustedOriginGuard,
    requireAuth,
    requireRole(ROLES.ADMIN),
    async (req, res, next) => {
      try {
        const targetId = typeof req.params?.id === 'string' ? req.params.id.trim() : '';
        const nextRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
        if (!targetId || !nextRole) {
          throw new ApiError(422, 'invalid_input', 'Provide a valid user id and role.');
        }
        const { error, user } = await activeModels.users.updateRole(targetId, nextRole);
        if (error === 'invalid_role') {
          throw new ApiError(422, 'invalid_role', 'Role must be one of: admin, member, viewer.');
        }
        if (error === 'not_found') {
          throw new ApiError(404, 'not_found', 'User not found.');
        }
        if (error === 'last_admin') {
          throw new ApiError(400, 'last_admin', 'Cannot demote the last remaining admin.');
        }
        return res.json({ user });
      } catch (e) {
        return next(e);
      }
    }
  );

  // --- Core Analyzer & Shareable Draft Routes ---
  const analyzeLimiter = analyzeRateLimiter || createAnalyzeRateLimiter({ env, bucket: 'analyze' });
  const rescanLimiter = rescanRateLimiter || createAnalyzeRateLimiter({ env, bucket: 'rescan' });
  const draftsLimiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'rate_limited',
        message: 'Too many requests. Please wait a minute and try again.',
      },
      retryAfter: 60,
    },
  });

  app.post('/api/analyze', analyzeLimiter, async (req, res, next) => {
    try {
      const text = req.body?.text;
      const projectTypes = Array.isArray(req.body?.projectTypes) ? req.body.projectTypes : undefined;
      const customProjectType =
        typeof req.body?.customProjectType === 'string' ? req.body.customProjectType : '';
      const sampleKey = buildSampleCacheKey({ text, projectTypes, customProjectType });

      if (sampleKey && activeModels?.sampleCache) {
        try {
          const cached = await activeModels.sampleCache.get(sampleKey);
          if (cached) {
            return res.json({
              ...cached,
              meta: { ...(cached.meta || {}), cacheHit: true, cacheScope: 'intro-sample' },
            });
          }
        } catch {
          /* ignore transient cache read errors and fall through to live analyze */
        }
      }

      const result = await analyze(text, {
        extract,
        detect,
        suggestCustomSlots,
        projectTypes,
        customProjectType,
      });

      if (sampleKey && activeModels?.sampleCache && result?.meta?.mode === 'llm') {
        try {
          await activeModels.sampleCache.set(sampleKey, result.source, result);
        } catch {
          /* ignore transient cache write errors */
        }
      }

      res.json(result);
    } catch (e) { next(e); }
  });

  app.post('/api/rescan', rescanLimiter, async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      res.json(
        await rescanReply({
          replyText: body.replyText,
          turn: body.turn,
          replyId: body.replyId,
          projectTypes: body.projectTypes,
          openSlots: body.openSlots,
          openWords: body.openWords,
          totalBaselineCount: body.totalBaselineCount,
          clearBaselineCount: body.clearBaselineCount,
          totalWordCount: body.totalWordCount,
          clearWordCount: body.clearWordCount,
          extract,
        })
      );
    } catch (e) { next(e); }
  });

  app.post('/api/drafts', draftsLimiter, async (req, res, next) => {
    try {
      if (!activeDrafts) throw new ApiError(503, 'drafts_disabled', 'Saving drafts is not enabled on this server.');
      const payload = req.body?.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ApiError(422, 'invalid_input', 'Send { payload: {...} }.');
      res.status(201).json({ id: await activeDrafts.save(payload, req.user?.id || null) });
    } catch (e) { next(e); }
  });

  app.get('/api/drafts/:id', async (req, res, next) => {
    try {
      if (!activeDrafts) throw new ApiError(503, 'drafts_disabled', 'Saving drafts is not enabled on this server.');
      const payload = await activeDrafts.load(req.params.id);
      if (!payload) throw new ApiError(404, 'not_found', 'Draft not found or expired.');
      res.json({ payload });
    } catch (e) { next(e); }
  });

  if (staticDir && existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => res.sendFile(join(staticDir, 'index.html')));
  }

  app.use((_req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Not found.' } }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'Request body too large.' } });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'bad_json', message: 'Invalid JSON.' } });
    console.error(err);
    res.status(500).json({ error: { code: 'internal', message: 'Something went wrong on our side.' } });
  });
  return app;
}

