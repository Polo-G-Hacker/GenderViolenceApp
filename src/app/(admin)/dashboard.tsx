import { DashboardPlaceholder } from '@/components/dashboard-placeholder';

/** TEMPORARY admin home. Only accounts with the "admin" role can open it. */
export default function AdminDashboardScreen() {
  return (
    <DashboardPlaceholder
      badge="Administrator"
      intro="You're signed in as an administrator. Your tools will appear here."
      items={[
        { icon: 'bar-chart-outline', title: 'Monthly report', description: 'Posts and incidents for the month' },
        { icon: 'people-outline', title: 'Manage users', description: 'View, activate or deactivate accounts' },
        { icon: 'flag-outline', title: 'Manage posts', description: 'Reported and removed posts' },
        { icon: 'document-text-outline', title: 'Audit logs', description: "Every admin's actions" },
      ]}
    />
  );
}
