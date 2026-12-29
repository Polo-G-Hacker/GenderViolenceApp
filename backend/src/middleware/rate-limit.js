/**
 * Limits how many requests can be sent to a route in a period (SRS section 5.2.4):
 *  - sign-in routes, per phone or computer (one IP address), so nobody can try thousands of passwords or codes;
 *  - posts, comments, messages and reports, per signed-in member, so nobody can flood the community.
 *
 *   router.post('/sign-in', limits.signIn, handler)
 *
 * Kept in memory: enough for one backend server. Behind Render, `app.set('trust proxy', 1)` in app.js
 * makes req.ip the phone's address instead of Render's.
 */
import { HttpError } from '../errors.js';

/**
 * @param {{ name: string, max: number, windowMinutes: number, by?: (req) => string, message?: (minutes: number) => string,
 *   now?: () => number }} options  `by`: who is counted (the IP address if left out). `message`: shown in the app.
 */
export function createRateLimit({ name, max, windowMinutes, by = byAddress, message = signInMessage, now = () => Date.now() }) {
  const windowMs = windowMinutes * 60_000;
  const hits = new Map(); // ip or uid -> { count, resetAt }

  return function rateLimit(req, res, next) {
    const time = now();
    if (hits.size > 10_000) {
      for (const [key, entry] of hits) if (entry.resetAt <= time) hits.delete(key);
    }
    const key = by(req);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const seconds = Math.ceil((entry.resetAt - time) / 1000);
      res.set('Retry-After', String(seconds));
      return next(new HttpError(429, 'TOO_MANY_REQUESTS', message(Math.ceil(seconds / 60)), {
        retryAfterSeconds: seconds,
        limit: name,
      }));
    }
    next();
  };
}

const byAddress = (req) => req.ip ?? 'unknown';
const signInMessage = () => 'Too many attempts. Please wait a few minutes and try again.';

const byMember = (req) => req.user.uid; // so these limits go after requireAuth
const postingMessage = (minutes) =>
  `You're sending a lot in a short time. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`;

/**
 * What one member can send. High enough for someone who urgently needs to warn people, low enough to stop spam.
 * Used by the real server (src/server.js). Tests pass their own `now`, or no limits.
 */
export function createPostingLimits({ now } = {}) {
  const limit = (name, max, windowMinutes) =>
    createRateLimit({ name, max, windowMinutes, by: byMember, message: postingMessage, now });
  return {
    posts: limit('posts', 10, 60),
    comments: limit('comments', 30, 10),
    messages: limit('messages', 60, 5),
    reports: limit('reports', 20, 60), // reported posts and reported chats together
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
