/**
 * Admin-only routes. Every route here needs a signed-in ADMIN (requireAuth, then requireAdmin).
 *   GET /admin/me/actions -> "My recent actions": my latest admin actions and this month's counts
 * TEAMMATES: add the Users, Posts and Logs routes here.
 */
import { Router } from 'express';

import { requireAdmin } from '../middleware/require-auth.js';

export function createAdminRouter({ requireAuth, audit, userAdmin }) {
  const router = Router();
  router.use(requireAuth, requireAdmin);

  router.get('/me/actions', async (req, res) => {
    res.json(await audit.listForActor(req.user.uid));
  });
    router.get('/users', async (req, res) => {
    res.json({ users: await userAdmin.list() });
  });
    router.post('/users/:uid/status', async (req, res) => {
    const user = await userAdmin.setStatus({
      actorUid: req.user.uid,
      uid: req.params.uid,
      status: req.body?.status,
    });
    res.json({ user });
  });
  return router;
}
