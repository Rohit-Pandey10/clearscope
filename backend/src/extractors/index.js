import { groqExtract, geminiExtract } from './llm.js';
import { fallbackExtract } from './fallback.js';
import { UNIVERSAL_SLOTS } from '../lib/slots.js';
import { createGroqKeyPool, resolveGroqKeys } from '../lib/groqKeys.js';

// Groq (multi-key failover) -> Gemini -> rule-based fallback. Never throws.
export function makeExtractor(cfg = {}) {
  const groqKeys = resolveGroqKeys(cfg);
  const groqPool = createGroqKeyPool(groqKeys);

  return async function extract(text, options = {}) {
    const slots = Array.isArray(options?.slots) && options.slots.length ? options.slots : UNIVERSAL_SLOTS;
    const warnings = [];
    const providers = [
      groqPool.size > 0 && {
        name: 'groq',
        model: cfg.groqModel,
        run: () =>
          groqPool.run(
            (apiKey) =>
              groqExtract(text, { apiKey, model: cfg.groqModel, timeoutMs: cfg.timeoutMs, slots }),
            {
              onAttemptError: (e, keyNum, total) => {
                if (total > 1) {
                  const reason = e.name === 'AbortError' ? 'timeout' : e.message;
                  warnings.push(`groq key #${keyNum} unavailable (${reason}).`);
                }
              },
            }
          ),
      },
      cfg.geminiKey && {
        name: 'gemini',
        model: cfg.geminiModel,
        run: () =>
          geminiExtract(text, { apiKey: cfg.geminiKey, model: cfg.geminiModel, timeoutMs: cfg.timeoutMs, slots }),
      },
    ].filter(Boolean);
    for (const p of providers) {
      try {
        const res = await p.run();
        const items = Array.isArray(res) ? res : (res?.items ?? []);
        const questions = Array.isArray(res) ? [] : (res?.questions ?? []);
        if (!items.length) throw new Error('returned no items');
        return { items, questions, mode: 'llm', provider: p.name, model: p.model, warnings };
      } catch (e) {
        if (p.name !== 'groq' || groqPool.size <= 1) {
          warnings.push(`${p.name} unavailable (${e.name === 'AbortError' ? 'timeout' : e.message}).`);
        }
      }
    }
    if (!providers.length) warnings.push('No model API keys configured. Running in rule-based mode.');
    else warnings.push('All model providers failed. Switched to rule-based mode.');
    return { items: fallbackExtract(text, slots), questions: [], mode: 'fallback', provider: 'rules', model: null, warnings };
  };
}
