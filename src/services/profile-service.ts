/**
 * The signed-in user's own profile, through the backend (GET/PATCH /me).
 * Writes go through the backend because the Firestore rules don't let the app write profiles.
 */
import { getJson, patchJson } from '@/services/api-client';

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
