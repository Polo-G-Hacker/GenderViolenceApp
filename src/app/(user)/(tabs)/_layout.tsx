import { Tabs } from 'expo-router';

import { tabIcon, useTabBarOptions } from '@/components/tab-bar';
import { Brand } from '@/constants/theme';
import { useLoadSavedIds } from '@/hooks/use-saved-ids';
import { useUnreadMessages } from '@/hooks/use-unread-messages';

/** The user tab bar from the Stitch "Profile" design: Home, Chat, Profile. */
export default function UserTabsLayout() {
  const unread = useUnreadMessages();
  useLoadSavedIds();

  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: tabIcon('chatbubble', 'chatbubble-outline'),
          tabBarBadge: unread === 0 ? undefined : unread > 9 ? '9+' : unread,
          tabBarBadgeStyle: { backgroundColor: Brand.primary, color: Brand.white },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  );
}
