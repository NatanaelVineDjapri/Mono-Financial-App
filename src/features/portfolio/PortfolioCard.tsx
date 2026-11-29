// The Portfolio card on the Overview (the owner asked for a way in besides More): market value and profit of the stocks
// counted in "All", with the largest ones' logos; without stocks, an invitation. Reads stored prices only: nothing is
// fetched from the Overview.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { rp, shown } from '@/core/money';
import { totalsOf } from '@/domain/portfolio';
import { SectionHeader } from '@/features/overview/SectionHeader';
import { portfolioCardEmpty, portfolioCardOpen, portfolioMarketValue, portfolioStocks, portfolioTitle, portfolioUnrealizedNote } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { ProfitText, StockTile } from './parts';
import { usePortfolio } from './usePortfolio';

const LOGOS = 4;

export function PortfolioCard({ onOpen }: { onOpen: () => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  const { data } = usePortfolio();
  if (!data?.holdings) return null;

  const counted = new Set(data.portfolios.filter(p => p.in_total === 1).map(p => p.id));
  const held = data.holdings.filter(h => h.qty_e4 > 0 && counted.has(h.portfolio_id));
  const totals = totalsOf(held);
  // the largest first (the list already comes that way), each stock once
  const symbols = [...new Set(held.map(h => h.symbol))];

  return (
    <View style={styles.section} testID="overview-portfolio">
      <SectionHeader title={portfolioTitle()} linkLabel={portfolioCardOpen()} onPress={onOpen} />
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={held.length > 0 ? `${portfolioTitle()}, ${portfolioMarketValue()} ${shown(rp(totals.value), hidden)}` : `${portfolioTitle()}. ${portfolioCardEmpty()}`} style={({ pressed }) => pressed && styles.pressed} testID="overview-portfolio-open">
        <Card style={styles.card}>
          {held.length === 0 ? (
            <View style={styles.row}>
              <Icon name="trend" color={MonoColors.accent} />
              <Text style={styles.empty}>{portfolioCardEmpty()}</Text>
              <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
            </View>
          ) : (
            <>
              <Text style={styles.cap}>{portfolioMarketValue()}</Text>
              <Amount value={totals.value} variant="figureM" />
              {totals.profit != null && (
                <View style={styles.line}>
                  <ProfitText profit={totals.profit} bp={totals.profitBp} />
                  <Text style={styles.meta}>{portfolioUnrealizedNote()}</Text>
                </View>
              )}
              <View style={styles.row}>
                <View style={styles.logos}>
                  {symbols.slice(0, LOGOS).map(symbol => (
                    <StockTile key={symbol} symbol={symbol} size={32} />
                  ))}
                </View>
                <Text style={styles.meta}>{portfolioStocks(symbols.length)}</Text>
                <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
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
  card: { marginHorizontal: 16, gap: 8 },
  pressed: { opacity: 0.8 },
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  logos: { flexDirection: 'row', gap: 6, flex: 1 },
  empty: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  meta: { ...MonoText.caption, color: MonoColors.textMeta },
});
