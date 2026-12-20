import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeVoiceLogo } from '@/components/ui/safevoice-logo';
import { Button } from '@/components/ui/button';
import { Brand, Radius, Spacing } from '@/constants/theme';

export default function WelcomeScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      <View style={styles.hero}>
        <Image
          source={require('@/assets/images/welcome-illustration.png')}
          style={styles.illustration}
          contentFit="contain"
          accessibilityLabel="A group of people standing together under a shield"
        />
      </View>

      <SafeAreaView edges={['bottom']} style={styles.content}>
        <SafeVoiceLogo />

        <Text style={styles.title}>Speak up. Stay safe.{'\n'}Stand together.</Text>
        <Text style={styles.subtitle}>
          Share alerts, support your community and get help privately and securely.
        </Text>

        <View style={styles.actions}>
          <Button title="Create account" onPress={() => router.push('/sign-up')} />
          <Button title="Sign in" variant="outline" onPress={() => router.push('/sign-in')} />
        </View>

        <Text style={styles.terms}>
          By continuing you agree to our <Text style={styles.link}>Terms</Text> and{' '}
          <Text style={styles.link}>Privacy Policy</Text>.
        </Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  hero: {
    flex: 1,
    backgroundColor: Brand.heroBackground,
    borderBottomLeftRadius: Radius.hero,
    borderBottomRightRadius: Radius.hero,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
  illustration: { width: '100%', aspectRatio: 450 / 374 },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', color: Brand.text, textAlign: 'center' },
  subtitle: { fontSize: 14, lineHeight: 20, color: Brand.textMuted, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: Spacing.three, marginTop: Spacing.two },
  terms: { fontSize: 12, color: Brand.textMuted, textAlign: 'center' },
  link: { color: Brand.text, textDecorationLine: 'underline' },
});