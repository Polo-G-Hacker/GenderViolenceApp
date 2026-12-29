import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { listMembers } from '@/services/admin-service';

const RED = '#C62828';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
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

export default function AdminDashboardScreen() {
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const loadTotal = useCallback(async () => {
    try {
      const members = await listMembers();
      setTotalUsers(members.length);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Runs each time the admin opens the Home tab
  useFocusEffect(
    useCallback(() => {
      void loadTotal();
    }, [loadTotal]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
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
          <Text style={styles.areaText}>All areas</Text>
        </View>

        {failed && (
          <Pressable style={styles.errorBox} onPress={loadTotal} accessibilityRole="button">
            <Text style={styles.redText}>Could not load the users. Tap to try again.</Text>
          </Pressable>
        )}

        {/* "–" means the data does not exist yet */}
        <View style={styles.grid}>
          <StatCard
            label="Total users"
            value={totalUsers === null ? '–' : totalUsers.toLocaleString('en-US')}
          />
          <StatCard label="New posts this week" value="–" />
          <StatCard label="Pending reports" value="–" highlight />
          <StatCard label="Active alerts" value="–" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAFAFA' },
  content: { padding: 16, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
});