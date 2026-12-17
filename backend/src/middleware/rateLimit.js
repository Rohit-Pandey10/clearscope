import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export const RATE_LIMIT_PER_MINUTE = 10;
export const RATE_LIMIT_PER_DAY = 100;
export const MINUTE_WINDOW_MS = 60 * 1000;
export const DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const FALLBACK_CLIENT_ID = 'unknown-client';

/**
 * Identifies a client IP safely: prefers Express's req.ip (derived via trust proxy),
 * then falls back to x-forwarded-for / socket.remoteAddress, or FALLBACK_CLIENT_ID.
 */
export function getClientIp(req) {
  if (typeof req?.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first) return first;
  } else if (Array.isArray(xff) && xff.length > 0) {
    const first = String(xff[0]).split(',')[0].trim();
    if (first) return first;
  }
  const remote = req?.socket?.remoteAddress;
  if (typeof remote === 'string' && remote.trim()) {
    return remote.trim();
  }
  return FALLBACK_CLIENT_ID;
}

/**
 * In-memory sliding-window limiter for local development (10/min and 100/day per IP).
 */
export function createMemorySlidingLimiter({
  perMinute = RATE_LIMIT_PER_MINUTE,
  perDay = RATE_LIMIT_PER_DAY,
  nowFn = () => Date.now(),
} = {}) {
  const hitsByIp = new Map();

  return async function check(ip) {
    const now = nowFn();
    const dayCutoff = now - DAY_WINDOW_MS;
    const minCutoff = now - MINUTE_WINDOW_MS;

    const raw = hitsByIp.get(ip) || [];
    const dayHits = raw.filter((ts) => ts > dayCutoff);
    const minHits = dayHits.filter((ts) => ts > minCutoff);

    if (minHits.length >= perMinute) {
      hitsByIp.set(ip, dayHits);
      const oldestInWindow = minHits[0];
      const retryAfter = Math.max(1, Math.ceil((oldestInWindow + MINUTE_WINDOW_MS - now) / 1000));
      return { allowed: false, retryAfter, reason: 'minute' };
    }

    if (dayHits.length >= perDay) {
      hitsByIp.set(ip, dayHits);
      const oldestInDay = dayHits[0];
      const retryAfter = Math.max(1, Math.ceil((oldestInDay + DAY_WINDOW_MS - now) / 1000));
      return { allowed: false, retryAfter, reason: 'day' };
    }

    dayHits.push(now);
    hitsByIp.set(ip, dayHits);
    return { allowed: true, retryAfter: 0, reason: null };
  };
}

/**
 * Creates Express middleware for /api/analyze rate limiting (10/min + 100/day per IP).
 * Uses Upstash Redis sliding window when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are configured; otherwise falls back to an in-memory sliding window limiter with a warning.
 */
export function createAnalyzeRateLimiter({
  env = process.env,
  bucket = 'analyze',
  perMinute = RATE_LIMIT_PER_MINUTE,
  perDay = RATE_LIMIT_PER_DAY,
  nowFn = () => Date.now(),
} = {}) {
  const upstashUrl = (env?.UPSTASH_REDIS_REST_URL || '').trim();
  const upstashToken = (env?.UPSTASH_REDIS_REST_TOKEN || '').trim();
  const memoryCheck = createMemorySlidingLimiter({ perMinute, perDay, nowFn });
  const safeBucket = String(bucket || 'analyze').replace(/[^a-z0-9_-]/gi, '') || 'analyze';

  let checkFn = memoryCheck;

  if (upstashUrl && upstashToken) {
    const redis = new Redis({ url: upstashUrl, token: upstashToken });
    const minuteLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(perMinute, '1 m'),
      prefix: `clearscope:${safeBucket}:min`,
    });
    const dayLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(perDay, '1 d'),
      prefix: `clearscope:${safeBucket}:day`,
    });

    checkFn = async (ip) => {
      try {
        const minRes = await minuteLimiter.limit(ip);
        if (!minRes.success) {
          const retryAfter = Math.max(1, Math.ceil((minRes.reset - Date.now()) / 1000));
          return { allowed: false, retryAfter, reason: 'minute' };
        }
        const dayRes = await dayLimiter.limit(ip);
        if (!dayRes.success) {
          const retryAfter = Math.max(1, Math.ceil((dayRes.reset - Date.now()) / 1000));
          return { allowed: false, retryAfter, reason: 'day' };
        }
        return { allowed: true, retryAfter: 0, reason: null };
      } catch (err) {
        console.warn('[ClearScope][rateLimit] Upstash Redis check failed; falling back to in-memory limiter:', err.message);
        return memoryCheck(ip);
      }
    };
  } else {
    console.warn(
      '[ClearScope][rateLimit] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not configured — using in-memory rate limiter (not reliable on serverless).'
    );
  }

  return async function analyzeRateLimitMiddleware(req, res, next) {
    try {
      const ip = getClientIp(req);
      const result = await checkFn(ip);
      if (!result.allowed) {
        const retryAfter = Math.max(1, Math.ceil(result.retryAfter || 60));
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(429).json({
          error: {
            code: 'rate_limited',
            message: `Too many requests. Please try again in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}.`,
          },
          retryAfter,
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

