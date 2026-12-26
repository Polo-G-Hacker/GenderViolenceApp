/**
 * The bell of the Home tab. Two kinds of notifications:
 *   'comment' - someone commented on my post. Saved when it happens, in
 *               users/{uid}/notifications/{commentId} = { type, postId, actorUid, createdAt }
 *   'post'    - a new post in my neighbourhood. Not saved: found in the posts when the list is opened,
 *               so a deleted post disappears by itself.
 * Both follow the choices in Profile > Notifications (src/settings.js).
 * users/{uid}.notificationsSeenAt is when the list was last opened: anything later is new.
 */
import { HttpError } from '../errors.js';
import { mergeSettings } from '../settings.js';
import { authorNames } from './posts-service.js';

const MAX_COMMENTS = 30;
const MAX_POSTS = 20;
/** New posts are listed for this many days. */
const POST_DAYS = 7;
/** Post category -> the switch that decides if it is shown. */
const SWITCH_FOR = { kidnapping: 'areaAlerts', alert: 'areaAlerts', safety_tip: 'safetyTips', gbv: 'nearbyPosts' };

/**
 * @param deps.posts  the posts service
 * @param deps.blocks the block service: nothing is shown from people who blocked each other
 */
export function createNotificationsService({ db, posts, blocks, now = () => new Date() }) {
  const users = db.collection('users');
  const savedFor = (uid) => users.doc(uid).collection('notifications');

  /** Newest first: { items, unreadCount, checkedAt }. Send `checkedAt` back to markSeen. */
  async function list(uid) {
    const checkedAt = now();
    const profile = (await users.doc(uid).get()).data() ?? {};
    const seenAt = profile.notificationsSeenAt ? toDate(profile.notificationsSeenAt) : new Date(0);

    const found = await Promise.all([commentItems(uid), postItems(uid, profile)]);
    const items = found
      .flat()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((item) => ({ ...item, isNew: item.createdAt > seenAt, createdAt: item.createdAt.toISOString() }));
    return { items, unreadCount: items.filter((item) => item.isNew).length, checkedAt: checkedAt.toISOString() };
  }

  /** Marks as read what the person has seen, but not what arrived while the list was open. */
  async function markSeen(uid, body) {
    const seenAt = new Date(typeof body.checkedAt === 'string' ? body.checkedAt : NaN);
    if (Number.isNaN(seenAt.getTime()) || seenAt > now()) {
      throw new HttpError(400, 'VALIDATION', 'Please refresh your notifications.');
    }
    const before = (await users.doc(uid).get()).data()?.notificationsSeenAt;
    if (!before || toDate(before) < seenAt) await users.doc(uid).update({ notificationsSeenAt: seenAt });
    return { seen: true };
  }

  /** Called by the comments service. Nobody is notified of their own comments. */
  async function commentAdded({ postAuthorUid, postId, commentId, actorUid, createdAt }) {
    if (postAuthorUid === actorUid) return;
    const author = (await users.doc(postAuthorUid).get()).data();
    if (!author || !mergeSettings(author.settings).notifications.comments) return;
    await savedFor(postAuthorUid).doc(commentId).set({ type: 'comment', postId, actorUid, createdAt });
  }

  async function commentRemoved({ postId, commentId }) {
    const post = await db.collection('posts').doc(postId).get();
    if (post.exists) await savedFor(post.data().authorUid).doc(commentId).delete();
  }

  /** Used when an account is deleted. */
  async function removeAllFor(uid) {
    for (;;) {
      const { docs } = await savedFor(uid).orderBy('createdAt', 'desc').limit(200).get();
      if (docs.length === 0) return;
      await Promise.all(docs.map((doc) => savedFor(uid).doc(doc.id).delete()));
    }
  }

  async function commentItems(uid) {
    const { docs } = await savedFor(uid).orderBy('createdAt', 'desc').limit(MAX_COMMENTS).get();
    const names = await authorNames(db, docs.map((doc) => doc.data().actorUid));
    const postIds = [...new Set(docs.map((doc) => doc.data().postId))];
    const myPosts = new Map(await Promise.all(postIds.map(async (id) => [id, await findPost(uid, id)])));

    const items = await Promise.all(
      docs.map(async (doc) => {
        const { postId, actorUid, createdAt } = doc.data();
        const post = myPosts.get(postId);
        if (!post) {
          await savedFor(uid).doc(doc.id).delete(); // the post is gone
          return null;
        }
        if (blocks && (await blocks.isBlocked(uid, actorUid))) return null;
        return { id: doc.id, type: 'comment', actorName: names.get(actorUid), post: brief(post), createdAt: toDate(createdAt) };
      }),
    );
    return items.filter(Boolean);
  }

  async function postItems(uid, { city, neighbourhood, settings }) {
    const choices = mergeSettings(settings).notifications;
    if (!city || !neighbourhood || !Object.values(SWITCH_FOR).some((name) => choices[name])) return [];
    const nearby = await posts.listNearby(uid, { city, neighbourhood, days: POST_DAYS });
    return nearby
      .filter((post) => !post.isMine && choices[SWITCH_FOR[post.category] ?? 'nearbyPosts'])
      .slice(0, MAX_POSTS)
      .map((post) => ({ id: `post-${post.id}`, type: 'post', post: brief(post), createdAt: new Date(post.createdAt) }));
  }

  async function findPost(uid, id) {
    try {
      return await posts.get(uid, id);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null;
      throw error;
    }
  }

  return { list, markSeen, commentAdded, commentRemoved, removeAllFor };
}

const brief = ({ id, title, category, neighbourhood, sensitive }) => ({ id, title, category, neighbourhood, sensitive });

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
