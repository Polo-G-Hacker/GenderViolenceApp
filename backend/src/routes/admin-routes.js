/**
 * Admin-only routes. Every route here needs a signed-in ADMIN (requireAuth, then requireAdmin).
 *   GET  /admin/me/actions        -> "My recent actions": my latest admin actions and this month's counts
 *   GET  /admin/home              -> the numbers of the Home tab
 *   GET  /admin/home/report       -> the monthly report (?month=2026-12&city=Douala, city is optional)
 *   GET  /admin/users             -> every member
 *   POST /admin/users/:uid/status -> deactivates or reactivates one member
 * TEAMMATES: add the Posts and Logs routes here.
 */
import { Router } from 'express';

import { requireAdmin } from '../middleware/require-auth.js';

export function createAdminRouter({ requireAuth, audit, userAdmin }) {
  const router = Router();
  router.use(requireAuth, requireAdmin);

  router.get('/me/actions', async (req, res) => {
    res.json(await audit.listForActor(req.user.uid));
  });

  router.get('/home', async (req, res) => {
    res.json(await userAdmin.home.overview());
  });

  router.get('/home/report', async (req, res) => {
    res.json(await userAdmin.home.monthlyReport({ month: req.query.month, city: req.query.city }));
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