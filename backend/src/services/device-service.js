/**
 * The phones an account signed in on ("Recent sign-ins" on the Two-factor page).
 * One document per account and phone: signInDevices/{uid}_{deviceId}
 *   = { uid, deviceId, deviceName, firstSeenAt, lastSignInAt }
 * The app makes a random deviceId once per installation (src/services/device-service.ts).
 * It is not the phone's serial number and says nothing about where the phone is.
 */
import { mergeSettings } from '../settings.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Keeps a device sent by the app only if it looks right; otherwise null (sign-in still works). */
export function cleanDevice(device) {
  if (!device || typeof device !== 'object') return null;
  const id = typeof device.id === 'string' ? device.id : '';
  // eslint-disable-next-line no-control-regex
  const name = typeof device.name === 'string' ? device.name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60) : '';
  if (!ID_PATTERN.test(id)) return null;
  return { id, name: name || 'Unknown device' };
}

/**
 * @param deps.sendSignInAlert ({ to, name, deviceName, at }) => Promise, from services/email-service.js
 */
export function createDeviceService({ db, sendSignInAlert, now = () => new Date() }) {
  const devices = db.collection('signInDevices');
  const users = db.collection('users');

  /**
   * Remembers this sign-in. On a phone the account never used before, emails a warning
   * (unless it's the account's very first phone, or the person turned sign-in alerts off).
   */
  async function recordSignIn({ uid, email, name, device }) {
    if (!device) return;
    const ref = devices.doc(`${uid}_${device.id}`);
    const existing = await ref.get();
    const at = now();
    await ref.set({
      uid,
      deviceId: device.id,
      deviceName: device.name,
      firstSeenAt: existing.data()?.firstSeenAt ?? at,
      lastSignInAt: at,
    });
    if (existing.exists) return;

    const known = await devices.where('uid', '==', uid).limit(50).get();
    const settings = mergeSettings((await users.doc(uid).get()).data()?.settings);
    if (known.size > 1 && settings.signInAlerts) {
      // An email problem must not block the sign-in itself.
      await sendSignInAlert({ to: email, name, deviceName: device.name, at }).catch((error) =>
        console.error('[EMAIL_FAILED] sign-in alert', error.message),
      );
    }
  }

  /** Most recent first: [{ deviceId, deviceName, lastSignInAt }] */
  async function list(uid, max = 10) {
    const snapshot = await devices.where('uid', '==', uid).limit(50).get();
    return snapshot.docs
      .map((doc) => {
        const { deviceId, deviceName, lastSignInAt } = doc.data();
        return { deviceId, deviceName, lastSignInAt: toIso(lastSignInAt) };
      })
      .sort((a, b) => (a.lastSignInAt < b.lastSignInAt ? 1 : -1))
      .slice(0, max);
  }

  async function removeAllFor(uid) {
    const snapshot = await devices.where('uid', '==', uid).limit(500).get();
    await Promise.all(snapshot.docs.map((doc) => devices.doc(doc.id).delete()));
  }

  return { recordSignIn, list, removeAllFor };
}

function toIso(value) {
  if (!value) return null;
  return value.toDate ? value.toDate().toISOString() : new Date(value).toISOString();
}
