// "Liquid and not liquid" on the Overview, next to "Where your money is": a ring of the money the person ticked as liquid
// (to use right away) against the rest, with each part's amount and share. Only what the accounts hold now; the history
// month by month is on the Analysis trend. Hidden amounts mask the amounts and the shares (shown / shownPct).
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { RingChart, type RingSegment } from '@/components/RingChart';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { pct, pct1, rp, shown, shownPct } from '@/core/money';
import { liquidTargetStatus, type LiquiditySplit } from '@/domain/liquidity';
import { liquidityA11y, liquidityCaption, liquidityHint, liquidityTitle, liquidLabel, liquidTargetBelow, liquidTargetBelowPlain, liquidTargetEditA11y, liquidTargetLine, liquidTargetMet, liquidTargetSet, notLiquidLabel } from '@/i18n';
import { CHART_CATEGORY_COLORS, MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

const LIQUID_COLOR = CHART_CATEGORY_COLORS[0];
const NOT_LIQUID_COLOR = CHART_CATEGORY_COLORS[3];

// A target in the same calm tone as the rest: written out, with an icon, never red.
function TargetRow({ split, targetPercent, onEdit, hidden }: { split: LiquiditySplit; targetPercent: number | null; onEdit: () => void; hidden: boolean }) {
  const status = liquidTargetStatus(split, targetPercent);
  if (targetPercent === null) {
    return (
      <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={liquidTargetSet()} android_ripple={undefined} style={({ pressed }) => [styles.targetRow, pressed && styles.pressed]} testID="liquid-target-set">
        <Icon name="target" size={18} color={MonoColors.textSecond} />
        <Text style={styles.targetText}>{liquidTargetSet()}</Text>
        <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
      </Pressable>
    );
  }
  const verdict = !status ? null : status.met ? liquidTargetMet() : hidden ? liquidTargetBelowPlain() : liquidTargetBelow(pct(Math.abs(status.gapBp)).replace('%', ''));
  return (
    <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`${liquidTargetLine(targetPercent)}${verdict ? `. ${verdict}` : ''}. ${liquidTargetEditA11y()}`} android_ripple={undefined} style={({ pressed }) => [styles.targetRow, pressed && styles.pressed]} testID="liquid-target-row">
      <Icon name={status?.met ? 'check' : 'target'} size={18} color={status?.met ? MonoColors.accent : MonoColors.textSecond} />
      <View style={styles.targetBody}>
        <Text style={styles.targetText}>{liquidTargetLine(targetPercent)}</Text>
        {verdict && <Text style={styles.targetVerdict} testID="liquid-target-verdict">{verdict}</Text>}
      </View>
      <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
    </Pressable>
  );
}

export function LiquidityCard({ split, targetPercent, onEditTarget }: { split: LiquiditySplit; targetPercent: number | null; onEditTarget: () => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  if (split.total <= 0) return null;

  const parts = [
    { id: 1, label: liquidLabel(), amount: split.liquid, bp: split.liquidBp, color: LIQUID_COLOR },
    { id: 2, label: notLiquidLabel(), amount: split.notLiquid, bp: split.notLiquidBp, color: NOT_LIQUID_COLOR },
  ];
  const segments: RingSegment[] = parts.filter(p => p.amount > 0).map(p => ({ id: p.id, label: p.label, valueIdr: p.amount, color: p.color }));
  const valuesText = parts.map(p => `${p.label} ${shown(rp(p.amount), hidden)} ${shownPct(pct(p.bp), hidden)}`).join(', ');

  return (
    <Card style={styles.card} testID="overview-liquidity">
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">{liquidityTitle()}</Text>
        <Text style={styles.caption}>{liquidityCaption()}</Text>
      </View>
      <View style={styles.body}>
        <RingChart
          segments={segments}
          size={140}
          strokeWidth={24}
          centerLabel={liquidLabel()}
          centerValue={shownPct(pct1(Math.floor((split.liquidBp + 5) / 10)), hidden)}
          centerValueSize={22}
          accessibilityLabel={liquidityA11y(valuesText)}
          testID="overview-liquidity-ring"
        />
        <View style={styles.legend} testID="overview-liquidity-legend">
          {parts.map(p => (
            <View key={p.id} style={styles.legendRow} accessible accessibilityLabel={`${p.label}, ${shown(rp(p.amount), hidden)}, ${shownPct(pct(p.bp), hidden)}`}>
              <View style={[styles.dot, { backgroundColor: p.color }]} />
              <View style={styles.legendText}>
                <Text style={styles.legendName}>{p.label}</Text>
                <Amount value={p.amount} variant="figureRow" />
              </View>
              <Text style={styles.legendPct}>{shownPct(pct(p.bp), hidden)}</Text>
            </View>
          ))}
        </View>
      </View>
      {split.notLiquid === 0 && <Text style={styles.hint}>{liquidityHint()}</Text>}
      <TargetRow split={split} targetPercent={targetPercent} onEdit={onEditTarget} hidden={hidden} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, gap: 14 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  title: { ...MonoText.titleM, color: MonoColors.text, flexShrink: 1 },
  caption: { ...MonoText.caption, color: MonoColors.textMeta },
  // wraps below the ring at large text sizes instead of squeezing the legend
  body: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 14 },
  legend: { flex: 1, minWidth: 150, gap: 14 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { flex: 1, gap: 2 },
  legendName: { ...MonoText.bodyS, color: MonoColors.textSecond },
  legendPct: { ...MonoText.bodyStrong, color: MonoColors.text, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.85 },
  targetRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.raised },
  targetBody: { flex: 1, gap: 2 },
  targetText: { ...MonoText.bodyS, color: MonoColors.text, flex: 1 },
  targetVerdict: { ...MonoText.caption, color: MonoColors.textSecond },
  hint: { ...MonoText.caption, color: MonoColors.textMeta },
});
