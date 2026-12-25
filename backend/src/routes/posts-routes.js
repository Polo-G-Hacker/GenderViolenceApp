/**
 * Community posts. All of them need a valid sign-in (requireAuth).
 *   GET    /posts        -> the feed, newest first. Optional: ?city= &neighbourhood= &category= &limit= &cursor=
 *   GET    /posts/mine   -> my own posts
 *   GET    /posts/:id    -> one post
 *   POST   /posts        -> share a post
 *   PATCH  /posts/:id    -> edit my post
 *   DELETE /posts/:id    -> delete my post
 *   GET    /posts/:id/comments             -> comments, oldest first
 *   POST   /posts/:id/comments             -> add a comment { text }
 *   DELETE /posts/:id/comments/:commentId  -> delete my comment
 *   POST   /posts/:id/reports              -> report a post { reason, details }
 */
import { Router } from 'express';

export function createPostsRouter({ requireAuth, posts, comments, reports }) {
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

  if (comments) {
    router.get('/:id/comments', async (req, res) => {
      res.json(await comments.list(req.user.uid, req.params.id));
    });

    router.post('/:id/comments', async (req, res) => {
      res.status(201).json(await comments.add(req.user.uid, req.params.id, req.body ?? {}));
    });

    router.delete('/:id/comments/:commentId', async (req, res) => {
      res.json(await comments.remove(req.user.uid, req.params.id, req.params.commentId));
    });
  }

  if (reports) {
    router.post('/:id/reports', async (req, res) => {
      res.status(201).json(await reports.add(req.user.uid, req.params.id, req.body ?? {}));
    });
  }

  return router;
}
