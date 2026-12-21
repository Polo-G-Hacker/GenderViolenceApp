/**
 * Cities and neighbourhoods offered on the Sign up screen.
 * Starter list: the team can add more. Users can also type a neighbourhood
 * that is not in the list ("Not in the list?" in the picker).
 * Only the area is stored, never an exact address or GPS position.
 */
export const AREAS: Record<string, string[]> = {
  Douala: [
    'Akwa', 'Bali', 'Bépanda', 'Bonabéri', 'Bonamoussadi', 'Bonanjo', 'Bonapriso',
    'Deïdo', 'Kotto', 'Logbaba', 'Logpom', 'Makepe', 'Ndokoti', 'New Bell', 'PK8',
  ],
  'Yaoundé': [
    'Bastos', 'Biyem-Assi', 'Briqueterie', 'Ekounou', 'Emana', 'Essos', 'Etoudi', 'Melen',
    'Mendong', 'Mimboman', 'Mokolo', 'Mvog-Ada', 'Mvog-Mbi', 'Ngoa-Ekellé', 'Nkolbisson',
    'Nlongkak', 'Obili', 'Odza', 'Omnisport', 'Tsinga',
  ],
  Bafoussam: ['Banengo', 'Djeleng', 'Famla', 'Kouogouo', 'Tamdja'],
  Bamenda: ['Commercial Avenue', 'Mankon', 'Nkwen', 'Ntarinkon', 'Old Town', 'Up Station'],
  Buea: ['Bokwango', 'Bonduma', 'Great Soppo', 'Molyko', 'Muea'],
  Limbe: ['Bota', 'Down Beach', 'Mile 4', 'Ngeme'],
};

export const CITIES = Object.keys(AREAS);
