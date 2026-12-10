import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { makeExtractor } from './extractors/index.js';
import { connectDrafts } from './db.js';

const here = dirname(fileURLToPath(import.meta.url));
// Support both backend/.env and repo-root .env without overriding shell variables.
dotenv.config({ path: resolve(here, '../.env') });
dotenv.config({ path: resolve(here, '../../.env') });

const env = process.env;
const extract = makeExtractor({
  groqKey: env.GROQ_API_KEY, groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  geminiKey: env.GEMINI_API_KEY, geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
  timeoutMs: Number(env.LLM_TIMEOUT_MS) || 15000,
});
let drafts = null;
try { drafts = await connectDrafts({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB || 'clearscope' }); }
catch (e) { console.warn('MongoDB unavailable, drafts disabled:', e.message); }

const distDir = resolve(here, '../../frontend/dist');
const staticDir = env.SERVE_STATIC !== 'false' && existsSync(distDir) ? distDir : '';
const port = Number(env.PORT) || 8080;
createApp({ extract, drafts, corsOrigin: env.CORS_ORIGIN || '', staticDir }).listen(port, () => {
  console.log(`ClearScope API on :${port}${staticDir ? ' (serving frontend/dist)' : ''}`);
});
