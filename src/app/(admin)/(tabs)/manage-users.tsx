/**
 * Admin > Users tab (Stitch "Manage Users"): the members' accounts, newest first.
 * Data: GET /admin/users.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { listMembers, type Member } from '@/services/admin-service';
import { formatPhone, initials } from '@/services/profile-service';
import { citiesOf, filterMembers, type StatusFilter } from '@/utils/filter-members';

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'deactivated', label: 'Deactivated' },
];

/** "2026-03-12T..." -> "Mar 2026" */
function joinedOn(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

function MemberCard({ member }: { member: Member }) {
  const active = member.status === 'active';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/member-details', params: { uid: member.uid } })}
      accessibilityRole="button"
      accessibilityLabel={`See details of ${member.fullName}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(member.fullName)}</Text>
        </View>
        <View style={styles.texts}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {member.fullName}
            </Text>
            <View style={[styles.badge, !active && styles.badgeOff]}>
              <Text style={[styles.badgeText, !active && styles.badgeTextOff]}>{active ? 'Active' : 'Deactivated'}</Text>
            </View>
          </View>
          <Text style={styles.muted}>{formatPhone(member.phone)}</Text>
        </View>
      </View>
      <View style={styles.bottom}>
        <Ionicons name="location-outline" size={14} color={Brand.primary} />
        <Text style={[styles.muted, styles.area]}>
          {member.neighbourhood}, {member.city} · Joined {joinedOn(member.joinedAt)}
        </Text>
        {member.reportCount !== null && <Text style={styles.reports}>{member.reportCount} reports</Text>}
      </View>
    </Pressable>
  );
}

export default function ManageUsersTab() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [city, setCity] = useState<string | null>(null); // null = all areas
  const [choosingCity, setChoosingCity] = useState(false);

  // Loads the list again each time the admin opens this tab
  useFocusEffect(
    useCallback(() => {
      listMembers()
        .then((list) => {
          setMembers(list);
          setError(undefined);
        })
        .catch(() => setError("We couldn't load the members. Check your connection and try again."));
    }, []),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>Manage users</Text>
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={Brand.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name or phone..."
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel="Search members by name or phone"
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>
      <View style={styles.filters}>
        {FILTERS.map((option) => {
          const selected = option.value === status;
          return (
            <Pressable
              key={option.value}
              onPress={() => setStatus(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        onPress={() => setChoosingCity((open) => !open)}
        accessibilityRole="button"
        accessibilityLabel={`Area: ${city ?? 'All areas'}`}
        accessibilityState={{ expanded: choosingCity }}
        style={styles.areaButton}>
        <Ionicons name="location-outline" size={16} color={Brand.primary} />
        <Text style={styles.areaButtonText}>{city ?? 'All areas'}</Text>
        <Ionicons name={choosingCity ? 'chevron-up' : 'chevron-down'} size={16} color={Brand.textMuted} />
      </Pressable>
      {choosingCity && (
        <View style={styles.cities}>
          {[null, ...citiesOf(members ?? [])].map((option) => {
            const selected = option === city;
            return (
              <Pressable
                key={option ?? 'all-areas'}
                onPress={() => {
                  setCity(option);
                  setChoosingCity(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipSelected]}>
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option ?? 'All areas'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {members === null ? (
        !error && <ActivityIndicator color={Brand.primary} style={styles.loading} />
      ) : (
        <FlatList
          data={filterMembers(members, search, status, city)}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(member) => member.uid}
          renderItem={({ item }) => <MemberCard member={item} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{members.length === 0 ? 'No members yet.' : 'No member matches your search.'}</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  title: { ...Type.headlineMd, color: Brand.text, paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginHorizontal: Spacing.four,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.field,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  searchInput: { ...Type.bodyMd, flex: 1, color: Brand.text, paddingVertical: 12 },
  filters: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  areaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.three,
    paddingVertical: Spacing.one,
  },
  areaButtonText: { ...Type.labelMd, color: Brand.text },
  cities: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    backgroundColor: Brand.surfaceTint,
  },
  chipSelected: { backgroundColor: Brand.primary },
  chipText: { ...Type.labelMd, color: Brand.primary },
  chipTextSelected: { color: Brand.white },
  error: { ...Type.bodySm, color: Brand.error, paddingHorizontal: Spacing.four },
  loading: { marginTop: Spacing.six },
  list: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.four, gap: 12 },
  empty: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', marginTop: Spacing.six },
  card: {
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
  },
    cardPressed: { backgroundColor: Brand.surfaceSubtle },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.labelMd, color: Brand.primary },
  texts: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Type.titleMd, color: Brand.text, flexShrink: 1 },
  muted: { ...Type.bodySm, color: Brand.textMuted },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: 999, backgroundColor: Brand.surfaceSubtle },
  badgeOff: { backgroundColor: Brand.primary },
  badgeText: { ...Type.labelSm, color: Brand.textMuted },
  badgeTextOff: { color: Brand.white },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  area: { flex: 1 },
  reports: { ...Type.labelSm, color: Brand.primary },
});