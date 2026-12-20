import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Brand, Spacing } from '@/constants/theme';

export function SafeVoiceLogo() {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="SafeVoice">
      <View style={styles.badge}>
        <Ionicons name="shield" size={16} color={Brand.primary} />
      </View>
      <Text style={styles.name}>SafeVoice</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Brand.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 18, fontWeight: '600', color: Brand.text },
});