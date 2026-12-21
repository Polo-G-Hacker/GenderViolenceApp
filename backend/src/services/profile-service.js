/**
 * The signed-in user's own profile (users/{uid}): read it and update the parts
 * a user may change themselves. Email and role can't be changed here.
 */
import { HttpError } from '../errors.js';
import { validateProfileUpdate } from '../validation.js';

const PUBLIC_FIELDS = ['fullName', 'email', 'phone', 'city', 'neighbourhood', 'role', 'createdAt'];

export function createProfileService({ auth, db, now = () => new Date() }) {
  const users = db.collection('users');

  async function getProfile(uid) {
    const snapshot = await users.doc(uid).get();
    if (!snapshot.exists) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'We could not find your profile.');
    return pick(snapshot.data());
  }

  async function updateProfile(uid, body) {
    const changes = validateProfileUpdate(body);

    if (changes.phone) {
      const samePhone = await users.where('phone', '==', changes.phone).limit(1).get();
      if (samePhone.docs.some((doc) => doc.id !== uid)) {
        throw new HttpError(409, 'PHONE_IN_USE', 'This phone number already has an account.', {
          fields: { phone: 'This phone number already has an account.' },
        });
      }
    }

    await users.doc(uid).update({ ...changes, updatedAt: now() });
    if (changes.fullName) await auth.updateUser(uid, { displayName: changes.fullName });
    return getProfile(uid);
  }

  return { getProfile, updateProfile };
}

function pick(data) {
  const out = {};
  for (const key of PUBLIC_FIELDS) if (data[key] !== undefined) out[key] = data[key];
  if (out.createdAt?.toDate) out.createdAt = out.createdAt.toDate().toISOString();
  else if (out.createdAt instanceof Date) out.createdAt = out.createdAt.toISOString();
  return out;
}
