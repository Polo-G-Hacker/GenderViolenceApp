import { Stack } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Everything only a signed-in USER (role "user") can open:
 * the tabs (Home, Chat, Profile) and user-only pages (Privacy and anonymity, Blocked users).
 * Pages shared with admins (Edit profile, Help...) are in src/app/(account)/.
 */
export default function UserLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
