import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthHeader } from '@/components/auth-header';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { AREAS, CITIES } from '@/constants/areas';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { signUp } from '@/services/auth-service';
import { detectArea, LocationError } from '@/services/location-service';
import {
  validateEmail,
  validateFullName,
  validateNewPassword,
  validatePasswordMatch,
  validatePhone,
  validateRequired,
} from '@/utils/validation';

type Field =
  | 'fullName'
  | 'email'
  | 'phone'
  | 'city'
  | 'neighbourhood'
  | 'password'
  | 'confirmPassword'
  | 'acceptedTerms';
type Errors = Partial<Record<Field | 'form' | 'location', string>>;

export default function SignUpScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  /** Clears a field's error as soon as the user changes it. */
  function update<T>(field: Field, setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    };
  }

  function chooseCity(next: string) {
    update('city', setCity)(next);
    if (next !== city) setNeighbourhood(''); // neighbourhoods depend on the city
  }

  async function useMyLocation() {
    setLocating(true);
    setErrors((current) => ({ ...current, location: undefined }));
    try {
      const area = await detectArea();
      setCity(area.city);
      setNeighbourhood(area.neighbourhood);
      setErrors((current) => ({ ...current, city: undefined, neighbourhood: undefined }));
    } catch (error) {
      const message =
        error instanceof LocationError ? error.message : 'Something went wrong. Please choose your area manually.';
      setErrors((current) => ({ ...current, location: message }));
    } finally {
      setLocating(false);
    }
  }

  async function handleSignUp() {
    const nextErrors: Errors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      phone: validatePhone(phone),
      city: validateRequired(city, 'Choose your city.'),
      neighbourhood: validateRequired(neighbourhood, 'Choose your neighbourhood.'),
      password: validateNewPassword(password),
      confirmPassword: validatePasswordMatch(password, confirmPassword),
      acceptedTerms: acceptedTerms ? undefined : 'Please accept the Terms and Privacy Policy.',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setLoading(true);
    try {
      const result = await signUp({ fullName, email, phone, city, neighbourhood, password, acceptedTerms });
      router.push({
        pathname: '/verify-otp',
        params: {
          email: result.email,
          emailSent: String(result.emailSent),
          resendAfter: String(result.resendAfterSeconds),
        },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        // The server's field messages (e.g. "This email already has an account") go under each field.
        setErrors({ ...error.fields, form: Object.keys(error.fields).length ? undefined : error.message });
      } else {
        setErrors({ form: 'Something went wrong. Please try again.' });
      }
    } finally {
      setLoading(false);
    }
  }

  const neighbourhoodOptions = AREAS[city] ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AuthHeader showPrivacyBadge />

          <View style={styles.heading}>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Your identity stays private to the community.</Text>
          </View>

          <View style={styles.form}>
            <TextField
              label="Full name"
              icon="person-outline"
              placeholder="Amina Ndi"
              value={fullName}
              onChangeText={update('fullName', setFullName)}
              error={errors.fullName}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              returnKeyType="next"
            />

            <TextField
              label="Email"
              icon="mail-outline"
              placeholder="amina.ndi@mail.cm"
              value={email}
              onChangeText={update('email', setEmail)}
              error={errors.email}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />

            <TextField
              label="Phone number"
              icon="call-outline"
              prefix="+237"
              placeholder="6 70 00 00 00"
              value={phone}
              onChangeText={update('phone', setPhone)}
              error={errors.phone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={14}
            />

            <View style={styles.area}>
              <View style={styles.areaIntro}>
                <Text style={styles.label}>Your area</Text>
                <Text style={styles.hint}>
                  Used to show you posts and alerts near you. Only your area is shared, never your exact address.
                </Text>
              </View>

              <Pressable
                onPress={useMyLocation}
                disabled={locating}
                accessibilityRole="button"
                style={({ pressed }) => [styles.locationButton, pressed && styles.locationPressed]}>
                {locating ? (
                  <ActivityIndicator color={Brand.primary} />
                ) : (
                  <>
                    <Ionicons name="location-outline" size={20} color={Brand.primary} />
                    <Text style={styles.locationText}>Use my current location</Text>
                  </>
                )}
              </Pressable>
              {!!errors.location && <Text style={styles.error}>{errors.location}</Text>}

              <Text style={styles.or}>or choose manually</Text>

              <View style={styles.areaRow}>
                <SelectField
                  label="City"
                  value={city}
                  options={CITIES}
                  onChange={chooseCity}
                  placeholder="Choose"
                  error={errors.city}
                  allowCustom
                />
                <SelectField
                  label="Neighbourhood"
                  value={neighbourhood}
                  options={neighbourhoodOptions}
                  onChange={update('neighbourhood', setNeighbourhood)}
                  placeholder={city ? 'Choose' : 'City first'}
                  error={errors.neighbourhood}
                  disabled={!city}
                  allowCustom
                />
              </View>
            </View>

            <TextField
              label="Password"
              icon="lock-closed-outline"
              placeholder="Create a strong password"
              value={password}
              onChangeText={update('password', setPassword)}
              error={errors.password}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />

            <TextField
              label="Confirm password"
              icon="lock-closed-outline"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={update('confirmPassword', setConfirmPassword)}
              error={errors.confirmPassword}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />

            <Checkbox
              checked={acceptedTerms}
              onChange={update('acceptedTerms', setAcceptedTerms)}
              error={errors.acceptedTerms}>
              I agree to the{' '}
              <Text style={styles.inlineLink} onPress={() => router.push('/terms')} accessibilityRole="link">
                Terms
              </Text>{' '}
              and{' '}
              <Text style={styles.inlineLink} onPress={() => router.push('/privacy')} accessibilityRole="link">
                Privacy Policy
              </Text>
            </Checkbox>

            {!!errors.form && <Text style={styles.error}>{errors.form}</Text>}

            <Button title="Sign up" onPress={handleSignUp} loading={loading} style={styles.submit} />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/sign-in')} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.footerLink}>Sign in</Text>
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
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  heading: { gap: Spacing.two },
  title: { ...Type.displayMobile, color: Brand.text },
  subtitle: { ...Type.bodyMd, color: Brand.textMuted },
  form: { gap: Spacing.three },
  area: { gap: Spacing.two },
  areaIntro: { gap: Spacing.one },
  label: { ...Type.labelMd, color: Brand.text },
  hint: { ...Type.bodySm, color: Brand.textMuted },
  locationButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Radius.button,
    borderWidth: 1.5,
    borderColor: Brand.primary,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  locationPressed: { backgroundColor: Brand.surfaceTint },
  locationText: { ...Type.labelMd, color: Brand.primary },
  or: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  areaRow: { flexDirection: 'row', gap: 12 },
  inlineLink: { color: Brand.text, textDecorationLine: 'underline' },
  error: { ...Type.bodySm, color: Brand.error },
  submit: { marginTop: Spacing.two },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingTop: Spacing.two,
  },
  footerText: { ...Type.bodyMd, color: Brand.textMuted },
  footerLink: { ...Type.labelMd, color: Brand.primary },
});
