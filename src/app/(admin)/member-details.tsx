/**
 * Admin > Users > one member (Stitch "User Details").
 * Opened with the member's uid: /member-details?uid=...
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { listMembers, setMemberStatus, type Member } from '@/services/admin-service';
import { ApiError } from '@/services/api-client';
import { formatPhone, initials } from '@/services/profile-service';

type Detail = { icon: IconName; label: string; value: string };

/** The lines of the details card. Posts and reports appear once those features exist. */
function detailsOf(member: Member): Detail[] {
  const details: Detail[] = [
    { icon: 'call-outline', label: 'Phone', value: formatPhone(member.phone) },
    { icon: 'mail-outline', label: 'Email', value: member.email },
    { icon: 'location-outline', label: 'Area', value: `${member.neighbourhood}, ${member.city}` },
    {
      icon: 'calendar-outline',
      label: 'Joined',
      value: new Date(member.joinedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    },
  ];
  if (member.postCount !== null) {
    details.push({ icon: 'newspaper-outline', label: 'Posts', value: String(member.postCount) });
  }
  if (member.reportCount !== null) {
    details.push({ icon: 'flag-outline', label: 'Reports received', value: String(member.reportCount) });
  }
  return details;
}

export default function MemberDetailsScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const [member, setMember] = useState<Member | null>(null);
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false); // is the pop-up open?
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      listMembers()
        .then((members) => {
          const found = members.find((one) => one.uid === uid) ?? null;
          setMember(found);
          setError(found ? undefined : 'This member no longer exists.');
        })
        .catch(() => setError("We couldn't load this member. Check your connection and try again."));
    }, [uid]),
  );

  const active = member?.status === 'active';

  function closeDialog() {
    setConfirming(false);
    setActionError(undefined);
  }

  async function changeStatus() {
    if (!member) return;
    setSending(true);
    setActionError(undefined);
    try {
      setMember(await setMemberStatus(member.uid, active ? 'deactivated' : 'active'));
      closeDialog();
    } catch (problem) {
      setActionError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="User details" />
        {!!error && <Text style={styles.error}>{error}</Text>}
        {!member ? (
          !error && <ActivityIndicator color={Brand.primary} style={styles.loading} />
        ) : (
          <>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(member.fullName)}</Text>
              </View>
              <Text style={styles.name}>{member.fullName}</Text>
              <View style={[styles.badge, !active && styles.badgeOff]}>
                <Text style={[styles.badgeText, !active && styles.badgeTextOff]}>{active ? 'Active' : 'Deactivated'}</Text>
              </View>
            </View>
            <View style={styles.card}>
              {detailsOf(member).map((detail, index) => (
                <View key={detail.label} style={[styles.row, index > 0 && styles.divider]}>
                  <Ionicons name={detail.icon} size={18} color={Brand.textMuted} />
                  <Text style={styles.label}>{detail.label}</Text>
                  <Text style={styles.value}>{detail.value}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {member && (
        <>
          <View style={styles.footer}>
            <Button
              title={active ? 'Deactivate' : 'Reactivate'}
              variant={active ? 'primary' : 'outline'}
              onPress={() => setConfirming(true)}
            />
          </View>
          <ConfirmDialog
            visible={confirming}
            title={`${active ? 'Deactivate' : 'Reactivate'} ${member.fullName}?`}
            message={
              active
                ? "They will be signed out and won't be able to sign in until an admin reactivates their account."
                : 'They will be able to sign in and use SafeVoice again.'
            }
            confirmLabel={active ? 'Deactivate' : 'Reactivate'}
            loading={sending}
            error={actionError}
            onConfirm={changeStatus}
            onCancel={closeDialog}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.four },
  error: { ...Type.bodySm, color: Brand.error },
  loading: { marginTop: Spacing.six },
  identity: { alignItems: 'center', gap: Spacing.two },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.headlineMd, color: Brand.primary },
  name: { ...Type.titleLg, color: Brand.text, textAlign: 'center' },
  badge: { paddingHorizontal: 12, paddingVertical: Spacing.one, borderRadius: 999, backgroundColor: Brand.surfaceSubtle },
  badgeOff: { backgroundColor: Brand.primary },
  badgeText: { ...Type.labelSm, color: Brand.textMuted },
  badgeTextOff: { color: Brand.white },
  card: { borderRadius: Radius.button, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Spacing.three },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  label: { ...Type.bodyMd, color: Brand.textMuted },
  value: { ...Type.labelMd, flex: 1, color: Brand.text, textAlign: 'right' },
  footer: { padding: Spacing.four, borderTopWidth: 1, borderTopColor: Brand.border },
});