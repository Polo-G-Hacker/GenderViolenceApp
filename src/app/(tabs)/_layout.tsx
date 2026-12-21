import { Stack } from 'expo-router';

/**
 * Screens for signed-in users (role "user").
 * TEMPORARY: a simple stack. The team replaces it with SafeVoice's real tab bar
 * (Home feed, Report, Chat, Profile) from the Stitch designs.
 */
export default function UserLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
