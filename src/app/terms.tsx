import { LegalPage } from '@/components/legal-page';
import { TERMS } from '@/constants/legal';

/** Terms of Use. Outside the (auth)/(tabs)/(admin) groups, so it opens whether signed in or not. */
export default function TermsScreen() {
  return <LegalPage document={TERMS} />;
}
