import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { useAuth } from '@/providers/auth-provider';
import { signOut } from '@/services/auth-service';
import { getMyProfile, type Profile } from '@/services/profile-service';

export type DashboardItem = { icon: IconName; title: string; description: string };

type Props = {
  badge: string;
  intro: string;
  items: DashboardItem[];
  /** Users sign out from the Profile tab; the admin dashboard keeps its own button. */
  showSignOut?: boolean;
};

/**
 * TEMPORARY dashboard used by the user and admin home screens until the
 * real features (feed, reports, moderation...) are built by the team.
 */
export function DashboardPlaceholder({ badge, intro, items, showSignOut = true }: Props) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (user) getMyProfile().then(setProfile).catch(() => setProfile(null));
  }, [user]);

  const name = profile?.fullName ?? user?.displayName ?? '';
  const firstName = name.trim().split(/\s+/)[0] || 'there';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <SafeVoiceLogo />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        </View>

        <View style={styles.heading}>
          <Text style={styles.title}>Hello, {firstName}</Text>
          <Text style={styles.subtitle}>{intro}</Text>
          {!!profile && (
            <View style={styles.area}>
              <Ionicons name="location-outline" size={16} color={Brand.primary} />
              <Text style={styles.areaText}>
                {profile.neighbourhood}, {profile.city}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.grid}>
          {items.map((item) => (
            <View key={item.title} style={styles.card}>
              <View style={styles.cardIcon}>
                <Ionicons name={item.icon} size={22} color={Brand.primary} />
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardDescription}>{item.description}</Text>
              </View>
              <Text style={styles.soon}>Soon</Text>
            </View>
          ))}
        </View>

        {showSignOut && (
          <Button
            title="Sign out"
            variant="outline"
            loading={signingOut}
            onPress={async () => {
              setSigningOut(true);
              await signOut().finally(() => setSigningOut(false));
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four, paddingBottom: Spacing.six },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 999,
    backgroundColor: Brand.surfaceTint,
  },
  badgeText: { ...Type.labelSm, color: Brand.primary },
  heading: { gap: Spacing.two },
  title: { ...Type.displayMobile, color: Brand.text },
  subtitle: { ...Type.bodyMd, color: Brand.textMuted },
  area: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  areaText: { ...Type.labelMd, color: Brand.text },
  grid: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { ...Type.titleMd, color: Brand.text },
  cardDescription: { ...Type.bodySm, color: Brand.textMuted },
  soon: { ...Type.labelSm, color: Brand.textMuted },
});
