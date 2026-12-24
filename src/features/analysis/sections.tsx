// The pieces of the Analysis screen (boards Analyze and Analyze-States). They only draw what they are given: the
// score, the sentences and the links all arrive ready-made from data.ts and copy.ts. No card boxes: the page is one
// column with hairlines between rows, like the Overview and the Portfolio. Silver (the accent) is for the score and its
// bars; red appears only inside the existing striped "over" bar. No colour carries meaning alone: the band, the points
// and the change are always written out.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Button } from '@/components/Button';
import { PAIR_EDGE, PAIR_Y_AXIS_WIDTH } from '@/core/chartScale';
import { Icon, type IconName } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { CHIP_FILL_POSITIVE } from '@/features/overview/palette';
import { MonoColors, radius } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';
import { forecastScores, type EligibilityCheck, type HealthBand, type SavingsDrop } from '@/domain/health';
import type { LiquidityMonth } from '@/domain/liquidity';
import { monthName, monthShortLabel } from '@/core/date';
import { pct, rp, shown, shownPct } from '@/core/money';
import * as t from '@/i18n';

import type { ImprovementCard, LinkTarget, PartRow, WatchCard } from './copy';
import { ScoreRing } from './ScoreRing';
import type { TrendPoint } from './data';

export type Go = (target: LinkTarget) => void;

const HERO_RING = 136;

// ---------------------------------------------------------------- the score

export function BandBadge({ band }: { band: HealthBand }) {
  const strong = band === 'healthy';
  return (
    <View style={[styles.badge, strong ? styles.badgeGold : styles.badgeNeutral]} testID="analysis-band">
      <Text style={[styles.badgeText, strong ? styles.badgeTextGold : styles.badgeTextNeutral]}>{t.analysisBand(band)}</Text>
    </View>
  );
}

// The top of the page: the ring, the band and the change from last month, the sentence, and where the score comes from.
export function ScoreCard({ score, band, delta, summary, countedNote, onHow }: {
  score: number;
  band: HealthBand;
  delta: { text: string; sign: -1 | 0 | 1 } | null;
  summary: string;
  countedNote: string | null;
  onHow: () => void;
}) {
  return (
    <View style={styles.hero} testID="analysis-score-card">
      <View style={styles.heroTop}>
        <ScoreRing score={score} size={HERO_RING} outOfLabel={t.analysisOutOf()} accessibilityLabel={t.analysisScoreA11y(score, t.analysisBand(band))} testID="analysis-ring" />
        <View style={styles.heroSide}>
          <Text style={styles.heroLabel}>{t.analysisScoreTitle()}</Text>
          <BandBadge band={band} />
          {delta && (
            <View style={[styles.deltaChip, delta.sign > 0 && styles.deltaChipUp]} testID="analysis-delta">
              {delta.sign !== 0 && <Icon name={delta.sign > 0 ? 'arrow-up' : 'arrow-down'} size={16} color={delta.sign > 0 ? MonoColors.positive : MonoColors.textSecond} />}
              <Text style={[styles.delta, delta.sign > 0 && { color: MonoColors.positive }]}>{delta.text}</Text>
            </View>
          )}
        </View>
      </View>
      <Text style={styles.summary} testID="analysis-summary">{summary}</Text>
      {countedNote && <Text style={styles.countedNote} testID="analysis-counted-note">{countedNote}</Text>}
      <View style={styles.note}>
        <Icon name="lock" size={16} color={MonoColors.textSecond} />
        <Text style={styles.noteText}>
          {t.analysisNote()}{' '}
          <Text style={styles.noteLink} onPress={onHow} accessibilityRole="link" accessibilityLabel={t.analysisHowLink()} testID="analysis-how-link">{t.analysisHowLink()}</Text>
        </Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- what the score is made of

const PART_ICON: Record<PartRow['id'], IconName> = {
  savings: 'wallet',
  budget: 'savings',
  emergency: 'shield',
  fixed: 'refresh',
  wealth: 'trend',
};

// `first`: the header opens a tab, so it sits where the first card of the other tabs sits (no extra space on top).
export function SectionHeader({ title, sub, first = false }: { title: string; sub?: string; first?: boolean }) {
  return (
    <View style={[styles.sectionHeader, first && styles.sectionHeaderFirst]}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={styles.sectionSub}>{sub}</Text> : null}
    </View>
  );
}

// The one deduction (savingsDrop in src/domain/health), as the last line under the parts: it explains why the parts
// add up to more than the score. Calm like the rest: written out and signed, never red.
function DropRow({ drop }: { drop: SavingsDrop }) {
  const from = pct(drop.fromBp);
  const to = pct(drop.toBp);
  return (
    <View style={[styles.partRow, styles.rowDivider]} accessible accessibilityLabel={t.analysisDropA11y(drop.points, from, to)} testID="analysis-drop">
      <View style={styles.partIcon}><Icon name="arrow-down" size={20} color={MonoColors.text} /></View>
      <View style={styles.partBody}>
        <View style={styles.partTop}>
          <View style={styles.partNameRow}>
            <Text style={styles.partName}>{t.analysisDropTitle()}</Text>
          </View>
          <Text style={styles.partPoints}>{t.analysisDropPoints(drop.points)}</Text>
        </View>
        <Text style={styles.partDetail}>{t.analysisDropDetail(from, to)}</Text>
      </View>
    </View>
  );
}

export function PartsCard({ rows, drop, onGo }: { rows: PartRow[]; drop: SavingsDrop | null; onGo: Go }) {
  return (
    <View style={styles.list} testID="analysis-parts">
      {rows.map((row, i) => (
        <View key={row.id} style={[styles.partRow, i > 0 && styles.rowDivider]} accessible accessibilityLabel={row.a11y} testID={`analysis-part-${row.id}`}>
          <View style={styles.partIcon}><Icon name={PART_ICON[row.id]} size={20} color={MonoColors.textSecond} /></View>
          <View style={styles.partBody}>
            <View style={styles.partTop}>
              <View style={styles.partNameRow}>
                <Text style={styles.partName}>{row.name}</Text>
                {row.lowest && <View style={styles.lowestTag}><Text style={styles.lowestText}>{t.analysisLowestTag()}</Text></View>}
              </View>
              {row.skipped ? (
                <Text style={styles.partSkipped}>{t.analysisSkippedTag()}</Text>
              ) : (
                <Text style={styles.partPoints}>{row.points}<Text style={styles.partMax}>/{row.max}</Text></Text>
              )}
            </View>
            {row.skipped ? (
              row.skippedLink && (row.skippedLink.target ? (
                <Pressable onPress={() => onGo(row.skippedLink!.target!)} accessibilityRole="link" accessibilityLabel={row.skippedLink.label} style={styles.skipLink} testID={`analysis-part-${row.id}-link`}>
                  <Text style={styles.skipLinkText}>{row.skippedLink.label}</Text>
                  <Icon name="chevron-right" size={16} color={MonoColors.text} />
                </Pressable>
              ) : (
                <Text style={styles.partDetail}>{row.skippedLink.label}</Text>
              ))
            ) : (
              <>
                <Text style={styles.partDetail}>{row.detail}</Text>
                <View style={styles.track} importantForAccessibility="no-hide-descendants">
                  <View style={[styles.trackFill, { width: `${row.max > 0 ? Math.round((row.points * 100) / row.max) : 0}%` }]} />
                </View>
              </>
            )}
          </View>
        </View>
      ))}
      {drop && <DropRow drop={drop} />}
    </View>
  );
}

// ---------------------------------------------------------------- what could raise it, heads up, going well

export function ImprovementList({ cards, onGo }: { cards: ImprovementCard[]; onGo: Go }) {
  return (
    <View testID="analysis-improvements">
      {cards.map(card => (
        <View key={card.key} style={styles.block} testID={`analysis-improve-${card.kind}`}>
          <View style={styles.blockTop}>
            <Text style={styles.blockTitle}>{card.title}</Text>
            <View style={styles.pointsChip}><Text style={[styles.pointsChipText, card.kind === 'fixed' && { color: MonoColors.textSecond }]}>{card.chip}</Text></View>
          </View>
          <Text style={styles.blockBody}>{card.body}</Text>
          {card.bar && (
            <View style={{ marginTop: 14 }}>
              <ProgressBar valueBp={card.bar.fillBp} label={card.title} overAmount={card.bar.overAmount} accessibilityLabel={card.foot ?? card.title} />
            </View>
          )}
          {card.foot && <Text style={styles.blockFoot}>{card.foot}</Text>}
          <Pressable onPress={() => onGo(card.link.target)} accessibilityRole="link" accessibilityLabel={card.link.label} android_ripple={undefined} style={styles.blockLink} testID={`analysis-improve-${card.kind}-link`}>
            <Text style={styles.blockLinkText}>{card.link.label}</Text>
            <Icon name="chevron-right" size={16} color={MonoColors.text} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function WatchCardView({ card, onGo }: { card: WatchCard; onGo: Go }) {
  return (
    <View style={styles.block} testID="analysis-watch">
      <View style={styles.blockTop}>
        <Text style={styles.blockTitle}>{card.title}</Text>
        <View style={styles.watchTag}><Text style={styles.watchTagText}>{card.tag}</Text></View>
      </View>
      <Text style={styles.blockBody}>{card.body}</Text>
      <Pressable onPress={() => onGo(card.link.target)} accessibilityRole="link" accessibilityLabel={card.link.label} android_ripple={undefined} style={styles.blockLink} testID="analysis-watch-link">
        <Text style={styles.blockLinkText}>{card.link.label}</Text>
        <Icon name="chevron-right" size={16} color={MonoColors.text} />
      </Pressable>
    </View>
  );
}

export function GoodList({ sentences }: { sentences: string[] }) {
  return (
    <View style={styles.list} testID="analysis-good">
      {sentences.map((text, i) => (
        <View key={i} style={[styles.goodRow, i > 0 && styles.rowDivider]}>
          <Icon name="check" size={18} color={MonoColors.accent} />
          <Text style={styles.goodText}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- the 6-month trend: bars, then the exact values

// 'YYYY-MM' plus some months (the key of a budget month, whatever its start day).
function addMonths(period: string, n: number): string {
  const [y, m] = period.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const SCORE_TICKS = [0, 25, 50, 75, 100] as const;
const BAR_HEIGHT = 130; // the same plot as the Reports trend
const ESTIMATE_BAR = MonoColors.textDisabled; // grey, as the Reports' expense bars; the words "estimate" say it too
// The library reads these and its types miss them (the same three as the Reports trend card).
const NO_ANIMATION = { animationDuration: 0 };
const DOTTED_RULES = { dashWidth: 2, dashGap: 6 };
const AXIS_WIDTH = { yAxisLabelWidth: PAIR_Y_AXIS_WIDTH };
const roundedTops = (width: number) => ({ barBorderTopLeftRadius: Math.min(width / 2, 8), barBorderTopRightRadius: Math.min(width / 2, 8) });

// One bar per month that fills its share of the plot, the sizes worked out as the Reports does for its pairs.
function barSizes(chartWidth: number, count: number): { bar: number; gap: number; slot: number } {
  const plot = chartWidth - PAIR_Y_AXIS_WIDTH - PAIR_EDGE * 2;
  if (chartWidth <= 0 || count <= 0 || plot <= 0) return { bar: 18, gap: 10, slot: 28 };
  const slot = plot / count;
  const gap = Math.max(6, slot * 0.3);
  return { bar: Math.min(28, slot - gap), gap, slot };
}

interface PercentBar {
  key: string;
  label: string;
  value: number; // 0 to 100
  color: string;
}

// Bars on a fixed 0 to 100 axis, the Reports trend's chart: dotted rules, the figures on the left, a month under each bar.
function PercentBars({ data, accessibilityLabel, testID, referenceValue }: { data: PercentBar[]; accessibilityLabel: string; testID: string; referenceValue?: number }) {
  // The React Compiler freezes the data it memoizes, and gifted-charts writes a marker onto its input while cloning it;
  // this component opts out of the compiler (the Reports trend card does the same).
  'use no memo';
  const [chartWidth, setChartWidth] = useState(0);
  const { bar, gap, slot } = barSizes(chartWidth, data.length);
  // The month sits centred under its bar: the label box is a whole slot wide, pulled back by half of what it has over the bar.
  const labelStyle = { ...MonoText.caption, color: MonoColors.textSecond, textAlign: 'center' as const, marginLeft: -(slot - bar) / 2 };
  const barData = data.map(d => ({ value: d.value, label: d.label, labelWidth: slot, frontColor: d.color, labelTextStyle: labelStyle }));
  return (
    <View style={styles.chartBox}>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} onLayout={event => setChartWidth(Math.round(event.nativeEvent.layout.width))} testID={testID}>
        <BarChart
          data={barData}
          height={BAR_HEIGHT}
          barWidth={bar}
          spacing={gap}
          initialSpacing={PAIR_EDGE}
          endSpacing={PAIR_EDGE}
          {...roundedTops(bar)}
          hideRules={false}
          rulesColor={MonoColors.border}
          rulesType="dashed"
          {...DOTTED_RULES}
          yAxisTextStyle={{ ...MonoText.caption, color: MonoColors.textMeta }}
          xAxisLabelTextStyle={{ ...MonoText.caption, color: MonoColors.textSecond }}
          noOfSections={SCORE_TICKS.length - 1}
          yAxisLabelTexts={SCORE_TICKS.map(String)}
          maxValue={100}
          {...(referenceValue === undefined ? {} : { showReferenceLine1: true, referenceLine1Position: referenceValue, referenceLine1Config: { color: MonoColors.text, thickness: 1, dashWidth: 6, dashGap: 5 } })}
          yAxisThickness={0}
          xAxisThickness={0}
          backgroundColor="transparent"
          disablePress
          disableScroll
          isAnimated={false}
          {...NO_ANIMATION}
          {...AXIS_WIDTH}
        />
      </View>
    </View>
  );
}

export function TrendCard({ points, untilText }: { points: TrendPoint[]; untilText: string | null }) {
  // The estimate needs the months that could be scored; the bars and the table beneath still list every month.
  const scored = points.map((p, index) => ({ ...p, index })).filter((p): p is TrendPoint & { index: number; score: number } => p.score !== null);
  // The estimate: the trend of the scored months carried on a couple of months (src/domain/health/forecast.ts).
  const ahead = forecastScores(scored.map(p => ({ index: p.index, score: p.score }))) ?? [];
  const lastPeriod = points[points.length - 1]?.period ?? '';
  const futurePeriods = ahead.map((_, i) => addMonths(lastPeriod, i + 1));
  const summary = points.map(p => `${monthName(p.period)} ${p.score ?? t.analysisTrendNone()}`).join(', ')
    + (ahead.length > 0 ? `. ${t.analysisTrendForecastA11y(ahead.map((s, i) => `${monthName(futurePeriods[i])} ${s}`).join(', '))}` : '');
  const label = (period: string, partial: boolean) => `${monthShortLabel(period).split(' ')[0]}${partial ? '*' : ''}`;
  const data: PercentBar[] = [
    ...points.map(p => ({ key: p.period, label: label(p.period, p.partial), value: p.score ?? 0, color: MonoColors.accent })),
    ...ahead.map((score, i) => ({ key: futurePeriods[i], label: label(futurePeriods[i], false), value: score, color: ESTIMATE_BAR })),
  ];
  return (
    <View style={styles.trend} testID="analysis-trend">
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: MonoColors.accent }]} />
        <Text style={styles.legendText}>{t.analysisTrendLegendScore()}</Text>
        {ahead.length > 0 && (
          <>
            <View style={[styles.swatch, { backgroundColor: ESTIMATE_BAR }]} />
            <Text style={styles.legendText}>{t.analysisTrendLegendEstimate()}</Text>
          </>
        )}
      </View>
      <PercentBars data={data} accessibilityLabel={t.analysisTrendA11y(summary)} testID="analysis-trend-bars" />
      {ahead.length > 0 && <Text style={styles.trendUntil} testID="analysis-trend-forecast-note">{t.analysisTrendForecastNote()}</Text>}
      {untilText && <Text style={styles.trendUntil}>{untilText}</Text>}
      <View style={styles.table} testID="analysis-trend-table">
        {points.map((p, i) => (
          <View key={p.period} style={[styles.tableRow, i > 0 && styles.rowDivider]} testID={`analysis-trend-row-${p.period}`}>
            <Text style={styles.tableMonth}>{monthName(p.period)}{p.partial ? ' *' : ''}</Text>
            <Text style={styles.tableScore}>{p.score ?? '—'}</Text>
            <Text style={styles.tableBand}>{p.band ? t.analysisBand(p.band) : t.analysisTrendNone()}</Text>
          </View>
        ))}
        {ahead.map((score, i) => (
          <View key={futurePeriods[i]} style={[styles.tableRow, styles.rowDivider]} testID={`analysis-trend-estimate-${futurePeriods[i]}`}>
            <Text style={[styles.tableMonth, styles.estimateText]}>{t.analysisTrendEstimate(monthName(futurePeriods[i]))}</Text>
            <Text style={[styles.tableScore, styles.estimateText]}>{score}</Text>
            <Text style={styles.tableBand} />
          </View>
        ))}
      </View>
    </View>
  );
}

// The share of the money that was liquid at the end of each of the months, as bars, with the exact figures beneath.
export function LiquidityTrendCard({ months, hidden, targetPercent }: { months: LiquidityMonth[]; hidden: boolean; targetPercent: number | null }) {
  const percent = (m: LiquidityMonth) => (m.total > 0 ? m.liquidBp / 100 : 0);
  const label = (m: LiquidityMonth) => monthShortLabel(m.period).split(' ')[0];
  const share = (m: LiquidityMonth) => (m.total > 0 ? shownPct(pct(m.liquidBp), hidden) : t.analysisLiquidityNone());
  const summary = months.map(m => `${monthName(m.period)} ${m.total > 0 ? shownPct(pct(m.liquidBp), hidden) : t.analysisLiquidityNone()}`).join(', ');
  return (
    <View style={styles.trend} testID="analysis-liquidity">
      <Text style={[styles.trendUntil, styles.liquidCaption]}>{t.analysisLiquidityCaption()}</Text>
      {targetPercent !== null && <Text style={[styles.trendUntil, styles.liquidCaption]} testID="analysis-liquidity-target">{t.liquidTargetLine(targetPercent)}</Text>}
      <PercentBars referenceValue={targetPercent ?? undefined} data={months.map(m => ({ key: m.period, label: label(m), value: percent(m), color: MonoColors.accent }))} accessibilityLabel={t.analysisLiquidityA11y(summary)} testID="analysis-liquidity-bars" />
      <View style={styles.table} testID="analysis-liquidity-table">
        <View style={styles.tableRow}>
          <Text style={[styles.tableMonth, styles.tableHead]}>{t.analysisTrendColMonth()}</Text>
          <Text style={[styles.tableAmount, styles.tableHead]}>{t.liquidLabel()}</Text>
          <Text style={[styles.tableShare, styles.tableHead]}>{t.analysisLiquidityColShare()}</Text>
        </View>
        {months.map(m => (
          <View key={m.period} style={[styles.tableRow, styles.rowDivider]} testID={`analysis-liquidity-row-${m.period}`}>
            <Text style={styles.tableMonth}>{monthName(m.period)}</Text>
            <Text style={styles.tableAmount}>{m.total > 0 ? shown(rp(m.liquid), hidden) : '—'}</Text>
            <Text style={styles.tableShare}>{share(m)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- the score is not ready yet (board Analyze-States)

function checkText(c: EligibilityCheck): { need: string; have: string } {
  switch (c.id) {
    case 'accounts':
      return { need: t.analysisNeedAccounts(c.need), have: t.analysisHaveAccounts(c.have) };
    case 'transactions':
      return { need: t.analysisNeedTransactions(c.need), have: t.analysisHaveTransactions(c.have, c.met) };
    case 'span':
      return { need: t.analysisNeedSpan(c.need), have: t.analysisHaveSpan(c.have, c.met) };
  }
}

export function NotReady({ checks, onAdd }: { checks: EligibilityCheck[]; onAdd: () => void }) {
  return (
    <View testID="analysis-not-ready">
      <View style={styles.notReady}>
        <ScoreRing score={null} size={HERO_RING} outOfLabel="" centerLabel={t.analysisNotReadyRing()} accessibilityLabel={t.analysisNotReadyTitle()} testID="analysis-ring" />
        <View style={styles.notReadyText}>
          <Text style={styles.notReadyTitle}>{t.analysisNotReadyTitle()}</Text>
          <Text style={styles.notReadyBody}>{t.analysisNotReadyBody()}</Text>
        </View>
      </View>
      <SectionHeader title={t.analysisNeedTitle()} />
      <View style={styles.list}>
        {checks.map((c, i) => {
          const text = checkText(c);
          return (
            <View key={c.id} style={[styles.checkRow, i > 0 && styles.rowDivider]} accessible accessibilityLabel={`${text.need}. ${text.have}. ${c.met ? '✓' : ''}`} testID={`analysis-check-${c.id}`}>
              <View style={[styles.checkBox, c.met && styles.checkBoxOn]}>
                {c.met && <Icon name="check" size={16} color={MonoColors.bg} />}
              </View>
              <View style={styles.checkText}>
                <Text style={styles.partName}>{text.need}</Text>
                <Text style={styles.partDetail}>{text.have}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ marginTop: 20 }}>
        <Button label={t.analysisAddTransaction()} onPress={onAdd} testID="analysis-add-transaction" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // the score: ring and figures side by side, the sentence under them, all flush left
  hero: { backgroundColor: MonoColors.card, borderRadius: radius.lg, padding: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  heroSide: { flex: 1, gap: 10, alignItems: 'flex-start' },
  heroLabel: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  badge: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4 },
  badgeGold: { borderColor: MonoColors.accent },
  badgeNeutral: { borderColor: MonoColors.textSecond },
  badgeText: { ...MonoText.bodyStrong, fontSize: 13, lineHeight: 18 },
  badgeTextGold: { color: MonoColors.accent },
  badgeTextNeutral: { color: MonoColors.text },
  deltaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: MonoColors.raised },
  deltaChipUp: { backgroundColor: CHIP_FILL_POSITIVE },
  delta: { ...MonoText.bodyS, fontSize: 13, lineHeight: 18, color: MonoColors.textSecond },
  summary: { ...MonoText.bodyS, fontSize: 15, lineHeight: 23, color: MonoColors.text, marginTop: 22 },
  countedNote: { ...MonoText.caption, color: MonoColors.textSecond, marginTop: 8 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 14 },
  noteText: { ...MonoText.caption, color: MonoColors.textSecond, flex: 1, lineHeight: 17 },
  noteLink: { color: MonoColors.text, fontFamily: MonoText.bodyStrong.fontFamily, textDecorationLine: 'underline' },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 36, paddingBottom: 10, paddingHorizontal: 4 },
  sectionHeaderFirst: { paddingTop: 0 },
  sectionTitle: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  sectionSub: { ...MonoText.caption, color: MonoColors.textMeta },

  // lists have no box: a hairline on top and between the rows
  list: { backgroundColor: MonoColors.card, borderRadius: radius.lg, overflow: 'hidden' },
  rowDivider: { borderTopWidth: 1, borderTopColor: MonoColors.border },

  partRow: { flexDirection: 'row', gap: 14, paddingHorizontal: 16, paddingVertical: 18, minHeight: 76 },
  partIcon: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.raised, alignItems: 'center', justifyContent: 'center' },
  partBody: { flex: 1, minWidth: 0 },
  partTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  partNameRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  partName: { ...MonoText.bodyStrong, fontSize: 15, color: MonoColors.text },
  partPoints: { ...MonoText.figureRow, color: MonoColors.text },
  partMax: { color: MonoColors.textMeta },
  partSkipped: { ...MonoText.caption, color: MonoColors.textSecond },
  partDetail: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 6, lineHeight: 18 },
  lowestTag: { borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.raised, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  lowestText: { ...MonoText.caption, color: MonoColors.textSecond },
  track: { height: 4, borderRadius: 2, backgroundColor: MonoColors.border, marginTop: 12, overflow: 'hidden' },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: MonoColors.accent },
  skipLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  skipLinkText: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },

  // an item that could raise the score, or a heads-up: one open block each
  block: { backgroundColor: MonoColors.card, borderRadius: radius.lg, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 6, marginBottom: 12 },
  blockTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  blockTitle: { ...MonoText.bodyStrong, fontSize: 15, color: MonoColors.text, flex: 1 },
  blockBody: { ...MonoText.bodyS, color: MonoColors.textSecond, marginTop: 8, lineHeight: 20 },
  blockFoot: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 10 },
  pointsChip: { borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.raised, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  pointsChipText: { ...MonoText.bodyStrong, fontSize: 12, lineHeight: 16, color: MonoColors.accent },
  watchTag: { borderWidth: 1, borderColor: MonoColors.textSecond, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  watchTagText: { ...MonoText.bodyStrong, fontSize: 12, lineHeight: 16, color: MonoColors.text },
  blockLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginTop: 6 },
  blockLinkText: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },

  goodRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 16, alignItems: 'flex-start' },
  goodText: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1, lineHeight: 19 },

  trend: { backgroundColor: MonoColors.card, borderRadius: radius.lg, paddingVertical: 16 },
  chartBox: { paddingHorizontal: 16, marginTop: 10 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingHorizontal: 16 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  legendText: { ...MonoText.caption, color: MonoColors.textSecond, marginRight: 6 },
  trendUntil: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 8, marginHorizontal: 16 },
  table: { marginTop: 14, marginHorizontal: 16, borderTopWidth: 1, borderTopColor: MonoColors.border },
  tableRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 8 },
  tableMonth: { ...MonoText.bodyS, color: MonoColors.text, flex: 1 },
  tableScore: { ...MonoText.figureRow, color: MonoColors.text, width: 40, textAlign: 'right' },
  estimateText: { color: MonoColors.textSecond },
  tableHead: { ...MonoText.caption, color: MonoColors.textMeta },
  tableAmount: { ...MonoText.bodyS, color: MonoColors.text, width: 110, textAlign: 'right' },
  tableShare: { ...MonoText.bodyStrong, color: MonoColors.text, width: 64, textAlign: 'right' },
  liquidCaption: { marginTop: 0, marginBottom: 10 },
  tableBand: { ...MonoText.bodyS, color: MonoColors.textSecond, width: 110, textAlign: 'right' },

  notReady: { flexDirection: 'row', alignItems: 'center', gap: 22, backgroundColor: MonoColors.card, borderRadius: radius.lg, padding: 18 },
  notReadyText: { flex: 1, gap: 8 },
  notReadyTitle: { ...MonoText.titleM, color: MonoColors.text },
  notReadyBody: { ...MonoText.bodyS, color: MonoColors.textSecond, lineHeight: 20 },
  checkRow: { flexDirection: 'row', gap: 14, paddingHorizontal: 16, paddingVertical: 16, alignItems: 'center', minHeight: 68 },
  checkBox: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: MonoColors.textSecond, alignItems: 'center', justifyContent: 'center' },
  checkBoxOn: { backgroundColor: MonoColors.text, borderColor: MonoColors.text },
  checkText: { flex: 1 },
});
