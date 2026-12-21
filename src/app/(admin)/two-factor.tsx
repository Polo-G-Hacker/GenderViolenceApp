import { ComingSoon } from '@/components/coming-soon';

export default function TwoFactorScreen() {
  return (
    <ComingSoon
      title="Two-factor authentication"
      icon="shield-checkmark-outline"
      description="Administrators will confirm each sign-in with a code sent to their email, on top of their password."
    />
  );
}
