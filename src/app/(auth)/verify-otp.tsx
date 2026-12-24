import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthHeader } from '@/components/auth-header';
import { Button } from '@/components/ui/button';
import { OtpInput } from '@/components/ui/otp-input';
import { Brand, Spacing, Type } from '@/constants/theme';
import { formatSeconds, useCountdown } from '@/hooks/use-countdown';
import { ApiError } from '@/services/api-client';
import { resendOtp, resendSignInCode, verifyOtp, verifySignIn } from '@/services/auth-service';

/**
 * Two uses:
 *  - after sign-up: verify the email (purpose missing or "verify")
 *  - admin sign-in: two-factor code (purpose "sign-in", with the challenge from the sign-in step)
 */
export default function VerifyOtpScreen() {
  const params = useLocalSearchParams<{
    email?: string;
    emailSent?: string;
    resendAfter?: string;
    purpose?: string;
    challenge?: string;
  }>();
  const email = params.email ?? '';
  const emailWasSent = params.emailSent !== 'false';
  const isSignIn = params.purpose === 'sign-in';
  const challenge = params.challenge ?? '';

  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string | undefined>(
    emailWasSent ? undefined : "We couldn't send the code. Tap Resend to try again.",
  );
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const countdown = useCountdown(emailWasSent ? Number(params.resendAfter ?? 100) : 0);

  async function handleVerify(value = code) {
    if (value.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setVerifying(true);
    setError(undefined);
    try {
      if (isSignIn) {
        await verifySignIn(email, value, challenge);
        return; // the root layout sees the new session and opens the admin dashboard
      }
      await verifyOtp(email, value);
      router.replace({ pathname: '/sign-in', params: { email, verified: '1' } });
    } catch (caught) {
      setCode('');
      if (caught instanceof ApiError && caught.code === 'SIGN_IN_EXPIRED') {
        router.replace({ pathname: '/sign-in', params: { email } });
      } else if (caught instanceof ApiError && caught.code === 'OTP_INVALID') {
        const left = Number(caught.data.attemptsLeft ?? 0);
        setError(
          left > 0
            ? `That code is not correct. ${left} ${left === 1 ? 'try' : 'tries'} left.`
            : 'Too many wrong codes. Tap Resend for a new one.',
        );
      } else {
        setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    setResending(true);
    setError(undefined);
    try {
      const result = isSignIn ? await resendSignInCode(email, challenge) : await resendOtp(email);
      countdown.restart(result.resendAfterSeconds);
      setCode('');
      setInfo('A new code is on its way. Check your inbox and spam folder.');
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'OTP_TOO_SOON') {
        countdown.restart(Number(caught.data.retryAfterSeconds ?? 100));
      } else if (caught instanceof ApiError && caught.code === 'ALREADY_VERIFIED') {
        router.replace({ pathname: '/sign-in', params: { email, verified: '1' } });
        return;
      } else if (caught instanceof ApiError && caught.code === 'SIGN_IN_EXPIRED') {
        router.replace({ pathname: '/sign-in', params: { email } });
        return;
      } else {
        setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AuthHeader />

          <View style={styles.hero}>
            <View style={styles.iconCircle}>
              <Ionicons name="mail-outline" size={40} color={Brand.primary} />
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed" size={16} color={Brand.white} />
              </View>
            </View>

            <View style={styles.heading}>
              <Text style={styles.title}>{isSignIn ? "Confirm it's you" : 'Check your email'}</Text>
              <Text style={styles.subtitle}>
                {isSignIn ? 'For your security, enter the sign-in code sent to ' : 'Enter the 6-digit code sent to '}
                <Text style={styles.email}>{email}</Text>
              </Text>
            </View>

            <OtpInput
              value={code}
              onChange={(next) => {
                setCode(next);
                if (error) setError(undefined);
              }}
              error={!!error}
              onComplete={handleVerify}
            />

            {!!error && <Text style={styles.error}>{error}</Text>}
            {!!info && !error && <Text style={styles.info}>{info}</Text>}

            <View style={styles.resendRow}>
              <Text style={styles.muted}>{"Didn't get the code? "}</Text>
              {countdown.seconds > 0 ? (
                <Text style={styles.link}>Resend in {formatSeconds(countdown.seconds)}</Text>
              ) : (
                <Pressable onPress={handleResend} disabled={resending} accessibilityRole="button" hitSlop={8}>
                  <Text style={[styles.link, resending && styles.dim]}>{resending ? 'Sending…' : 'Resend'}</Text>
                </Pressable>
              )}
            </View>

            <Button
              title={isSignIn ? 'Sign in' : 'Verify'}
              onPress={() => handleVerify()}
              loading={verifying}
              style={styles.verify}
            />
          </View>

          <Text style={styles.footer}>
            {isSignIn
              ? 'Administrator accounts always confirm sign-in with an email code (two-factor authentication).'
              : 'Your email is only used for account security and never shared publicly.'}
          </Text>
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
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.five,
  },
  hero: { alignItems: 'center', gap: Spacing.four },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Brand.primary,
    borderWidth: 2,
    borderColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { alignItems: 'center', gap: Spacing.two },
  title: { ...Type.displayMobile, color: Brand.text, textAlign: 'center' },
  subtitle: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
  email: { ...Type.labelMd, color: Brand.text },
  error: { ...Type.bodySm, color: Brand.error, textAlign: 'center' },
  info: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  resendRow: { flexDirection: 'row', alignItems: 'center' },
  muted: { ...Type.bodyMd, color: Brand.textMuted },
  link: { ...Type.labelMd, color: Brand.primary },
  dim: { opacity: 0.6 },
  verify: { alignSelf: 'stretch' },
  footer: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center', marginTop: 'auto' },
});
