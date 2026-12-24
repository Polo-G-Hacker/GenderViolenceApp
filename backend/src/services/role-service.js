/**
 * Gives an account the "admin" or "user" role.
 * The role is a Firebase custom claim (it travels inside the user's ID token, and
 * Firestore security rules can read it) and is copied into users/{uid} for display.
 * Every change is written to auditLogs.
 */
import { HttpError } from '../errors.js';

export const ROLES = ['user', 'admin'];

export function createRoleService({ auth, db, now = () => new Date() }) {
  async function setRole({ email, role, changedBy }) {
    if (!ROLES.includes(role)) {
      throw new HttpError(400, 'INVALID_ROLE', `Role must be one of: ${ROLES.join(', ')}.`);
    }
    const user = await auth.getUserByEmail(email.trim().toLowerCase());
    const previousRole = user.customClaims?.role ?? 'user';

    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), role });
    await db.collection('users').doc(user.uid).update({ role });
    await db.collection('auditLogs').add({
      action: 'role.changed',
      targetUid: user.uid,
      targetEmail: user.email,
      previousRole,
      newRole: role,
      changedBy,
      summary: `Changed the role of ${user.email} to ${role}`,
      at: now(),
    });
    return { uid: user.uid, email: user.email, previousRole, role };
  }

  return { setRole };
}
