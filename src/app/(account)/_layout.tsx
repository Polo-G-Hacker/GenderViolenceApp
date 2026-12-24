import { Stack } from 'expo-router';

import { STACK_OPTIONS } from '@/constants/navigation';

/**
 * Pages for ANY signed-in person, user or admin: Edit profile, Change password, Help...
 * The root layout only lets signed-in people in. Both profile tabs open these pages.
 */
export default function AccountLayout() {
  return <Stack screenOptions={STACK_OPTIONS} />;
}
