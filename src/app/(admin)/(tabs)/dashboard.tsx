import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { listMembers, type Member } from '@/services/admin-service';
import {
  getHomeOverview,
  getHomeReport,
  type HomeOverview,
  type HomeReport,
  type NameCount,
} from '@/services/home-service';
import { citiesOf, filterMembers } from '@/utils/filter-members';
import { shareReport } from '@/utils/report-file';

const RED = '#C62828';
const ALL_AREAS = 'All areas';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FORMATS = ['PDF', 'Excel'] as const;
type ReportFormat = (typeof FORMATS)[number];

const SECTIONS = [
  'New users',
  'Posts by category',
  'Reports and removals',
  'Most active areas',
  'Admin actions',
] as const;
type Section = (typeof SECTIONS)[number];

type ReportLine = { section: Section; value: string };

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** First day of the current month */
function currentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function monthLabel(month: Date) {
  return `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
}

/** "2026-12", the way the backend expects it */
function monthKey(month: Date) {
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
}

/** "2026-12-29" -> "Tue" */
function weekday(date: string) {
  return WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
}

/** "hate_speech" -> "Hate speech" */
function readable(text: string) {
  const words = text.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** (1, 'post') -> "1 post", (3, 'post') -> "3 posts" */
function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** "Douala 4, Buea 2" */
function listCounts(items: NameCount[]) {
  if (items.length === 0) return 'None';
  return items.map((item) => `${readable(item.name)} ${item.count}`).join(', ');
}

/** Counts the members who joined in this month, in this area */
function countNewUsers(members: Member[], month: Date, area: string) {
  const inArea = filterMembers(members, '', 'all', area === ALL_AREAS ? null : area);
  return inArea.filter((member) => {
    const joined = new Date(member.joinedAt);
    return (
      joined.getFullYear() === month.getFullYear() &&
      joined.getMonth() === month.getMonth()
    );
  }).length;
}

/** The text next to one section of the report. report is null when it could not be loaded. */
function sectionValue(section: Section, newUsers: number, report: HomeReport | null) {
  if (section === 'New users') return String(newUsers);
  if (section === 'Admin actions') return 'Not available yet';
  if (report === null) return 'Could not load';
  if (section === 'Posts by category') return listCounts(report.postsByCategory);
  if (section === 'Most active areas') return listCounts(report.activeAreas);
  return `${plural(report.reports, 'report')}, ${plural(report.removedPosts, 'post')} removed`;
}

type StatCardProps = { label: string; value: string; highlight?: boolean };

function StatCard({ label, value, highlight = false }: StatCardProps) {
  return (
    <View style={[styles.card, highlight && styles.cardHighlight]}>
      <Text style={[styles.cardLabel, highlight && styles.redText]}>{label}</Text>
      <Text style={[styles.cardValue, highlight && styles.redText]}>{value}</Text>
    </View>
  );
}

type ChipProps = { label: string; selected: boolean; disabled: boolean; onPress: () => void };

function Chip({ label, selected, disabled, onPress }: ChipProps) {
  return (
    <Pressable
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function PostsChart({ days }: { days: HomeOverview['postsPerDay'] }) {
  const highest = Math.max(1, ...days.map((day) => day.count));
  return (
    <View style={styles.reportCard}>
      <Text style={styles.reportTitle}>Posts – last 7 days</Text>
      <View style={styles.chart}>
        {days.map((day) => (
          <View
            key={day.date}
            style={styles.chartDay}
            accessible
            accessibilityLabel={`${weekday(day.date)}: ${plural(day.count, 'post')}`}
          >
            <Text style={styles.cardLabel}>{day.count}</Text>
            <View style={[styles.bar, { height: 4 + (day.count / highest) * 80 }]} />
            <Text style={styles.cardLabel}>{weekday(day.date)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ActiveAreas({ areas }: { areas: NameCount[] }) {
  return (
    <View style={styles.reportCard}>
      <Text style={styles.reportTitle}>Most active areas</Text>
      {areas.length === 0 && <Text style={styles.note}>No posts in the last 7 days.</Text>}
      {areas.map((area) => (
        <View key={area.name} style={styles.rowBetween}>
          <Text style={styles.checkText}>{area.name}</Text>
          <Text style={styles.resultValue}>{plural(area.count, 'post')}</Text>
        </View>
      ))}
    </View>
  );
}

function NeedsReview({ items }: { items: HomeOverview['needsReview'] }) {
  return (
    <View style={styles.reportCard}>
      <Text style={styles.reportTitle}>Needs review</Text>
      {items.length === 0 && <Text style={styles.note}>Nothing to review.</Text>}
      {items.map((item) => (
        <View key={item.id} style={styles.reportRow}>
          <Ionicons
            name={item.kind === 'post' ? 'flag-outline' : 'chatbubble-outline'}
            size={18}
            color={RED}
          />
          <View style={styles.reportTexts}>
            <Text style={styles.checkText} numberOfLines={1}>
              {item.title || 'Post without a title'}
            </Text>
            <Text style={styles.cardLabel}>
              {readable(item.reason)} · {plural(item.reportCount, 'report')}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

type ReportModalProps = { areas: string[]; onClose: () => void };

function ReportModal({ areas, onClose }: ReportModalProps) {
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(currentMonth);
  const [area, setArea] = useState(ALL_AREAS);
  const [format, setFormat] = useState<ReportFormat>('PDF');
  const [sections, setSections] = useState<Section[]>([...SECTIONS]);
  const [report, setReport] = useState<ReportLine[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');

  const isCurrentMonth = month.getTime() >= currentMonth().getTime();
  const busy = loading || sharing;
  const cannotGenerate = busy || sections.length === 0;

  // An old result must not stay on screen after a choice changes
  function clearResult() {
    setReport(null);
    setError('');
  }

  function moveMonth(step: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
    clearResult();
  }

  function toggleSection(section: Section) {
    setSections((current) =>
      current.includes(section)
        ? current.filter((item) => item !== section)
        : [...current, section],
    );
    clearResult();
  }

  async function generate() {
    clearResult();
    setLoading(true);
    try {
      const chosen = SECTIONS.filter((section) => sections.includes(section));
      const [members, homeReport] = await Promise.all([
        listMembers(),
        // If only this part fails, the admin still sees the new users
        getHomeReport(monthKey(month), area === ALL_AREAS ? null : area).catch(() => null),
      ]);
      const newUsers = countNewUsers(members, month, area);
      setReport(
        chosen.map((section) => ({ section, value: sectionValue(section, newUsers, homeReport) })),
      );
    } catch {
      setError('Could not create the report. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  /** Creates the PDF or Excel file and opens the phone's share window */
  async function download(lines: ReportLine[]) {
    setError('');
    setSharing(true);
    try {
      await shareReport({ month: monthLabel(month), area, lines }, format);
    } catch (error) {
      console.log('[REPORT_FILE]', error);
      setError('Could not create the file. Please try again.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close the report window"
        />
        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + 20 }]}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.sheetTitle}>Generate monthly report</Text>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color="#222222" />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Month</Text>
            <View style={styles.monthBox}>
              <Pressable
                onPress={() => moveMonth(-1)}
                disabled={busy}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
              >
                <Ionicons name="chevron-back" size={20} color={RED} />
              </Pressable>
              <Text style={styles.monthText}>{monthLabel(month)}</Text>
              <Pressable
                onPress={() => moveMonth(1)}
                disabled={busy || isCurrentMonth}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Next month"
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={isCurrentMonth ? '#CCCCCC' : RED}
                />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Area</Text>
            <View style={styles.chipRow}>
              {[ALL_AREAS, ...areas].map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={area === item}
                  disabled={busy}
                  onPress={() => {
                    setArea(item);
                    clearResult();
                  }}
                />
              ))}
            </View>

            <Text style={styles.fieldLabel}>Format</Text>
            <View style={styles.chipRow}>
              {FORMATS.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={format === item}
                  disabled={busy}
                  onPress={() => {
                    setFormat(item);
                    setError('');
                  }}
                />
              ))}
            </View>

            <Text style={styles.fieldLabel}>Include in report</Text>
            <View>
              {SECTIONS.map((section) => {
                const checked = sections.includes(section);
                return (
                  <Pressable
                    key={section}
                    style={styles.checkRow}
                    onPress={() => toggleSection(section)}
                    disabled={busy}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: busy }}
                  >
                    <Text style={styles.checkText}>{section}</Text>
                    <Ionicons
                      name={checked ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={checked ? RED : '#999999'}
                    />
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[styles.redButton, cannotGenerate && styles.buttonDisabled]}
              onPress={generate}
              disabled={cannotGenerate}
              accessibilityRole="button"
              accessibilityState={{ disabled: cannotGenerate, busy: loading }}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.redButtonText}>Generate</Text>
              )}
            </Pressable>

            {error !== '' && <Text style={styles.redText}>{error}</Text>}

            {report && (
              <View style={styles.resultBox}>
                <Text style={styles.resultTitle}>
                  {monthLabel(month)} · {area}
                </Text>
                {report.map((line) => (
                  <View key={line.section} style={styles.rowBetween}>
                    <Text style={styles.checkText}>{line.section}</Text>
                    <Text style={styles.resultValue}>{line.value}</Text>
                  </View>
                ))}
                <Pressable
                  style={[styles.redButton, sharing && styles.buttonDisabled]}
                  onPress={() => download(report)}
                  disabled={sharing}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: sharing, busy: sharing }}
                >
                  {sharing ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.redButtonText}>Save or share {format}</Text>
                  )}
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function AdminDashboardScreen() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [home, setHome] = useState<HomeOverview | null>(null);
  const [membersFailed, setMembersFailed] = useState(false);
  const [homeFailed, setHomeFailed] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await listMembers());
      setMembersFailed(false);
    } catch {
      setMembersFailed(true);
    }
  }, []);

  const loadHome = useCallback(async () => {
    try {
      setHome(await getHomeOverview());
      setHomeFailed(false);
    } catch {
      setHomeFailed(true);
    }
  }, []);

  // Runs each time the admin opens the Home tab
  useFocusEffect(
    useCallback(() => {
      void loadMembers();
      void loadHome();
    }, [loadMembers, loadHome]),
  );

  // Every city that has at least one member. "Yaounde" and "Yaoundé" count as one city.
  const areas = citiesOf(members ?? []);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.rowBetween}>
          <View style={styles.greetingRow}>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Admin</Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push('/admin-notifications')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color="#222222" />
          </Pressable>
        </View>

        <View style={styles.areaRow}>
          <Ionicons name="location" size={16} color={RED} />
          <Text style={styles.areaText}>{ALL_AREAS}</Text>
        </View>

        {membersFailed && (
          <Pressable style={styles.errorBox} onPress={loadMembers} accessibilityRole="button">
            <Text style={styles.redText}>Could not load the users. Tap to try again.</Text>
          </Pressable>
        )}
        {homeFailed && (
          <Pressable style={styles.errorBox} onPress={loadHome} accessibilityRole="button">
            <Text style={styles.redText}>
              Could not load the posts and reports. Tap to try again.
            </Text>
          </Pressable>
        )}

        {/* "–" means not loaded, or not available yet */}
        <View style={styles.grid}>
          <StatCard
            label="Total users"
            value={members === null ? '–' : members.length.toLocaleString('en-US')}
          />
          <StatCard label="New posts this week" value={String(home?.newPosts ?? '–')} />
          <StatCard label="Pending reports" value={String(home?.pendingReports ?? '–')} highlight />
          <StatCard label="Active alerts" value={String(home?.activeAlerts ?? '–')} />
        </View>

        {home && (
          <>
            <PostsChart days={home.postsPerDay} />
            <ActiveAreas areas={home.activeAreas} />
            <NeedsReview items={home.needsReview} />
          </>
        )}

        <View style={styles.reportCard}>
          <View style={styles.reportRow}>
            <View style={styles.reportIcon}>
              <Ionicons name="document-text" size={20} color={RED} />
            </View>
            <View style={styles.reportTexts}>
              <Text style={styles.reportTitle}>Monthly report</Text>
              <Text style={styles.cardLabel}>Summary of users, posts, reports and admin actions</Text>
            </View>
          </View>
          <Pressable
            style={styles.redButton}
            onPress={() => setReportOpen(true)}
            accessibilityRole="button"
          >
            <Text style={styles.redButtonText}>Generate report</Text>
          </Pressable>
        </View>
      </ScrollView>

      {reportOpen && <ReportModal areas={areas} onClose={() => setReportOpen(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAFAFA' },
  content: { padding: 16, gap: 16 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontSize: 20, fontWeight: '700', color: '#222222' },
  badge: { backgroundColor: RED, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  areaText: { fontSize: 14, color: '#444444' },
  errorBox: { backgroundColor: '#FDECEA', borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    flexBasis: '45%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    padding: 14,
    gap: 6,
  },
  cardHighlight: { backgroundColor: '#FDECEA', borderColor: '#F8D0CC' },
  cardLabel: { fontSize: 12, color: '#666666' },
  cardValue: { fontSize: 24, fontWeight: '700', color: '#222222' },
  redText: { color: RED },

  // Posts chart
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  chartDay: { flex: 1, alignItems: 'center', gap: 4 },
  bar: { width: '70%', borderRadius: 4, backgroundColor: RED },

  // White cards: chart, areas, needs review, monthly report
  reportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    padding: 14,
    gap: 14,
  },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDECEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportTexts: { flex: 1, gap: 2 },
  reportTitle: { fontSize: 16, fontWeight: '700', color: '#222222' },
  redButton: {
    backgroundColor: RED,
    borderRadius: 10,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  redButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  buttonDisabled: { opacity: 0.5 },

  // Report pop-up
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sheetContent: { padding: 20, gap: 12 },
  sheetTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: '#222222' },
  fieldLabel: { fontSize: 13, color: '#666666', marginTop: 4 },
  monthBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    padding: 12,
  },
  monthText: { fontSize: 15, fontWeight: '600', color: '#222222' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: RED, borderColor: RED },
  chipText: { fontSize: 13, color: '#444444' },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  checkText: { fontSize: 14, color: '#222222' },
  resultBox: { backgroundColor: '#FAFAFA', borderRadius: 12, padding: 14, gap: 10 },
  resultTitle: { fontSize: 15, fontWeight: '700', color: '#222222' },
  resultValue: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#222222',
    textAlign: 'right',
  },
  note: { fontSize: 12, color: '#666666' },
});