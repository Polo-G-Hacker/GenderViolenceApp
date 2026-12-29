/**
 * The signed-in user's own profile (users/{uid}): read it and update the parts
 * a user may change themselves. Email and role can't be changed here.
 */
import { HttpError } from '../errors.js';
import { mergeSettings, validateSettingsUpdate } from '../settings.js';
import { validatePasswordChange, validateProfileUpdate } from '../validation.js';

const PUBLIC_FIELDS = ['fullName', 'email', 'phone', 'city', 'neighbourhood', 'role', 'createdAt'];

/**
 * @param deps.verifyPassword (email, password) => Promise<{ uid }>, from services/password-service.js.
 *        Needed for changePassword and deleteAccount.
 * @param deps.blocks the block service (services/block-service.js). Needed for exportData and deleteAccount.
 * @param deps.devices the device service (services/device-service.js): sign-in history.
 * @param deps.notifications the bell. Needed for deleteAccount.
 * @param deps.posts, deps.comments, deps.reports, deps.conversations, deps.savedPosts what the user shared. Needed for exportData and deleteAccount.
 * @param deps.media photos and videos. Needed for deleteAccount.
 */
export function createProfileService({
  auth,
  db,
  verifyPassword,
  blocks,
  devices,
  posts,
  comments,
  reports,
  notifications,
  conversations,
  savedPosts,
  media,
  now = () => new Date(),
}) {
  const users = db.collection('users');

  async function getProfile(uid) {
    const snapshot = await users.doc(uid).get();
    if (!snapshot.exists) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'We could not find your profile.');
    return { ...pick(snapshot.data()), settings: mergeSettings(snapshot.data().settings) };
  }

  /** Privacy and notification choices (see src/settings.js). Returns the full settings. */
  async function updateSettings(uid, body, { isAdmin = false } = {}) {
    const change = validateSettingsUpdate(body, { isAdmin });
    const snapshot = await users.doc(uid).get();
    const settings = mergeSettings(snapshot.data()?.settings, change);
    await users.doc(uid).update({ settings, updatedAt: now() });
    return settings;
  }

  /** Ends every session of the account, on every phone. */
  async function signOutEverywhere(uid) {
    await auth.revokeRefreshTokens(uid);
    return { signedOut: true };
  }

  /** Ends the account's other sessions, and gives this phone a fresh sign-in token. */
  async function signOutOtherDevices(uid) {
    await auth.revokeRefreshTokens(uid);
    return { token: await auth.createCustomToken(uid) };
  }

  /** "Recent sign-ins": the phones this account used, most recent first. */
  async function listDevices(uid) {
    return devices ? devices.list(uid) : [];
  }

  /** The numbers of the Profile tab that the app can't count from the lists it shows. */
  async function getActivity(uid) {
    return { comments: comments ? await comments.countFor(uid) : 0 };
  }

  /** Everything SafeVoice keeps about the user, in one JSON document ("Download my data"). */
  async function exportData(uid) {
    const profile = await getProfile(uid);
    const { settings, ...account } = profile;
    return {
      exportedAt: now().toISOString(),
      account,
      settings,
      blockedUsers: blocks ? await blocks.list(uid) : [],
      signInDevices: await listDevices(uid),
      posts: posts ? await posts.listMine(uid) : [],
      savedPosts: savedPosts ? await savedPosts.exportFor(uid) : [],
      comments: comments ? await comments.exportFor(uid) : [],
      reports: reports ? await reports.exportFor(uid) : [],
      messages: conversations ? await conversations.exportFor(uid) : [],
    };
  }

  /**
   * Deletes the account after checking the password: posts, comments, private chats, verification codes, blocks,
   * the profile and the sign-in account. Only an anonymous trace stays in auditLogs.
   */
  async function deleteAccount(uid, body) {
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      throw new HttpError(400, 'VALIDATION', 'Enter your password to confirm.', {
        fields: { password: 'Enter your password to confirm.' },
      });
    }
    const user = await auth.getUser(uid);
    try {
      await verifyPassword(user.email, password);
    } catch (error) {
      if (error instanceof HttpError && error.code === 'INVALID_CREDENTIALS') {
        throw new HttpError(400, 'VALIDATION', 'Your password is not correct.', {
          fields: { password: 'Your password is not correct.' },
        });
      }
      throw error;
    }

    if (posts) await posts.removeAllFor(uid);
    if (media) await media.removeAllFor(uid);
    if (comments) await comments.removeAllFor(uid);
    if (reports) await reports.anonymiseFor(uid);
    if (conversations) await conversations.removeAllFor(uid);
    if (notifications) await notifications.removeAllFor(uid);
    if (savedPosts) await savedPosts.removeAllFor(uid);
    await db.collection('otpCodes').doc(uid).delete();
    if (blocks) await blocks.removeAllFor(uid);
    if (devices) await devices.removeAllFor(uid);
    await users.doc(uid).delete();
    await auth.deleteUser(uid);
    await db.collection('auditLogs').add({ action: 'account.deleted', targetUid: uid, changedBy: 'the user', at: now() });
    return { deleted: true };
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

  /**
   * Checks the current password, sets the new one, then ends every session of this account
   * (on all phones), so anyone who knew the old password is signed out.
   */
  async function changePassword(uid, body) {
    const { currentPassword, newPassword } = validatePasswordChange(body);
    const user = await auth.getUser(uid);

    try {
      await verifyPassword(user.email, currentPassword);
    } catch (error) {
      if (error instanceof HttpError && error.code === 'INVALID_CREDENTIALS') {
        throw new HttpError(400, 'VALIDATION', 'Your current password is not correct.', {
          fields: { currentPassword: 'Your current password is not correct.' },
        });
      }
      throw error;
    }

    await auth.updateUser(uid, { password: newPassword });
    await auth.revokeRefreshTokens(uid);
    await users.doc(uid).update({ passwordChangedAt: now() });
    return { changed: true };
  }

  return {
    getProfile,
    updateProfile,
    changePassword,
    updateSettings,
    signOutEverywhere,
    signOutOtherDevices,
    listDevices,
    getActivity,
    exportData,
    deleteAccount,
  };
}

function pick(data) {
  const out = {};
  for (const key of PUBLIC_FIELDS) if (data[key] !== undefined) out[key] = data[key];
  if (out.createdAt?.toDate) out.createdAt = out.createdAt.toDate().toISOString();
  else if (out.createdAt instanceof Date) out.createdAt = out.createdAt.toISOString();
  return out;
}
