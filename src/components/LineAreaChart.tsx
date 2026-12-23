// A balance-over-time line in the owner's chart style (the reference with the line, the glow and the touch tooltip): a dark
// panel, no grid and no y labels, a sharp line with a soft glow and a deep fade beneath it, a haloed point at the end, an x
// axis with small ticks, and a touch scrub that puts a ringed dot on the point with a tooltip (date and figure). Drawn by hand with
// react-native-svg (no chart library), so the line, the gradient and the halo look the same on every screen that uses it.
//
// The line is straight between the points (`smooth` turns on a Catmull-Rom curve whose control points are clamped between
// the two points they join, so a steep step never swings past its neighbours).
// Presentation only: the values come from the caller (views), the axis from src/core/chartScale.
import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { AreaGradient } from '@/components/chartParts';

import { MonoColors, radius } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

const CHART_H = 132; // the plot's own height (the axis' low to high)
const TOP_PAD = 10; // room for the last point's halo above the highest gridline
const X_LABEL_H = 24;
const Y_LABEL_W = 44; // the gutter for the y axis labels (only when `showYAxis` is on)
const RIGHT_PAD = 14;
const LINE_W = 2.5;
const END_LABEL_RISE = 26; // how far above the last point its label starts
const TOOLTIP_W = 156;
const TOOLTIP_H = 62;
const INNER_H = TOP_PAD + CHART_H + X_LABEL_H;

interface PlotPoint {
  x: number;
  y: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function linePath(points: PlotPoint[]): string {
  if (points.length === 0) return '';
  let d = `M ${round2(points[0].x)} ${round2(points[0].y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? points[i + 1];
    const low = Math.min(p1.y, p2.y);
    const high = Math.max(p1.y, p2.y);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6, low, high);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6, low, high);
    d += ` C ${round2(c1x)} ${round2(c1y)} ${round2(c2x)} ${round2(c2y)} ${round2(p2.x)} ${round2(p2.y)}`;
  }
  return d;
}

// Straight segments from point to point.
export function polyPath(points: PlotPoint[]): string {
  if (points.length === 0) return '';
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${round2(p.x)} ${round2(p.y)}`).join(' ');
}

// The line, then down to the axis' floor and back, so the gradient fills the area beneath it.
function areaPath(line: string, points: PlotPoint[], baseline: number): string {
  if (points.length === 0) return '';
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L ${round2(last.x)} ${round2(baseline)} L ${round2(first.x)} ${round2(baseline)} Z`;
}

export interface LineAreaChartProps {
  values: number[]; // one balance per point, oldest first
  axis: { low: number; high: number; ticks: number[] }; // the y axis (src/core/chartScale niceRange)
  yLabel: (tick: number) => string;
  xLabelIndexes: number[]; // which points carry a label under the axis
  xLabel: (index: number) => string;
  hideYLabels?: boolean; // Hide amounts: the amounts on the axis go, the line stays
  showYAxis?: boolean; // the y labels (off: the line, the tooltip and the end figure carry the values)
  smooth?: boolean; // a curve through the points instead of straight segments
  // No card: no background, no padding, no corners. The chart sits straight on the screen, as part of the page.
  bare?: boolean;
  renderTooltip: (index: number) => ReactNode; // what the box says for the point under the finger
  accessibilityLabel: string;
  testID?: string;
  // Sits inside the same panel, under the plot (the range pill of the account detail), so the chart and its controls are one card.
  footer?: ReactNode;
  // The plot is shown at half strength while newer data is on its way (the footer's buttons stay as they are).
  dimmed?: boolean;
  // A dashed horizontal line at this value (the goal on net worth history). The caller's axis must include it.
  referenceValue?: number;
  // A short figure written beside the last point. The caller masks it when amounts are hidden.
  endLabel?: string;
  // The tighter panel of the Overview's net cash flow chart, for a chart that sits inside a card.
  compact?: boolean;
  // Wider than usual when the y labels are long ("100 jt"), so they stay on one line.
  yGutter?: number;
  // Candlesticks instead of the line (the stock chart), one per value. The axis must cover their highs and lows. A rise is
  // hollow and green, a fall filled and red, so the colour is not the only sign.
  candles?: readonly { open: number; high: number; low: number; close: number }[];
}

export function LineAreaChart({ values, axis, yLabel, xLabelIndexes, xLabel, hideYLabels = false, renderTooltip, accessibilityLabel, testID, footer, dimmed = false, referenceValue, endLabel, compact = false, yGutter = Y_LABEL_W, candles, showYAxis = false, smooth = false, bare = false }: LineAreaChartProps) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const count = values.length;
  const yLabelsOn = showYAxis && !hideYLabels;
  const plotLeft = yLabelsOn ? yGutter : 12;
  const plotRight = Math.max(plotLeft + 40, width - RIGHT_PAD);
  const plotW = plotRight - plotLeft;
  const stepX = count > 1 ? plotW / (count - 1) : 0;
  // candles each take a slot, so the first and the last are not cut in half at the edges
  const slot = candles && count > 0 ? plotW / count : 0;
  const bodyW = clamp(slot * 0.64, 2, 12);
  const xAt = (index: number) => (candles ? plotLeft + slot * (index + 0.5) : count > 1 ? plotLeft + index * stepX : plotLeft + plotW / 2);
  const span = axis.high - axis.low || 1;
  const yAt = (value: number) => TOP_PAD + ((axis.high - value) / span) * CHART_H;
  const points = values.map((value, index) => ({ x: xAt(index), y: yAt(value) }));
  const last = points[points.length - 1];
  const line = smooth ? linePath(points) : polyPath(points);
  const area = areaPath(line, points, TOP_PAD + CHART_H);

  const pick = (locationX: number) => {
    if (count === 0 || stepX === 0) return;
    setActive(clamp(candles ? Math.floor((locationX - plotLeft) / slot) : Math.round((locationX - plotLeft) / stepX), 0, count - 1));
  };

  return (
    <View style={[styles.panel, compact && styles.panelCompact, bare && styles.panelBare]} testID={testID}>
      <View
        style={[styles.body, dimmed && styles.dimmed]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={e => pick(e.nativeEvent.locationX)}
        onResponderMove={e => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setActive(null)}
        onResponderTerminate={() => setActive(null)}
        testID={testID ? `${testID}-plot` : undefined}
      >
        {width > 0 && (
          <>
            <Svg width={width} height={INNER_H} style={StyleSheet.absoluteFill}>
              <Defs>
                <AreaGradient id="lineAreaFill" />
                <LinearGradient id="lineStroke" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={MonoColors.accent} stopOpacity={0.35} />
                  <Stop offset="0.65" stopColor={MonoColors.accent} stopOpacity={0.95} />
                  <Stop offset="1" stopColor="#F5F5F5" stopOpacity={1} />
                </LinearGradient>
              </Defs>
              {/* the floor, and a small tick under each labelled point (no grid) */}
              <Line x1={plotLeft} x2={plotRight} y1={TOP_PAD + CHART_H} y2={TOP_PAD + CHART_H} stroke={MonoColors.accent} strokeOpacity={0.22} strokeWidth={1} />
              {xLabelIndexes.map(index => (
                <Line key={`tick-${index}`} x1={xAt(index)} x2={xAt(index)} y1={TOP_PAD + CHART_H} y2={TOP_PAD + CHART_H + 5} stroke={MonoColors.textMeta} strokeOpacity={0.6} strokeWidth={1} />
              ))}
              {!candles && <Path d={area} fill="url(#lineAreaFill)" />}
              {referenceValue != null && (
                <Line x1={plotLeft} x2={plotRight} y1={yAt(referenceValue)} y2={yAt(referenceValue)} stroke={MonoColors.textSecond} strokeWidth={1.5} strokeDasharray={[6, 5]} />
              )}
              {/* the glow: the same line wider and fainter, twice, under the line itself */}
              {!candles && <Path d={line} fill="none" stroke={MonoColors.accent} strokeOpacity={0.1} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />}
              {!candles && <Path d={line} fill="none" stroke={MonoColors.accent} strokeOpacity={0.2} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />}
              {!candles && <Path d={line} fill="none" stroke="url(#lineStroke)" strokeWidth={LINE_W} strokeLinecap="round" strokeLinejoin="round" />}
              {!candles && last && <Circle cx={last.x} cy={last.y} r={9} fill={MonoColors.accent} fillOpacity={0.16} />}
              {!candles && last && <Circle cx={last.x} cy={last.y} r={4.5} fill="#F5F5F5" stroke={MonoColors.surface} strokeWidth={2} />}
              {candles?.map((candle, index) => {
                const up = candle.close > candle.open;
                const color = up ? MonoColors.positive : candle.close < candle.open ? MonoColors.negative : MonoColors.textSecond;
                const x = xAt(index);
                const top = yAt(Math.max(candle.open, candle.close));
                return (
                  <Fragment key={index}>
                    <Line x1={x} x2={x} y1={yAt(candle.high)} y2={yAt(candle.low)} stroke={color} strokeWidth={1} />
                    <Rect x={x - bodyW / 2} y={top} width={bodyW} height={Math.max(1.5, yAt(Math.min(candle.open, candle.close)) - top)} fill={up ? MonoColors.surface : color} stroke={color} strokeWidth={1} />
                  </Fragment>
                );
              })}
              {active !== null && points[active] && (
                <>
                  <Line x1={points[active].x} x2={points[active].x} y1={TOP_PAD} y2={TOP_PAD + CHART_H} stroke={MonoColors.textMeta} strokeOpacity={0.5} strokeWidth={1} strokeDasharray={[4, 4]} />
                  {!candles && <Circle cx={points[active].x} cy={points[active].y} r={10} fill={MonoColors.accent} fillOpacity={0.22} />}
                  {!candles && <Circle cx={points[active].x} cy={points[active].y} r={5} fill="#F5F5F5" stroke={MonoColors.surface} strokeWidth={2} />}
                </>
              )}
            </Svg>

            {yLabelsOn &&
              axis.ticks.map(tick => (
                <Text key={`y-${tick}`} style={[styles.yLabel, { top: yAt(tick) - 8, width: yGutter - 8 }]} accessibilityElementsHidden importantForAccessibility="no">
                  {yLabel(tick)}
                </Text>
              ))}

            {xLabelIndexes.map(index => (
              <Text
                key={`x-${index}`}
                style={[styles.xLabel, { left: clamp(xAt(index) - 30, 0, Math.max(0, width - 60)), top: TOP_PAD + CHART_H + 8 }]}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {xLabel(index)}
              </Text>
            ))}

            {endLabel != null && last && (
              // Above the point, or under it when the point is too near the top.
              <Text
                style={[styles.endLabel, { right: Math.max(0, width - last.x - 4), top: last.y >= END_LABEL_RISE ? last.y - END_LABEL_RISE : last.y + 10 }]}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {endLabel}
              </Text>
            )}

            {active !== null && points[active] && (
              <View
                pointerEvents="none"
                style={[
                  styles.tooltip,
                  {
                    left: clamp(points[active].x - TOOLTIP_W / 2, 0, Math.max(0, width - TOOLTIP_W)),
                    top: clamp(points[active].y - TOOLTIP_H - 10, 0, Math.max(0, INNER_H - TOOLTIP_H)),
                  },
                ]}
                testID={testID ? `${testID}-tooltip` : undefined}
              >
                {renderTooltip(active)}
              </View>
            )}
          </>
        )}
      </View>
      {footer != null && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  // Room between the card's edge and everything in it: the axis labels, the plot and the range pill.
  panel: { backgroundColor: MonoColors.surface, borderRadius: radius.lg, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 },
  panelCompact: { borderRadius: radius.md, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  panelBare: { backgroundColor: 'transparent', borderRadius: 0, paddingHorizontal: 0, paddingTop: 4, paddingBottom: 0 },
  body: { height: INNER_H },
  footer: { marginTop: 16 },
  dimmed: { opacity: 0.5 },
  yLabel: { ...MonoText.caption, position: 'absolute', left: 0, color: MonoColors.textMeta },
  xLabel: { ...MonoText.caption, position: 'absolute', width: 60, textAlign: 'center', color: MonoColors.textMeta },
  endLabel: { ...MonoText.caption, position: 'absolute', fontFamily: MonoText.bodyStrong.fontFamily, color: MonoColors.text },
  tooltip: {
    position: 'absolute',
    width: TOOLTIP_W,
    backgroundColor: MonoColors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: MonoColors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 3,
  },
});
