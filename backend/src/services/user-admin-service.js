/**
 * Members' accounts, for the admin "Users" tab.
 * Only accounts with the role "user" are listed or changed: admins are not managed here.
 */
import { HttpError } from '../errors.js';
import { createHomeService } from './home-service.js';

const MAX_USERS = 500;

export function createUserAdminService({ db, auth, audit }) {
  const users = db.collection('users');
    const home = createHomeService({ db }); // the numbers of the Home tab

  /** Every member, newest first. */
  async function list() {
    const snapshot = await users.where('role', '==', 'user').limit(MAX_USERS).get();
    return snapshot.docs
      .map((doc) => toMember(doc.id, doc.data()))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  }

  /** Deactivates or reactivates one member, and writes it in the admin log. */
  async function setStatus({ actorUid, uid, status }) {
    if (status !== 'active' && status !== 'deactivated') {
      throw new HttpError(400, 'INVALID_STATUS', 'Status must be active or deactivated.');
    }
    const snapshot = await users.doc(uid).get();
    if (!snapshot.exists) throw new HttpError(404, 'USER_NOT_FOUND', 'This member no longer exists.');
    const data = snapshot.data();
    if (data.role !== 'user') {
      throw new HttpError(403, 'NOT_A_MEMBER', "Admin accounts can't be deactivated here.");
    }

    const member = toMember(uid, data);
    if (member.status === status) return member; // nothing to change, so nothing to log

    const deactivating = status === 'deactivated';
    if (deactivating) await auth.revokeRefreshTokens(uid); // first: signs them out on every phone
    await users.doc(uid).update({ status });
    await audit.record({
      actorUid,
      action: deactivating ? 'user.deactivated' : 'user.reactivated',
      targetId: uid,
      summary: `${deactivating ? 'Deactivated' : 'Reactivated'} ${member.fullName} (${member.neighbourhood}, ${member.city})`,
    });
    return { ...member, status };
  }

  
    return { list, setStatus, home };
}

/** Chooses, field by field, what the admin's phone receives. */
function toMember(uid, data) {
  return {
    uid,
    fullName: data.fullName ?? '',
    phone: data.phone ?? '',
    email: data.email ?? '',
    city: data.city ?? '',
    neighbourhood: data.neighbourhood ?? '',
    status: data.status === 'deactivated' ? 'deactivated' : 'active',
    joinedAt: toDate(data.createdAt).toISOString(),
    // null = the posts feature doesn't fill these in yet, so the app hides them
    postCount: data.postCount ?? null,
    reportCount: data.reportCount ?? null,
  };
}

/** Firebase gives its own date type; tests give a normal Date. */
function toDate(value) {
  if (!value) return new Date(0);
  return value.toDate ? value.toDate() : new Date(value);
}