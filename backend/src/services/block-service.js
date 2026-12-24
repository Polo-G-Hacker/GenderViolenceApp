/**
 * Blocked users. One document per pair in the `blocks` collection:
 *   blocks/{blockerUid}_{blockedUid} = { blockerUid, blockedUid, blockedAt }
 * Chat and posts (teammates) must check isBlocked() before showing messages or profiles.
 */
import { HttpError } from '../errors.js';

/** "Paul Etoa Mballa" -> "Paul E." (enough to recognise someone, without the full name) */
export function shortName(fullName = '') {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'SafeVoice member';
  return words.length === 1 ? words[0] : `${words[0]} ${words[1][0].toUpperCase()}.`;
}

export function createBlockService({ db, now = () => new Date() }) {
  const blocks = db.collection('blocks');
  const users = db.collection('users');
  const id = (blockerUid, blockedUid) => `${blockerUid}_${blockedUid}`;

  async function list(uid) {
    const snapshot = await blocks.where('blockerUid', '==', uid).limit(500).get();
    const entries = await Promise.all(
      snapshot.docs.map(async (doc) => {
        const { blockedUid, blockedAt } = doc.data();
        const profile = await users.doc(blockedUid).get();
        return {
          uid: blockedUid,
          displayName: shortName(profile.data()?.fullName),
          blockedAt: toIso(blockedAt),
        };
      }),
    );
    return entries.sort((a, b) => (a.blockedAt < b.blockedAt ? 1 : -1));
  }

  async function block(uid, body) {
    const target = typeof body.uid === 'string' ? body.uid.trim() : '';
    if (!target) throw new HttpError(400, 'VALIDATION', 'Choose who to block.');
    if (target === uid) throw new HttpError(400, 'VALIDATION', "You can't block yourself.");
    if (!(await users.doc(target).get()).exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'We could not find this member.');
    }
    await blocks.doc(id(uid, target)).set({ blockerUid: uid, blockedUid: target, blockedAt: now() });
    return { blocked: true };
  }

  async function unblock(uid, target) {
    await blocks.doc(id(uid, target)).delete();
    return { unblocked: true };
  }

  /** True if either person blocked the other. */
  async function isBlocked(uidA, uidB) {
    const [ab, ba] = await Promise.all([blocks.doc(id(uidA, uidB)).get(), blocks.doc(id(uidB, uidA)).get()]);
    return ab.exists || ba.exists;
  }

  /** Removes every block made by or against this user (used when an account is deleted). */
  async function removeAllFor(uid) {
    const [made, received] = await Promise.all([
      blocks.where('blockerUid', '==', uid).limit(500).get(),
      blocks.where('blockedUid', '==', uid).limit(500).get(),
    ]);
    await Promise.all([...made.docs, ...received.docs].map((doc) => blocks.doc(doc.id).delete()));
  }

  return { list, block, unblock, isBlocked, removeAllFor };
}

function toIso(value) {
  if (!value) return null;
  if (value.toDate) return value.toDate().toISOString();
  return new Date(value).toISOString();
}
