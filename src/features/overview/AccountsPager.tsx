// The top of the Overview as one pager swiped sideways: the first page is the Net worth, then one page per account ("Balance by
// account"). Every page has the same layout (a small label with the hide/show eye, what it is, the big balance, the change chip,
// the full-width line with its dates under it and, under the line, its own range) and no card around anything. Dots show which
// page is open. There is no values table on a page (the owner asked for none: it made the pages taller); the chart's own label
// says its start, end, lowest and highest. Read only: an account's figures come from the same history read as its own screen (src/domain/accountDetail).
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Icon } from '@/components/Icon';
import { RangePill } from '@/components/RangePill';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { labelIndexes } from '@/core/chartScale';
import { formatDayMonth, formatShortDate, monthAbbrev } from '@/core/date';
import { pct, rp, shown, shownPct } from '@/core/money';
import type { AccountChartRange } from '@/domain/accountDetail';
import { useAccountBalanceHistory } from '@/features/accounts/detail/useAccountDetail';
import {
  accountChangeVsLabel,
  accountChartAccessibilityLabel,
  accountsLinesTitle,
  accountsPagerDots,
  hideAmountsLabel,
  showAmountsLabel,
  rangeAllLabel,
  rangeOneMonthLabel,
  rangeOneWeekLabel,
  rangeOneYearLabel,
  rangeSixMonthsLabel,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { BalanceChart } from './BalanceChart';
import { NetWorthPage, type NetWorthPageProps } from './HeroSection';
import { CHIP_FILL_NEGATIVE, CHIP_FILL_POSITIVE } from './palette';
import { Triangle } from './parts';

const MAX_PAGES = 8;
const X_LABELS_MAX = 3;

const RANGES: { key: AccountChartRange; label: () => string }[] = [
  { key: '1W', label: rangeOneWeekLabel },
  { key: '1M', label: rangeOneMonthLabel },
  { key: '6M', label: rangeSixMonthsLabel },
  { key: '1Y', label: rangeOneYearLabel },
  { key: 'All', label: rangeAllLabel },
];

export interface PagerAccount {
  id: number;
  name: string;
  type: string;
  balance: number;
}

// The pages: rupiah accounts with money in them, the largest first (Valas has its own screens), at most eight.
export function pagerAccounts(accounts: readonly PagerAccount[]): PagerAccount[] {
  return accounts
    .filter(a => a.type !== 'forex' && a.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, MAX_PAGES);
}

function xLabelOf(range: AccountChartRange, date: string): string {
  if (range === '1W' || range === '1M') return formatDayMonth(date);
  const month = monthAbbrev(date.slice(0, 7));
  return range === 'All' ? `${month} ${date.slice(2, 4)}` : month;
}

function AccountPage({ account, width, onScrubChange }: { account: PagerAccount; width: number; onScrubChange: (scrubbing: boolean) => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  const toggle = useHideAmounts(s => s.toggle);
  const [range, setRange] = useState<AccountChartRange>('1M');
  const history = useAccountBalanceHistory(account.id, range).data;
  const points = history?.points ?? [];
  const values = points.map(p => p.value);
  const labelAt = labelIndexes(points.length, X_LABELS_MAX);
  const change = history?.changeAmount ?? 0;
  const rising = change >= 0;
  const tone = rising ? MonoColors.positive : MonoColors.negative;
  const changeText = shown(rp(change, true), hidden);
  const pctText = history?.changeBp != null ? shownPct(pct(history.changeBp, true), hidden) : null;

  return (
    <View style={[styles.page, { width }]} testID={`overview-pager-page-${account.id}`}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{accountsLinesTitle()}</Text>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={hidden ? showAmountsLabel() : hideAmountsLabel()}
          android_ripple={undefined}
          style={({ pressed }) => [styles.eyeButton, pressed && styles.pressed]}
          testID={`overview-hide-toggle-${account.id}`}
        >
          <Icon name={hidden ? 'eye-off' : 'eye'} size={18} color={MonoColors.textMeta} />
        </Pressable>
      </View>
      <Text style={styles.subtitle} numberOfLines={1}>
        {account.name}
      </Text>
      <View style={styles.balanceBlock}>
        <Amount value={history?.currentBalance ?? account.balance} variant="heroBalance" style={styles.balance} testID={`overview-pager-balance-${account.id}`} />
        {history != null && (
          <View style={styles.changeRow}>
            <View style={[styles.chip, { backgroundColor: rising ? CHIP_FILL_POSITIVE : CHIP_FILL_NEGATIVE }]}>
              <Triangle up={rising} color={tone} />
              <Text style={[styles.chipText, { color: tone }]}>{pctText ? `${changeText} (${pctText})` : changeText}</Text>
            </View>
            <Text style={styles.vs}>{accountChangeVsLabel(range)}</Text>
          </View>
        )}
      </View>

      {points.length > 1 ? (
        <BalanceChart
          values={values}
          dates={points.map(p => formatShortDate(p.date))}
          labelAt={labelAt}
          labelOf={i => xLabelOf(range, points[i].date)}
          onScrubChange={onScrubChange}
          accessibilityLabel={accountChartAccessibilityLabel(
            formatShortDate(points[0].date),
            formatShortDate(points[points.length - 1].date),
            shown(rp(values[0]), hidden),
            shown(rp(values[values.length - 1]), hidden),
            shown(rp(Math.min(...values)), hidden),
            shown(rp(Math.max(...values)), hidden),
          )}
          testID={`overview-pager-chart-${account.id}`}
        />
      ) : (
        <View style={styles.chartPlaceholder} />
      )}

      <View style={styles.pill}>
        <RangePill options={RANGES.map(r => ({ key: r.key, label: r.label() }))} value={range} onChange={setRange} testID={`overview-pager-range-${account.id}`} />
      </View>
    </View>
  );
}

type Page = { kind: 'netWorth' } | { kind: 'account'; account: PagerAccount };

export function AccountsPager({ accounts, netWorth }: { accounts: readonly PagerAccount[]; netWorth: Omit<NetWorthPageProps, 'width'> }) {
  const { width } = useWindowDimensions();
  const pages: Page[] = [{ kind: 'netWorth' }, ...pagerAccounts(accounts).map((account): Page => ({ kind: 'account', account }))];
  const [index, setIndex] = useState(0);
  const [reading, setReading] = useState(false); // a finger is reading values off a chart: the pager holds still
  return (
    <View testID="overview-accounts-pager">
      <FlatList
        horizontal
        pagingEnabled
        data={pages}
        keyExtractor={p => (p.kind === 'netWorth' ? 'net-worth' : String(p.account.id))}
        renderItem={({ item }) =>
          item.kind === 'netWorth' ? <NetWorthPage {...netWorth} width={width} /> : <AccountPage account={item.account} width={width} onScrubChange={setReading} />
        }
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!reading && pages.length > 1}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={e => setIndex(Math.min(pages.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
        initialNumToRender={pages.length}
        windowSize={pages.length + 1}
        nestedScrollEnabled
        testID="overview-pager-list"
      />
      {pages.length > 1 && (
        <View style={styles.dots} accessible accessibilityLabel={accountsPagerDots(index + 1, pages.length)} testID="overview-pager-dots">
          {pages.map((p, i) => (
            <View key={p.kind === 'netWorth' ? 'net-worth' : p.account.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  eyeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -10 },
  pressed: { opacity: 0.7 },
  subtitle: { ...MonoText.body, color: MonoColors.textSecond, paddingHorizontal: 24 },
  balanceBlock: { gap: 10, alignItems: 'center', paddingHorizontal: 16, marginTop: 4 },
  balance: { textAlign: 'center' },
  changeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10, rowGap: 6 },
  chip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { ...MonoText.chip },
  vs: { ...MonoText.bodyS, color: MonoColors.textSecond },
  chartPlaceholder: { height: 120 },
  pill: { alignSelf: 'stretch', paddingHorizontal: 16, marginTop: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingTop: 18, minHeight: 32 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: MonoColors.border },
  dotActive: { width: 18, backgroundColor: MonoColors.text },
});
