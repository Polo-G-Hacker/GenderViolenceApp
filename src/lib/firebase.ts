/**
 * The app's connection to Firebase (sign-in session + Firestore reads).
 * The session is saved on the phone (AsyncStorage), so users stay signed in.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { firebaseConfig } from '@/constants/firebase-config';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createAuth(): Auth {
  if (Platform.OS === 'web') return getAuth(app);
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app); // already initialised (happens after a fast refresh)
  }
}

export const auth = createAuth();
export const db = getFirestore(app);
