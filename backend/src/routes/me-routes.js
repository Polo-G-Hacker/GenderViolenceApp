/**
 * Routes for the signed-in user's own account. All of them need a valid sign-in (requireAuth).
 *   GET   /me   -> my profile
 *   PATCH /me   -> change my name, phone, city, neighbourhood
 *   POST  /me/password -> change my password (then all my sessions end)
 */
import { Router } from 'express';

export function createMeRouter({ requireAuth, profiles }) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await profiles.getProfile(req.user.uid));
  });

  router.patch('/', async (req, res) => {
    res.json(await profiles.updateProfile(req.user.uid, req.body ?? {}));
  });

  router.post('/password', async (req, res) => {
    res.json(await profiles.changePassword(req.user.uid, req.body ?? {}));
  });

  return router;
}
