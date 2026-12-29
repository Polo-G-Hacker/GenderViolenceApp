/**
 * Private chat between two members, started from a post.
 *   conversations/{uidA}_{uidB} (uids sorted: one conversation per pair) =
 *     { members: [uidA, uidB], postId, messageCount, unread: { [uid]: number },
 *       lastMessage: { text, senderUid, createdAt } | null, createdAt }
 *   conversations/{id}/messages/{id} = { senderUid, text, createdAt }
 * `postId` is the post the chat was last started from.
 *
 * Only the two members can open a conversation. Messages are NOT end-to-end encrypted: whoever manages
 * the database could read them, so the app must not call them "encrypted".
 */
import { HttpError } from '../errors.js';
import { mergeSettings } from '../settings.js';
import { validateNewMessage } from '../validation.js';
import { shortName } from './block-service.js';

const PAGE_SIZE = 30;
const MAX_CONVERSATIONS = 500;
/** Messages copied into a report, so that moderators never have to open the conversation itself. */
const REPORTED_MESSAGES = 20;
const PREVIEW_LENGTH = 100;
const ALREADY_EXISTS = 6; // Firestore's error code when create() finds a document with the same id

/**
 * @param deps.posts     the posts service: a chat starts from a post you can see
 * @param deps.blocks    the block service: people who blocked each other can't chat, and no longer see the chat
 * @param deps.reports   the reports service, for "Report" in a conversation
 * @param deps.increment (n) => a Firestore "add n to this number" value (FieldValue.increment)
 */
export function createConversationsService({ db, posts, blocks, reports, increment, now = () => new Date() }) {
  const conversations = db.collection('conversations');
  const users = db.collection('users');
  const messagesOf = (id) => conversations.doc(id).collection('messages');
  const mine = (uid) => conversations.where('members', 'array-contains', uid).limit(MAX_CONVERSATIONS).get();

  /** "Chat privately" on a post. The author sees nothing until the first message. */
  async function start(uid, body) {
    const postId = typeof body.postId === 'string' ? body.postId.trim() : '';
    if (!postId || postId.includes('/')) throw new HttpError(400, 'VALIDATION', 'Choose a post to chat about.');
    const post = await posts.get(uid, postId); // 404 if it is gone, or if we blocked each other
    if (post.isMine) throw new HttpError(400, 'OWN_POST', "You can't start a chat with yourself.");

    const members = [uid, post.author.uid].sort();
    const id = members.join('_');
    const existing = await conversations.doc(id).get();
    if (!existing.exists || existing.data().messageCount === 0) await checkAcceptsChats(post.author.uid);

    if (existing.exists) {
      await conversations.doc(id).update({ postId });
      return { id };
    }
    try {
      await conversations.doc(id).create({
        members,
        postId,
        messageCount: 0,
        unread: { [members[0]]: 0, [members[1]]: 0 },
        lastMessage: null,
        createdAt: now(),
      });
    } catch (error) {
      if (error.code !== ALREADY_EXISTS) throw error; // both started at the same moment
    }
    return { id };
  }

  /** The Chat tab, most recent first. */
  async function list(uid) {
    const { docs } = await mine(uid);
    const found = await Promise.all(
      docs.map(async (doc) => {
        const { members, messageCount, lastMessage, unread } = doc.data();
        const otherUid = other(members, uid);
        if (messageCount === 0 || !lastMessage || (await blocks.isBlocked(uid, otherUid))) return null;
        return {
          id: doc.id,
          other: await person(otherUid),
          lastMessage: {
            text: lastMessage.text,
            isMine: lastMessage.senderUid === uid,
            createdAt: toDate(lastMessage.createdAt).toISOString(),
          },
          unreadCount: unread[uid] ?? 0,
        };
      }),
    );
    return found.filter(Boolean).sort((a, b) => (a.lastMessage.createdAt < b.lastMessage.createdAt ? 1 : -1));
  }

  /** The number on the Chat tab. */
  async function countUnread(uid) {
    const { docs } = await mine(uid);
    const counts = await Promise.all(
      docs.map(async (doc) => {
        const { members, unread } = doc.data();
        const count = unread[uid] ?? 0;
        return count > 0 && !(await blocks.isBlocked(uid, other(members, uid))) ? count : 0;
      }),
    );
    return { unreadCount: counts.reduce((sum, count) => sum + count, 0) };
  }

  /**
   * An open conversation, asked again every few seconds. `known` is the messageCount the app already has:
   * if nothing was sent since, the answer is { unchanged: true } and costs a single read.
   */
  async function get(uid, id, query) {
    const conversation = await findMine(uid, id);
    if (query.known !== undefined && String(conversation.messageCount) === String(query.known)) return { unchanged: true };

    const otherUid = other(conversation.members, uid);
    await checkNotBlocked(uid, otherUid);
    const [otherPerson, post, page] = await Promise.all([
      person(otherUid),
      findPost(uid, conversation.postId),
      readPage(uid, id),
    ]);
    return {
      id,
      other: otherPerson,
      post,
      messageCount: conversation.messageCount,
      unreadCount: conversation.unread[uid] ?? 0,
      ...page,
    };
  }

  /** Earlier messages, before the message `before`. */
  async function listOlder(uid, id, query) {
    const conversation = await findMine(uid, id);
    await checkNotBlocked(uid, other(conversation.members, uid));
    const before = typeof query.before === 'string' ? query.before : '';
    const cursor = before && !before.includes('/') ? await messagesOf(id).doc(before).get() : null;
    if (!cursor?.exists) throw new HttpError(400, 'BAD_CURSOR', 'Please open the conversation again.');
    return readPage(uid, id, cursor);
  }

  async function send(uid, id, body) {
    const { text } = validateNewMessage(body);
    const conversation = await findMine(uid, id);
    const otherUid = other(conversation.members, uid);
    await checkNotBlocked(uid, otherUid);
    // "Nobody" means no new conversations: the ones that already have messages go on.
    if (conversation.messageCount === 0) await checkAcceptsChats(otherUid);

    const message = { senderUid: uid, text, createdAt: now() };
    const added = await messagesOf(id).add(message);
    await conversations.doc(id).update({
      lastMessage: { text: text.slice(0, PREVIEW_LENGTH), senderUid: uid, createdAt: message.createdAt },
      messageCount: increment(1),
      [`unread.${otherUid}`]: increment(1),
    });
    return presentMessage(uid, { id: added.id, data: () => message });
  }

  async function markRead(uid, id) {
    const conversation = await findMine(uid, id);
    if (conversation.unread[uid] > 0) await conversations.doc(id).update({ [`unread.${uid}`]: 0 });
    return { read: true };
  }

  /** The last messages are copied into the report. The other person is never told. */
  async function report(uid, id, body) {
    const conversation = await findMine(uid, id);
    const reportedUid = other(conversation.members, uid);
    const { docs } = await messagesOf(id).orderBy('createdAt', 'desc').limit(REPORTED_MESSAGES).get();
    const messages = docs.reverse().map((doc) => {
      const { senderUid, text, createdAt } = doc.data();
      return { from: senderUid === uid ? 'reporter' : 'reported', text, createdAt };
    });
    return reports.addForChat(uid, { reportedUid, messages }, body);
  }

  /** The messages this user wrote, for "Download my data". */
  async function exportFor(uid) {
    const { docs } = await mine(uid);
    const all = await Promise.all(
      docs.map(async (doc) => {
        const to = (await person(other(doc.data().members, uid))).displayName;
        const sent = await messagesOf(doc.id).where('senderUid', '==', uid).limit(5000).get();
        return sent.docs.map((message) => ({
          to,
          text: message.data().text,
          createdAt: toDate(message.data().createdAt).toISOString(),
        }));
      }),
    );
    return all.flat().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  /** Deletes every conversation of this user, for both members (used when an account is deleted). */
  async function removeAllFor(uid) {
    for (;;) {
      const { docs } = await mine(uid);
      if (docs.length === 0) return;
      for (const { id } of docs) {
        for (;;) {
          const page = await messagesOf(id).orderBy('createdAt').limit(200).get();
          if (page.docs.length === 0) break;
          await Promise.all(page.docs.map((message) => messagesOf(id).doc(message.id).delete()));
        }
        await conversations.doc(id).delete(); // last: if this stops halfway, trying again still finds it
      }
    }
  }

  /** Newest first. */
  async function readPage(uid, id, before) {
    let query = messagesOf(id).orderBy('createdAt', 'desc');
    if (before) query = query.startAfter(before);
    const { docs } = await query.limit(PAGE_SIZE).get();
    return { messages: docs.map((doc) => presentMessage(uid, doc)), hasOlder: docs.length === PAGE_SIZE };
  }

  /** The same 404 for a conversation that doesn't exist and for one between other people. */
  async function findMine(uid, id) {
    const conversation = (await conversations.doc(id).get()).data();
    if (!conversation?.members.includes(uid)) throw notFound();
    return conversation;
  }

  async function checkNotBlocked(uid, otherUid) {
    if (await blocks.isBlocked(uid, otherUid)) throw notFound();
  }

  async function checkAcceptsChats(uid) {
    const profile = (await users.doc(uid).get()).data();
    if (!profile || mergeSettings(profile.settings).whoCanMessage === 'nobody') {
      throw new HttpError(403, 'CHATS_OFF', "This member doesn't accept new private chats.");
    }
  }

  async function person(uid) {
    return { uid, displayName: shortName((await users.doc(uid).get()).data()?.fullName) };
  }

  async function findPost(uid, postId) {
    try {
      const { id, title } = await posts.get(uid, postId);
      return { id, title };
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null; // deleted since
      throw error;
    }
  }

  return { start, list, countUnread, get, listOlder, send, markRead, report, exportFor, removeAllFor };
}

const other = (members, uid) => members.find((member) => member !== uid);

const notFound = () => new HttpError(404, 'CONVERSATION_NOT_FOUND', 'This conversation is no longer available.');

function presentMessage(uid, doc) {
  const { senderUid, text, createdAt } = doc.data();
  return { id: doc.id, isMine: senderUid === uid, text, createdAt: toDate(createdAt).toISOString() };
}

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
