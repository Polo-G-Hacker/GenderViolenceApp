/**
 * Protects a route: the app must send the signed-in user's Firebase ID token in the
 * header  "Authorization: Bearer <token>". The token is checked with Firebase; then
 * req.user = { uid, role } is available to the route.
 * Use it for every route that belongs to a signed-in user (profile, posts, comments, chat...).
 */
import { HttpError } from '../errors.js';

export function createRequireAuth(auth) {
  return async function requireAuth(req, res, next) {
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return next(new HttpError(401, 'NOT_SIGNED_IN', 'Please sign in again.'));
    }

    try {
      const decoded = await auth.verifyIdToken(token, true); // true = also refuse revoked sessions
      req.user = { uid: decoded.uid, role: decoded.role === 'admin' ? 'admin' : 'user' };
      next();
    } catch {
      next(new HttpError(401, 'NOT_SIGNED_IN', 'Your session has expired. Please sign in again.'));
    }
  };
}

/** Use after requireAuth on admin-only routes. */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return next(new HttpError(403, 'ADMIN_ONLY', 'Only administrators can do this.'));
  }
  next();
}
