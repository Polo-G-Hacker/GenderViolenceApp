import { Tabs } from 'expo-router';

import { tabIcon, useTabBarOptions } from '@/components/tab-bar';

/** The user tab bar from the Stitch "Profile" design: Home, Chat, Profile. */
export default function UserTabsLayout() {
  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen
        name="chat"
        options={{ title: 'Chat', tabBarIcon: tabIcon('chatbubble', 'chatbubble-outline') }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  );
}
