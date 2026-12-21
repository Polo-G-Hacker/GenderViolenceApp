import { LegalPage } from '@/components/legal-page';
import { PRIVACY } from '@/constants/legal';

/** Privacy Policy. Outside the (auth)/(tabs)/(admin) groups, so it opens whether signed in or not. */
export default function PrivacyScreen() {
  return <LegalPage document={PRIVACY} />;
}
