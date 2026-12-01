// The Portfolio card on the Overview (the owner asked for a way in besides More): the market value of the stocks counted
// in "All", how far it is from what was paid (a chip with the percentage), and the two figures behind it. No stock names or
// logos (the owner asked). Without stocks, an invitation. Reads stored prices only: nothing is fetched from the Overview.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { pct, rp, shown, shownPct } from '@/core/money';
import { totalsOf } from '@/domain/portfolio';
import { CHIP_FILL_NEGATIVE, CHIP_FILL_POSITIVE } from '@/features/overview/palette';
import { Triangle } from '@/features/overview/parts';
import { SectionHeader } from '@/features/overview/SectionHeader';
import { portfolioCardEmpty, portfolioCardOpen, portfolioInvested, portfolioMarketValue, portfolioStocks, portfolioTitle, stockUnrealized } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { profitColor } from './parts';
import { usePortfolio } from './usePortfolio';

export function PortfolioCard({ onOpen }: { onOpen: () => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  const { data } = usePortfolio();
  if (!data?.holdings) return null;

  const counted = new Set(data.portfolios.filter(p => p.in_total === 1).map(p => p.id));
  const held = data.holdings.filter(h => h.qty_e4 > 0 && counted.has(h.portfolio_id));
  const totals = totalsOf(held);
  const stocks = new Set(held.map(h => h.symbol)).size;
  const profit = totals.profit;
  const profitText = profit == null ? null : shown(rp(profit, true), hidden);
  const percent = totals.profitBp == null ? null : shownPct(pct(totals.profitBp, true), hidden);

  const label =
    held.length === 0
      ? `${portfolioTitle()}. ${portfolioCardEmpty()}`
      : [
          portfolioTitle(),
          `${portfolioMarketValue()} ${shown(rp(totals.value), hidden)}`,
          `${portfolioInvested()} ${shown(rp(totals.cost), hidden)}`,
          profitText && `${stockUnrealized()} ${profitText}${percent ? ` ${percent}` : ''}`,
          portfolioStocks(stocks),
        ]
          .filter(Boolean)
          .join(', ');

  return (
    <View style={styles.section} testID="overview-portfolio">
      <SectionHeader title={portfolioTitle()} linkLabel={portfolioCardOpen()} onPress={onOpen} />
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => pressed && styles.pressed} testID="overview-portfolio-open">
        <Card style={styles.card}>
          {held.length === 0 ? (
            <View style={styles.emptyRow}>
              <Icon name="trend" color={MonoColors.accent} />
              <Text style={styles.empty}>{portfolioCardEmpty()}</Text>
              <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
            </View>
          ) : (
            <>
              <View style={styles.head}>
                <Text style={[styles.cap, styles.grow]}>{portfolioMarketValue()}</Text>
                <Text style={styles.meta}>{portfolioStocks(stocks)}</Text>
                <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
              </View>
              <View style={styles.valueRow}>
                <Amount value={totals.value} variant="displayS" />
                {profit != null && percent != null && (
                  <View style={[styles.chip, { backgroundColor: profit > 0 ? CHIP_FILL_POSITIVE : profit < 0 ? CHIP_FILL_NEGATIVE : MonoColors.surface }]}>
                    {profit !== 0 && <Triangle up={profit > 0} color={profitColor(profit)} />}
                    <Text style={[styles.chipText, { color: profitColor(profit) }]}>{percent}</Text>
                  </View>
                )}
              </View>
              <View style={styles.figures}>
                <View style={styles.figure}>
                  <Text style={styles.meta}>{portfolioInvested()}</Text>
                  <Text style={styles.figureValue}>{shown(rp(totals.cost), hidden)}</Text>
                </View>
                {profit != null && (
                  <View style={styles.figure}>
                    <Text style={styles.meta}>{stockUnrealized()}</Text>
                    <Text style={[styles.figureValue, { color: profitColor(profit) }]}>{profitText}</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </Card>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  card: { marginHorizontal: 16, gap: 10 },
  pressed: { opacity: 0.8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grow: { flex: 1 },
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  valueRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 },
  chip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { ...MonoText.chip },
  // the two figures behind the value, under a hairline
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, borderTopWidth: 1, borderTopColor: MonoColors.border, paddingTop: 12, marginTop: 2 },
  figure: { flexGrow: 1, flexBasis: 120, gap: 2 },
  figureValue: { ...MonoText.figureRow, color: MonoColors.text },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  empty: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  meta: { ...MonoText.caption, color: MonoColors.textMeta },
});
