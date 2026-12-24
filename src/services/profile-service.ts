/**
 * The signed-in user's own account, through the backend (/me routes, see backend/src/routes/me-routes.js).
 * Writes go through the backend because the Firestore rules don't let the app write profiles.
 */
import { getJson, patchJson, postJson } from '@/services/api-client';

/** Privacy and notification choices. Same shape as DEFAULT_SETTINGS in backend/src/settings.js. */
export type Settings = {
  whoCanMessage: 'everyone' | 'nobody';
  showAreaOnProfile: boolean;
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

export function updateMyProfile(changes: ProfileChanges): Promise<Profile> {
  return patchJson<Profile>('/me', changes, { auth: true });
}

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
