// One currency of the Valas account (/valas/[code]?account=), opened from its row on the Valas detail: the amount held and
// what it is worth, a chart of its rate, its rupiah value or its own amount over a range, the facts about it (the rate
// now and where it came from, the highest and lowest rate in the range, the average rate the person changed rupiah at,
// what a million rupiah buys, the month's in and out), the Add and Exchange buttons and the month's activity in it.
// Read only: every figure comes from src/domain/valasHistory.ts and valasDetail.ts (views underneath).
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount } from '@/components/Amount';
import { Card } from '@/components/Card';
import { CurrencyFlag } from '@/components/CurrencyFlag';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { formatDateTime, formatShortDate, monthName } from '@/core/date';
import { currencySymbol, money, rateRp, rp, shown } from '@/core/money';
import { minorForIdr } from '@/domain/valasHistory';
import {
  backLabel,
  currencyName,
  pocketAboutTitle,
  pocketArchived,
  pocketBought,
  pocketBoughtDetail,
  pocketConvert,
  pocketHeldSince,
  pocketHigh,
  pocketLow,
  pocketMonthIn,
  pocketMonthOut,
  pocketNotFound,
  pocketRateNow,
  pocketRatesSaved,
  pocketRecords,
  ratesRowNoRate,
  ratesRowPer,
  ratesRowSub,
  ratesSourceApi,
  ratesSourceManual,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { PocketChart } from './ValasCharts';
import { RatesLink, ValasActions, ValasActivity } from './ValasDetailView';
import { usePocketFacts, usePocketHistory, useValasActivity, useValasDetail } from './useValas';

const DIVIDER = '#272728';
const CONVERT_IDR = 1_000_000;

export function PocketDetailScreen({ accountId, currency }: { accountId: number; currency: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hidden = useHideAmounts(s => s.hidden);
  const { data: detail } = useValasDetail(accountId);
  const { data: facts, isLoading } = usePocketFacts(accountId, currency, detail?.period);
  const { data: history } = usePocketHistory(accountId, currency, '1M');
  const { data: activity } = useValasActivity(accountId, detail?.period, currency);
  const name = currencyName(currency);

  const header = (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <IconButton label={backLabel()} onPress={() => router.back()} testID="pocket-back">
        <Icon name="chevron-left" color={MonoColors.text} />
      </IconButton>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {name}
      </Text>
    </View>
  );

  if (!detail || isLoading) return <View style={styles.screen}>{header}</View>;
  if (!facts) {
    return (
      <View style={styles.screen}>
        {header}
        <Text style={[styles.empty, styles.pad]}>{pocketNotFound()}</Text>
      </View>
    );
  }

  const native = (minor: number) => shown(money(minor, currency, facts.minorFactor), hidden);
  const rateLine = (rateE4: number) => ratesRowPer(rateRp(rateE4), currencySymbol(currency));
  const stats = history?.rateStats ?? null;
  const month = monthName(detail.period);
  const openRates = () => router.push('/settings/rates' as never);

  const rows: { key: string; label: string; value: string; sub?: string }[] = [];
  if (facts.rateE4 != null) {
    rows.push({
      key: 'now',
      label: pocketRateNow(),
      value: rateLine(facts.rateE4),
      sub: facts.rateAt ? ratesRowSub(facts.rateSource === 'manual' ? ratesSourceManual() : ratesSourceApi(), formatDateTime(facts.rateAt)) : undefined,
    });
    rows.push({ key: 'convert', label: pocketConvert(shown(rp(CONVERT_IDR), hidden)), value: shown(money(minorForIdr(CONVERT_IDR, facts.rateE4, facts.minorFactor), currency, facts.minorFactor), hidden) });
  } else {
    rows.push({ key: 'now', label: pocketRateNow(), value: ratesRowNoRate() });
  }
  if (stats) {
    rows.push({ key: 'high', label: pocketHigh(), value: rateLine(stats.high.rateE4), sub: formatShortDate(stats.high.date) });
    rows.push({ key: 'low', label: pocketLow(), value: rateLine(stats.low.rateE4), sub: formatShortDate(stats.low.date) });
  }
  if (facts.boughtRateE4 != null) {
    rows.push({ key: 'bought', label: pocketBought(), value: rateLine(facts.boughtRateE4), sub: pocketBoughtDetail(shown(rp(facts.boughtIdr), hidden), native(facts.boughtMinor)) });
  }
  rows.push({ key: 'in', label: pocketMonthIn(month), value: native(facts.monthIn) });
  rows.push({ key: 'out', label: pocketMonthOut(month), value: native(facts.monthOut) });
  rows.push({ key: 'since', label: pocketHeldSince(), value: formatShortDate(facts.openingDate) });
  rows.push({ key: 'records', label: pocketRecords(), value: String(facts.records) });
  rows.push({ key: 'rates', label: pocketRatesSaved(), value: String(facts.rateCount) });

  return (
    <View style={styles.screen}>
      {header}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]} testID="pocket-scroll">
        <View style={styles.hero} testID="pocket-hero">
          <View style={styles.heroHead}>
            <CurrencyFlag code={currency} />
            <Text style={styles.caption}>{currency}</Text>
          </View>
          <Amount value={facts.balance} currency={currency} minorFactor={facts.minorFactor} variant="displayS" testID="pocket-balance" />
          {facts.valueIdr != null ? (
            <View style={styles.valueRow}>
              <Text style={styles.approx}>{'≈ '}</Text>
              <Amount value={facts.valueIdr} variant="bodyStrong" style={{ color: MonoColors.textSecond }} testID="pocket-value" />
            </View>
          ) : (
            <Text style={styles.approx}>{ratesRowNoRate()}</Text>
          )}
          {facts.archived && <Text style={styles.empty}>{pocketArchived()}</Text>}
        </View>

        <PocketChart accountId={accountId} currency={currency} minorFactor={facts.minorFactor} />

        {!facts.archived && (
          <ValasActions
            onAdd={() => router.push({ pathname: '/tx/add', params: { account: String(accountId) } })}
            onExchange={() => router.push({ pathname: '/tx/add', params: { type: 'transfer', account: String(accountId) } })}
            canExchange
          />
        )}

        <View style={styles.section}>
          <Text style={styles.sectionLabel} accessibilityRole="header">
            {pocketAboutTitle(currency)}
          </Text>
          <Card style={styles.list} testID="pocket-facts">
            {rows.map((row, i) => (
              <View key={row.key} style={[styles.row, i < rows.length - 1 && styles.divider]} accessible accessibilityLabel={`${row.label}: ${row.value}${row.sub ? `, ${row.sub}` : ''}`} testID={`pocket-fact-${row.key}`}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <View style={styles.rowValues}>
                  <Text style={styles.rowValue}>{row.value}</Text>
                  {!!row.sub && <Text style={styles.rowSub}>{row.sub}</Text>}
                </View>
              </View>
            ))}
          </Card>
        </View>

        <ValasActivity
          period={detail.period}
          currencies={[]}
          filter={currency}
          onFilter={() => undefined}
          hideFilters
          items={activity}
          onOpenTx={txId => router.push({ pathname: '/tx/[id]', params: { id: String(txId) } })}
          onViewAll={() => router.back()}
          hideViewAll
        />
        <RatesLink latestRateAt={facts.rateAt} onPress={openRates} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { paddingHorizontal: 12, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...MonoText.titleM, color: MonoColors.text, flex: 1 },
  content: { padding: 16, gap: 20 },
  pad: { padding: 16 },
  hero: { gap: 6 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  caption: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline' },
  approx: { ...MonoText.bodyStrong, color: MonoColors.textSecond },
  empty: { ...MonoText.bodyS, color: MonoColors.textSecond },
  section: { gap: 12 },
  sectionLabel: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  list: { padding: 0, overflow: 'hidden' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: DIVIDER },
  rowLabel: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  rowValues: { alignItems: 'flex-end', gap: 2, flexShrink: 1 },
  rowValue: { ...MonoText.figureRow, color: MonoColors.text, textAlign: 'right' },
  rowSub: { ...MonoText.caption, color: MonoColors.textMeta, textAlign: 'right' },
});
