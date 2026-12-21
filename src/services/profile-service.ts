/**
 * The signed-in user's own profile, through the backend (GET/PATCH /me).
 * Writes go through the backend because the Firestore rules don't let the app write profiles.
 */
import { getJson, patchJson, postJson } from '@/services/api-client';

export type Profile = {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  neighbourhood: string;
  role: 'user' | 'admin';
  /** ISO date, e.g. "2026-12-21T05:10:00.000Z" */
  createdAt?: string;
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
