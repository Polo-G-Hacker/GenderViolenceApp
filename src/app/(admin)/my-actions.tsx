/**
 * Admin profile > My recent actions (Stitch "My Recent Actions").
 * Reads this admin's entries in auditLogs (GET /admin/me/actions).
 * Entries appear when teammates' admin features call audit.record() (backend/src/services/audit-service.js).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { getMyActions, type AdminAction, type MyActions } from '@/services/admin-service';
import { dayLabel, getMyProfile } from '@/services/profile-service';

type Filter = 'all' | 'users' | 'posts' | 'reports';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'users', label: 'Users' },
  { value: 'posts', label: 'Posts' },
  { value: 'reports', label: 'Reports' },
];

const ICONS: Record<string, IconName> = {
  'post.removed': 'trash-outline',
  'post.kept': 'checkmark-circle-outline',
  'post.restored': 'arrow-undo-outline',
  'user.deactivated': 'person-remove-outline',
  'user.reactivated': 'person-add-outline',
  'role.changed': 'key-outline',
  'report.generated': 'bar-chart-outline',
};

/** "Adrien Kemdem" -> "Adrien K." */
function shortName(fullName: string) {
  const [first = '', second = ''] = fullName.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
}

/** Groups actions under "Today", "Yesterday", "20 December 2026"... (already newest first) */
function byDay(actions: AdminAction[]) {
  const groups: { day: string; actions: AdminAction[] }[] = [];
  for (const action of actions) {
    const day = dayLabel(new Date(action.at));
    const last = groups.at(-1);
    if (last?.day === day) last.actions.push(action);
    else groups.push({ day, actions: [action] });
  }
  return groups;
}

export default function MyActionsScreen() {
  const [data, setData] = useState<MyActions | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      getMyProfile()
        .then((profile) => setName(shortName(profile.fullName)))
        .catch(() => {});
      getMyActions()
        .then((next) => {
          setData(next);
          setError(undefined);
        })
        .catch(() => setError("We couldn't load your actions. Check your connection and try again."));
    }, []),
  );

  const shown = data?.actions.filter((action) => filter === 'all' || action.category === filter) ?? [];
  const stats = data
    ? [
        { label: 'Posts reviewed', value: data.stats.postsReviewed },
        { label: 'Users deactivated', value: data.stats.usersDeactivated },
        { label: 'Reports generated', value: data.stats.reportsGenerated },
      ]
    : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <PageHeader title="My recent actions" />
          {!!name && <Text style={styles.subtitle}>Actions taken by you · {name}</Text>}
        </View>

        <View style={styles.filters}>
          {FILTERS.map((option) => {
            const selected = option.value === filter;
            return (
              <Pressable
                key={option.value}
                onPress={() => setFilter(option.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipSelected]}>
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}

        {!data ? (
          !error && <ActivityIndicator color={Brand.primary} />
        ) : (
          <>
            <View style={styles.stats}>
              {stats.map((stat) => (
                <View key={stat.label} style={styles.stat}>
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.statsNote}>This month</Text>

            {shown.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="time-outline" size={28} color={Brand.primary} />
                </View>
                <Text style={styles.emptyTitle}>No actions yet</Text>
                <Text style={styles.emptyText}>
                  When you review posts, manage users or generate reports, your actions will appear here.
                </Text>
              </View>
            ) : (
              byDay(shown).map((group) => (
                <View key={group.day} style={styles.group}>
                  <Text style={styles.day}>{group.day}</Text>
                  <View style={styles.card}>
                    {group.actions.map((action, index) => (
                      <View key={action.id} style={[styles.row, index > 0 && styles.divider]}>
                        <View style={styles.rowIcon}>
                          <Ionicons name={ICONS[action.action] ?? 'ellipse-outline'} size={18} color={Brand.primary} />
                        </View>
                        <Text style={styles.summary}>{action.summary}</Text>
                        <Text style={styles.time}>
                          {new Date(action.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))
            )}
          </>
        )}

        <Text style={styles.footer}>All admin actions, including yours, are also visible to the whole team in Audit logs.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.three },
  header: { gap: Spacing.one },
  subtitle: { ...Type.bodySm, color: Brand.textMuted, marginLeft: 44 + Spacing.three },
  filters: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    backgroundColor: Brand.surfaceTint,
  },
  chipSelected: { backgroundColor: Brand.primary },
  chipText: { ...Type.labelMd, color: Brand.primary },
  chipTextSelected: { color: Brand.white },
  error: { ...Type.bodySm, color: Brand.error },
  stats: { flexDirection: 'row', gap: Spacing.two },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  statValue: { ...Type.headlineMd, color: Brand.text },
  statLabel: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  statsNote: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'right', marginTop: -Spacing.two },
  group: { gap: Spacing.two },
  day: { ...Type.labelMd, color: Brand.textMuted },
  card: { borderRadius: Radius.button, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Spacing.three },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { ...Type.titleMd, flex: 1, color: Brand.text },
  time: { ...Type.bodySm, color: Brand.textMuted },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { ...Type.titleLg, color: Brand.text },
  emptyText: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', maxWidth: 300 },
  footer: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center', marginTop: 'auto' },
});
