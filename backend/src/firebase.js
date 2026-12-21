/**
 * Connects to Firebase with the service account key (admin access).
 * Exposes `auth` (Firebase Authentication) and `db` (Cloud Firestore).
 */
import { readFileSync } from 'node:fs';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { config } from './config.js';

function loadServiceAccount(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(
      `Could not read the Firebase key at "${path}". Check FIREBASE_SERVICE_ACCOUNT_PATH in backend/.env.\n${error.message}`,
    );
  }
}

const app =
  getApps()[0] ?? initializeApp({ credential: cert(loadServiceAccount(config.firebase.serviceAccountPath)) });

export const auth = getAuth(app);
export const db = getFirestore(app);
