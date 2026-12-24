import { Stack } from 'expo-router';

import { STACK_OPTIONS } from '@/constants/navigation';

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Everything only an ADMIN can open: the admin tabs and admin-only pages.
 * File names start differently from the user ones (dashboard, manage-users, admin-profile...)
 * because two files can't share an address: groups in (parentheses) don't count in it.
 */
export default function AdminLayout() {
  return <Stack screenOptions={STACK_OPTIONS} />;
}
