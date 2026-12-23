// The balance line of the Overview, one drawing for the net worth at the top and for every account in "Balance by account": full
// width, no card, a sharp line with a soft glow and a fade beneath it, a ringed dot on the point under the finger, date labels
// under it, and a tooltip with the date, the figure and the change since the start (green with a plus, red with a minus).
//
// Touch: hold a moment, then drag. A quick swipe is left to the screen (a vertical swipe scrolls the page, a horizontal one
// turns the page of the account pager), because the chart only listens to raw touches and never claims the gesture.
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useHideAmounts } from '@/components/hide-amounts-store';
import { pct, rp, shown, shownPct } from '@/core/money';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { sparkPoints, sparkPolyAreaPath, sparkPolyPath } from './sparkline';

export const CHART_HEIGHT = 96;
const X_LABEL_H = 24;
const INSET = 16; // the line starts and ends this far from the screen's edges
const TOOLTIP_W = 164;
const HOLD_MS = 200; // how long a finger rests before it starts reading values
const MOVE_SLOP = 10; // moving further than this before the hold is over means a swipe

export interface BalanceChartProps {
  values: readonly number[]; // oldest first
  dates: readonly string[]; // one per value, as the tooltip says it ("27 Oct 2026")
  labelAt: readonly number[]; // which points carry a label under the axis
  labelOf: (index: number) => string;
  onScrubChange?: (scrubbing: boolean) => void; // a pager turns its own scrolling off while a finger reads values
  accessibilityLabel?: string; // given: the chart is an image for a screen reader; absent: it is decoration (its values are listed elsewhere)
  testID?: string;
}

export function BalanceChart({ values, dates, labelAt, labelOf, onScrubChange, accessibilityLabel, testID = 'balance-chart' }: BalanceChartProps) {
  const hidden = useHideAmounts(s => s.hidden);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startX = useRef(0);
  const scrubbing = useRef(false);

  const inner = width - INSET * 2;
  const points = width > 0 && values.length > 1 ? sparkPoints(values, inner, CHART_HEIGHT, 14).map(p => ({ x: p.x + INSET, y: p.y })) : [];
  const last = points[points.length - 1];

  const pick = (x: number) => {
    if (points.length < 2) return;
    setActive(Math.min(points.length - 1, Math.max(0, Math.round(((x - INSET) / inner) * (points.length - 1)))));
  };
  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const finish = () => {
    clearTimer();
    if (scrubbing.current) {
      scrubbing.current = false;
      onScrubChange?.(false);
    }
    setActive(null);
  };

  const dot = active !== null && points[active] ? points[active] : last;
  const first = values[0] ?? 0;
  const delta = active !== null ? values[active] - first : 0;
  const deltaBp = first !== 0 ? Math.round((delta * 10000) / Math.abs(first)) : null;
  const tone = delta === 0 ? MonoColors.textSecond : delta > 0 ? MonoColors.positive : MonoColors.negative;

  return (
    <View
      style={[styles.chart, { height: CHART_HEIGHT + X_LABEL_H }]}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onTouchStart={e => {
        startX.current = e.nativeEvent.locationX;
        clearTimer();
        timer.current = setTimeout(() => {
          scrubbing.current = true;
          onScrubChange?.(true);
          pick(startX.current);
        }, HOLD_MS);
      }}
      onTouchMove={e => {
        const x = e.nativeEvent.locationX;
        if (scrubbing.current) pick(x);
        else if (Math.abs(x - startX.current) > MOVE_SLOP) clearTimer();
      }}
      onTouchEnd={finish}
      onTouchCancel={finish}
      accessible={accessibilityLabel != null}
      accessibilityRole={accessibilityLabel != null ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={accessibilityLabel == null}
      importantForAccessibility={accessibilityLabel == null ? 'no-hide-descendants' : 'auto'}
      testID={testID}
    >
      {points.length > 1 && (
        <>
          <Svg width={width} height={CHART_HEIGHT + X_LABEL_H} pointerEvents="none">
            <Defs>
              <LinearGradient id={`${testID}-area`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={MonoColors.accent} stopOpacity="0.34" />
                <Stop offset="0.6" stopColor={MonoColors.accent} stopOpacity="0.1" />
                <Stop offset="1" stopColor={MonoColors.accent} stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id={`${testID}-line`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={MonoColors.accent} stopOpacity="0.3" />
                <Stop offset="0.65" stopColor={MonoColors.accent} stopOpacity="0.95" />
                <Stop offset="1" stopColor="#F5F5F5" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Path d={sparkPolyAreaPath(points, CHART_HEIGHT)} fill={`url(#${testID}-area)`} />
            <Path d={sparkPolyPath(points)} stroke={MonoColors.accent} strokeOpacity={0.1} strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={sparkPolyPath(points)} stroke={MonoColors.accent} strokeOpacity={0.2} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={sparkPolyPath(points)} stroke={`url(#${testID}-line)`} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {labelAt.map(i => (
              <Line key={`tick-${i}`} x1={points[i].x} x2={points[i].x} y1={CHART_HEIGHT} y2={CHART_HEIGHT + 5} stroke={MonoColors.textMeta} strokeOpacity={0.6} strokeWidth={1} />
            ))}
            {active !== null && points[active] && (
              <>
                <Line x1={points[active].x} x2={points[active].x} y1={0} y2={CHART_HEIGHT} stroke={MonoColors.textMeta} strokeOpacity={0.5} strokeWidth={1} strokeDasharray={[4, 4]} />
                <Circle cx={points[active].x} cy={points[active].y} r={10} fill={MonoColors.accent} fillOpacity={0.22} />
              </>
            )}
            {dot && <Circle cx={dot.x} cy={dot.y} r={5} fill="#F5F5F5" stroke={MonoColors.bg} strokeWidth={2} />}
          </Svg>
          {labelAt.map(i => (
            <Text key={`x-${i}`} style={[styles.xLabel, { left: Math.min(Math.max(0, points[i].x - 28), Math.max(0, width - 56)), top: CHART_HEIGHT + 8 }]} pointerEvents="none">
              {labelOf(i)}
            </Text>
          ))}
          {active !== null && points[active] && (
            <View
              pointerEvents="none"
              style={[styles.tooltip, { left: Math.min(Math.max(8, points[active].x - TOOLTIP_W / 2), Math.max(8, width - TOOLTIP_W - 8)), top: Math.max(0, points[active].y - 78) }]}
              testID={`${testID}-tooltip`}
            >
              <Text style={styles.tooltipDate}>{dates[active]}</Text>
              <View style={styles.tooltipRow}>
                <View style={styles.tooltipDot} />
                <Text style={styles.tooltipValue}>{shown(rp(values[active]), hidden)}</Text>
              </View>
              {active > 0 && (
                <Text style={[styles.tooltipDelta, { color: tone }]}>
                  {shown(rp(delta, true), hidden)}
                  {deltaBp != null ? ` (${shownPct(pct(deltaBp, true), hidden)})` : ''}
                </Text>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { width: '100%', marginTop: 6 },
  xLabel: { ...MonoText.caption, position: 'absolute', width: 56, textAlign: 'center', color: MonoColors.textMeta },
  tooltip: { position: 'absolute', width: TOOLTIP_W, backgroundColor: MonoColors.card, borderRadius: 10, borderWidth: 1, borderColor: MonoColors.border, paddingHorizontal: 10, paddingVertical: 6, gap: 3 },
  tooltipDate: { ...MonoText.caption, color: MonoColors.textSecond },
  tooltipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tooltipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: MonoColors.accent },
  tooltipValue: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },
  tooltipDelta: { ...MonoText.caption, fontFamily: MonoText.bodyStrong.fontFamily },
});
