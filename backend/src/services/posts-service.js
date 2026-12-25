/**
 * Community posts, in the `posts` collection:
 *   posts/{id} = { authorUid, title, text, category, city, neighbourhood, happenedAt,
 *                  sensitive, status, commentCount, reportCount, createdAt, updatedAt }
 * status: 'published' (everyone sees it) | 'deleted' (by its author, kept for admins because it
 * was reported) | 'removed' (by an admin). Only 'published' posts leave this service.
 */
import { HttpError } from '../errors.js';
import { validateNewPost, validatePostFilters, validatePostUpdate } from '../validation.js';
import { shortName } from './block-service.js';

/** Posts read from Firestore at a time, and the most batches read for one page of the feed. */
const BATCH_SIZE = 50;
const MAX_BATCHES = 6;

/** @param deps.blocks the block service: people who blocked each other don't see each other's posts */
export function createPostsService({ db, blocks, now = () => new Date() }) {
  const posts = db.collection('posts');
  /** What belongs to a post, and goes away with it. */
  const attached = [db.collection('comments'), db.collection('reports')];

  async function create(uid, body) {
    const input = validateNewPost(body, now());
    const { id } = await posts.add({
      ...input,
      authorUid: uid, // always the signed-in person, never what the app sends
      status: 'published',
      commentCount: 0,
      reportCount: 0,
      createdAt: now(),
      updatedAt: null,
    });
    return get(uid, id);
  }

  /**
   * One page of the feed, newest first: { posts, nextCursor }.
   * Sorting is done by Firestore and filtering here, so no composite index has to be created.
   * A page can hold fewer posts than `limit` and still have a nextCursor: ask again with it.
   */
  async function list(uid, query) {
    const { city, neighbourhood, category, limit, cursor } = validatePostFilters(query);
    const matches = (post) =>
      post.status === 'published' &&
      (!category || post.category === category) &&
      (!city || sameText(post.city, city)) &&
      (!neighbourhood || sameText(post.neighbourhood, neighbourhood));

    let last = null;
    if (cursor) {
      last = await posts.doc(cursor).get();
      if (!last.exists) throw new HttpError(400, 'BAD_CURSOR', 'Please refresh the feed.');
    }

    const hiddenAuthors = new Map(); // authorUid -> are we blocked?
    const found = [];
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      let page = posts.orderBy('createdAt', 'desc');
      if (last) page = page.startAfter(last);
      const { docs } = await page.limit(BATCH_SIZE).get();

      for (const [index, doc] of docs.entries()) {
        last = doc;
        const post = doc.data();
        if (!matches(post) || (await isHidden(uid, post.authorUid, hiddenAuthors))) continue;
        found.push(doc);
        if (found.length === limit) {
          const more = index < docs.length - 1 || docs.length === BATCH_SIZE;
          return { posts: await present(uid, found), nextCursor: more ? doc.id : null };
        }
      }
      if (docs.length < BATCH_SIZE) return { posts: await present(uid, found), nextCursor: null };
    }
    return { posts: await present(uid, found), nextCursor: last.id };
  }

  async function get(uid, id) {
    const doc = await findPublished(id);
    if (await isHidden(uid, doc.data().authorUid, new Map())) throw notFound();
    return (await present(uid, [doc]))[0];
  }

  /** "My posts" in the Profile tab, newest first. */
  async function listMine(uid) {
    const { docs } = await posts.where('authorUid', '==', uid).limit(500).get();
    const mine = docs
      .filter((doc) => doc.data().status === 'published')
      .sort((a, b) => toDate(b.data().createdAt) - toDate(a.data().createdAt));
    return present(uid, mine);
  }

  async function update(uid, id, body) {
    await findOwn(uid, id);
    const changes = validatePostUpdate(body, now());
    await posts.doc(id).update({ ...changes, updatedAt: now() });
    return get(uid, id);
  }

  /** A reported post stays readable by admins, so harmful content can't be hidden before review. */
  async function remove(uid, id) {
    const post = (await findOwn(uid, id)).data();
    if (post.reportCount > 0) await posts.doc(id).update({ status: 'deleted', deletedAt: now() });
    else await deleteForGood(id);
    return { deleted: true };
  }

  /** Deletes every post of this user (used when an account is deleted). */
  async function removeAllFor(uid) {
    for (;;) {
      const { docs } = await posts.where('authorUid', '==', uid).limit(200).get();
      if (docs.length === 0) return;
      await Promise.all(docs.map((doc) => deleteForGood(doc.id)));
    }
  }

  /** Post first, so nobody can add a comment while the old ones are being deleted. */
  async function deleteForGood(id) {
    await posts.doc(id).delete();
    for (const collection of attached) {
      let docs;
      do {
        ({ docs } = await collection.where('postId', '==', id).limit(200).get());
        await Promise.all(docs.map((doc) => collection.doc(doc.id).delete()));
      } while (docs.length > 0);
    }
  }

  async function findPublished(id) {
    const doc = await posts.doc(id).get();
    if (!doc.exists || doc.data().status !== 'published') throw notFound();
    return doc;
  }

  async function findOwn(uid, id) {
    const doc = await findPublished(id);
    if (doc.data().authorUid !== uid) {
      throw new HttpError(403, 'NOT_YOUR_POST', 'You can only change your own posts.');
    }
    return doc;
  }

  async function isHidden(uid, authorUid, known) {
    if (!blocks || authorUid === uid) return false;
    if (!known.has(authorUid)) known.set(authorUid, await blocks.isBlocked(uid, authorUid));
    return known.get(authorUid);
  }

  /** What the app receives: the author's short name only, never their phone, email or full name. */
  async function present(uid, docs) {
    const names = await authorNames(db, docs.map((doc) => doc.data().authorUid));
    return docs.map((doc) => {
      const post = doc.data();
      return {
        id: doc.id,
        author: { uid: post.authorUid, displayName: names.get(post.authorUid) },
        isMine: post.authorUid === uid,
        title: post.title,
        text: post.text,
        category: post.category,
        city: post.city,
        neighbourhood: post.neighbourhood,
        sensitive: post.sensitive,
        commentCount: post.commentCount,
        happenedAt: toDate(post.happenedAt).toISOString(),
        createdAt: toDate(post.createdAt).toISOString(),
        updatedAt: post.updatedAt ? toDate(post.updatedAt).toISOString() : null,
      };
    });
  }

  return { create, list, get, listMine, update, remove, removeAllFor };
}

/** Map of uid -> "Paul E.", for the authors of posts and comments. */
export async function authorNames(db, uids) {
  const users = db.collection('users');
  return new Map(
    await Promise.all(
      [...new Set(uids)].map(async (uid) => [uid, shortName((await users.doc(uid).get()).data()?.fullName)]),
    ),
  );
}

const notFound = () => new HttpError(404, 'POST_NOT_FOUND', 'This post is no longer available.');

const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
