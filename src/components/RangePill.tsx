// The small pill that picks a chart's range (account detail, stock detail): the chosen one is solid white.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export function RangePill<T extends string>({ options, value, onChange, testID, disabled = [] }: { options: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void; testID: string; disabled?: readonly T[] }) {
  return (
    <View style={styles.pill} accessibilityRole="radiogroup" testID={testID}>
      {options.map(option => {
        const selected = option.key === value;
        const off = disabled.includes(option.key);
        return (
          <Pressable
            key={option.key}
            onPress={() => !off && onChange(option.key)}
            disabled={off}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, disabled: off }}
            android_ripple={undefined}
            style={({ pressed }) => [styles.item, selected && styles.selected, pressed && !selected && !off && styles.pressed, off && styles.off]}
            testID={`${testID}-${option.key}`}
          >
            <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', minHeight: 44, padding: 4, borderRadius: 22, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border },
  item: { flex: 1, minHeight: 36, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  selected: { backgroundColor: MonoColors.text },
  text: { ...MonoText.bodyStrong, color: MonoColors.textSecond },
  textSelected: { color: MonoColors.bg },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.35 },
});
