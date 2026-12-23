// One circle on the map (board Map): red for spending, green for income, silver for a group of places with its number of
// records. A single place shows its main category's icon in the circle. The amount sits in a pill under the circle, drawn by the app with IBM Plex Sans (no map text layer). Colour
// only repeats what the sign already says (CLAUDE.md rule 5); hidden amounts mask the pill through Amount.
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export type MarkerTone = 'expense' | 'income' | 'cluster';

// The board's fills: the line colour at 16 % opacity.
const FILL: Record<MarkerTone, string> = {
  expense: 'rgba(255,107,107,0.16)',
  income: 'rgba(74,222,128,0.16)',
  cluster: 'rgba(199,205,214,0.16)',
};
const LINE: Record<MarkerTone, string> = { expense: MonoColors.negative, income: MonoColors.positive, cluster: MonoColors.accent };

export interface MapMarkerProps {
  tone: MarkerTone;
  radius: number;
  total: number;
  count: number; // shown inside a cluster
  iconKey?: string | null; // a place's main category icon; left out, the circle shows a dot
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}

export const MapMarker = memo(function MapMarker({ tone, radius, total, count, iconKey, accessibilityLabel, onPress, testID }: MapMarkerProps) {
  const size = radius * 2;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={8} style={styles.wrap} testID={testID}>
      <View style={[styles.circle, { width: size, height: size, borderRadius: radius, backgroundColor: FILL[tone], borderColor: LINE[tone] }]}>
        {tone === 'cluster' ? (
          <Text style={styles.count}>{count}</Text>
        ) : iconKey === undefined ? (
          <View style={[styles.dot, { backgroundColor: LINE[tone] }]} />
        ) : (
          <CategoryIcon iconKey={iconKey} size={Math.round(radius * 0.85)} color={LINE[tone]} />
        )}
      </View>
      <View style={styles.pill}>
        <Amount value={total} sign kind={tone === 'cluster' ? undefined : tone} variant="chip" style={tone === 'cluster' ? CLUSTER_PILL_TEXT : styles.pillText} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  circle: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  count: { ...MonoText.chip, fontSize: 15, lineHeight: 20, color: MonoColors.text },
  pill: { marginTop: 4, minHeight: 20, paddingHorizontal: 8, borderRadius: 10, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, justifyContent: 'center' },
  pillText: { fontSize: 11, lineHeight: 16 },
  pillCluster: { color: MonoColors.accent },
});

const CLUSTER_PILL_TEXT = { ...styles.pillText, ...styles.pillCluster };
