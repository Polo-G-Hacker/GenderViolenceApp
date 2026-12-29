import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionSheet } from '@/components/ui/action-sheet';
import { MEDIA_MAX, VIDEO_SECONDS_MAX } from '@/constants/posts';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { chooseFromGallery, openCamera, type MediaDraft } from '@/services/media-service';
import { videoLength } from '@/utils/time';

type Props = {
  items: MediaDraft[];
  onChange: (items: MediaDraft[]) => void;
  /** While the files are being sent. */
  disabled?: boolean;
  error?: string;
};

/** iPhones can't open the camera or the gallery while the menu is still closing. */
const MENU_CLOSING_MS = Platform.OS === 'ios' ? 500 : 0;

/** "Photos and videos" in the Share information form: the chosen files, and a button to add more. */
export function MediaPicker({ items, onChange, disabled = false, error }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [problem, setProblem] = useState<string>();
  const left = MEDIA_MAX - items.length;

  async function add(pick: () => ReturnType<typeof chooseFromGallery>) {
    setMenuOpen(false);
    setProblem(undefined);
    if (MENU_CLOSING_MS) await new Promise((resolve) => setTimeout(resolve, MENU_CLOSING_MS));
    try {
      const picked = await pick();
      setProblem(picked.error);
      if (picked.drafts.length > 0) onChange([...items, ...picked.drafts]);
    } catch {
      setProblem("We couldn't open it. Please try again.");
    }
  }

  const message = error ?? problem;
  const heavyMb = items.reduce((sum, item) => sum + (item.heavyMb ?? 0), 0);

  return (
    <View style={styles.group}>
      <Text style={styles.label}>Photos and videos (optional)</Text>
      <View style={styles.tiles}>
        {items.map((item, index) => {
          const name = `${item.kind === 'video' ? 'video' : 'photo'} ${index + 1}`;
          return (
            <View key={item.key} style={[styles.tile, styles.filled]}>
              {item.previewUri ? (
                <Image source={item.previewUri} style={styles.fill} contentFit="cover" accessibilityLabel={name} />
              ) : (
                <Ionicons name="videocam" size={28} color={Brand.white} accessibilityLabel={name} />
              )}
              {item.kind === 'video' && item.seconds !== null && (
                <Text style={styles.seconds}>{videoLength(item.seconds)}</Text>
              )}
              {!disabled && (
                <Pressable
                  onPress={() => {
                    setProblem(undefined);
                    onChange(items.filter((other) => other.key !== item.key));
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name}`}
                  style={styles.remove}>
                  <Ionicons name="close" size={16} color={Brand.white} />
                </Pressable>
              )}
            </View>
          );
        })}
        {left > 0 && (
          <Pressable
            onPress={() => setMenuOpen(true)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Add photos or videos"
            style={({ pressed }) => [styles.tile, styles.add, pressed && styles.pressed, disabled && styles.disabled]}>
            <Ionicons name="camera-outline" size={24} color={Brand.primary} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        )}
      </View>
      {!!message && <Text style={styles.error}>{message}</Text>}
      {heavyMb > 0 && (
        <Text style={styles.heavy}>
          About {heavyMb} MB to send. This can take several minutes and use your data. A shorter video is faster.
        </Text>
      )}
      <Text style={styles.hint}>
        Up to {MEDIA_MAX}, videos of {VIDEO_SECONDS_MAX} seconds at most. Hidden location data is removed. Avoid showing the
        faces of victims or children.
      </Text>

      <ActionSheet
        visible={menuOpen}
        actions={[
          { icon: 'images-outline', label: 'Choose from gallery', onPress: () => add(() => chooseFromGallery(left)) },
          { icon: 'camera-outline', label: 'Take a photo', onPress: () => add(() => openCamera('image')) },
          { icon: 'videocam-outline', label: 'Record a video', onPress: () => add(() => openCamera('video')) },
        ]}
        onCancel={() => setMenuOpen(false)}
      />
    </View>
  );
}

const SIZE = 76;

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  label: { ...Type.labelMd, color: Brand.text },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { width: SIZE, height: SIZE, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: Brand.text, overflow: 'hidden' },
  fill: { width: SIZE, height: SIZE },
  add: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: Brand.outline, backgroundColor: Brand.white },
  pressed: { backgroundColor: Brand.surfaceTint },
  disabled: { opacity: 0.5 },
  addText: { ...Type.labelMd, color: Brand.primary },
  seconds: { ...Type.labelSm, position: 'absolute', left: 6, bottom: 4, color: Brand.white },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(31,31,31,0.7)',
  },
  error: { ...Type.bodySm, color: Brand.error },
  heavy: { ...Type.bodySm, color: Brand.text },
  hint: { ...Type.bodySm, color: Brand.textMuted },
});
