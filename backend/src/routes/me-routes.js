/**
 * Routes for the signed-in user's own account. All of them need a valid sign-in (requireAuth).
 *   GET    /me                      -> my profile (with my settings)
 *   PATCH  /me                      -> change my name, phone, city, neighbourhood
 *   PATCH  /me/settings             -> change my privacy and notification choices
 *   POST   /me/password             -> change my password (then all my sessions end)
 *   POST   /me/sign-out-everywhere  -> end my sessions on every phone
 *   POST   /me/sign-out-other-devices -> end my other sessions; this phone gets a new token
 *   GET    /me/devices              -> phones I signed in on (Recent sign-ins)
 *   GET    /me/activity             -> { comments: how many I wrote }, for the Profile tab
 *   GET    /me/export               -> download my data
 *   POST   /me/delete-account       -> delete my account (password required)
 *   GET    /me/blocks               -> people I blocked
 *   POST   /me/blocks               -> block someone { uid }
 *   DELETE /me/blocks/:uid          -> unblock someone
 */
import { Router } from 'express';

export function createMeRouter({ requireAuth, profiles, blocks }) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await profiles.getProfile(req.user.uid));
  });

  router.patch('/', async (req, res) => {
    res.json(await profiles.updateProfile(req.user.uid, req.body ?? {}));
  });

  router.patch('/settings', async (req, res) => {
    res.json(await profiles.updateSettings(req.user.uid, req.body ?? {}, { isAdmin: req.user.role === 'admin' }));
  });

  router.post('/password', async (req, res) => {
    res.json(await profiles.changePassword(req.user.uid, req.body ?? {}));
  });

  router.post('/sign-out-everywhere', async (req, res) => {
    res.json(await profiles.signOutEverywhere(req.user.uid));
  });

  router.post('/sign-out-other-devices', async (req, res) => {
    res.json(await profiles.signOutOtherDevices(req.user.uid));
  });

  router.get('/devices', async (req, res) => {
    res.json(await profiles.listDevices(req.user.uid));
  });

  router.get('/activity', async (req, res) => {
    res.json(await profiles.getActivity(req.user.uid));
  });

  router.get('/export', async (req, res) => {
    res.json(await profiles.exportData(req.user.uid));
  });

  router.post('/delete-account', async (req, res) => {
    res.json(await profiles.deleteAccount(req.user.uid, req.body ?? {}));
  });

  if (blocks) {
    router.get('/blocks', async (req, res) => {
      res.json(await blocks.list(req.user.uid));
    });

    router.post('/blocks', async (req, res) => {
      res.status(201).json(await blocks.block(req.user.uid, req.body ?? {}));
    });

    router.delete('/blocks/:uid', async (req, res) => {
      res.json(await blocks.unblock(req.user.uid, req.params.uid));
    });
  }

  return router;
}
