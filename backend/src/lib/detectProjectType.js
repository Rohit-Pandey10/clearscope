import { createHash } from 'node:crypto';
import { postJson, parseJson } from '../extractors/llm.js';
import { neutralize } from '../extractors/prompt.js';
import { normalizeProjectTypes } from './slots.js';
import { createGroqKeyPool, resolveGroqKeys } from './groqKeys.js';

export const CLASSIFY_TIMEOUT_MS = 5000;
export const MAX_DETECTED_TYPES = 2;
const MAX_CACHE_ENTRIES = 500;
const ALLOWED_CONFIDENCE = new Set(['high', 'medium', 'low']);

export const CLASSIFICATION_SYSTEM_PROMPT =
  'Classify a client\'s project request. Allowed types: marketing, webapp, ecommerce, mobile. ' +
  'A trading platform, dashboard, SaaS, or anything needing login/accounts/real-time data is webapp. ' +
  'Anything selling products or taking payments online is ecommerce. ' +
  'A brochure, portfolio, or landing page is marketing. ' +
  'An iOS/Android app is mobile. ' +
  'Return ONLY JSON: {"types": [...], "confidence": "high|medium|low"}. ' +
  'Return up to two types if the request clearly spans both. ' +
  'If you cannot tell, return an empty types array.';

const FALLBACK_RESULT = Object.freeze({ types: [], confidence: 'none' });

// Bounded in-memory cache keyed by SHA-256 hash of the normalized message.
const detectionCache = new Map();

export function normalizeForCache(message) {
  return String(message ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashMessage(message) {
  return createHash('sha256').update(normalizeForCache(message)).digest('hex');
}

export function getCachedDetection(message) {
  const key = hashMessage(message);
  const hit = detectionCache.get(key);
  return hit ? { types: [...hit.types], confidence: hit.confidence } : null;
}

export function setCachedDetection(message, result) {
  const key = hashMessage(message);
  if (detectionCache.size >= MAX_CACHE_ENTRIES && !detectionCache.has(key)) {
    const oldestKey = detectionCache.keys().next().value;
    if (oldestKey !== undefined) detectionCache.delete(oldestKey);
  }
  detectionCache.set(key, {
    types: [...result.types],
    confidence: result.confidence,
  });
}

export function clearDetectionCache() {
  detectionCache.clear();
}

/**
 * Strips markdown code fences, parses JSON safely, keeps only the 4 allowed project types,
 * caps at 2 types, and falls back to { types: [], confidence: 'none' } on any error.
 */
export function validateDetectionOutput(raw) {
  try {
    const parsed = typeof raw === 'string' ? parseJson(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.types)) {
      return { types: [], confidence: 'none' };
    }
    const types = normalizeProjectTypes(parsed.types).slice(0, MAX_DETECTED_TYPES);
    if (!types.length) {
      return { types: [], confidence: 'none' };
    }
    const rawConf = typeof parsed.confidence === 'string' ? parsed.confidence.trim().toLowerCase() : '';
    const confidence = ALLOWED_CONFIDENCE.has(rawConf) ? rawConf : 'medium';
    return { types, confidence };
  } catch {
    return { types: [], confidence: 'none' };
  }
}

function buildUserMessage(message) {
  return `<client_message>\n${neutralize(String(message ?? '').trim())}\n</client_message>\nReturn ONLY JSON.`;
}

async function classifyWithGroq(message, { apiKey, model, timeoutMs }) {
  const data = await postJson(
    'https://api.groq.com/openai/v1/chat/completions',
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: CLASSIFICATION_SYSTEM_PROMPT },
        { role: 'user', content: buildUserMessage(message) },
      ],
    },
    timeoutMs
  );
  return data.choices?.[0]?.message?.content ?? '';
}

async function classifyWithGemini(message, { apiKey, model, timeoutMs }) {
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { 'x-goog-api-key': apiKey },
    {
      systemInstruction: { parts: [{ text: CLASSIFICATION_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: buildUserMessage(message) }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    },
    timeoutMs
  );
  return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
}

/**
 * Creates a server-side async LLM project-type detector using the same API keys and HTTP client
 * as the extraction pipeline. Never throws to the caller.
 */
export function makeProjectTypeDetector(cfg = {}) {
  const timeoutMs = Number(cfg.timeoutMs) || CLASSIFY_TIMEOUT_MS;
  const groqKeys = resolveGroqKeys(cfg);
  const groqPool = createGroqKeyPool(groqKeys);
  const groqFastModel = cfg.groqClassifierModel || 'openai/gpt-oss-20b';
  const groqFallbackModel = cfg.groqModel || 'llama-3.3-70b-versatile';
  const geminiKey = cfg.geminiKey || '';
  const geminiFastModel = cfg.geminiClassifierModel || 'gemini-2.5-flash-lite';
  const geminiFallbackModel = cfg.geminiModel || 'gemini-2.5-flash';
  const useCache = cfg.useCache !== false;

  return async function detect(message, { cacheOnly = false } = {}) {
    const clean = String(message ?? '').trim();
    if (!clean) return { ...FALLBACK_RESULT };

    if (useCache) {
      const cached = getCachedDetection(clean);
      if (cached) return cached;
    }

    if (cacheOnly) {
      return { ...FALLBACK_RESULT };
    }

    const attempts = [];
    if (groqPool.size > 0) {
      attempts.push({
        name: `groq:${groqFastModel}`,
        run: () =>
          groqPool.run((apiKey) =>
            classifyWithGroq(clean, { apiKey, model: groqFastModel, timeoutMs })
          ),
      });
      if (groqFallbackModel && groqFallbackModel !== groqFastModel) {
        attempts.push({
          name: `groq:${groqFallbackModel}`,
          run: () =>
            groqPool.run((apiKey) =>
              classifyWithGroq(clean, { apiKey, model: groqFallbackModel, timeoutMs })
            ),
        });
      }
    }
    if (geminiKey) {
      attempts.push({
        name: `gemini:${geminiFastModel}`,
        run: () => classifyWithGemini(clean, { apiKey: geminiKey, model: geminiFastModel, timeoutMs }),
      });
      if (geminiFallbackModel && geminiFallbackModel !== geminiFastModel) {
        attempts.push({
          name: `gemini:${geminiFallbackModel}`,
          run: () => classifyWithGemini(clean, { apiKey: geminiKey, model: geminiFallbackModel, timeoutMs }),
        });
      }
    }

    if (!attempts.length) {
      return { ...FALLBACK_RESULT };
    }

    for (const attempt of attempts) {
      try {
        const raw = await attempt.run();
        const parsed = parseJson(raw);
        const validated = validateDetectionOutput(parsed);
        if (useCache) {
          setCachedDetection(clean, validated);
        }
        return validated;
      } catch {
        // Try next provider/model; never throw to client
      }
    }

    return { ...FALLBACK_RESULT };
  };
}

/**
 * Convenience async function reading server-side env vars (GROQ_API_KEY / GEMINI_API_KEY).
 * Never exposes keys to the client and never throws.
 */
export async function detectProjectType(message, options = {}) {
  const env = options.env || process.env;
  const groqKeys = resolveGroqKeys(options, env);
  const detector = makeProjectTypeDetector({
    groqKeys,
    groqClassifierModel: options.groqClassifierModel ?? env.GROQ_CLASSIFIER_MODEL,
    groqModel: options.groqModel ?? env.GROQ_MODEL,
    geminiKey: options.geminiKey ?? env.GEMINI_API_KEY,
    geminiClassifierModel: options.geminiClassifierModel ?? env.GEMINI_CLASSIFIER_MODEL,
    geminiModel: options.geminiModel ?? env.GEMINI_MODEL,
    timeoutMs: options.timeoutMs ?? CLASSIFY_TIMEOUT_MS,
    useCache: options.useCache !== false,
  });
  return detector(message, { cacheOnly: Boolean(options.cacheOnly) });
}
