import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, Spacing, Type } from '@/constants/theme';
import type { PostMedia } from '@/services/posts-service';

type Props = {
  /** null = closed */
  item: PostMedia | null;
  onClose: () => void;
};

/** One photo or video on the whole screen. */
export function MediaViewer({ item, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!item} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={28} color={Brand.white} />
        </Pressable>
        {item?.kind === 'image' && (
          <Image
            source={item.url}
            placeholder={item.previewUrl}
            placeholderContentFit="contain"
            style={styles.media}
            contentFit="contain"
            accessibilityLabel="Photo"
          />
        )}
        {item?.kind === 'video' && <Video url={item.url} />}
      </View>
    </Modal>
  );
}

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url, (created) => created.play());
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  return (
    <>
      <VideoView player={player} style={styles.media} contentFit="contain" nativeControls />
      {status === 'error' && (
        <Text style={styles.error}>This video can&apos;t be played right now. Check your connection.</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.text },
  close: { alignSelf: 'flex-end', width: 48, height: 48, margin: Spacing.two, alignItems: 'center', justifyContent: 'center' },
  media: { flex: 1, width: '100%' },
  error: { ...Type.bodyMd, color: Brand.white, textAlign: 'center', padding: Spacing.four },
});
