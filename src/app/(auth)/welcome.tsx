import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { Button } from '@/components/ui/button';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

export default function WelcomeScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      <View style={styles.hero}>
        <Image
          source={require('@/assets/images/welcome-illustration.png')}
          style={styles.illustration}
          contentFit="cover"
          contentPosition={{ top: '72%', left: '50%' }}
          accessibilityLabel="Community members standing together under a protective shield"
        />
      </View>

      <SafeAreaView edges={['bottom']} style={styles.content}>
        <SafeVoiceLogo />

        <View style={styles.message}>
          <Text style={styles.title}>Speak up. Stay safe.{'\n'}Stand together.</Text>
          <Text style={styles.subtitle}>
            Share alerts, support your community and get help privately and securely.
          </Text>
        </View>

        <View style={styles.actions}>
          <Button title="Create account" onPress={() => router.push('/sign-up')} />
          <Button title="Sign in" variant="outline" onPress={() => router.push('/sign-in')} />
        </View>

        <Text style={styles.terms}>
          By continuing you agree to our{' '}
          <Text style={styles.link} onPress={() => router.push('/terms')} accessibilityRole="link">
            Terms
          </Text>{' '}
          and{' '}
          <Text style={styles.link} onPress={() => router.push('/privacy')} accessibilityRole="link">
            Privacy Policy
          </Text>
          .
        </Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  hero: {
    flex: 1,
    minHeight: 380,
    backgroundColor: Brand.surfaceTint,
    borderBottomLeftRadius: Radius.hero,
    borderBottomRightRadius: Radius.hero,
    overflow: 'hidden',
  },
  illustration: { width: '100%', height: '100%' },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  message: { alignItems: 'center', gap: Spacing.two },
  title: { ...Type.displayMobile, color: Brand.text, textAlign: 'center' },
  subtitle: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: 12, paddingTop: Spacing.one },
  terms: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  link: { color: Brand.text, textDecorationLine: 'underline' },
});
