/**
 * Private chat. All of them need a valid sign-in (requireAuth), and only the two members get an answer.
 *   GET  /conversations               -> my conversations, most recent first
 *   POST /conversations               -> open the chat with the author of a post { postId } -> { id }
 *   GET  /conversations/unread        -> { unreadCount } for the Chat tab
 *   GET  /conversations/:id           -> the latest messages. With ?known=<messageCount>: { unchanged: true } if nothing is new
 *   GET  /conversations/:id/older     -> earlier messages ?before=<messageId>
 *   POST /conversations/:id/messages  -> send { text }
 *   POST /conversations/:id/read      -> mark as read
 *   POST /conversations/:id/reports   -> report the other person { reason, details }
 * Sending and reporting are limited per member (`limits`, middleware/rate-limit.js): 429 when it is too much.
 */
import { Router } from 'express';

const pass = (req, res, next) => next();

export function createConversationsRouter({ requireAuth, conversations, limits = {} }) {
  const router = Router();
  const { messages: limitMessages = pass, reports: limitReports = pass } = limits;
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    res.json(await conversations.list(req.user.uid));
  });

  router.post('/', async (req, res) => {
    res.json(await conversations.start(req.user.uid, req.body ?? {}));
  });

  // Before '/:id', or "unread" would be read as a conversation id.
  router.get('/unread', async (req, res) => {
    res.json(await conversations.countUnread(req.user.uid));
  });

  router.get('/:id', async (req, res) => {
    res.json(await conversations.get(req.user.uid, req.params.id, req.query));
  });

  router.get('/:id/older', async (req, res) => {
    res.json(await conversations.listOlder(req.user.uid, req.params.id, req.query));
  });

  router.post('/:id/messages', limitMessages, async (req, res) => {
    res.status(201).json(await conversations.send(req.user.uid, req.params.id, req.body ?? {}));
  });

  router.post('/:id/read', async (req, res) => {
    res.json(await conversations.markRead(req.user.uid, req.params.id));
  });

  router.post('/:id/reports', limitReports, async (req, res) => {
    res.status(201).json(await conversations.report(req.user.uid, req.params.id, req.body ?? {}));
  });

  return router;
}
