// The top of a stock's screen, built like the account detail's balance chart: the last price, its change over the range,
// and the app's own chart (src/components/LineAreaChart) as a line or as candles, over 1 day, 1 week, 1 month or 1 year.
// Candles come from the market (Yahoo, not stored). Without them the saved closing prices are drawn as a line.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LineAreaChart } from '@/components/LineAreaChart';
import { RangePill } from '@/components/RangePill';
import { priceChange, savedCandles, type Candle, type PriceRange } from '@/core/candles';
import { labelIndexes, niceRange } from '@/core/chartScale';
import { today as todayLocal } from '@/core/clock';
import { formatDayMonth, formatShortDate, monthAbbrev } from '@/core/date';
import { pct, shown, shownPct } from '@/core/money';
import { formatE4, priceText } from '@/core/price';
import { CHIP_FILL_NEGATIVE, CHIP_FILL_POSITIVE } from '@/features/overview/palette';
import { Triangle } from '@/features/overview/parts';
import {
  chartTableToggleLabel,
  portfolioEditPrices,
  portfolioNoPrices,
  stockCandleDetail,
  stockCandleValues,
  stockChartA11y,
  stockChartCandle,
  stockChartLine,
  stockChartLoading,
  stockChartManual,
  stockChartNoData,
  stockChartSaved,
  stockChartYahoo,
  stockLastPrice,
  stockPastRange,
  stockRangeLabel,
} from '@/i18n';
import { MonoColors, radius } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { useCandles } from './usePortfolio';

const RANGES: readonly PriceRange[] = ['1D', '1W', '1M', '1Y'];

const timeOf = (at: string) => at.slice(11, 16);

// Under the axis: the hour within a day, the day within a week or a month, the month within a year.
function axisText(range: PriceRange, at: string): string {
  if (range === '1D') return timeOf(at);
  return range === '1Y' ? monthAbbrev(at.slice(0, 7)) : formatDayMonth(at.slice(0, 10));
}

function pointText(at: string): string {
  return at.length > 10 ? `${formatDayMonth(at.slice(0, 10))} ${timeOf(at)}` : formatShortDate(at);
}

export interface StockChartProps {
  symbol: string;
  code: string;
  currency: string;
  price: number | null; // the last price known
  recorded: string | null; // when and from where it came
  prices: readonly { on_date: string; price_e4: number; source: string }[]; // saved closing prices, oldest first
  hidden: boolean;
  onEdit: () => void;
}

export function StockChart({ symbol, code, currency, price, recorded, prices, hidden, onEdit }: StockChartProps) {
  const [range, setRange] = useState<PriceRange>('1M');
  const [style, setStyle] = useState<'line' | 'candle'>('line');
  const [showTable, setShowTable] = useState(false);
  const query = useCandles(symbol, range);

  // While another range is loading the last one stays on screen (dimmed), labelled as what it is.
  const market = query.data && query.data.candles.length >= 2 ? query.data : null;
  const points: Candle[] = market ? market.candles : savedCandles(prices, range, todayLocal());
  const drawn: PriceRange = market ? market.range : range;
  const asCandles = market != null && style === 'candle';

  const money = (value: number) => shown(priceText(value, currency), hidden);
  const closes = points.map(p => p.close);
  const hasChart = points.length >= 2;
  const first = hasChart ? (market?.prevClose ?? points[0].close) : 0;
  const change = hasChart ? priceChange(first, closes[closes.length - 1]) : null;
  const rose = (change?.amount ?? 0) > 0;
  const fell = (change?.amount ?? 0) < 0;
  const tone = rose ? MonoColors.positive : fell ? MonoColors.negative : MonoColors.textSecond;
  const changeText = change
    ? `${shown(`${rose ? '+' : fell ? '−' : ''}${priceText(Math.abs(change.amount), currency)}`, hidden)}${change.bp == null ? '' : ` (${shownPct(pct(change.bp, true), hidden)})`}`
    : '';

  const axis = !hasChart
    ? niceRange(0, 0)
    : asCandles
      ? niceRange(Math.min(...points.map(p => p.low)), Math.max(...points.map(p => p.high)))
      : niceRange(Math.min(...closes), Math.max(...closes));

  const rangePill = <RangePill options={RANGES.map(key => ({ key, label: stockRangeLabel(key) }))} value={range} onChange={setRange} testID="stock-range" />;
  const source = market ? stockChartYahoo() : prices.some(p => p.source === 'yahoo') ? stockChartSaved() : stockChartManual();

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.caption}>{stockLastPrice()}</Text>
          <Text style={styles.price}>{price != null ? money(price) : portfolioNoPrices()}</Text>
          {recorded && <Text style={styles.sub}>{recorded}</Text>}
        </View>
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={portfolioEditPrices()} style={styles.chip} testID="stock-edit-price">
          <Icon name="pencil" size={16} color={MonoColors.text} />
          <Text style={styles.chipText}>{portfolioEditPrices()}</Text>
        </Pressable>
      </View>

      <View style={styles.deltaRow}>
        <View style={styles.delta}>
          {change && (
            <>
              <View style={[styles.deltaChip, { backgroundColor: rose ? CHIP_FILL_POSITIVE : fell ? CHIP_FILL_NEGATIVE : MonoColors.surface }]} testID="stock-change">
                {(rose || fell) && <Triangle up={rose} color={tone} />}
                <Text style={[styles.deltaText, { color: tone }]}>{changeText}</Text>
              </View>
              <Text style={styles.past}>{stockPastRange(drawn)}</Text>
            </>
          )}
        </View>
        {market && (
          <View style={styles.styles}>
            <RangePill options={[{ key: 'line', label: stockChartLine() }, { key: 'candle', label: stockChartCandle() }]} value={style} onChange={setStyle} testID="stock-chart-style" />
          </View>
        )}
      </View>

      {hasChart ? (
        <LineAreaChart
          footer={rangePill}
          dimmed={query.isFetching && (query.isPlaceholderData || !market)}
          values={closes}
          candles={asCandles ? points : undefined}
          axis={axis}
          yLabel={tick => formatE4(tick)}
          yGutter={56}
          xLabelIndexes={labelIndexes(points.length, 4)}
          xLabel={i => axisText(drawn, points[i].at)}
          hideYLabels={hidden}
          accessibilityLabel={stockChartA11y(code, money(closes[0]), money(closes[closes.length - 1]))}
          testID="price-chart"
          renderTooltip={i => {
            const point = points[i];
            const [top, bottom] = stockCandleValues(money0(point.open), money0(point.high), money0(point.low), money0(point.close));
            return (
              <>
                <Text style={styles.tooltipDate}>{pointText(point.at)}</Text>
                {asCandles ? (
                  <>
                    <Text style={styles.tooltipSmall}>{top}</Text>
                    <Text style={styles.tooltipSmall}>{bottom}</Text>
                  </>
                ) : (
                  <Text style={styles.tooltipPrice}>{money(point.close)}</Text>
                )}
              </>
            );
          }}
        />
      ) : (
        // nothing to draw: the range pill stays, so another range can be picked
        <View style={styles.empty}>
          <Text style={styles.past}>{query.isFetching ? stockChartLoading() : stockChartNoData()}</Text>
          {rangePill}
        </View>
      )}

      {hasChart && (
        <>
          <Text style={styles.sub}>{source}</Text>
          <Pressable onPress={() => setShowTable(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: showTable }} style={styles.toggle} testID="price-table-toggle">
            <Text style={styles.past}>{chartTableToggleLabel(showTable)}</Text>
          </Pressable>
          {showTable &&
            points.map(point => (
              <View key={point.at} style={styles.tableRow}>
                <View style={styles.headText}>
                  <Text style={styles.past}>{pointText(point.at)}</Text>
                  {asCandles && <Text style={styles.sub}>{stockCandleDetail(money0(point.open), money0(point.high), money0(point.low))}</Text>}
                </View>
                <Text style={styles.tableValue}>{money(point.close)}</Text>
              </View>
            ))}
        </>
      )}
    </View>
  );

  // a price without its currency, where four of them share a small box
  function money0(value: number): string {
    return shown(formatE4(value), hidden);
  }
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headText: { flex: 1 },
  caption: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  price: { ...MonoText.titleL, color: MonoColors.text, fontVariant: ['tabular-nums'] },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.surface },
  chipText: { ...MonoText.bodyS, color: MonoColors.text },
  deltaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  delta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, flexGrow: 1, flexShrink: 1 },
  deltaChip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  deltaText: { ...MonoText.chip },
  past: { ...MonoText.bodyS, color: MonoColors.textSecond },
  styles: { minWidth: 150 },
  empty: { backgroundColor: MonoColors.surface, borderRadius: radius.lg, padding: 20, gap: 12 },
  toggle: { minHeight: 44, justifyContent: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  tableValue: { ...MonoText.figureRow, color: MonoColors.text },
  tooltipDate: { ...MonoText.caption, color: MonoColors.textSecond },
  tooltipPrice: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },
  tooltipSmall: { ...MonoText.caption, color: MonoColors.text, fontVariant: ['tabular-nums'] },
});
