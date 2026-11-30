// A stock's closing prices, drawn with the app's own line chart (src/components/LineAreaChart): dotted grid, thick
// silver line, haloed last point and a touch tooltip. Prices are integers times 10.000 in the stock's currency.
import { StyleSheet, Text } from 'react-native';

import { LineAreaChart } from '@/components/LineAreaChart';
import { labelIndexes, niceRange } from '@/core/chartScale';
import { formatDayMonth, formatShortDate } from '@/core/date';
import { shown } from '@/core/money';
import { formatE4, priceText } from '@/core/price';
import { stockChartA11y } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export function PriceHistory({ points, code, currency, hidden }: { points: readonly { on_date: string; price_e4: number }[]; code: string; currency: string; hidden: boolean }) {
  if (points.length < 2) return null;
  const values = points.map(p => p.price_e4);
  const axis = niceRange(Math.min(...values), Math.max(...values));
  const money = (value: number) => shown(priceText(value, currency), hidden);
  return (
    <LineAreaChart
      values={values}
      axis={axis}
      yLabel={tick => formatE4(tick)}
      yGutter={56}
      xLabelIndexes={labelIndexes(points.length, 4)}
      xLabel={i => formatDayMonth(points[i].on_date)}
      hideYLabels={hidden}
      compact
      accessibilityLabel={stockChartA11y(code, money(values[0]), money(values[values.length - 1]))}
      testID="price-chart"
      renderTooltip={i => (
        <>
          <Text style={styles.date}>{formatShortDate(points[i].on_date)}</Text>
          <Text style={styles.price}>{money(values[i])}</Text>
        </>
      )}
    />
  );
}

const styles = StyleSheet.create({
  date: { ...MonoText.caption, color: MonoColors.textSecond },
  price: { ...MonoText.bodyStrong, fontSize: 13, color: MonoColors.text },
});
