import { DashboardPlaceholder } from '@/components/dashboard-placeholder';

/** TEMPORARY user home. The posts teammate replaces this with the real feed. */
export default function UserHomeScreen() {
  return (
    <DashboardPlaceholder
      badge="Community member"
      intro="You're signed in. Your community feed will appear here."
      items={[
        { icon: 'newspaper-outline', title: 'Home feed', description: 'Alerts and posts near you, newest first' },
        { icon: 'create-outline', title: 'Report an incident', description: 'Share what happened, with photos or videos' },
        { icon: 'chatbubbles-outline', title: 'Private chat', description: 'Talk privately with other members' },
        { icon: 'person-circle-outline', title: 'Profile', description: 'Your details and area' },
      ]}
    />
  );
}
