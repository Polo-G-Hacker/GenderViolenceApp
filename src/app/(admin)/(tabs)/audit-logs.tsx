import { ComingSoon } from '@/components/coming-soon';

/** TEMPORARY admin Logs tab. The admin teammate replaces this file (data: Firestore auditLogs). */
export default function AuditLogsTab() {
  return (
    <ComingSoon
      title="Audit logs"
      icon="time-outline"
      showBack={false}
      description="Every administrator action, such as role changes and account deactivations, with who did it and when."
    />
  );
}
