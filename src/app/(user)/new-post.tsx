/**
 * "Share information" (Stitch), opened by the + button of the Home tab.
 * With ?id=<post id> it edits that post instead.
 * Photos and videos are sent when the person taps Share, before the post itself.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MediaPicker } from '@/components/media-picker';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Chip } from '@/components/ui/chip';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { AREAS, CITIES } from '@/constants/areas';
import { POST_CATEGORIES, POST_TEXT_MAX, POST_TITLE_MAX, type PostCategory } from '@/constants/posts';
import { Brand, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { UPLOAD_CANCELLED, UPLOAD_REFUSED, uploadMedia, type MediaDraft } from '@/services/media-service';
import { createPost, getPost, updatePost } from '@/services/posts-service';
import { dayLabel, getMyProfile } from '@/services/profile-service';
import { atTime, clockTime } from '@/utils/time';

type Field = 'category' | 'title' | 'text' | 'city' | 'neighbourhood' | 'happenedAt' | 'media';
type Errors = Partial<Record<Field | 'form', string>>;

const DAYS_OFFERED = 90;
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export default function NewPostScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState<PostCategory>();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [city, setCity] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [day, setDay] = useState(() => new Date());
  const [time, setTime] = useState(() => clockTime(new Date()));
  const [sensitive, setSensitive] = useState(false);
  const [media, setMedia] = useState<MediaDraft[]>([]);
  /** "Sending 1 of 3 · 40%", while files are sent. */
  const [progress, setProgress] = useState<string>();
  /** Files already sent (key -> id), so that trying again doesn't send them twice. */
  const sent = useRef(new Map<string, string>());
  /** Stops the sending: with Cancel, or when the person leaves the page. */
  const sendingControl = useRef<AbortController>(null);
  useEffect(() => () => sendingControl.current?.abort(), []);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);

  /** "Today", "Yesterday", "20 December 2026"... -> the day */
  const days = useMemo(() => {
    const today = new Date();
    return new Map(
      Array.from({ length: DAYS_OFFERED }, (_, i) => {
        const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
        return [dayLabel(date), date] as const;
      }),
    );
  }, []);

  useEffect(() => {
    let active = true;
    async function fill() {
      if (id) {
        const post = await getPost(id);
        if (!active) return;
        setCategory(post.category);
        setTitle(post.title);
        setText(post.text);
        setCity(post.city);
        setNeighbourhood(post.neighbourhood);
        setDay(new Date(post.happenedAt));
        setTime(clockTime(new Date(post.happenedAt)));
        setSensitive(post.sensitive);
        setMedia(
          post.media.map(({ id: fileId, kind, previewUrl, seconds }) => ({
            key: fileId,
            kind,
            previewUri: previewUrl,
            seconds,
            uploadedId: fileId,
          })),
        );
      } else {
        // Start with the person's own area. They can still choose it by hand if this fails.
        const profile = await getMyProfile().catch(() => null);
        if (!active) return;
        setCity(profile?.city ?? '');
        setNeighbourhood(profile?.neighbourhood ?? '');
      }
      setLoaded(true);
    }
    fill().catch((problem) => {
      if (active) setErrors({ form: problem instanceof ApiError ? problem.message : "We couldn't load your post." });
    });
    return () => {
      active = false;
    };
  }, [id]);

  function clear(field: Field) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  /** Sends the files that were not sent yet, one after the other. Returns the ids of all of them. */
  async function sendMedia(signal: AbortSignal) {
    const waiting = media.filter((item) => !item.uploadedId && !sent.current.has(item.key));
    for (const [index, item] of waiting.entries()) {
      const show = (share: number) =>
        setProgress(`Sending ${index + 1} of ${waiting.length} · ${Math.round(share * 100)}%`);
      show(0);
      try {
        sent.current.set(item.key, await uploadMedia(item, show, signal));
      } catch (problem) {
        if (!(problem instanceof ApiError) || problem.code !== UPLOAD_REFUSED) throw problem;
        const which = `${item.kind === 'video' ? 'Video' : 'Photo'} ${media.indexOf(item) + 1}`;
        throw new ApiError(problem.message, problem.code, problem.status, {
          media: `${which} couldn't be added. Remove it and try another one.`,
        });
      }
    }
    // Cancelled between two files: the post must not be shared.
    if (signal.aborted) throw new ApiError('Cancelled.', UPLOAD_CANCELLED, 0);
    return media.map((item) => item.uploadedId ?? sent.current.get(item.key)!);
  }

  async function handleShare() {
    const happenedAt = atTime(day, time);
    const nextErrors: Errors = {
      category: category ? undefined : 'Choose a category.',
      title: title.trim().length >= 3 ? undefined : 'Write a short title (at least 3 characters).',
      text: text.trim().length >= 10 ? undefined : 'Describe what happened (at least 10 characters).',
      city: city ? undefined : 'Choose the city.',
      neighbourhood: neighbourhood ? undefined : 'Choose the neighbourhood.',
      happenedAt: happenedAt <= new Date() ? undefined : 'Choose a time in the past.',
    };
    setErrors(nextErrors);
    if (!category || Object.values(nextErrors).some(Boolean)) return;

    setSending(true);
    const control = new AbortController();
    sendingControl.current = control;
    try {
      const input = {
        category,
        title,
        text,
        city,
        neighbourhood,
        sensitive,
        happenedAt: happenedAt.toISOString(),
        media: await sendMedia(control.signal),
      };
      setProgress(undefined);
      if (id) await updatePost(id, input);
      else await createPost(input);
      router.back(); // the feed reloads by itself
    } catch (problem) {
      setProgress(undefined);
      if (problem instanceof ApiError && problem.code === UPLOAD_CANCELLED) {
        // Their own choice: the form stays as it was.
      } else if (problem instanceof ApiError) {
        if (problem.fields.media && problem.code !== UPLOAD_REFUSED) sent.current.clear(); // the server doesn't have them: send them again
        setErrors({ ...problem.fields, form: Object.keys(problem.fields).length ? undefined : problem.message });
      } else {
        setErrors({ form: 'Something went wrong. Please try again.' });
      }
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* "padding" on Android too: edge-to-edge apps are not resized for the keyboard (Expo guide). */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader title={id ? 'Edit post' : 'Share information'} />

          {!loaded && !errors.form && <ActivityIndicator color={Brand.primary} style={styles.loading} />}

          {loaded && (
            <>
              <View style={styles.group}>
                <Text style={styles.label}>Category</Text>
                <View style={styles.chips}>
                  {POST_CATEGORIES.map((entry) => (
                    <Chip
                      key={entry.value}
                      label={entry.label}
                      selected={category === entry.value}
                      onPress={() => {
                        setCategory(entry.value);
                        clear('category');
                      }}
                    />
                  ))}
                </View>
                {!!errors.category && <Text style={styles.error}>{errors.category}</Text>}
              </View>

              <TextField
                label="Title"
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  clear('title');
                }}
                placeholder="Short title, e.g. Suspicious vehicle"
                maxLength={POST_TITLE_MAX}
                error={errors.title}
              />

              <View style={styles.group}>
                <TextField
                  label="What happened?"
                  value={text}
                  onChangeText={(value) => {
                    setText(value);
                    clear('text');
                  }}
                  placeholder="Describe what you saw or know. Do not include anyone's personal details."
                  maxLength={POST_TEXT_MAX}
                  multiline
                  style={styles.textArea}
                  error={errors.text}
                />
                <Text style={styles.counter}>
                  {text.length} / {POST_TEXT_MAX}
                </Text>
              </View>

              <MediaPicker
                items={media}
                onChange={(items) => {
                  setMedia(items);
                  clear('media');
                }}
                disabled={sending}
                error={errors.media}
              />

              <View style={styles.group}>
                <View style={styles.row}>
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
                <Text style={styles.hint}>Only the area is shown, never an exact address.</Text>
              </View>

              <View style={styles.group}>
                <View style={styles.row}>
                  <SelectField
                    label="When did it happen?"
                    value={dayLabel(day)}
                    options={[...days.keys()]}
                    onChange={(value) => {
                      setDay(days.get(value) ?? day);
                      clear('happenedAt');
                    }}
                  />
                  <SelectField
                    label="Around what time?"
                    value={time}
                    options={TIMES}
                    onChange={(value) => {
                      setTime(value);
                      clear('happenedAt');
                    }}
                  />
                </View>
                {!!errors.happenedAt && <Text style={styles.error}>{errors.happenedAt}</Text>}
              </View>

              <Checkbox checked={sensitive} onChange={setSensitive}>
                This may be upsetting to read. Hide it until people tap to view.
              </Checkbox>
            </>
          )}

          {!!errors.form && <Text style={styles.error}>{errors.form}</Text>}

          {loaded && (
            <View style={styles.send}>
              {!!progress && (
                <View style={styles.progressRow}>
                  <Text style={styles.progress} accessibilityLiveRegion="polite">
                    {progress}
                  </Text>
                  <Pressable onPress={() => sendingControl.current?.abort()} hitSlop={12} accessibilityRole="button">
                    <Text style={styles.cancel}>Cancel</Text>
                  </Pressable>
                </View>
              )}
              <Button title={id ? 'Save changes' : 'Share with community'} onPress={handleShare} loading={sending} />
              <Text style={styles.notice}>
                All SafeVoice members can see your post, with your short name. False reports may lead to account
                suspension.
              </Text>
            </View>
          )}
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
  group: { gap: Spacing.two },
  label: { ...Type.labelMd, color: Brand.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  textArea: { minHeight: 120, paddingVertical: 14, textAlignVertical: 'top' },
  counter: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'right' },
  row: { flexDirection: 'row', gap: 12 },
  hint: { ...Type.bodySm, color: Brand.textMuted },
  error: { ...Type.bodySm, color: Brand.error },
  send: { gap: 12 },
  progressRow: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.three },
  progress: { ...Type.labelMd, color: Brand.text },
  cancel: { ...Type.labelMd, color: Brand.primary },
  notice: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
});
