import { createApp } from './app.js';
import { makeExtractor } from './extractors/index.js';
import { connectDrafts } from './db.js';

export async function buildApp({ env = process.env, staticDir = '' } = {}) {
  const extract = makeExtractor({
    groqKey: env.GROQ_API_KEY,
    groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    geminiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: Number(env.LLM_TIMEOUT_MS) || 15000,
  });

  let drafts = null;
  try {
    drafts = await connectDrafts({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB || 'clearscope' });
  } catch (e) {
    console.warn('MongoDB unavailable, drafts disabled:', e.message);
  }

  return createApp({ extract, drafts, corsOrigin: env.CORS_ORIGIN || '', staticDir });
}
