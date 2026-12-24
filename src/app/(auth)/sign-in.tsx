import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { resendOtp, signIn } from '@/services/auth-service';
import { validateEmail, validateRequiredPassword } from '@/utils/validation';

type Errors = { identifier?: string; password?: string; form?: string };

export default function SignInScreen() {
  const params = useLocalSearchParams<{ email?: string; verified?: string }>();
  const [identifier, setIdentifier] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    const nextErrors: Errors = {
      identifier: validateEmail(identifier),
      password: validateRequiredPassword(password),
    };
    setErrors(nextErrors);
    if (nextErrors.identifier || nextErrors.password) return;

    setLoading(true);
    try {
      const twoFactor = await signIn(identifier, password);
      if (twoFactor) {
        // Admin: confirm with the code sent by email (two-factor authentication).
        router.push({
          pathname: '/verify-otp',
          params: {
            purpose: 'sign-in',
            email: twoFactor.email,
            challenge: twoFactor.challenge,
            resendAfter: String(twoFactor.resendAfterSeconds),
          },
        });
        return;
      }
      // User: nothing else to do. The root layout sees the new session and opens the right dashboard.
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        await goVerify(String(error.data.email ?? identifier));
        return;
      }
      setErrors({ form: error instanceof ApiError ? error.message : 'We could not sign you in. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  /** The password was right but the email is not verified yet: send a code and go to the OTP screen. */
  async function goVerify(email: string) {
    let resendAfter = 100;
    let emailSent = true;
    try {
      resendAfter = (await resendOtp(email)).resendAfterSeconds;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'OTP_TOO_SOON') {
        resendAfter = Number(error.data.retryAfterSeconds ?? 100);
      } else {
        emailSent = false;
      }
    }
    router.push({
      pathname: '/verify-otp',
      params: { email, emailSent: String(emailSent), resendAfter: String(resendAfter) },
    });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}>
            <SafeVoiceLogo />
          </View>

          <View style={styles.heading}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in privately to stay connected with your community.</Text>
          </View>

          {params.verified === '1' && (
            <View style={styles.success} accessibilityRole="alert">
              <Text style={styles.successText}>Your email is verified. Sign in to continue.</Text>
            </View>
          )}

          <View style={styles.form}>
            <TextField
              label="Email"
              icon="person-outline"
              placeholder="amina.ndi@mail.cm"
              value={identifier}
              onChangeText={setIdentifier}
              error={errors.identifier}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
            />

            <TextField
              label="Password"
              icon="lock-closed-outline"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              error={errors.password}
              secure
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleSignIn}
            />

            <Pressable
              style={styles.forgot}
              onPress={() => router.push('/forgot-password')}
              accessibilityRole="link"
              hitSlop={8}>
              <Text style={styles.linkText}>Forgot password?</Text>
            </Pressable>

            {!!errors.form && <Text style={styles.formError}>{errors.form}</Text>}

            <Button title="Sign in" onPress={handleSignIn} loading={loading} />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>New here? </Text>
            <Pressable onPress={() => router.replace('/sign-up')} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.linkText}>Create account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.four,
    gap: Spacing.five,
  },
  logo: { alignItems: 'center', paddingTop: 12 },
  heading: { gap: Spacing.two },
  title: { ...Type.headlineLg, color: Brand.text },
  subtitle: { ...Type.bodyMd, color: Brand.textMuted },
  success: { backgroundColor: Brand.surfaceTint, borderRadius: Radius.field, padding: Spacing.three },
  successText: { ...Type.labelMd, color: Brand.primary },
  form: { gap: Spacing.three },
  forgot: { alignSelf: 'flex-end' },
  linkText: { ...Type.labelMd, color: Brand.primary },
  formError: { ...Type.bodySm, color: Brand.error },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 'auto' },
  footerText: { ...Type.bodyMd, color: Brand.textMuted },
});
