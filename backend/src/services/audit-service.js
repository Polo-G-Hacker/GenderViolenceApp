/**
 * The audit log: what admins did, in the `auditLogs` collection (read by every admin).
 *
 * TEAMMATES: every admin action must call record(), for example after removing a post:
 *   await audit.record({
 *     actorUid: req.user.uid,          // the admin who did it
 *     action: 'post.removed',          // see ACTIONS below
 *     targetId: postId,
 *     summary: 'Removed post #4471 (Akwa, Douala)',   // what "My recent actions" shows
 *   });
 */

/** Actions the app knows how to count and show. Add new ones here. */
export const ACTIONS = {
  'post.removed': 'posts',
  'post.kept': 'posts',
  'post.restored': 'posts',
  'user.deactivated': 'users',
  'user.reactivated': 'users',
  'role.changed': 'users',
  'report.generated': 'reports',
};

export function categoryOf(action) {
  return ACTIONS[action] ?? 'other';
}

/** "2026-12" in Cameroon time, to count this month's actions. */
function monthKey(date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala', year: 'numeric', month: '2-digit' })
    .formatToParts(date);
  return `${parts.find((p) => p.type === 'year').value}-${parts.find((p) => p.type === 'month').value}`;
}

export function createAuditService({ db, now = () => new Date() }) {
  const logs = db.collection('auditLogs');
  const users = db.collection('users');

  async function record({ actorUid, action, targetId = null, summary, details = {} }) {
    const actor = await users.doc(actorUid).get();
    await logs.add({ actorUid, actorName: actor.data()?.fullName ?? 'Administrator', action, targetId, summary, details, at: now() });
  }

  /** "My recent actions": this admin's latest actions and this month's counts. */
  async function listForActor(uid) {
    const snapshot = await logs.where('actorUid', '==', uid).limit(500).get();
    const actions = snapshot.docs
      .map((doc) => {
        const { action, summary, at } = doc.data();
        return { id: doc.id, action, category: categoryOf(action), summary: summary ?? action, at: toDate(at) };
      })
      .sort((a, b) => b.at - a.at);

    const thisMonth = monthKey(now());
    const inMonth = actions.filter((entry) => monthKey(entry.at) === thisMonth);
    const count = (...names) => inMonth.filter((entry) => names.includes(entry.action)).length;

    return {
      stats: {
        postsReviewed: count('post.removed', 'post.kept', 'post.restored'),
        usersDeactivated: count('user.deactivated'),
        reportsGenerated: count('report.generated'),
      },
      actions: actions.slice(0, 100).map((entry) => ({ ...entry, at: entry.at.toISOString() })),
    };
  }

  /** Shared, read-only audit trail for administrators. */
  async function listAll() {
    const snapshot = await logs.limit(500).get();
    return snapshot.docs
      .map((doc) => {
        const { actorUid, actorName, action, summary, at, targetId } = doc.data();
        return { id: doc.id, actorUid, actorName: actorName ?? 'Administrator', action, category: categoryOf(action), summary: summary ?? action,
          targetId: targetId ?? null, at: toDate(at) };
      })
      .sort((a, b) => b.at - a.at)
      .map((entry) => ({ ...entry, at: entry.at.toISOString() }));
  }

  return { record, listForActor, listAll };
}

function toDate(value) {
  if (!value) return new Date(0);
  return value.toDate ? value.toDate() : new Date(value);
}
