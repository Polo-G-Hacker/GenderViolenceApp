/**
 * Admin-only routes. Every route here needs a signed-in ADMIN (requireAuth, then requireAdmin).
 *   GET /admin/me/actions -> "My recent actions": my latest admin actions and this month's counts
 * TEAMMATES: add the Users, Posts and Logs routes here.
 */
import { Router } from 'express';

import { requireAdmin } from '../middleware/require-auth.js';

export function createAdminRouter({ requireAuth, audit, posts }) {
  const router = Router();
  router.use(requireAuth, requireAdmin);

  router.get('/me/actions', async (req, res) => {
    res.json(await audit.listForActor(req.user.uid));
  });

  router.get('/audit-logs', async (req, res) => res.json({ logs: await audit.listAll() }));
  router.get('/posts', async (req, res) => res.json(await posts.listForModeration()));
  router.patch('/posts/:postId/moderation', async (req, res) => {
    const { post, previous } = await posts.moderate(req.params.postId, req.body?.status);
    const action = req.body.status === 'removed' ? 'post.removed' : previous === 'removed' ? 'post.restored' : 'post.kept';
    await audit.record({ actorUid: req.user.uid, action, targetId: post.id,
      summary: `${action === 'post.removed' ? 'Removed' : action === 'post.restored' ? 'Restored' : 'Kept'} post by ${post.authorName} (${post.neighbourhood || post.city || 'area unavailable'})` });
    res.json({ post });
  });

  return router;
}
