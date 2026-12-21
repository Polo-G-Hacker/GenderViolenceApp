import { Tabs } from 'expo-router';

import { tabIcon, useTabBarOptions } from '@/components/tab-bar';

/** The admin tab bar from the Stitch "Admin Profile" design: Home, Users, Posts, Profile, Logs. */
export default function AdminTabsLayout() {
  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="dashboard" options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen
        name="manage-users"
        options={{ title: 'Users', tabBarIcon: tabIcon('people', 'people-outline') }}
      />
      <Tabs.Screen
        name="manage-posts"
        options={{ title: 'Posts', tabBarIcon: tabIcon('newspaper', 'newspaper-outline') }}
      />
      <Tabs.Screen
        name="admin-profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }}
      />
      <Tabs.Screen name="audit-logs" options={{ title: 'Logs', tabBarIcon: tabIcon('time', 'time-outline') }} />
    </Tabs>
  );
}
