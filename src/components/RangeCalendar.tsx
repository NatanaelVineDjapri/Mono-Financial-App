// A month calendar to pick a date range: the first tap sets the start, the next sets the end (tapping a day before the
// start moves the start instead). The days in between are shaded. Days after today cannot be picked. The same month grid
// and look as the transaction form's date sheet.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HeaderButton } from '@/components/HeaderButton';
import { formatShortDate, monthLabel } from '@/core/date';
import { monthGrid, monthOf, shiftMonth } from '@/core/tx/calendar';
import { filtersCustomEndLabel, filtersCustomStartLabel, nextMonthLabel, previousMonthLabel, weekdayInitials } from '@/i18n';
import { MonoColors, radius } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export interface RangeCalendarProps {
  start: string; // 'YYYY-MM-DD'
  end: string;
  today: string;
  onChange: (range: { start: string; end: string }) => void;
}

export function RangeCalendar({ start, end, today, onChange }: RangeCalendarProps) {
  const [month, setMonth] = useState(monthOf(end > today ? today : end));
  const [picking, setPicking] = useState<'start' | 'end'>('start');
  const weeks = monthGrid(month);

  const pick = (day: string) => {
    if (picking === 'start' || day < start) {
      onChange({ start: day, end: day });
      setPicking('end');
    } else {
      onChange({ start, end: day });
      setPicking('start');
    }
  };

  const box = (which: 'start' | 'end', label: string, value: string) => (
    <Pressable
      onPress={() => setPicking(which)}
      accessibilityRole="button"
      accessibilityState={{ selected: picking === which }}
      accessibilityLabel={`${label}, ${formatShortDate(value)}`}
      style={[styles.box, picking === which && styles.boxActive]}
      testID={`filter-${which}-date`}
    >
      <Text style={styles.boxLabel}>{label}</Text>
      <Text style={styles.boxValue}>{formatShortDate(value)}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap} testID="filter-range-calendar">
      <View style={styles.boxes}>
        {box('start', filtersCustomStartLabel(), start)}
        {box('end', filtersCustomEndLabel(), end)}
      </View>

      <View style={styles.monthRow}>
        <HeaderButton icon="chevron-left" label={previousMonthLabel()} onPress={() => setMonth(shiftMonth(month, -1))} testID="filter-range-prev" />
        <Text style={styles.monthTitle} accessibilityLiveRegion="polite">
          {monthLabel(month)}
        </Text>
        <HeaderButton icon="chevron-right" label={nextMonthLabel()} disabled={month >= monthOf(today)} onPress={() => setMonth(shiftMonth(month, 1))} testID="filter-range-next" />
      </View>

      <View style={styles.weekRow}>
        {weekdayInitials().map((initial, i) => (
          <Text key={i} style={styles.weekday} accessibilityElementsHidden importantForAccessibility="no">
            {initial}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.weekRow}>
          {week.map((day, i) => {
            if (!day) return <View key={i} style={styles.cell} />;
            const future = day > today;
            const edge = day === start || day === end;
            const inside = day > start && day < end;
            return (
              <View key={day} style={[styles.cell, inside && styles.inside, day === start && end > start && styles.insideStart, day === end && end > start && styles.insideEnd]}>
                <Pressable
                  onPress={future ? undefined : () => pick(day)}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityLabel={formatShortDate(day)}
                  accessibilityState={{ selected: edge || inside, disabled: future }}
                  android_ripple={undefined}
                  style={({ pressed }) => [styles.day, edge && styles.dayEdge, future && styles.dayFuture, pressed && !edge && !future && styles.dayPressed]}
                  testID={`filter-range-day-${day}`}
                >
                  <Text style={edge ? styles.dayEdgeText : styles.dayText}>{Number(day.slice(8))}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, paddingTop: 12 },
  boxes: { flexDirection: 'row', gap: 8, paddingBottom: 4 },
  box: { flex: 1, minHeight: 56, borderRadius: radius.md, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  boxActive: { borderColor: MonoColors.text },
  boxLabel: { ...MonoText.caption, color: MonoColors.textMeta },
  boxValue: { ...MonoText.bodyStrong, color: MonoColors.text },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  monthTitle: { ...MonoText.bodyStrong, color: MonoColors.text, textAlign: 'center', flexShrink: 1 },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', ...MonoText.caption, color: MonoColors.textMeta, paddingBottom: 4 },
  cell: { flex: 1, minHeight: 44, justifyContent: 'center' },
  inside: { backgroundColor: MonoColors.raised },
  insideStart: { backgroundColor: MonoColors.raised, borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  insideEnd: { backgroundColor: MonoColors.raised, borderTopRightRadius: 22, borderBottomRightRadius: 22 },
  day: { alignSelf: 'center', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dayEdge: { backgroundColor: MonoColors.text },
  dayPressed: { backgroundColor: MonoColors.surface },
  dayFuture: { opacity: 0.3 },
  dayText: { ...MonoText.body, color: MonoColors.text },
  dayEdgeText: { ...MonoText.bodyStrong, color: MonoColors.bg },
});
