import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { createPost, getFeed, reportPost, type CommunityPost } from '@/services/post-service';

function timeLabel(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

export default function HomeTab() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setPosts(await getFeed()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not load the community feed.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const publish = async () => {
    if (draft.trim().length < 10) { setError('Write at least 10 characters to share a post.'); return; }
    setSaving(true);
    try { const result = await createPost(draft.trim()); setPosts((current) => [result.post, ...current]); setDraft(''); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Your post could not be published.'); }
    finally { setSaving(false); }
  };
  const report = (post: CommunityPost) => Alert.alert('Report this post', 'Choose the reason that best describes your concern.', [
    { text: 'Cancel', style: 'cancel' },
    ...['Inaccurate or misleading', 'Harmful or inappropriate', 'Other concern'].map((reason) => ({ text: reason,
      onPress: () => { void reportPost(post.id, reason).then(() => Alert.alert('Report received', 'Thank you. Our moderation team will review this post.')).catch((e) => setError(e.message)); } })),
  ]);

  return <SafeAreaView style={styles.screen} edges={['top']}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><SafeVoiceLogo /><View style={styles.headerMark}><Ionicons name="shield-checkmark-outline" size={18} color={Brand.primary} /><Text style={styles.headerMarkText}>Community</Text></View></View>
    <View style={styles.intro}><Text style={styles.title}>Community updates</Text><Text style={styles.subtitle}>Share safety information with care. Posts from your area appear first.</Text></View>
    <View style={styles.composer}><Text style={styles.composerTitle}>Share an update</Text><TextInput value={draft} onChangeText={setDraft} multiline maxLength={3000} placeholder="What would you like your community to know? Avoid names or details that could identify someone at risk." placeholderTextColor={Brand.textMuted} style={styles.input} accessibilityLabel="Write a community post" /><View style={styles.composerFooter}><Text style={styles.count}>{draft.length}/3000</Text><Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} onPress={() => void publish()} style={({ pressed }) => [styles.publish, pressed && styles.pressed]}>{saving ? <ActivityIndicator color={Brand.white} size="small" /> : <><Ionicons name="paper-plane-outline" size={16} color={Brand.white} /><Text style={styles.publishText}>Publish</Text></>}</Pressable></View></View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <View style={styles.feedHeading}><Text style={styles.sectionTitle}>Recent posts</Text><Pressable onPress={() => void refresh()} accessibilityRole="button" accessibilityLabel="Refresh feed"><Ionicons name="refresh-outline" size={21} color={Brand.primary} /></Pressable></View>
    {loading ? <ActivityIndicator color={Brand.primary} style={styles.loader} /> : posts.length === 0 ? <View style={styles.empty}><Ionicons name="newspaper-outline" size={30} color={Brand.primary} /><Text style={styles.emptyTitle}>No posts yet</Text><Text style={styles.emptyText}>When community members share an update, it will appear here.</Text></View> : posts.map((post) => <View key={post.id} style={styles.post}>
      <View style={styles.postTop}><View style={styles.avatar}><Text style={styles.avatarText}>{post.authorName.trim().charAt(0).toUpperCase()}</Text></View><View style={styles.author}><Text style={styles.authorName}>{post.authorName}</Text><Text style={styles.meta}>{[post.neighbourhood, post.city].filter(Boolean).join(', ') || 'Community'} · {timeLabel(post.createdAt)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Report post" hitSlop={8} onPress={() => report(post)}><Ionicons name="ellipsis-horizontal" size={20} color={Brand.textMuted} /></Pressable></View>
      <Text style={styles.postText}>{post.description}</Text><View style={styles.postBottom}><View style={styles.communityLabel}><Ionicons name="location-outline" size={15} color={Brand.primary} /><Text style={styles.communityText}>{post.neighbourhood || post.city || 'Community update'}</Text></View><Pressable accessibilityRole="button" onPress={() => report(post)} style={styles.reportButton}><Ionicons name="flag-outline" size={15} color={Brand.textMuted} /><Text style={styles.reportText}>Report</Text></Pressable></View>
    </View>)}
    <Text style={styles.note}>SafeVoice is a community information platform and does not replace emergency services.</Text>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.surfaceSubtle }, content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headerMark: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Brand.surfaceTint, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }, headerMarkText: { ...Type.labelSm, color: Brand.primary },
  intro: { gap: Spacing.one }, title: { ...Type.headlineMd, color: Brand.text }, subtitle: { ...Type.bodyMd, color: Brand.textMuted },
  composer: { backgroundColor: Brand.white, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, padding: Spacing.three, gap: Spacing.two, ...Shadow.soft }, composerTitle: { ...Type.titleMd, color: Brand.text }, input: { minHeight: 100, maxHeight: 180, textAlignVertical: 'top', borderRadius: Radius.field, backgroundColor: Brand.surfaceSubtle, padding: Spacing.three, ...Type.bodyMd, color: Brand.text }, composerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, count: { ...Type.bodySm, color: Brand.textMuted }, publish: { minWidth: 112, height: 42, paddingHorizontal: Spacing.three, borderRadius: Radius.button, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.primary }, publishText: { ...Type.labelMd, color: Brand.white }, pressed: { opacity: 0.75 }, error: { ...Type.bodySm, color: Brand.error },
  feedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.one }, sectionTitle: { ...Type.titleLg, color: Brand.text }, loader: { marginVertical: Spacing.five }, empty: { alignItems: 'center', gap: Spacing.two, padding: Spacing.four, backgroundColor: Brand.white, borderRadius: Radius.lg }, emptyTitle: { ...Type.titleMd, color: Brand.text }, emptyText: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  post: { backgroundColor: Brand.white, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, padding: Spacing.three, gap: Spacing.three, ...Shadow.soft }, postTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two }, avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Brand.surfaceTint, alignItems: 'center', justifyContent: 'center' }, avatarText: { ...Type.titleMd, color: Brand.primary }, author: { flex: 1, gap: 2 }, authorName: { ...Type.labelMd, color: Brand.text }, meta: { ...Type.bodySm, color: Brand.textMuted }, postText: { ...Type.bodyMd, color: Brand.text }, postBottom: { borderTopWidth: 1, borderTopColor: Brand.border, paddingTop: Spacing.two, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, communityLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 }, communityText: { ...Type.bodySm, color: Brand.primary }, reportButton: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5 }, reportText: { ...Type.bodySm, color: Brand.textMuted }, note: { ...Type.bodySm, textAlign: 'center', color: Brand.textMuted, paddingHorizontal: Spacing.two },
});
