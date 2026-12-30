/**
 * Tells TypeScript that importing a .css file is allowed (theme.ts imports global.css).
 * Expo already says this in expo-env.d.ts, but that file only appears after `npx expo start`,
 * so without this one `npx tsc` fails on a fresh clone.
 */
declare module '*.css';
