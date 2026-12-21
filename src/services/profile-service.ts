/**
 * Reads the signed-in user's own profile (users/{uid}) from Firestore.
 * The Firestore rules (firestore.rules) only allow reading your own profile (admins: all).
 */
import { doc, getDoc } from 'firebase/firestore';

import { db } from '@/lib/firebase';

export type Profile = {
  fullName: string;
  email: string;
  city: string;
  neighbourhood: string;
  role: 'user' | 'admin';
};

export async function getMyProfile(uid: string): Promise<Profile | null> {
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? (snapshot.data() as Profile) : null;
}
