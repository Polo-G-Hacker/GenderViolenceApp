/**
 * Community posts. All of them need a valid sign-in (requireAuth).
 *   GET    /posts        -> the feed, newest first. Optional: ?city= &neighbourhood= &category= &limit= &cursor=
 *   GET    /posts/mine   -> my own posts
 *   GET    /posts/:id    -> one post
 *   POST   /posts        -> share a post
 *   PATCH  /posts/:id    -> edit my post
 *   DELETE /posts/:id    -> delete my post
 */
import { Router } from 'express';

export function createPostsRouter({ requireAuth, posts }) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await posts.list(req.user.uid, req.query));
  });

  // Before '/:id', or "mine" would be read as a post id.
  router.get('/mine', async (req, res) => {
    res.json(await posts.listMine(req.user.uid));
  });

  router.get('/:id', async (req, res) => {
    res.json(await posts.get(req.user.uid, req.params.id));
  });

  router.post('/', async (req, res) => {
    res.status(201).json(await posts.create(req.user.uid, req.body ?? {}));
  });

  router.patch('/:id', async (req, res) => {
    res.json(await posts.update(req.user.uid, req.params.id, req.body ?? {}));
  });

  router.delete('/:id', async (req, res) => {
    res.json(await posts.remove(req.user.uid, req.params.id));
  });

  return router;
}
