/**
 * The signed-in user's own account, through the backend (/me routes, see backend/src/routes/me-routes.js).
 * Writes go through the backend because the Firestore rules don't let the app write profiles.
 */
import { signInWithCustomToken } from 'firebase/auth';

import { auth } from '@/lib/firebase';
import { getJson, patchJson, postJson } from '@/services/api-client';

/** Privacy and notification choices. Same shape as DEFAULT_SETTINGS in backend/src/settings.js. */
export type Settings = {
  whoCanMessage: 'everyone' | 'nobody';
  showAreaOnProfile: boolean;
  /** Email me when my account signs in on a new phone. */
  signInAlerts: boolean;
  /** Only admins can change these. */
  adminNotifications: {
    newReports: boolean;
    repeatedReports: boolean;
    kidnappingAlerts: boolean;
    teamActions: boolean;
    monthlyReport: boolean;
    deliveryMethod: 'push_and_email' | 'push' | 'email';
    dailySummary: boolean;
  };
  notifications: {
    areaAlerts: boolean;
    nearbyPosts: boolean;
    safetyTips: boolean;
    comments: boolean;
    replies: boolean;
    reportUpdates: boolean;
    messages: boolean;
    messagePreview: boolean;
    quietHours: { enabled: boolean; from: string; to: string };
  };
};

/** Only the settings that change, e.g. { notifications: { safetyTips: true } }. */
export type SettingsChange = {
  whoCanMessage?: Settings['whoCanMessage'];
  showAreaOnProfile?: boolean;
  signInAlerts?: boolean;
  adminNotifications?: Partial<Settings['adminNotifications']>;
  notifications?: Partial<Omit<Settings['notifications'], 'quietHours'>> & {
    quietHours?: Partial<Settings['notifications']['quietHours']>;
  };
};

export type Profile = {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  neighbourhood: string;
  role: 'user' | 'admin';
  /** ISO date, e.g. "2026-12-21T05:10:00.000Z" */
  createdAt?: string;
  settings: Settings;
};

export type ProfileChanges = Partial<Pick<Profile, 'fullName' | 'phone' | 'city' | 'neighbourhood'>>;

export function getMyProfile(): Promise<Profile> {
  return getJson<Profile>('/me', { auth: true });
}

export async function updateMyProfile(changes: ProfileChanges): Promise<Profile> {
  const profile = await patchJson<Profile>('/me', changes, { auth: true });
  changedAt = Date.now();
  return profile;
}

let changedAt = 0;

/** When the profile was last edited on this phone: Home loads the area again if it is older than that. */
export const profileChangedAt = () => changedAt;

/** Checks the current password; on success, every session of the account ends (sign in again). */
export function changeMyPassword(currentPassword: string, newPassword: string): Promise<{ changed: true }> {
  return postJson('/me/password', { currentPassword, newPassword }, { auth: true });
}

/** Saves some settings and returns all of them. */
export function updateMySettings(change: SettingsChange): Promise<Settings> {
  return patchJson<Settings>('/me/settings', change, { auth: true });
}

/** Ends the account's sessions on every phone (this one too: sign out after). */
export function signOutEverywhere(): Promise<{ signedOut: true }> {
  return postJson('/me/sign-out-everywhere', {}, { auth: true });
}

/** Ends the account's other sessions; this phone gets a new session straight away. */
export async function signOutOtherDevices(): Promise<void> {
  const { token } = await postJson<{ token: string }>('/me/sign-out-other-devices', {}, { auth: true });
  await signInWithCustomToken(auth, token);
}

export type SignInDevice = { deviceId: string; deviceName: string; lastSignInAt: string | null };

/** "Recent sign-ins": the phones this account used, most recent first. */
export function listMyDevices(): Promise<SignInDevice[]> {
  return getJson<SignInDevice[]>('/me/devices', { auth: true });
}

/** Everything SafeVoice keeps about the user, for "Download my data". */
export function exportMyData(): Promise<Record<string, unknown>> {
  return getJson('/me/export', { auth: true });
}

/** Deletes the account for good. The password is checked first (error field "password"). */
export function deleteMyAccount(password: string): Promise<{ deleted: true }> {
  return postJson('/me/delete-account', { password }, { auth: true });
}

/** "Amina Ndi" -> "AN", "Elmine" -> "EL" */
export function initials(fullName: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** "Today, 09:12", "Yesterday, 18:40" or "20 Dec, 08:05" */
export function whenShort(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const day = dayLabel(date);
  return `${day === 'Today' || day === 'Yesterday' ? day : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
}

/** "Today", "Yesterday" or "20 December 2026" */
export function dayLabel(date: Date) {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date()) - startOf(date)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "2026-03-14T..." -> "March 2026" */
export function memberSince(createdAt?: string) {
  if (!createdAt) return '';
  return new Date(createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/** "+237699418210" -> "+237 6 99 41 82 10" (as in the Stitch design) */
export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^237/, '');
  if (digits.length !== 9) return phone;
  return `+237 ${digits[0]} ${digits.slice(1, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}

/** How many comments I wrote, for the Profile tab. */
export async function countMyComments(): Promise<number> {
  return (await getJson<{ comments: number }>('/me/activity', { auth: true })).comments;
}
