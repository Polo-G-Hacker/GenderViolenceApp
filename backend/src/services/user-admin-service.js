/**
 * Members' accounts, for the admin "Users" tab.
 * Only accounts with the role "user" are listed: admins are not managed here.
 */
const MAX_USERS = 500;

export function createUserAdminService({ db }) {
  const users = db.collection('users');

  /** Every member, newest first. */
  async function list() {
    const snapshot = await users.where('role', '==', 'user').limit(MAX_USERS).get();
    return snapshot.docs
      .map((doc) => toMember(doc.id, doc.data()))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  }

  return { list };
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