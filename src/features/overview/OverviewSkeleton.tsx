// What the Overview shows while its figures are still being read: the same blocks in the same places as the loaded screen (the
// centred net worth with its chart and range pill, the five actions, the analysis banner, the category cards, the recent
// transactions and the account card), as plain dark shapes with no text and no figures. The screen is never empty, and when the
// real content arrives it takes the place of these without anything jumping. Static on purpose: it exists for a moment, and a
// moving placeholder would cost more than it gives.
import { StyleSheet, View } from 'react-native';

import { MonoColors } from '@/theme/tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

// The net worth page: label, subtitle, the balance, the change chip, the chart, the range pill and the pager dots.
export function HeroSkeleton() {
  return (
    <View style={styles.hero} {...hidden} testID="overview-hero-skeleton">
      <View style={[styles.bar, styles.center, { width: 96, height: 12 }]} />
      <View style={[styles.bar, styles.center, { width: 150, height: 14 }]} />
      <View style={[styles.bar, styles.center, { width: 236, height: 40, borderRadius: 10, marginTop: 6 }]} />
      <View style={[styles.bar, styles.center, { width: 190, height: 28, borderRadius: 14 }]} />
      <View style={[styles.bar, { height: 96, borderRadius: 14, marginTop: 10, marginHorizontal: 0 }]} />
      <View style={[styles.block, { height: 48, borderRadius: 16, marginTop: 6 }]} />
      <View style={styles.dots}>
        <View style={[styles.bar, { width: 16, height: 6, borderRadius: 3 }]} />
        {Array.from({ length: 4 }, (_, i) => (
          <View key={i} style={[styles.bar, { width: 6, height: 6, borderRadius: 3 }]} />
        ))}
      </View>
    </View>
  );
}

// Under the pager: the action row, the analysis banner, the category cards, the recent transactions and the account card.
export function BelowHeroSkeleton() {
  return (
    <View style={styles.below} {...hidden} testID="overview-below-skeleton">
      <View style={styles.actions}>
        {[56, 56, 68, 56, 56].map((size, i) => (
          <View key={i} style={styles.action}>
            <View style={[styles.block, { width: size, height: size, borderRadius: size / 2 }]} />
            <View style={[styles.bar, { width: 40, height: 10 }]} />
          </View>
        ))}
      </View>

      <View style={[styles.block, styles.banner]} />

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={[styles.bar, { width: 140, height: 18 }]} />
          <View style={[styles.bar, { width: 48, height: 12 }]} />
        </View>
        <View style={styles.cards}>
          {Array.from({ length: 3 }, (_, i) => (
            <View key={i} style={[styles.block, styles.categoryCard]} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={[styles.bar, { width: 170, height: 18 }]} />
          <View style={[styles.bar, { width: 48, height: 12 }]} />
        </View>
        <View style={[styles.block, styles.list]}>
          {Array.from({ length: 3 }, (_, i) => (
            <View key={i} style={styles.listRow}>
              <View style={[styles.bar, { width: 40, height: 40, borderRadius: 14 }]} />
              <View style={styles.lines}>
                <View style={[styles.bar, { width: '55%', height: 14 }]} />
                <View style={[styles.bar, { width: '30%', height: 11 }]} />
              </View>
              <View style={[styles.bar, { width: 64, height: 14 }]} />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={[styles.bar, { width: 120, height: 18 }]} />
          <View style={[styles.bar, { width: 48, height: 12 }]} />
        </View>
        <View style={[styles.block, styles.accountCard]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  center: { alignSelf: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  block: { backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border },
  bar: { backgroundColor: MonoColors.raised, borderRadius: 6 },
  below: { gap: 20, paddingTop: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12 },
  action: { alignItems: 'center', gap: 8, width: 68 },
  banner: { height: 68, marginHorizontal: 16, borderRadius: 16 },
  section: { gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  cards: { flexDirection: 'row', gap: 12, paddingLeft: 16, overflow: 'hidden' },
  categoryCard: { width: 156, height: 92, borderRadius: 16 },
  list: { marginHorizontal: 16, borderRadius: 16, padding: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 10 },
  lines: { flex: 1, gap: 8 },
  accountCard: { height: 189, width: 300, borderRadius: 16, alignSelf: 'center' },
});
