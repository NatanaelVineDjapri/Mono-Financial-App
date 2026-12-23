// One round action: an icon disc with its label under it. The Overview's action row and the Portfolio's Buy / Sell / Dividend
// row use it; `main` is the larger silver one in the middle of a row, `width` makes it a fixed-width item (a short row that is
// centred instead of stretched across the screen).
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

const DISC = 56;
const DISC_MAIN = 68;

export function RoundAction({ icon, label, onPress, testID, main = false, width }: { icon: IconName; label: string; onPress: () => void; testID: string; main?: boolean; width?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} android_ripple={undefined} style={({ pressed }) => [styles.action, width != null && { flex: 0, width }, pressed && styles.pressed]} testID={testID}>
      <View style={[styles.discSlot, width != null && !main && { height: DISC }]}>
        <View style={[styles.disc, main && styles.discMain]}>
          <Icon name={icon} size={main ? 24 : 20} color={main ? '#0A0A0A' : MonoColors.text} />
        </View>
      </View>
      <Text style={[styles.label, main && styles.labelMain]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1, minHeight: 44, alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.7 },
  discSlot: { height: DISC_MAIN, justifyContent: 'center' },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  discMain: { width: DISC_MAIN, height: DISC_MAIN, borderRadius: DISC_MAIN / 2, backgroundColor: MonoColors.accent, borderWidth: 0 },
  label: { ...MonoText.bodyS, color: MonoColors.textSecond, textAlign: 'center' },
  labelMain: { color: MonoColors.text },
});
