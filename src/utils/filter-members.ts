import type { Member } from '@/services/admin-service';

export type StatusFilter = 'all' | 'active' | 'deactivated';

/** "Yaoundé" -> "yaounde", so comparing works with or without accents and capitals */
function simplify(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** The members' cities, A to Z. "Yaoundé" and "Yaounde" count as one city; the accented spelling is shown. */
export function citiesOf(members: Member[]) {
  const cities = new Map<string, string>(); // "yaounde" -> "Yaoundé"
  for (const member of members) {
    const city = member.city.trim();
    const key = simplify(city);
    if (!key) continue;
    const shown = cities.get(key);
    const hasAccent = city.normalize('NFD') !== city;
    if (!shown || hasAccent) cities.set(key, city);
  }
  return [...cities.values()].sort((a, b) => simplify(a).localeCompare(simplify(b)));
}

/** Keeps the members that match the search box, the chosen status and the chosen city (null = all areas). */
export function filterMembers(members: Member[], search: string, status: StatusFilter, city: string | null) {
  const words = simplify(search);
  const digits = search.replace(/\D/g, '');
  return members.filter((member) => {
    if (status !== 'all' && member.status !== status) return false;
    if (city !== null && simplify(member.city) !== simplify(city)) return false;
    if (!words) return true;
    const nameMatches = simplify(member.fullName).includes(words);
    const phoneMatches = digits !== '' && member.phone.replace(/\D/g, '').includes(digits);
    return nameMatches || phoneMatches;
  });
}