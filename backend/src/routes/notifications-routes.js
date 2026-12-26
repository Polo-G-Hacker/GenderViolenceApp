/**
 * The bell of the Home tab. Both routes need a valid sign-in (requireAuth).
 *   GET  /notifications       -> { items, unreadCount, checkedAt }
 *   POST /notifications/seen  -> mark as read what was listed at { checkedAt }
 */
import { Router } from 'express';

export function createNotificationsRouter({ requireAuth, notifications }) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await notifications.list(req.user.uid));
  });

  router.post('/seen', async (req, res) => {
    res.json(await notifications.markSeen(req.user.uid, req.body ?? {}));
  });

  return router;
}
