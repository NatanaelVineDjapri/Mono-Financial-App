// "<Month> expenses": the month's largest categories as cards to swipe through (icon, name, total), under the quick actions.
// The same buckets as the Top categories ring further down (nothing new is computed); a tap opens Reports.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { monthName } from '@/core/date';
import { rp, shown } from '@/core/money';
import type { CategoryStat } from '@/domain/categoryStats';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { monthExpensesTitle, seeAllLabel } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { SectionHeader } from './SectionHeader';

const MAX_CARDS = 6;

export interface CategoryCardsRowProps {
  period: string; // 'YYYY-MM'
  categories: readonly CategoryStat[];
  onOpenReports: () => void;
}

export function CategoryCardsRow({ period, categories, onOpenReports }: CategoryCardsRowProps) {
  const hidden = useHideAmounts(s => s.hidden);
  // the folded "Others" bucket (id -1) is not a category of its own
  const cards = categories.filter(c => c.id !== -1 && c.amountIdr > 0).slice(0, MAX_CARDS);
  if (cards.length === 0) return null;
  return (
    <View style={styles.section} testID="overview-category-cards">
      <SectionHeader title={monthExpensesTitle(monthName(period))} linkLabel={seeAllLabel()} onPress={onOpenReports} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {cards.map(c => (
          <Pressable
            key={c.id}
            onPress={onOpenReports}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}, ${shown(rp(c.amountIdr), hidden)}`}
            android_ripple={undefined}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            testID={`overview-category-card-${c.id}`}
          >
            <View style={styles.top}>
              <Text style={styles.name} numberOfLines={1}>
                {c.label}
              </Text>
              <CategoryIcon iconKey={c.icon} size={20} color={MonoColors.textSecond} />
            </View>
            <Amount value={c.amountIdr} variant="figureS" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  scroll: { paddingHorizontal: 16, gap: 12 },
  card: { width: 156, minHeight: 92, borderRadius: 16, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, padding: 14, justifyContent: 'space-between', gap: 14 },
  pressed: { opacity: 0.7 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { ...MonoText.bodyS, color: MonoColors.textSecond, flexShrink: 1 },
});
