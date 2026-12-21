import { Stack } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Everything a signed-in user (role "user") can open:
 * the tabs (Home, Chat, Profile) and the pages opened from them (Edit profile, Help...).
 */
export default function UserLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
