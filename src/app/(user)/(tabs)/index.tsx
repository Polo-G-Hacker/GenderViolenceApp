import { DashboardPlaceholder } from '@/components/dashboard-placeholder';

/** TEMPORARY Home tab. The posts teammate replaces this with the real feed. */
export default function HomeTab() {
  return (
    <DashboardPlaceholder
      badge="Community member"
      intro="You're signed in. Your community feed will appear here."
      showSignOut={false}
      items={[
        { icon: 'newspaper-outline', title: 'Home feed', description: 'Alerts and posts near you, newest first' },
        { icon: 'create-outline', title: 'Report an incident', description: 'Share what happened, with photos or videos' },
        { icon: 'chatbox-ellipses-outline', title: 'Comments', description: 'Support and reply to members' },
      ]}
    />
  );
}
