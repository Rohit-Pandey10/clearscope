import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { analyze } from './analyze.js';
import { ApiError } from './lib/sanitize.js';

export function createApp({ extract, drafts = null, corsOrigin = '', staticDir = '' }) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
  }));
  const origins = corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);
  app.use(cors({ origin: origins.length ? origins : true }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, drafts: Boolean(drafts) }));

  const limiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
    message: { error: { code: 'rate_limited', message: 'Too many requests. Please wait a minute and try again.' } } });

  app.post('/api/analyze', limiter, async (req, res, next) => {
    try { res.json(await analyze(req.body?.text, { extract })); } catch (e) { next(e); }
  });

  app.post('/api/drafts', limiter, async (req, res, next) => {
    try {
      if (!drafts) throw new ApiError(503, 'drafts_disabled', 'Saving drafts is not enabled on this server.');
      const payload = req.body?.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ApiError(422, 'invalid_input', 'Send { payload: {...} }.');
      res.status(201).json({ id: await drafts.save(payload) });
    } catch (e) { next(e); }
  });

  app.get('/api/drafts/:id', async (req, res, next) => {
    try {
      if (!drafts) throw new ApiError(503, 'drafts_disabled', 'Saving drafts is not enabled on this server.');
      const payload = await drafts.load(req.params.id);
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
