import { Stack } from 'expo-router';
import { View } from 'react-native';

import { STACK_OPTIONS } from '@/constants/navigation';
import { useIdleSignOut } from '@/hooks/use-idle-sign-out';

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Everything only an ADMIN can open: the admin tabs and admin-only pages.
 * File names start differently from the user ones (dashboard, manage-users, admin-profile...)
 * because two files can't share an address: groups in (parentheses) don't count in it.
 * An admin who doesn't touch the screen for 15 minutes is signed out (hooks/use-idle-sign-out.ts).
 */
export default function AdminLayout() {
  const touched = useIdleSignOut();
  return (
    // "Capture" sees every touch first; returning false lets the touch reach the buttons as usual.
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => {
        touched();
        return false;
      }}>
      <Stack screenOptions={STACK_OPTIONS} />
    </View>
  );
}
