import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Brand, Spacing, Type } from '@/constants/theme';

export function SafeVoiceLogo() {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="SafeVoice">
      <View style={styles.badge}>
        <Ionicons name="shield" size={20} color={Brand.primary} />
      </View>
      <Text style={styles.name}>SafeVoice</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 16,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...Type.titleLg, color: Brand.text },
});