/**
 * `getReactNativePersistence` exists in Firebase's React Native build, but TypeScript
 * reads the web types by default. This tells TypeScript it exists.
 */
import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: unknown): Persistence;
}
