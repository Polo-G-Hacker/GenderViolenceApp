/**
 * Limits how many requests one phone or computer (one IP address) can send to a route in a period,
 * so nobody can try thousands of passwords or codes (SRS section 5.2.4).
 *
 *   router.post('/sign-in', limits.signIn, handler)
 *
 * Kept in memory: enough for one backend server. Behind Render, `app.set('trust proxy', 1)` in app.js
 * makes req.ip the phone's address instead of Render's.
 */
import { HttpError } from '../errors.js';

/**
 * @param {{ name: string, max: number, windowMinutes: number, now?: () => number }} options
 */
export function createRateLimit({ name, max, windowMinutes, now = () => Date.now() }) {
  const windowMs = windowMinutes * 60_000;
  const hits = new Map(); // ip -> { count, resetAt }

  return function rateLimit(req, res, next) {
    const time = now();
    if (hits.size > 10_000) {
      for (const [key, entry] of hits) if (entry.resetAt <= time) hits.delete(key);
    }
    const key = req.ip ?? 'unknown';
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const seconds = Math.ceil((entry.resetAt - time) / 1000);
      res.set('Retry-After', String(seconds));
      return next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please wait a few minutes and try again.', {
        retryAfterSeconds: seconds,
        limit: name,
      }));
    }
    next();
  };
}

/** The limits used by the real server (src/server.js). Tests pass their own, or none. */
export function createAuthLimits() {
  return {
    signUp: createRateLimit({ name: 'sign-up', max: 5, windowMinutes: 60 }),
    signIn: createRateLimit({ name: 'sign-in', max: 10, windowMinutes: 15 }),
    codes: createRateLimit({ name: 'codes', max: 20, windowMinutes: 15 }),
  };
}
