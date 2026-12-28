import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { getAuditLogs, type AuditLog } from '@/services/admin-service';

const iconFor = (action: string) => action.startsWith('post.') ? 'newspaper-outline' : action.startsWith('user.') || action === 'role.changed' ? 'people-outline' : action.startsWith('report.') ? 'bar-chart-outline' : 'settings-outline';
export default function AuditLogsTab() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setLogs(await getAuditLogs()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not load the audit logs.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  return <SafeAreaView style={styles.screen} edges={['top']}><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.heading}><View style={styles.titleRow}><Text style={styles.title}>Audit logs</Text><Pressable onPress={() => void refresh()} accessibilityRole="button" accessibilityLabel="Refresh audit logs"><Ionicons name="refresh-outline" size={21} color={Brand.primary} /></Pressable></View><Text style={styles.subtitle}>A read-only record of administrator actions across SafeVoice.</Text></View>
    <View style={styles.notice}><Ionicons name="lock-closed-outline" size={17} color={Brand.primary} /><Text style={styles.noticeText}>Entries are permanent and visible to all administrators.</Text></View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {loading ? <ActivityIndicator color={Brand.primary} style={styles.loader} /> : logs.length === 0 ? <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="time-outline" size={27} color={Brand.primary} /></View><Text style={styles.emptyTitle}>No actions recorded</Text><Text style={styles.emptyText}>Administrator actions will be recorded here as they happen.</Text></View> : <View style={styles.list}>{logs.map((log, index) => <View key={log.id} style={[styles.row, index > 0 && styles.divider]}><View style={styles.icon}><Ionicons name={iconFor(log.action)} size={18} color={Brand.primary} /></View><View style={styles.details}><Text style={styles.summary}>{log.summary}</Text><Text style={styles.meta}>{log.category} · {log.actorName}{log.targetId ? ` · Ref ${log.targetId.slice(0, 8)}` : ''}</Text><Text style={styles.time}>{new Date(log.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</Text></View></View>)}</View>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: Brand.surfaceSubtle }, content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five }, heading: { gap: Spacing.one }, titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { ...Type.headlineMd, color: Brand.text }, subtitle: { ...Type.bodyMd, color: Brand.textMuted }, notice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.button, backgroundColor: Brand.surfaceTint }, noticeText: { ...Type.bodySm, flex: 1, color: Brand.primary }, error: { ...Type.bodySm, color: Brand.error }, loader: { marginVertical: Spacing.five }, empty: { alignItems: 'center', gap: Spacing.two, padding: Spacing.five, borderRadius: Radius.lg, backgroundColor: Brand.white }, emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: Brand.surfaceTint, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { ...Type.titleMd, color: Brand.text }, emptyText: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' }, list: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.white, overflow: 'hidden' }, row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, padding: Spacing.three }, divider: { borderTopWidth: 1, borderTopColor: Brand.border }, icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: Brand.surfaceTint, alignItems: 'center', justifyContent: 'center' }, details: { flex: 1, gap: 3 }, summary: { ...Type.titleMd, color: Brand.text }, meta: { ...Type.bodySm, color: Brand.primary }, time: { ...Type.bodySm, color: Brand.textMuted } });
