import { DashboardPlaceholder } from '@/components/dashboard-placeholder';

/** TEMPORARY admin Home tab. The admin teammate replaces it with the monthly report. */
export default function AdminDashboardScreen() {
  return (
    <DashboardPlaceholder
      badge="Administrator"
      intro="You're signed in as an administrator. The monthly report will appear here."
      showSignOut={false}
      items={[
        { icon: 'bar-chart-outline', title: 'Monthly report', description: 'Posts and incidents for the month' },
        { icon: 'alert-circle-outline', title: 'Reported posts', description: 'Posts waiting for a decision' },
        { icon: 'person-add-outline', title: 'New members', description: 'Accounts created this month' },
      ]}
    />
  );
}
