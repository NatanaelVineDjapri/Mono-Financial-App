// The small pill that picks a chart's range (account detail, stock detail): the chosen one is solid white.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export function RangePill<T extends string>({ options, value, onChange, testID }: { options: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void; testID: string }) {
  return (
    <View style={styles.pill} accessibilityRole="radiogroup" testID={testID}>
      {options.map(option => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            android_ripple={undefined}
            style={({ pressed }) => [styles.item, selected && styles.selected, pressed && !selected && styles.pressed]}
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
});
