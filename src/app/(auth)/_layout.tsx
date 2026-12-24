import { Stack } from 'expo-router';

import { STACK_OPTIONS } from '@/constants/navigation';

export const unstable_settings = {
  anchor: 'welcome',
};

export default function AuthLayout() {
  return <Stack screenOptions={STACK_OPTIONS} />;
}