import { Router } from 'express';

export function createPostRouter({ requireAuth, posts }) {
  const router = Router();
  router.use(requireAuth);
  router.get('/', async (req, res) => res.json(await posts.feed(req.user.uid)));
  router.post('/', async (req, res) => res.status(201).json({ post: await posts.create(req.user.uid, req.body ?? {}) }));
  router.post('/:postId/reports', async (req, res) => res.json(await posts.report(req.user.uid, req.params.postId, req.body ?? {})));
  return router;
}
