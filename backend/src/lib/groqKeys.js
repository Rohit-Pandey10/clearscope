/**
 * Multi-key Groq API key resolver and rate-limit-aware failover pool.
 *
 * Supports:
 *  - GROQ_API_KEY (single key or comma/newline-separated list)
 *  - GROQ_API_KEYS (comma/newline-separated list)
 *  - GROQ_API_KEY_1, GROQ_API_KEY_2, GROQ_API_KEY_3, ...
 *  - Explicit cfg.groqKeys / cfg.groqKey options
 */

const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60_000;

function splitKeyTokens(raw) {
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => splitKeyTokens(item));
  }
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

export function resolveGroqKeys(cfg = {}, env = null) {
  const seen = new Set();
  const keys = [];
  const push = (val) => {
    for (const token of splitKeyTokens(val)) {
      if (!seen.has(token)) {
        seen.add(token);
        keys.push(token);
      }
    }
  };

  push(cfg?.groqKeys);
  push(cfg?.groqKey);

  const envObj = env || cfg?.env || null;
  if (envObj && typeof envObj === 'object') {
    push(envObj.GROQ_API_KEYS);
    push(envObj.GROQ_API_KEY);
    push(envObj.GROQ_API_KEY_1);

    const numbered = Object.keys(envObj)
      .map((name) => {
        const m = /^GROQ_API_KEY_(\d+)$/.exec(name);
        return m ? { name, idx: Number(m[1]) } : null;
      })
      .filter((entry) => entry && entry.idx >= 2)
      .sort((a, b) => a.idx - b.idx);

    for (const entry of numbered) {
      push(envObj[entry.name]);
    }
  }

  return keys;
}

export function isRateLimitError(err) {
  if (!err) return false;
  if (Number(err.status) === 429) return true;
  return /\bHTTP\s*429\b/i.test(String(err.message || ''));
}

/**
 * Instance-scoped key rotation pool.
 * When a key hits HTTP 429, it is temporarily moved behind healthy keys for `cooldownMs`,
 * while still remaining available as a last-resort fallback if all keys are rate-limited.
 */
export function createGroqKeyPool(keys, { cooldownMs = DEFAULT_RATE_LIMIT_COOLDOWN_MS } = {}) {
  const list = Array.isArray(keys) ? keys.filter(Boolean) : [];
  const keyIndex = new Map(list.map((k, idx) => [k, idx + 1]));
  const cooldownUntil = new Map();

  function getOrderedKeys(now = Date.now()) {
    if (list.length <= 1) return [...list];
    const ready = [];
    const cooling = [];
    for (const k of list) {
      const until = cooldownUntil.get(k) || 0;
      if (until > now) cooling.push({ key: k, until });
      else ready.push(k);
    }
    cooling.sort((a, b) => a.until - b.until);
    return [...ready, ...cooling.map((c) => c.key)];
  }

  function markRateLimited(key, retryAfterSec = null, now = Date.now()) {
    if (list.length <= 1) return;
    const waitMs =
      Number.isFinite(Number(retryAfterSec)) && Number(retryAfterSec) > 0
        ? Number(retryAfterSec) * 1000
        : cooldownMs;
    cooldownUntil.set(key, now + waitMs);
  }

  async function run(fn, { onAttemptError } = {}) {
    if (!list.length) {
      throw new Error('No Groq API keys configured');
    }
    const ordered = getOrderedKeys();
    let lastError = null;
    for (const apiKey of ordered) {
      const keyNumber = keyIndex.get(apiKey) || 1;
      try {
        return await fn(apiKey, keyNumber);
      } catch (err) {
        lastError = err;
        if (isRateLimitError(err)) {
          markRateLimited(apiKey, err?.retryAfter);
        }
        onAttemptError?.(err, keyNumber, list.length);
      }
    }
    throw lastError;
  }

  return {
    keys: list,
    size: list.length,
    getOrderedKeys,
    markRateLimited,
    run,
  };
}
