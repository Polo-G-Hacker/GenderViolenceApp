/**
 * Posts and private chats reported by members, in the `reports` collection:
 *   reports/{postId}_{reporterUid} = { postId, reporterUid, reason, details, post: { title, text }, status, createdAt }
 * The id allows one report per person and per post. `post` is a copy made when the report was sent,
 * so the author can't hide harmful content by editing it. posts/{postId}.reportCount counts the reports.
 *   reports/chat_{reporterUid}_{reportedUid} = { reportedUid, reporterUid, reason, details,
 *       messages: [{ from: 'reporter' | 'reported', text, createdAt }], status, createdAt }
 * A chat report has a copy of the last messages and no postId. Moderators only see that copy.
 *
 * ADMIN TEAMMATE: list the reports with status 'open', then set it to 'reviewed'.
 * Never show reporterUid to the person who was reported.
 */
import { HttpError } from '../errors.js';
import { validateNewReport } from '../validation.js';

const ALREADY_EXISTS = 6; // Firestore's error code when create() finds a document with the same id

/**
 * @param deps.posts     the posts service: you can only report a post you can see
 * @param deps.increment (n) => a Firestore "add n to this number" value (FieldValue.increment)
 */
export function createReportsService({ db, posts, increment, now = () => new Date() }) {
  const reports = db.collection('reports');

  async function add(uid, postId, body) {
    const { reason, details } = validateNewReport(body);
    const post = await posts.get(uid, postId);
    if (post.isMine) throw new HttpError(400, 'OWN_POST', "You can't report your own post. You can delete it instead.");

    await save(`${postId}_${uid}`, 'post', {
      postId,
      reporterUid: uid,
      reason,
      details,
      post: { title: post.title, text: post.text },
    });
    await db.collection('posts').doc(postId).update({ reportCount: increment(1) });
    return { reported: true };
  }

  /** Called by the conversations service, which checks that this user is in the chat. */
  async function addForChat(uid, { reportedUid, messages }, body) {
    const { reason, details } = validateNewReport(body);
    await save(`chat_${uid}_${reportedUid}`, 'chat', { reportedUid, reporterUid: uid, reason, details, messages });
    return { reported: true };
  }

  async function save(id, what, report) {
    try {
      await reports.doc(id).create({ ...report, status: 'open', createdAt: now() });
    } catch (error) {
      if (error.code !== ALREADY_EXISTS) throw error;
      throw new HttpError(409, 'ALREADY_REPORTED', `You already reported this ${what}. Moderators will review it.`);
    }
  }

  /** This user's reports, for "Download my data". */
  async function exportFor(uid) {
    const { docs } = await reports.where('reporterUid', '==', uid).limit(5000).get();
    return docs
      .map((doc) => doc.data())
      .map(({ postId, reason, details, createdAt }) => ({
        about: postId ? 'post' : 'private chat',
        postId,
        reason,
        details,
        createdAt: (createdAt.toDate ? createdAt.toDate() : new Date(createdAt)).toISOString(),
      }));
  }

  /** When an account is deleted: moderators keep its reports, without knowing who sent them. */
  async function anonymiseFor(uid) {
    for (;;) {
      const { docs } = await reports.where('reporterUid', '==', uid).limit(200).get();
      if (docs.length === 0) return;
      await Promise.all(
        docs.map(async (doc) => {
          await reports.add({ ...doc.data(), reporterUid: null, details: '' }); // a new id: the old one holds the uid
          await reports.doc(doc.id).delete();
        }),
      );
    }
  }

  return { add, addForChat, exportFor, anonymiseFor };
}
