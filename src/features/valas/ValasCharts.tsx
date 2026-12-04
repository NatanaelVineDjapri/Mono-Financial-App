// The Valas charts, built like the account detail's balance chart (src/components/LineAreaChart, the same change chip and
// range pill): the whole account's rupiah value, with what part of the change came from money added or taken out and
// what part from the rates moving; and one pocket's rate, rupiah value or own amount. Every figure comes from
// src/domain/valasHistory.ts and passes shown() (hidden amounts). Every chart has its exact values in a table beneath.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LineAreaChart } from '@/components/LineAreaChart';
import { RangePill } from '@/components/RangePill';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { axisLabel, labelIndexes, millionsCallout, niceRange } from '@/core/chartScale';
import { formatDayMonth, formatShortDate, monthAbbrev } from '@/core/date';
import { money, pct, rateRp, rp, shown, shownPct } from '@/core/money';
import type { ValasRange, ValuePoint } from '@/domain/valasHistory';
import { CHIP_FILL_NEGATIVE, CHIP_FILL_POSITIVE } from '@/features/overview/palette';
import { Triangle } from '@/features/overview/parts';
import {
  accountChangeVsLabel,
  chartTableToggleLabel,
  pocketChartA11y,
  pocketChartAmount,
  pocketChartRate,
  pocketChartValue,
  rangeAllLabel,
  rangeOneMonthLabel,
  rangeOneYearLabel,
  rangeSixMonthsLabel,
  ratesRowNoRate,
  valasChartA11y,
  valasChartFewRates,
  valasChartFromFlows,
  valasChartFromRates,
  valasChartIncomplete,
  valasChartMarket,
} from '@/i18n';
import { MonoColors, radius } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { usePocketHistory, useValasHistory } from './useValas';

const RANGES: { key: ValasRange; label: () => string }[] = [
  { key: '1M', label: rangeOneMonthLabel },
  { key: '6M', label: rangeSixMonthsLabel },
  { key: '1Y', label: rangeOneYearLabel },
  { key: 'All', label: rangeAllLabel },
];

function xLabel(range: ValasRange, date: string): string {
  if (range === '1M') return formatDayMonth(date);
  const month = monthAbbrev(date.slice(0, 7));
  return range === 'All' ? `${month} ${date.slice(2, 4)}` : month;
}

const rupiahAxis = (value: number, top: number) => (value === 0 ? '0' : top >= 1_000_000 ? millionsCallout(value) : axisLabel(value, top));

function RangeSelector({ value, onChange, testID }: { value: ValasRange; onChange: (r: ValasRange) => void; testID: string }) {
  return <RangePill options={RANGES.map(r => ({ key: r.key, label: r.label() }))} value={value} onChange={onChange} testID={testID} />;
}

// The change chip: green with a plus and an up triangle when it rose, red with a minus and a down triangle when it fell.
function ChangeRow({ amount, text, vs, dimmed, testID }: { amount: number; text: string; vs: string; dimmed?: boolean; testID: string }) {
  const rose = amount > 0;
  const fell = amount < 0;
  const tone = rose ? MonoColors.positive : fell ? MonoColors.negative : MonoColors.textSecond;
  return (
    <View style={[styles.deltaRow, dimmed && styles.stale]} testID={testID}>
      <View style={[styles.chip, { backgroundColor: rose ? CHIP_FILL_POSITIVE : fell ? CHIP_FILL_NEGATIVE : MonoColors.surface }]}>
        {(rose || fell) && <Triangle up={rose} color={tone} />}
        <Text style={[styles.chipText, { color: tone }]}>{text}</Text>
      </View>
      <Text style={styles.vsText}>{vs}</Text>
    </View>
  );
}

interface SeriesProps {
  points: ValuePoint[];
  range: ValasRange;
  format: (value: number) => string; // already through shown()
  yLabel: (tick: number, top: number) => string;
  yGutter?: number;
  dimmed: boolean;
  footer: ReactNode;
  accessibilityLabel: string;
  testID: string;
}

// The line, its tooltip, and the exact values beneath it.
function Series({ points, range, format, yLabel, yGutter, dimmed, footer, accessibilityLabel, testID }: SeriesProps) {
  const hidden = useHideAmounts(s => s.hidden);
  const [table, setTable] = useState(false);
  const values = points.map(p => p.value);
  const axis = niceRange(Math.min(...values), Math.max(...values));
  return (
    <>
      <LineAreaChart
        footer={footer}
        dimmed={dimmed}
        values={values}
        axis={axis}
        yLabel={tick => yLabel(tick, axis.high)}
        yGutter={yGutter}
        xLabelIndexes={labelIndexes(points.length, 4)}
        xLabel={i => xLabel(range, points[i].date)}
        hideYLabels={hidden}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        renderTooltip={i => {
          const point = points[i];
          const tone = point.delta === 0 ? MonoColors.textSecond : point.delta > 0 ? MonoColors.positive : MonoColors.negative;
          return (
            <>
              <Text style={styles.tooltipDate}>{formatShortDate(point.date)}</Text>
              <View style={styles.tooltipRow}>
                <View style={styles.tooltipDot} />
                <Text style={styles.tooltipAmount}>{format(point.value)}</Text>
              </View>
              {i > 0 && point.deltaPctBp != null && <Text style={[styles.tooltipDelta, { color: tone }]}>{shownPct(pct(point.deltaPctBp, true), hidden)}</Text>}
            </>
          );
        }}
      />
      <Pressable onPress={() => setTable(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: table }} style={styles.toggle} testID={`${testID}-table-toggle`}>
        <Text style={styles.vsText}>{chartTableToggleLabel(table)}</Text>
      </Pressable>
      {table &&
        points.map(point => (
          <View key={point.date} style={styles.tableRow}>
            <Text style={styles.tableDate}>{formatShortDate(point.date)}</Text>
            <Text style={styles.tableValue}>{format(point.value)}</Text>
          </View>
        ))}
    </>
  );
}

// ---------------------------------------------------------------- the whole Valas account

export function ValasChart({ accountId, codes }: { accountId: number; codes: readonly string[] }) {
  'use no memo';
  const [range, setRange] = useState<ValasRange>('1M');
  const query = useValasHistory(accountId, range, codes);
  const hidden = useHideAmounts(s => s.hidden);
  const history = query.data;
  if (!history) return null;
  const stale = query.isPlaceholderData === true;
  const drawn = history.range;
  const points = history.points;
  const rupiah = (v: number) => shown(rp(v), hidden);
  const signed = (v: number) => shown(rp(v, true), hidden);
  const changeText = `${signed(history.changeAmount)}${history.changeBp != null ? ` (${shownPct(pct(history.changeBp, true), hidden)})` : ''}`;
  const pill = <RangeSelector value={range} onChange={setRange} testID="valas-range" />;

  return (
    <View style={styles.container} testID="valas-chart-block">
      <ChangeRow amount={history.changeAmount} text={changeText} vs={accountChangeVsLabel(drawn)} dimmed={stale} testID="valas-change" />
      {points.length >= 2 ? (
        <Series
          points={points}
          range={drawn}
          format={rupiah}
          yLabel={rupiahAxis}
          dimmed={stale}
          footer={pill}
          accessibilityLabel={valasChartA11y(formatShortDate(points[0].date), formatShortDate(points[points.length - 1].date), rupiah(points[0].value), rupiah(points[points.length - 1].value))}
          testID="valas-chart"
        />
      ) : (
        <View style={styles.pillCard}>{pill}</View>
      )}
      <View style={styles.split} testID="valas-change-split">
        <SplitRow icon="transfer" label={valasChartFromFlows()} value={history.fromFlows} text={signed(history.fromFlows)} testID="valas-from-flows" />
        <SplitRow icon="refresh" label={valasChartFromRates()} value={history.fromRates} text={signed(history.fromRates)} testID="valas-from-rates" />
      </View>
      {query.market ? <Note text={valasChartMarket()} /> : history.rateDays === 0 && <Note text={valasChartFewRates()} />}
      {history.incomplete && <Note text={valasChartIncomplete()} warn />}
    </View>
  );
}

function SplitRow({ icon, label, value, text, testID }: { icon: 'transfer' | 'refresh'; label: string; value: number; text: string; testID: string }) {
  const tone = value > 0 ? MonoColors.positive : value < 0 ? MonoColors.negative : MonoColors.textSecond;
  return (
    <View style={styles.splitRow} accessible accessibilityLabel={`${label}: ${text}`} testID={testID}>
      <Icon name={icon} size={16} color={MonoColors.textMeta} />
      <Text style={styles.splitLabel}>{label}</Text>
      <Text style={[styles.splitValue, { color: tone }]}>{text}</Text>
    </View>
  );
}

function Note({ text, warn }: { text: string; warn?: boolean }) {
  return (
    <View style={styles.note}>
      <Icon name={warn ? 'alert' : 'info'} size={16} color={warn ? MonoColors.negative : MonoColors.textMeta} />
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- one currency pocket

type PocketView = 'rate' | 'value' | 'amount';

export function PocketChart({ accountId, currency, minorFactor }: { accountId: number; currency: string; minorFactor: number }) {
  'use no memo';
  const [range, setRange] = useState<ValasRange>('1M');
  const [view, setView] = useState<PocketView>('rate');
  const query = usePocketHistory(accountId, currency, range);
  const hidden = useHideAmounts(s => s.hidden);
  const history = query.data;
  if (!history) return null;
  const stale = query.isPlaceholderData === true;
  const drawn = history.range;
  const shownView: PocketView = history.hasRate ? view : 'amount';
  const points = shownView === 'rate' ? history.rate : shownView === 'value' ? history.value : history.balance;

  // A rate is not hidden (it is not the person's money); the value and the amount are.
  const format = (v: number) => (shownView === 'rate' ? rateRp(v) : shownView === 'value' ? shown(rp(v), hidden) : shown(money(v, currency, minorFactor), hidden));
  const yLabel = (tick: number, top: number) => (shownView === 'rate' ? rateRp(tick) : shownView === 'value' ? rupiahAxis(tick, top) : money(tick, currency, minorFactor));
  const first = points[0];
  const last = points[points.length - 1];
  const change = last && first ? last.value - first.value : 0;
  const changeText =
    shownView === 'rate'
      ? `${change > 0 ? '+' : change < 0 ? '−' : ''}${rateRp(Math.abs(change))}${history.rateStats?.changeBp != null ? ` (${pct(history.rateStats.changeBp, true)})` : ''}`
      : `${shownView === 'value' ? shown(rp(change, true), hidden) : shown(money(change, currency, minorFactor, true), hidden)}${last?.deltaPctBp != null ? ` (${shownPct(pct(last.deltaPctBp, true), hidden)})` : ''}`;

  const pill = <RangeSelector value={range} onChange={setRange} testID="pocket-range" />;
  const views: { key: PocketView; label: string }[] = history.hasRate
    ? [
        { key: 'rate', label: pocketChartRate() },
        { key: 'value', label: pocketChartValue() },
        { key: 'amount', label: pocketChartAmount() },
      ]
    : [{ key: 'amount', label: pocketChartAmount() }];

  return (
    <View style={styles.container} testID="pocket-chart-block">
      <RangePill options={views} value={shownView} onChange={setView} testID="pocket-view" />
      {first && <ChangeRow amount={change} text={changeText} vs={accountChangeVsLabel(drawn)} dimmed={stale} testID="pocket-change" />}
      {points.length >= 2 ? (
        <Series
          points={points}
          range={drawn}
          format={format}
          yLabel={yLabel}
          yGutter={shownView === 'value' ? undefined : 64}
          dimmed={stale}
          footer={pill}
          accessibilityLabel={pocketChartA11y(currency, formatShortDate(first.date), formatShortDate(last.date), format(first.value), format(last.value))}
          testID="pocket-chart"
        />
      ) : (
        <View style={styles.pillCard}>{pill}</View>
      )}
      {!history.hasRate && <Note text={ratesRowNoRate()} warn />}
      {history.hasRate && (query.market ? <Note text={valasChartMarket()} /> : history.rateDays === 0 && <Note text={valasChartFewRates()} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  deltaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { ...MonoText.chip },
  vsText: { ...MonoText.bodyS, color: MonoColors.textSecond },
  stale: { opacity: 0.5 },
  pillCard: { backgroundColor: MonoColors.surface, borderRadius: radius.lg, padding: 20 },
  split: { backgroundColor: MonoColors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: MonoColors.border, paddingHorizontal: 16, paddingVertical: 6 },
  splitRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  splitLabel: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  splitValue: { ...MonoText.figureRow },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  noteText: { ...MonoText.caption, color: MonoColors.textMeta, flex: 1 },
  toggle: { minHeight: 44, justifyContent: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  tableDate: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  tableValue: { ...MonoText.figureRow, color: MonoColors.text },
  tooltipDate: { ...MonoText.caption, color: MonoColors.textSecond },
  tooltipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tooltipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: MonoColors.accent },
  tooltipAmount: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },
  tooltipDelta: { ...MonoText.caption, fontFamily: MonoText.bodyStrong.fontFamily },
});
