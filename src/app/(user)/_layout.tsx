import { Stack } from 'expo-router';

import { STACK_OPTIONS } from '@/constants/navigation';

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Everything only a signed-in USER (role "user") can open:
 * the tabs (Home, Chat, Profile) and user-only pages (Privacy and security, Blocked users).
 * Pages shared with admins (Edit profile, Help...) are in src/app/(account)/.
 */
export default function UserLayout() {
  return <Stack screenOptions={STACK_OPTIONS} />;
}
