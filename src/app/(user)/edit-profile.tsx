import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { AREAS, CITIES } from '@/constants/areas';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { getMyProfile, updateMyProfile } from '@/services/profile-service';
import { validateFullName, validatePhone, validateRequired } from '@/utils/validation';

type Field = 'fullName' | 'phone' | 'city' | 'neighbourhood';
type Errors = Partial<Record<Field | 'form', string>>;

export default function EditProfileScreen() {
  const [loaded, setLoaded] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMyProfile()
      .then((profile) => {
        setEmail(profile.email);
        setFullName(profile.fullName);
        setPhone(profile.phone.replace(/^\+237/, '')); // the field already shows +237
        setCity(profile.city);
        setNeighbourhood(profile.neighbourhood);
        setLoaded(true);
      })
      .catch(() => setErrors({ form: "We couldn't load your profile. Go back and try again." }));
  }, []);

  function clear(field: Field) {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSave() {
    const nextErrors: Errors = {
      fullName: validateFullName(fullName),
      phone: validatePhone(phone),
      city: validateRequired(city, 'Choose your city.'),
      neighbourhood: validateRequired(neighbourhood, 'Choose your neighbourhood.'),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSaving(true);
    try {
      await updateMyProfile({ fullName, phone, city, neighbourhood });
      router.back(); // the Profile tab reloads when it is shown again
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors({ ...error.fields, form: Object.keys(error.fields).length ? undefined : error.message });
      } else {
        setErrors({ form: 'Something went wrong. Please try again.' });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader title="Edit profile" />

          {!loaded && !errors.form ? (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          ) : (
            <View style={styles.form}>
              <TextField
                label="Full name"
                icon="person-outline"
                value={fullName}
                onChangeText={(value) => {
                  setFullName(value);
                  clear('fullName');
                }}
                error={errors.fullName}
                autoCapitalize="words"
                autoComplete="name"
              />

              <View style={styles.readOnly}>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.readOnlyValue}>{email}</Text>
                <Text style={styles.hint}>To change your email, contact support from Help and support.</Text>
              </View>

              <TextField
                label="Phone number"
                icon="call-outline"
                prefix="+237"
                value={phone}
                onChangeText={(value) => {
                  setPhone(value);
                  clear('phone');
                }}
                error={errors.phone}
                keyboardType="phone-pad"
                maxLength={14}
              />

              <View style={styles.areaRow}>
                <SelectField
                  label="City"
                  value={city}
                  options={CITIES}
                  onChange={(value) => {
                    if (value !== city) setNeighbourhood('');
                    setCity(value);
                    clear('city');
                  }}
                  error={errors.city}
                  allowCustom
                />
                <SelectField
                  label="Neighbourhood"
                  value={neighbourhood}
                  options={AREAS[city] ?? []}
                  onChange={(value) => {
                    setNeighbourhood(value);
                    clear('neighbourhood');
                  }}
                  placeholder={city ? 'Choose' : 'City first'}
                  disabled={!city}
                  error={errors.neighbourhood}
                  allowCustom
                />
              </View>
              <Text style={styles.hint}>Only your area is shared, never your exact address.</Text>
            </View>
          )}

          {!!errors.form && <Text style={styles.error}>{errors.form}</Text>}

          <Button title="Save changes" onPress={handleSave} loading={saving} disabled={!loaded} style={styles.save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.four },
  loading: { marginTop: Spacing.six },
  form: { gap: Spacing.three },
  label: { ...Type.labelMd, color: Brand.text },
  readOnly: { gap: Spacing.one },
  readOnlyValue: {
    ...Type.bodyMd,
    color: Brand.textMuted,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    borderRadius: Radius.field,
    backgroundColor: Brand.surfaceSubtle,
  },
  hint: { ...Type.bodySm, color: Brand.textMuted },
  areaRow: { flexDirection: 'row', gap: 12 },
  error: { ...Type.bodySm, color: Brand.error },
  save: { marginTop: 'auto' },
});
