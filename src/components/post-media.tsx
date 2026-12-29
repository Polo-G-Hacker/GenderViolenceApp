import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MediaViewer } from '@/components/media-viewer';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import type { PostMedia as MediaItem } from '@/services/posts-service';
import { videoLength } from '@/utils/time';

/** In the feed: the first photo or video, and how many more there are. Tapping it opens the post, like the text. */
export function MediaPreview({ media }: { media: MediaItem[] }) {
  if (media.length === 0) return null;
  return (
    <View>
      <Picture item={media[0]} label={labelOf(media, 0)} />
      {media.length > 1 && <Text style={[styles.badge, styles.more]}>+{media.length - 1}</Text>}
    </View>
  );
}

/** On the post page: every photo and video. A tap opens it on the whole screen; a video is only loaded then. */
export function MediaGallery({ media }: { media: MediaItem[] }) {
  const [open, setOpen] = useState<MediaItem | null>(null);
  if (media.length === 0) return null;
  return (
    <View style={styles.gallery}>
      {media.map((item, index) => (
        <Pressable
          key={item.id}
          onPress={() => setOpen(item)}
          accessibilityRole="button"
          accessibilityLabel={`Open ${labelOf(media, index)}`}>
          <Picture item={item} />
        </Pressable>
      ))}
      <MediaViewer item={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function Picture({ item, label }: { item: MediaItem; label?: string }) {
  // Very tall and very wide files are cropped here; the whole file is in the viewer.
  const aspectRatio = item.width && item.height ? Math.min(Math.max(item.width / item.height, 0.8), 1.91) : 1.5;
  return (
    <View style={[styles.picture, { aspectRatio }]}>
      <Image
        source={item.previewUrl}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
        recyclingKey={item.id}
        accessibilityLabel={label}
      />
      {item.kind === 'video' && (
        <>
          <View style={styles.play}>
            <Ionicons name="play" size={28} color={Brand.white} style={styles.playIcon} />
          </View>
          {item.seconds !== null && <Text style={[styles.badge, styles.seconds]}>{videoLength(item.seconds)}</Text>}
        </>
      )}
    </View>
  );
}

function labelOf(media: MediaItem[], index: number) {
  return `${media[index].kind === 'video' ? 'video' : 'photo'} ${index + 1} of ${media.length}`;
}

const DARK = 'rgba(31,31,31,0.7)';

const styles = StyleSheet.create({
  gallery: { gap: Spacing.two },
  picture: {
    width: '100%',
    borderRadius: Radius.button,
    overflow: 'hidden',
    backgroundColor: Brand.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DARK,
  },
  playIcon: { marginLeft: 4 },
  badge: {
    ...Type.labelMd,
    position: 'absolute',
    color: Brand.white,
    backgroundColor: DARK,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  more: { top: Spacing.two, right: Spacing.two },
  seconds: { left: Spacing.two, bottom: Spacing.two },
});
