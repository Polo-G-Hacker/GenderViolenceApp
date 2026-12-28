import type { Member } from '@/services/admin-service';

export type StatusFilter = 'all' | 'active' | 'deactivated';

/** "Émilie" -> "emilie", so searching works with or without accents and capitals */
function simplify(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Keeps the members that match the search box and the chosen status. */
export function filterMembers(members: Member[], search: string, status: StatusFilter) {
  const words = simplify(search);
  const digits = search.replace(/\D/g, '');
  return members.filter((member) => {
    if (status !== 'all' && member.status !== status) return false;
    if (!words) return true;
    const nameMatches = simplify(member.fullName).includes(words);
    const phoneMatches = digits !== '' && member.phone.replace(/\D/g, '').includes(digits);
    return nameMatches || phoneMatches;
  });
}
