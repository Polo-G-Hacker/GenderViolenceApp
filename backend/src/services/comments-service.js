/**
 * Comments under community posts, in the `comments` collection:
 *   comments/{id} = { postId, authorUid, text, createdAt }
 * posts/{postId}.commentCount is kept up to date here, so the feed doesn't have to count.
 */
import { HttpError } from '../errors.js';
import { validateNewComment } from '../validation.js';
import { authorNames } from './posts-service.js';

/** Most comments shown under one post. */
const MAX_COMMENTS = 500;

/**
 * @param deps.posts     the posts service: you can only comment on a post you can see
 * @param deps.blocks    the block service: people who blocked each other don't see each other's comments
 * @param deps.notifications tells the author of the post (services/notifications-service.js)
 * @param deps.increment (n) => a Firestore "add n to this number" value (FieldValue.increment)
 */
export function createCommentsService({ db, posts, blocks, notifications, increment, now = () => new Date() }) {
  const comments = db.collection('comments');

  /** Oldest first, like a conversation. */
  async function list(uid, postId) {
    const post = await posts.get(uid, postId);
    const { docs } = await comments.where('postId', '==', postId).limit(MAX_COMMENTS).get();

    const authorUids = [...new Set(docs.map((doc) => doc.data().authorUid))];
    const blocked = new Set();
    await Promise.all(
      authorUids.map(async (authorUid) => {
        if (blocks && authorUid !== uid && (await blocks.isBlocked(uid, authorUid))) blocked.add(authorUid);
      }),
    );
    const visible = docs
      .filter((doc) => !blocked.has(doc.data().authorUid))
      .sort((a, b) => toDate(a.data().createdAt) - toDate(b.data().createdAt));
    return present(uid, post.author.uid, visible);
  }

  async function add(uid, postId, body) {
    const { text } = validateNewComment(body);
    const post = await posts.get(uid, postId); // 404 if it is gone, or if we blocked each other
    const comment = { postId, authorUid: uid, text, createdAt: now() };
    const { id } = await comments.add(comment);
    await changeCount(postId, 1);
    await notify('commentAdded', { postAuthorUid: post.author.uid, postId, commentId: id, actorUid: uid, createdAt: comment.createdAt });
    return (await present(uid, post.author.uid, [{ id, data: () => comment }]))[0];
  }

  async function remove(uid, postId, id) {
    const doc = await comments.doc(id).get();
    if (!doc.exists || doc.data().postId !== postId) {
      throw new HttpError(404, 'COMMENT_NOT_FOUND', 'This comment is no longer available.');
    }
    if (doc.data().authorUid !== uid) {
      throw new HttpError(403, 'NOT_YOUR_COMMENT', 'You can only delete your own comments.');
    }
    await comments.doc(id).delete();
    await changeCount(postId, -1);
    await notify('commentRemoved', { postId, commentId: id });
    return { deleted: true };
  }

  /** Counted by Firestore, without reading the comments. */
  async function countFor(uid) {
    return (await comments.where('authorUid', '==', uid).count().get()).data().count;
  }

  /** This user's comments, for "Download my data". */
  async function exportFor(uid) {
    const { docs } = await comments.where('authorUid', '==', uid).limit(5000).get();
    return docs
      .map((doc) => doc.data())
      .sort((a, b) => toDate(b.createdAt) - toDate(a.createdAt))
      .map(({ postId, text, createdAt }) => ({ postId, text, createdAt: toDate(createdAt).toISOString() }));
  }

  /** Deletes every comment of this user (used when an account is deleted). */
  async function removeAllFor(uid) {
    for (;;) {
      const { docs } = await comments.where('authorUid', '==', uid).limit(200).get();
      if (docs.length === 0) return;
      await Promise.all(
        docs.map(async (doc) => {
          await comments.doc(doc.id).delete();
          await changeCount(doc.data().postId, -1);
          await notify('commentRemoved', { postId: doc.data().postId, commentId: doc.id });
        }),
      );
    }
  }

  /** The comment itself is already saved: a problem with the bell must not show an error for it. */
  async function notify(event, details) {
    try {
      await notifications?.[event](details);
    } catch (error) {
      console.error('[NOTIFICATION_FAILED]', error.message);
    }
  }

  async function changeCount(postId, by) {
    const post = db.collection('posts').doc(postId);
    if ((await post.get()).exists) await post.update({ commentCount: increment(by) });
  }

  async function present(uid, postAuthorUid, docs) {
    const names = await authorNames(db, docs.map((doc) => doc.data().authorUid));
    return docs.map((doc) => {
      const { authorUid, text, createdAt } = doc.data();
      return {
        id: doc.id,
        author: { uid: authorUid, displayName: names.get(authorUid) },
        isMine: authorUid === uid,
        isPostAuthor: authorUid === postAuthorUid,
        text,
        createdAt: toDate(createdAt).toISOString(),
      };
    });
  }

  return { list, add, remove, countFor, exportFor, removeAllFor };
}

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
