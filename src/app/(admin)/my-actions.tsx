import { ComingSoon } from '@/components/coming-soon';

export default function MyActionsScreen() {
  return (
    <ComingSoon
      title="My recent actions"
      icon="time-outline"
      description="The actions you took as an administrator, taken from the audit logs."
    />
  );
}
