/**
 * Locks an account for a while after repeated wrong passwords (SRS section 5.2.6), so a stolen email
 * address can't be used to guess the password. One document per account: signInGuards/{uid}
 *   = { failures, lockedUntil }   (backend only, closed by the Firestore rules)
 * Each lock is written to the audit log, so administrators can see attacks on accounts.
 */
import { HttpError } from '../errors.js';

export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

/**
 * @param deps.audit the audit log (services/audit-service.js). Optional.
 */
export function createSignInGuard({ db, audit, now = () => Date.now() }) {
  const guards = db.collection('signInGuards');

  /** Throws ACCOUNT_LOCKED while the account is locked. */
  async function check(uid) {
    const guard = (await guards.doc(uid).get()).data();
    if (guard?.lockedUntil && guard.lockedUntil > now()) {
      const minutes = Math.ceil((guard.lockedUntil - now()) / 60_000);
      throw new HttpError(429, 'ACCOUNT_LOCKED',
        `Too many wrong passwords. For your safety, this account is locked. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        { retryAfterSeconds: Math.ceil((guard.lockedUntil - now()) / 1000) });
    }
  }

  /** A wrong password: counts it, and locks the account at the 5th. */
  async function failure(uid, email) {
    const ref = guards.doc(uid);
    const guard = (await ref.get()).data();
    const failures = (guard?.lockedUntil && guard.lockedUntil <= now() ? 0 : guard?.failures ?? 0) + 1;
    if (failures < MAX_FAILURES) {
      await ref.set({ failures, lockedUntil: null });
      return;
    }
    await ref.set({ failures: 0, lockedUntil: now() + LOCK_MINUTES * 60_000 });
    await audit?.record({
      actorUid: null,
      action: 'account.locked',
      targetId: uid,
      summary: `Locked ${email} for ${LOCK_MINUTES} minutes after ${MAX_FAILURES} wrong passwords`,
    });
  }

  /** The right password: the counter starts again from zero. */
  async function success(uid) {
    await guards.doc(uid).delete();
  }

  return { check, failure, success };
}
