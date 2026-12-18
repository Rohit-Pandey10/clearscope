import { createApp } from './app.js';
import { makeExtractor } from './extractors/index.js';
import { makeProjectTypeDetector, CLASSIFY_TIMEOUT_MS } from './lib/detectProjectType.js';
import { makeCustomSlotSuggester, CUSTOM_SLOTS_TIMEOUT_MS } from './lib/suggestCustomSlots.js';
import { resolveGroqKeys } from './lib/groqKeys.js';
import { connectDatabase } from './db.js';

export async function buildApp({ env = process.env, staticDir = '' } = {}) {
  const groqKeys = resolveGroqKeys({}, env);

  const extract = makeExtractor({
    groqKeys,
    groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    geminiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: Number(env.LLM_TIMEOUT_MS) || 15000,
  });

  const detect = makeProjectTypeDetector({
    groqKeys,
    groqClassifierModel: env.GROQ_CLASSIFIER_MODEL || 'openai/gpt-oss-20b',
    groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    geminiKey: env.GEMINI_API_KEY,
    geminiClassifierModel: env.GEMINI_CLASSIFIER_MODEL || 'gemini-2.5-flash-lite',
    geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: CLASSIFY_TIMEOUT_MS,
  });

  const suggestCustomSlots = makeCustomSlotSuggester({
    groqKeys,
    groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    geminiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: CUSTOM_SLOTS_TIMEOUT_MS,
  });

  let models = null;
  try {
    models = await connectDatabase({
      uri: env.MONGODB_URI,
      dbName: env.MONGODB_DB || 'clearscope',
      adminEmails: env.ADMIN_EMAILS || '',
    });
  } catch (e) {
    console.warn('MongoDB unavailable, falling back to local/in-memory mode:', e.message);
  }

  return createApp({
    extract,
    detect,
    suggestCustomSlots,
    drafts: models ? models.drafts : null,
    models,
    env,
    corsOrigin: env.CORS_ORIGIN || '',
    staticDir,
  });
}

