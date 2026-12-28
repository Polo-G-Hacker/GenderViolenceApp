import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { getModerationPosts, moderatePost, type ModerationPost } from '@/services/admin-service';

type Filter = 'reported' | 'removed';
export default function ManagePostsTab() {
  const [posts, setPosts] = useState<ModerationPost[]>([]);
  const [filter, setFilter] = useState<Filter>('reported');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setPosts(await getModerationPosts()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not load posts.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const shown = posts.filter((post) => filter === 'reported' ? post.status === 'published' && post.reportCount > 0 : post.status === 'removed');
  const act = async (post: ModerationPost, status: 'published' | 'removed') => {
    const label = status === 'removed' ? 'Remove this post?' : 'Restore this post?';
    Alert.alert(label, status === 'removed' ? 'The post will no longer appear in the community feed.' : 'The post will be visible in the community feed again.', [
      { text: 'Cancel', style: 'cancel' }, { text: status === 'removed' ? 'Remove post' : 'Restore post', style: status === 'removed' ? 'destructive' : 'default', onPress: async () => {
        setBusyId(post.id);
        try { await moderatePost(post.id, status); await refresh(); }
        catch (e) { setError(e instanceof Error ? e.message : 'The action could not be saved.'); }
        finally { setBusyId(''); }
      } },
    ]);
  };
  return <SafeAreaView style={styles.screen} edges={['top']}><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.heading}><Text style={styles.title}>Post moderation</Text><Text style={styles.subtitle}>Review community reports and keep the feed safe and useful.</Text></View>
    <View style={styles.filters}>{(['reported', 'removed'] as const).map((value) => <Pressable key={value} onPress={() => setFilter(value)} accessibilityRole="tab" accessibilityState={{ selected: filter === value }} style={[styles.filter, filter === value && styles.filterActive]}><Text style={[styles.filterText, filter === value && styles.filterTextActive]}>{value === 'reported' ? 'Reported' : 'Removed'}{value === 'reported' ? ` · ${posts.filter((p) => p.status === 'published' && p.reportCount > 0).length}` : ''}</Text></Pressable>)}</View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {loading ? <ActivityIndicator color={Brand.primary} style={styles.loader} /> : shown.length === 0 ? <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name={filter === 'reported' ? 'shield-checkmark-outline' : 'archive-outline'} size={26} color={Brand.primary} /></View><Text style={styles.emptyTitle}>{filter === 'reported' ? 'No reported posts' : 'No removed posts'}</Text><Text style={styles.emptyText}>{filter === 'reported' ? 'New community reports will appear here for review.' : 'Posts removed by administrators will appear here.'}</Text></View> : shown.map((post) => <View key={post.id} style={styles.card}>
      <View style={styles.cardTop}><View style={styles.flag}><Ionicons name={filter === 'reported' ? 'flag' : 'archive-outline'} size={16} color={Brand.primary} /><Text style={styles.flagText}>{filter === 'reported' ? `${post.reportCount} ${post.reportCount === 1 ? 'report' : 'reports'}` : 'Removed'}</Text></View><Text style={styles.date}>{new Date(post.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Text></View>
      <Text style={styles.description}>{post.description}</Text><Text style={styles.author}>By {post.authorName} · {[post.neighbourhood, post.city].filter(Boolean).join(', ') || 'Area unavailable'}</Text>
      <View style={styles.actions}>{filter === 'reported' ? <><Pressable disabled={!!busyId} onPress={() => void act(post, 'published')} style={styles.keep}><Ionicons name="checkmark-circle-outline" size={17} color={Brand.primary} /><Text style={styles.keepText}>Keep post</Text></Pressable><Pressable disabled={!!busyId} onPress={() => void act(post, 'removed')} style={styles.remove}><Ionicons name="trash-outline" size={17} color={Brand.white} /><Text style={styles.removeText}>{busyId === post.id ? 'Saving…' : 'Remove'}</Text></Pressable></> : <Pressable disabled={!!busyId} onPress={() => void act(post, 'published')} style={styles.keep}><Ionicons name="arrow-undo-outline" size={17} color={Brand.primary} /><Text style={styles.keepText}>{busyId === post.id ? 'Saving…' : 'Restore post'}</Text></Pressable>}</View>
    </View>)}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: Brand.surfaceSubtle }, content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five }, heading: { gap: Spacing.one }, title: { ...Type.headlineMd, color: Brand.text }, subtitle: { ...Type.bodyMd, color: Brand.textMuted }, filters: { flexDirection: 'row', gap: Spacing.two }, filter: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 999, backgroundColor: Brand.white, borderWidth: 1, borderColor: Brand.border }, filterActive: { backgroundColor: Brand.primary, borderColor: Brand.primary }, filterText: { ...Type.labelMd, color: Brand.textMuted }, filterTextActive: { color: Brand.white }, error: { ...Type.bodySm, color: Brand.error }, loader: { marginVertical: Spacing.five }, empty: { alignItems: 'center', gap: Spacing.two, padding: Spacing.five, borderRadius: Radius.lg, backgroundColor: Brand.white }, emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: Brand.surfaceTint, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { ...Type.titleMd, color: Brand.text }, emptyText: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' }, card: { padding: Spacing.three, gap: Spacing.two, backgroundColor: Brand.white, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, flag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Brand.surfaceTint, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }, flagText: { ...Type.labelSm, color: Brand.primary }, date: { ...Type.bodySm, color: Brand.textMuted }, description: { ...Type.bodyMd, color: Brand.text }, author: { ...Type.bodySm, color: Brand.textMuted }, actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two, borderTopWidth: 1, borderTopColor: Brand.border, paddingTop: Spacing.two }, keep: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.two }, keepText: { ...Type.labelSm, color: Brand.primary }, remove: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.three, borderRadius: Radius.button, backgroundColor: Brand.primary }, removeText: { ...Type.labelSm, color: Brand.white } });
