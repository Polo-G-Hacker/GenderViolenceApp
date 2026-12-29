import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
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

const RED = '#C62828';
const ALL_AREAS = 'All areas';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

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

/** Counts the members who joined in this month, in this area */
function countNewUsers(members: Member[], month: Date, area: string) {
  return members.filter((member) => {
    const joined = new Date(member.joinedAt);
    return (
      joined.getFullYear() === month.getFullYear() &&
      joined.getMonth() === month.getMonth() &&
      (area === ALL_AREAS || member.city?.trim() === area)
    );
  }).length;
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

type ReportModalProps = { areas: string[]; onClose: () => void };

function ReportModal({ areas, onClose }: ReportModalProps) {
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(currentMonth);
  const [area, setArea] = useState(ALL_AREAS);
  const [format, setFormat] = useState<ReportFormat>('PDF');
  const [sections, setSections] = useState<Section[]>([...SECTIONS]);
  const [report, setReport] = useState<ReportLine[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isCurrentMonth = month.getTime() >= currentMonth().getTime();
  const cannotGenerate = loading || sections.length === 0;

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
      const members = chosen.includes('New users') ? await listMembers() : [];
      setReport(
        chosen.map((section) => ({
          section,
          // TODO: fill the other sections when Posts and Logs are in dev
          value:
            section === 'New users'
              ? String(countNewUsers(members, month, area))
              : 'Not available yet',
        })),
      );
    } catch {
      setError('Could not create the report. Please try again.');
    } finally {
      setLoading(false);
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
                disabled={loading}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
              >
                <Ionicons name="chevron-back" size={20} color={RED} />
              </Pressable>
              <Text style={styles.monthText}>{monthLabel(month)}</Text>
              <Pressable
                onPress={() => moveMonth(1)}
                disabled={loading || isCurrentMonth}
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
                  disabled={loading}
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
                  disabled={loading}
                  onPress={() => {
                    setFormat(item);
                    clearResult();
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
                    disabled={loading}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: loading }}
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
                <Text style={styles.note}>
                  This is a preview. The {format} download is not available yet.
                </Text>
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
  const [failed, setFailed] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await listMembers());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Runs each time the admin opens the Home tab
  useFocusEffect(
    useCallback(() => {
      void loadMembers();
    }, [loadMembers]),
  );

  // Every city that has at least one member, without repeats
  const areas = [
    ...new Set((members ?? []).map((member) => member.city?.trim()).filter(Boolean)),
  ].sort();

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
          <Ionicons name="notifications-outline" size={22} color="#222222" />
        </View>

        <View style={styles.areaRow}>
          <Ionicons name="location" size={16} color={RED} />
          <Text style={styles.areaText}>{ALL_AREAS}</Text>
        </View>

        {failed && (
          <Pressable style={styles.errorBox} onPress={loadMembers} accessibilityRole="button">
            <Text style={styles.redText}>Could not load the users. Tap to try again.</Text>
          </Pressable>
        )}

        {/* "–" means the data does not exist yet */}
        <View style={styles.grid}>
          <StatCard
            label="Total users"
            value={members === null ? '–' : members.length.toLocaleString('en-US')}
          />
          <StatCard label="New posts this week" value="–" />
          <StatCard label="Pending reports" value="–" highlight />
          <StatCard label="Active alerts" value="–" />
        </View>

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

  // Monthly report card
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
  resultValue: { fontSize: 14, fontWeight: '600', color: '#222222' },
  note: { fontSize: 12, color: '#666666' },
});