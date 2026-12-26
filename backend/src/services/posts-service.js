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

/** "Top posts near you": how many, and from the last how many days. */
const TOP_POSTS = 5;
const TOP_DAYS = 7;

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
    const { q, city, neighbourhood, category, limit, cursor } = validatePostFilters(query);
    const words = plain(q).split(/\s+/).filter(Boolean);
    const matches = (post) =>
      post.status === 'published' &&
      (!category || post.category === category) &&
      (!city || sameText(post.city, city)) &&
      (!neighbourhood || sameText(post.neighbourhood, neighbourhood)) &&
      containsAll(post, words);

    let last = null;
    if (cursor) {
      last = await posts.doc(cursor).get();
      if (!last.exists) throw new HttpError(400, 'BAD_CURSOR', 'Please refresh the feed.');
    }

    const hiddenAuthors = new Map(); // authorUid -> are we blocked?
    const found = [];
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const docs = await newestAfter(last);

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

  /**
   * The most commented posts of the last days, in one city or everywhere.
   * Sensitive and reported posts are never put forward: nobody checks posts before they are published.
   */
  async function listTop(uid, query) {
    const { city } = validatePostFilters(query);
    const ranked = (await recentDocs(TOP_DAYS))
      .filter((doc) => {
        const post = doc.data();
        const allowed = post.status === 'published' && !post.sensitive && post.reportCount === 0;
        return allowed && post.commentCount > 0 && (!city || sameText(post.city, city));
      })
      .sort((a, b) => b.data().commentCount - a.data().commentCount); // equal counts stay newest first

    const hiddenAuthors = new Map();
    const top = [];
    for (const doc of ranked) {
      if (top.length === TOP_POSTS) break;
      if (!(await isHidden(uid, doc.data().authorUid, hiddenAuthors))) top.push(doc);
    }
    return present(uid, top);
  }

  /** Posts of the last `days` days in one neighbourhood, newest first (for the notifications). */
  async function listNearby(uid, { city, neighbourhood, days }) {
    const hiddenAuthors = new Map();
    const nearby = [];
    for (const doc of await recentDocs(days)) {
      const post = doc.data();
      if (post.status !== 'published' || !sameText(post.city, city) || !sameText(post.neighbourhood, neighbourhood)) continue;
      if (!(await isHidden(uid, post.authorUid, hiddenAuthors))) nearby.push(doc);
    }
    return present(uid, nearby);
  }

  /** Every post of the last `days` days, newest first (at most MAX_BATCHES batches). */
  async function recentDocs(days) {
    const since = now().getTime() - days * 86_400_000;
    const found = [];
    let last = null;
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const docs = await newestAfter(last);
      const recent = docs.filter((doc) => toDate(doc.data().createdAt).getTime() >= since);
      found.push(...recent);
      if (recent.length < BATCH_SIZE) break;
      last = docs.at(-1);
    }
    return found;
  }

  /** The next batch of posts, newest first, after the document `last` (null = from the start). */
  async function newestAfter(last) {
    let page = posts.orderBy('createdAt', 'desc');
    if (last) page = page.startAfter(last);
    return (await page.limit(BATCH_SIZE).get()).docs;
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

  /** These posts in the same order, without the ones that are gone or hidden by a block. */
  async function listByIds(uid, ids) {
    const hiddenAuthors = new Map();
    const visible = [];
    for (const doc of await Promise.all(ids.map((id) => posts.doc(id).get()))) {
      if (!doc.exists || doc.data().status !== 'published') continue;
      if (!(await isHidden(uid, doc.data().authorUid, hiddenAuthors))) visible.push(doc);
    }
    return present(uid, visible);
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

  return { create, list, listTop, listNearby, get, listMine, listByIds, update, remove, removeAllFor };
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

/** "Yaoundé" -> "yaounde", so that searches don't depend on capitals and accents. */
const plain = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Authors are left out on purpose: SafeVoice has no search for people. */
function containsAll(post, words) {
  if (words.length === 0) return true;
  const content = plain([post.title, post.text, post.neighbourhood, post.city].join(' '));
  return words.every((word) => content.includes(word));
}

const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
