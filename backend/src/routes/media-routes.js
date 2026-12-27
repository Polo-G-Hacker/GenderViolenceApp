/**
 * Photos and videos. Needs a valid sign-in (requireAuth).
 *   POST /media/uploads  -> { kind: 'image' | 'video' } gives { id, url, fields }: where and how the
 *                           phone sends one file. The id then goes in `media` when the post is shared.
 */
import { Router } from 'express';

export function createMediaRouter({ requireAuth, media }) {
  const router = Router();
  router.use(requireAuth);

  router.post('/uploads', async (req, res) => {
    res.status(201).json(await media.requestUpload(req.user.uid, req.body ?? {}));
  });

  return router;
}
