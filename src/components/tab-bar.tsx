import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, Type } from '@/constants/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icon for a tab: filled when the tab is open, outlined otherwise. */
export function tabIcon(active: IconName, inactive: IconName) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Ionicons name={focused ? active : inactive} size={22} color={color as string} />;
  }
  return TabIcon;
}

/** The SafeVoice tab bar look, shared by the user tabs and the admin tabs. */
export function useTabBarOptions() {
  // Room for the labels, plus the phone's bottom safe area (e.g. the iPhone home bar).
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return {
    headerShown: false,
    tabBarActiveTintColor: Brand.primary,
    tabBarInactiveTintColor: Brand.textMuted,
    tabBarLabelStyle: { fontFamily: Type.labelSm.fontFamily, fontSize: 12 },
    tabBarStyle: {
      backgroundColor: Brand.white,
      borderTopColor: Brand.border,
      height: 58 + bottomPadding,
      paddingTop: 6,
      paddingBottom: bottomPadding,
    },
  };
}
