// Hero (the Overview's top), no card around it: the pager (net worth, then one page per account) or, with no accounts yet, the net
// worth page alone. The actions are their own row under it (QuickActionsRow).
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CountUpAmount, useCountUp } from '@/components/Intro';
import { RangePill } from '@/components/RangePill';
import { Icon } from '@/components/Icon';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { formatDayMonth, formatShortDate, monthName } from '@/core/date';
import { pct, rp, shown, shownPct } from '@/core/money';
import {
  hideAmountsLabel,
  netWorthChangeLabel,
  netWorthIncompleteNote,
  netWorthLabel,
  netWorthSubtitle,
  rangeAllLabel,
  rangeOneMonthLabel,
  rangeOneWeekLabel,
  rangeOneYearLabel,
  rangeSixMonthsLabel,
  showAmountsLabel,
  type GreetingKind,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { CHIP_FILL_NEGATIVE, CHIP_FILL_POSITIVE } from './palette';
import { Triangle } from './parts';
import { BalanceChart } from './BalanceChart';

type NetWorthRange = '1W' | '1M' | '6M' | '1Y' | 'All';
const X_LABELS = 3; // first, middle and last month

export interface HeroChange {
  amount: number; // whole rupiah, signed
  bp: number | null; // basis points vs the previous month end; null when undefined
  vsDate: string; // 'YYYY-MM-DD'
}

export interface HeroSectionProps {
  nickname: string;
  greeting: GreetingKind | null; // null until it is known: the line is left empty, never drawn twice
  netWorth: number;
  incomplete?: boolean;
  change?: HeroChange | null;
  note?: string; // empty state: the one-line explanation under the balance
  history?: readonly { month: string; value: number }[]; // month-end net worth, oldest first: the line behind the balance
  body?: ReactNode; // the pager of the Overview, in place of the net worth page alone
  onOpenSummary?: () => void; // the balance opens the Summary page
}

// The net worth change: a chip in the tone of its sign, then "vs <last month end>".
export function ChangeChip({ change, hidden }: { change: HeroChange; hidden: boolean }) {
  const amountText = shown(rp(useCountUp(change.amount), true), hidden);
  const pctText = change.bp == null ? null : shownPct(pct(change.bp, true), hidden);
  const text = pctText ? `${amountText} (${pctText})` : amountText;
  const vs = formatShortDate(change.vsDate);
  const rising = change.amount >= 0;
  const tone = rising ? MonoColors.positive : MonoColors.negative;
  return (
    <View
      style={styles.changeRow}
      accessible
      accessibilityLabel={netWorthChangeLabel(amountText, pctText ?? '', vs).replace(' ()', '')}
      testID="hero-change"
    >
      <View style={[styles.chip, { backgroundColor: rising ? CHIP_FILL_POSITIVE : CHIP_FILL_NEGATIVE }]}>
        <Triangle up={rising} color={tone} />
        <Text style={[styles.chipText, { color: tone }]}>{text}</Text>
      </View>
      <Text style={styles.vs}>{`vs ${vs}`}</Text>
    </View>
  );
}

export interface NetWorthPageProps {
  netWorth: number;
  incomplete?: boolean;
  change?: HeroChange | null;
  note?: string;
  history?: readonly { month: string; value: number }[];
  onOpenSummary?: () => void;
  daily?: readonly { date: string; value: number }[]; // the last 30 days, day by day: the 1W and 1M
  width?: number; // a page of the pager is as wide as the screen
}

// The same five as every account, so the pill is the same size on every page. A week and a month are drawn from the day-by-day
// walk (src/domain/netWorthDaily); the longer ones from the month ends.
const NW_RANGES: { key: NetWorthRange; label: () => string }[] = [
  { key: '1W', label: rangeOneWeekLabel },
  { key: '1M', label: rangeOneMonthLabel },
  { key: '6M', label: rangeSixMonthsLabel },
  { key: '1Y', label: rangeOneYearLabel },
  { key: 'All', label: rangeAllLabel },
];
const NW_POINTS: Record<NetWorthRange, number> = { '1W': 0, '1M': 0, '6M': 7, '1Y': 13, All: Number.MAX_SAFE_INTEGER };

// The net worth as one page: the label with its hide/show eye, what it is, the balance centred, the change chip, the line of
// the months with its dates under it and the range. It is the first page of the pager and, with no accounts yet, the whole hero.
export function NetWorthPage({ netWorth, incomplete = false, change, note, history, onOpenSummary, daily, width }: NetWorthPageProps) {
  const hidden = useHideAmounts(s => s.hidden);
  const toggle = useHideAmounts(s => s.toggle);
  const fullLabel = hidden ? showAmountsLabel() : hideAmountsLabel();
  const [range, setRange] = useState<NetWorthRange>('1Y');
  const isDaily = range === '1W' || range === '1M';
  const dailySeries = isDaily ? (daily ?? []).slice(range === '1W' ? -8 : -31) : [];
  const monthly = isDaily ? [] : (history?.slice(-NW_POINTS[range]) ?? []);
  const values = isDaily ? dailySeries.map(d => d.value) : monthly.map(h => h.value);
  const dates = isDaily ? dailySeries.map(d => formatShortDate(d.date)) : monthly.map(h => `${monthName(h.month)} ${h.month.slice(0, 4)}`);
  const labelOf = (i: number) => (isDaily ? formatDayMonth(dailySeries[i].date) : monthName(monthly[i].month).slice(0, 3));
  const labelAt = values.length > 1 ? [...new Set(Array.from({ length: X_LABELS }, (_, i) => Math.round((i * (values.length - 1)) / (X_LABELS - 1))))] : [];

  return (
    <View style={[styles.page, width != null && { width }]} testID="overview-net-worth-page">
      <View style={styles.labelRow}>
        <Text style={styles.label}>{netWorthLabel()}</Text>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={fullLabel}
          android_ripple={undefined}
          style={({ pressed }) => [styles.eyeButton, pressed && styles.pressed]}
          testID="overview-hide-toggle"
        >
          <Icon name={hidden ? 'eye-off' : 'eye'} size={18} color={MonoColors.textMeta} />
        </Pressable>
      </View>
      <Text style={styles.subtitle}>{netWorthSubtitle()}</Text>

      {/* the whole block opens the Summary on touch; for a screen reader the balance is still read */}
      <Pressable style={styles.balanceBlock} onPress={onOpenSummary} disabled={!onOpenSummary} accessible={false} android_ripple={undefined} testID="hero-open-summary">
        <CountUpAmount value={netWorth} variant="heroBalance" style={styles.balance} testID="hero-balance" />
        {!!note && <Text style={styles.note}>{note}</Text>}
        {incomplete && <Text style={styles.note}>{netWorthIncompleteNote()}</Text>}
        {change && <ChangeChip change={change} hidden={hidden} />}
      </Pressable>

      {/* The same months are listed, with exact values, in "Net worth history" further down, so this one is hidden from screen
          readers. Hold and drag on it to read a month. */}
      {values.length > 1 && <BalanceChart values={values} dates={dates} labelAt={labelAt} labelOf={labelOf} testID="hero-chart" />}
      {((!!history && history.length > 1) || !!daily) && (
        <View style={styles.pill}>
          <RangePill options={NW_RANGES.map(r => ({ key: r.key, label: r.label() }))} value={range} onChange={setRange} disabled={daily ? [] : ['1W', '1M']} testID="hero-range" />
        </View>
      )}
    </View>
  );
}

export function HeroSection({
  netWorth,
  incomplete = false,
  change,
  note,
  history,
  body,
  onOpenSummary,
}: HeroSectionProps) {
  return (
    <View style={styles.hero} testID="overview-hero">
      {body ?? <NetWorthPage netWorth={netWorth} incomplete={incomplete} change={change} note={note} history={history} onOpenSummary={onOpenSummary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 4, paddingBottom: 0, gap: 6 },
  page: { alignItems: 'stretch', gap: 6 },
  subtitle: { ...MonoText.body, color: MonoColors.textSecond, textAlign: 'center' },
  pill: { paddingHorizontal: 16, marginTop: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  eyeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -10 },
  pressed: { opacity: 0.7 },
  balanceBlock: { gap: 10, alignItems: 'center', paddingHorizontal: 16 },
  balance: { textAlign: 'center' },
  note: { ...MonoText.body, color: MonoColors.textSecond, textAlign: 'center' },
  changeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10, rowGap: 6 },
  chip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { ...MonoText.chip },
  vs: { ...MonoText.bodyS, color: MonoColors.textSecond },
});
