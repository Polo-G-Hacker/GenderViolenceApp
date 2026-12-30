/**
 * Builds the Express app. It receives its services as arguments,
 * so tests can pass fake ones and never touch the real Firebase or Brevo.
 */
import express from 'express';

import { HttpError } from './errors.js';
import { createAdminRouter } from './routes/admin-routes.js';
import { createAuthRouter } from './routes/auth-routes.js';
import { createConversationsRouter } from './routes/conversations-routes.js';
import { createMediaRouter } from './routes/media-routes.js';
import { createMeRouter } from './routes/me-routes.js';
import { createNotificationsRouter } from './routes/notifications-routes.js';
import { createPostsRouter } from './routes/posts-routes.js';

/**
 * @param deps.accounts     sign-up, OTP, sign-in (services/account-service.js)
 * @param deps.profiles     the signed-in user's profile (services/profile-service.js)
 * @param deps.requireAuth  middleware that checks the sign-in (middleware/require-auth.js)
 * @param deps.blocks       blocked users (services/block-service.js)
 * @param deps.audit        the admin audit log (services/audit-service.js)
 * @param deps.userAdmin    the admin Users tab (services/user-admin-service.js)
 * @param deps.posts        community posts (services/posts-service.js)
 * @param deps.comments     comments under posts (services/comments-service.js)
 * @param deps.reports      reported posts (services/reports-service.js)
 * @param deps.notifications the bell of the Home tab (services/notifications-service.js)
 * @param deps.conversations the private chat (services/conversations-service.js)
 * @param deps.savedPosts   posts a member saved (services/saved-posts-service.js)
 * @param deps.media        photos and videos of posts (services/media-service.js)
 * @param deps.authLimits   limits on the sign-in routes (middleware/rate-limit.js); tests may leave it out
 * @param deps.postingLimits limits on posts, comments, messages and reports (middleware/rate-limit.js); tests may leave it out
 */
export function createApp({
  accounts,
  profiles,
  requireAuth,
  blocks,
  audit,
  userAdmin,
  posts,
  comments,
  reports,
  notifications,
  conversations,
  savedPosts,
  media,
  authLimits,
  postingLimits,
}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // on Render, req.ip is the phone's address, not the proxy's
  app.use(express.json({ limit: '20kb' }));

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', createAuthRouter(accounts, authLimits));
  if (profiles && requireAuth) app.use('/me', createMeRouter({ requireAuth, profiles, blocks }));
  if (posts && requireAuth) {
    app.use('/posts', createPostsRouter({ requireAuth, posts, comments, reports, savedPosts, limits: postingLimits }));
  }
  if (media && requireAuth) app.use('/media', createMediaRouter({ requireAuth, media }));
  if (notifications && requireAuth) app.use('/notifications', createNotificationsRouter({ requireAuth, notifications }));
  if (conversations && requireAuth) {
    app.use('/conversations', createConversationsRouter({ requireAuth, conversations, limits: postingLimits }));
  }
  if (audit && requireAuth) app.use('/admin', createAdminRouter({ requireAuth, audit, userAdmin }));
  app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'This route does not exist.' } });
  });

  // Every error ends here. Express 5 also catches errors thrown in async routes.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof HttpError) {
      const { cause, ...details } = error.details;
      if (cause) console.error(`[${error.code}]`, cause);
      return res.status(error.status).json({ error: { code: error.code, message: error.message, ...details } });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_JSON', message: 'The request body is not valid JSON.' } });
    }
    console.error(error); // never sent to the app: it may contain internal details
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' } });
  });

  return app;
}