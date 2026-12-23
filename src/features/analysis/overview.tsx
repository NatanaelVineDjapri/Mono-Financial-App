// The Analysis overview and spending tabs: the score with its ring, four figures with their change, the spending donut
// with its legend, the insights, and the budget bars. They only draw what they are given (kpis.ts, data.ts and
// copy.ts hand it over ready). Silver is for the score and the bars; green only for a rise in balance, income or cash
// flow, always with its "+" sign; a fall or a change of spending stays neutral, never red (calm, rule 23).
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon, type IconName } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { RingChart, type RingSegment } from '@/components/RingChart';
import { pct, rp, shown, shownPct } from '@/core/money';
import type { CategoryStat } from '@/domain/categoryStats';
import type { HealthBand } from '@/domain/health';
import { CHIP_FILL_POSITIVE } from '@/features/overview/palette';
import * as t from '@/i18n';
import { CHART_CATEGORY_COLORS, MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { BandBadge, SectionHeader } from './sections';
import { ScoreRing } from './ScoreRing';
import { budgetUsedBp, type Kpi, type KpiId } from './kpis';

// ---------------------------------------------------------------- the score card

export function OverviewScore({ score, band, delta, summary, onOpen }: {
  score: number;
  band: HealthBand;
  delta: { text: string; sign: -1 | 0 | 1 } | null;
  summary: string;
  onOpen: () => void;
}) {
  return (
    <Card style={styles.scoreCard} testID="analysis-overview-score">
      <View style={styles.scoreText}>
        <Text style={styles.cap}>{t.analysisScoreTitle()}</Text>
        <BandBadge band={band} />
        {delta && (
          <View style={[styles.chip, delta.sign > 0 && styles.chipUp]} testID="analysis-delta">
            {delta.sign !== 0 && <Icon name={delta.sign > 0 ? 'arrow-up' : 'arrow-down'} size={16} color={delta.sign > 0 ? MonoColors.positive : MonoColors.textSecond} />}
            <Text style={[styles.chipText, delta.sign > 0 && { color: MonoColors.positive }]}>{delta.text}</Text>
          </View>
        )}
        <Text style={styles.summary} testID="analysis-summary">{summary}</Text>
      </View>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={t.analysisScoreA11y(score, t.analysisBand(band))} hitSlop={6} testID="analysis-overview-ring">
        <ScoreRing score={score} size={112} outOfLabel={t.analysisOutOf()} accessibilityLabel={t.analysisScoreA11y(score, t.analysisBand(band))} testID="analysis-ring" />
      </Pressable>
    </Card>
  );
}

// ---------------------------------------------------------------- the four figures

const KPI_ICON: Record<KpiId, IconName> = { balance: 'wallet', income: 'arrow-down', expense: 'arrow-up', cashflow: 'trend' };

function kpiLabel(id: KpiId): string {
  switch (id) {
    case 'balance':
      return t.analysisKpiBalance();
    case 'income':
      return t.analysisKpiIncome();
    case 'expense':
      return t.analysisKpiExpense();
    case 'cashflow':
      return t.analysisKpiCashflow();
  }
}

function KpiTile({ kpi, hidden }: { kpi: Kpi; hidden: boolean }) {
  const label = kpiLabel(kpi.id);
  const amount = shown(rp(kpi.value, kpi.id === 'cashflow'), hidden);
  const change = kpi.changeBp === null ? null : shownPct(pct(kpi.changeBp, true), hidden);
  // green only when something good rose: balance, income, cash flow. Expense never gets a colour.
  const good = kpi.changeBp !== null && kpi.changeBp > 0 && kpi.id !== 'expense';
  return (
    <Card style={styles.tile} accessible accessibilityLabel={t.analysisKpiA11y(label, amount, change)} testID={`analysis-kpi-${kpi.id}`}>
      <View style={styles.tileIcon}><Icon name={KPI_ICON[kpi.id]} size={18} color={MonoColors.textSecond} /></View>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>{amount}</Text>
      {change && (
        <Text style={[styles.tileChange, good && { color: MonoColors.positive }]} testID={`analysis-kpi-${kpi.id}-change`}>{change}</Text>
      )}
    </Card>
  );
}

export function KpiGrid({ kpis, hidden, foot }: { kpis: Kpi[]; hidden: boolean; foot: string | null }) {
  return (
    <View testID="analysis-kpis">
      <View style={styles.grid}>
        {kpis.map(kpi => <KpiTile key={kpi.id} kpi={kpi} hidden={hidden} />)}
      </View>
      {foot && kpis.some(k => k.changeBp !== null) && <Text style={styles.foot}>{foot}</Text>}
    </View>
  );
}

// ---------------------------------------------------------------- the spending donut

const nameOf = (c: CategoryStat) => (c.id === -1 ? t.othersCategoryLabel() : c.label);

export function SpendingCard({ categories, total, hidden, onSeeDetails, spaced = true, testID = 'analysis-spending' }: {
  categories: CategoryStat[];
  total: number;
  hidden: boolean;
  onSeeDetails?: () => void;
  spaced?: boolean; // space above it, when it follows other cards; off when it opens a tab
  testID?: string;
}) {
  const colorOf = (i: number) => CHART_CATEGORY_COLORS[Math.min(i, CHART_CATEGORY_COLORS.length - 1)];
  const segments: RingSegment[] = categories.map((c, i) => ({ id: c.id, label: nameOf(c), valueIdr: c.amountIdr, color: colorOf(i) }));
  const percent = (bp: number) => shownPct(pct(bp), hidden);
  const values = categories.map(c => `${t.legendValueText(nameOf(c), percent(c.shareBp))}, ${shown(rp(c.amountIdr), hidden)}`).join('; ');
  return (
    <Card style={spaced ? { ...styles.spending, ...styles.spendingSpaced } : styles.spending} testID={testID}>
      <View style={styles.spendingHead}>
        <Text style={styles.cardTitle} accessibilityRole="header">{t.analysisSpendingTitle()}</Text>
        {onSeeDetails && (
          <Pressable onPress={onSeeDetails} accessibilityRole="button" accessibilityLabel={t.analysisSeeDetails()} hitSlop={8} style={styles.seeLink} testID={`${testID}-details`}>
            <Text style={styles.seeLinkText}>{t.analysisSeeDetails()}</Text>
          </Pressable>
        )}
      </View>
      {categories.length === 0 ? (
        <Text style={styles.empty}>{t.analysisSpendingEmpty()}</Text>
      ) : (
        <View style={styles.spendingBody}>
          <RingChart
            segments={segments}
            size={150}
            strokeWidth={22}
            centerLabel={t.analysisSpendingTotal()}
            centerValue={shown(rp(total), hidden)}
            centerValueSize={14}
            accessibilityLabel={t.topCategoriesRingAccessibilityLabel(values)}
            testID={`${testID}-ring`}
          />
          <View style={styles.legend} testID={`${testID}-legend`}>
            {categories.map((c, i) => (
              <View key={c.id} style={styles.legendRow} accessible accessibilityLabel={`${t.legendValueText(nameOf(c), percent(c.shareBp))}, ${shown(rp(c.amountIdr), hidden)}`}>
                <View style={[styles.dot, { backgroundColor: colorOf(i) }]} />
                <View style={styles.legendText}>
                  <Text style={styles.legendName} numberOfLines={2}>{nameOf(c)}</Text>
                  <Text style={styles.legendAmount}>{shown(rp(c.amountIdr), hidden)}</Text>
                </View>
                <Text style={styles.legendPercent}>{percent(c.shareBp)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- insights

export interface InsightRow {
  key: string;
  kind: 'improve' | 'watch' | 'good';
  text: string;
  onPress: () => void;
}

const INSIGHT_ICON: Record<InsightRow['kind'], IconName> = { improve: 'trend', watch: 'alert-circle', good: 'check' };

export function InsightsCard({ rows }: { rows: InsightRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Card style={styles.insights} testID="analysis-insights">
      <Text style={styles.cardTitle} accessibilityRole="header">{t.analysisInsightsTitle()}</Text>
      {rows.map((row, i) => (
        <Pressable key={row.key} onPress={row.onPress} accessibilityRole="button" accessibilityLabel={row.text} style={[styles.insightRow, i > 0 && styles.rowDivider]} testID={`analysis-insight-${row.kind}`}>
          <View style={styles.insightIcon}><Icon name={INSIGHT_ICON[row.kind]} size={18} color={row.kind === 'good' ? MonoColors.accent : MonoColors.textSecond} /></View>
          <Text style={styles.insightText}>{row.text}</Text>
          <Icon name="chevron-right" size={18} color={MonoColors.textSecond} />
        </Pressable>
      ))}
    </Card>
  );
}

// ---------------------------------------------------------------- budgets (the Spending tab)

export interface BudgetBar {
  id: number;
  name: string;
  spent: number;
  limit: number;
}

export function BudgetBars({ budgets, hidden }: { budgets: BudgetBar[]; hidden: boolean }) {
  return (
    <View testID="analysis-budgets">
      <SectionHeader title={t.analysisBudgetsTitle()} />
      {budgets.length === 0 ? (
        <Card><Text style={styles.empty}>{t.analysisBudgetsNone()}</Text></Card>
      ) : (
        <Card style={styles.budgetCard}>
          {budgets.map((b, i) => {
            const line = t.analysisBudgetLine(shown(rp(b.spent), hidden), shown(rp(b.limit), hidden));
            return (
              <View key={b.id} style={[styles.budgetRow, i > 0 && styles.rowDivider]} testID={`analysis-budget-${b.id}`}>
                <View style={styles.budgetTop}>
                  <Text style={styles.budgetName}>{b.name}</Text>
                  <Text style={styles.budgetLine}>{line}</Text>
                </View>
                <ProgressBar valueBp={budgetUsedBp(b.spent, b.limit)} label={b.name} overAmount={b.spent > b.limit ? b.spent - b.limit : undefined} accessibilityLabel={`${b.name}, ${line}`} />
              </View>
            );
          })}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  cardTitle: { ...MonoText.titleM, fontSize: 17, lineHeight: 24, color: MonoColors.text, flexShrink: 1 },
  empty: { ...MonoText.bodyS, color: MonoColors.textSecond },
  rowDivider: { borderTopWidth: 1, borderTopColor: MonoColors.border },

  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  scoreText: { flex: 1, gap: 10, alignItems: 'flex-start' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: MonoColors.raised },
  chipUp: { backgroundColor: CHIP_FILL_POSITIVE },
  chipText: { ...MonoText.bodyS, fontSize: 13, lineHeight: 18, color: MonoColors.textSecond },
  summary: { ...MonoText.bodyS, fontSize: 14, lineHeight: 21, color: MonoColors.textSecond },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 14, gap: 4 },
  tileIcon: { width: 32, height: 32, borderRadius: 11, backgroundColor: MonoColors.raised, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  tileLabel: { ...MonoText.caption, color: MonoColors.textSecond },
  tileValue: { ...MonoText.figureRow, fontSize: 18, lineHeight: 24, color: MonoColors.text },
  tileChange: { ...MonoText.caption, color: MonoColors.textSecond, fontVariant: ['tabular-nums'] },
  foot: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 10, paddingHorizontal: 4 },

  spending: { gap: 14 },
  spendingSpaced: { marginTop: 12 },
  spendingHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  seeLink: { minHeight: 44, justifyContent: 'center' },
  seeLinkText: { ...MonoText.bodyS, color: MonoColors.textSecond },
  spendingBody: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 14 },
  legend: { flex: 1, minWidth: 150, gap: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { flex: 1 },
  legendName: { ...MonoText.bodyS, color: MonoColors.text },
  legendAmount: { ...MonoText.caption, color: MonoColors.textMeta },
  legendPercent: { ...MonoText.bodyS, color: MonoColors.textSecond, fontVariant: ['tabular-nums'] },

  insights: { marginTop: 12, paddingBottom: 4 },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  insightIcon: { width: 32, height: 32, borderRadius: 11, backgroundColor: MonoColors.raised, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  insightText: { ...MonoText.bodyS, color: MonoColors.text, flex: 1, lineHeight: 20 },

  budgetCard: { paddingVertical: 4 },
  budgetRow: { paddingVertical: 14, gap: 10 },
  budgetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  budgetName: { ...MonoText.bodyStrong, fontSize: 14, color: MonoColors.text, flexShrink: 1 },
  budgetLine: { ...MonoText.caption, color: MonoColors.textSecond },
});
