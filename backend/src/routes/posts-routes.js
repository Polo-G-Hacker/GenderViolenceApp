/**
 * Community posts. All of them need a valid sign-in (requireAuth).
 *   GET    /posts        -> the feed, newest first. Optional: ?q= (search) &city= &neighbourhood= &category= &limit= &cursor=
 *   GET    /posts/mine   -> my own posts
 *   GET    /posts/saved        -> the posts I saved, last saved first
 *   GET    /posts/saved/ids    -> only their ids
 *   GET    /posts/top    -> the most commented posts of the week. Optional: ?city=
 *   GET    /posts/:id    -> one post
 *   POST   /posts        -> share a post
 *   PATCH  /posts/:id    -> edit my post
 *   DELETE /posts/:id    -> delete my post
 *   GET    /posts/:id/comments             -> comments, oldest first
 *   POST   /posts/:id/comments             -> add a comment { text }
 *   DELETE /posts/:id/comments/:commentId  -> delete my comment
 *   POST   /posts/:id/save                 -> save a post
 *   DELETE /posts/:id/save                 -> remove it from my saved posts
 *   POST   /posts/:id/reports              -> report a post { reason, details }
 * Sharing, commenting and reporting are limited per member (`limits`, middleware/rate-limit.js): 429 when it is too much.
 */
import { Router } from 'express';

const pass = (req, res, next) => next();

export function createPostsRouter({ requireAuth, posts, comments, reports, savedPosts, limits = {} }) {
  const router = Router();
  const { posts: limitPosts = pass, comments: limitComments = pass, reports: limitReports = pass } = limits;
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await posts.list(req.user.uid, req.query));
  });

  // "top", "mine" and "saved" come before '/:id', or they would be read as post ids.
  router.get('/top', async (req, res) => {
    res.json(await posts.listTop(req.user.uid, req.query));
  });

  router.get('/mine', async (req, res) => {
    res.json(await posts.listMine(req.user.uid));
  });

  if (savedPosts) {
    router.get('/saved', async (req, res) => {
      res.json(await savedPosts.list(req.user.uid));
    });

    router.get('/saved/ids', async (req, res) => {
      res.json(await savedPosts.listIds(req.user.uid));
    });

    router.post('/:id/save', async (req, res) => {
      res.json(await savedPosts.save(req.user.uid, req.params.id));
    });

    router.delete('/:id/save', async (req, res) => {
      res.json(await savedPosts.unsave(req.user.uid, req.params.id));
    });
  }

  router.get('/:id', async (req, res) => {
    res.json(await posts.get(req.user.uid, req.params.id));
  });

  router.post('/', limitPosts, async (req, res) => {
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

    router.post('/:id/comments', limitComments, async (req, res) => {
      res.status(201).json(await comments.add(req.user.uid, req.params.id, req.body ?? {}));
    });

    router.delete('/:id/comments/:commentId', async (req, res) => {
      res.json(await comments.remove(req.user.uid, req.params.id, req.params.commentId));
    });
  }

  if (reports) {
    router.post('/:id/reports', limitReports, async (req, res) => {
      res.status(201).json(await reports.add(req.user.uid, req.params.id, req.body ?? {}));
    });
  }

  return router;
}
