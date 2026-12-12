// Pieces the map screens share (boards Map, Map-List, Map-States): the header with the back button, title and month
// chip, the Semua / Pengeluaran / Pemasukan chips, one place row, and the months the picker offers.
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { Chip } from '@/components/Chip';
import { HeaderButton } from '@/components/HeaderButton';
import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { today } from '@/core/clock';
import { monthLabel, monthShortLabel, periodOfDate, previousPeriod } from '@/core/date';
import type { MapKind, MapPlace } from '@/data/repo/map';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { useMonthStartDay } from '@/features/reports/useReport';
import { mapKindAll, mapKindExpense, mapKindIncome, mapPlaceCountOnly, mapPlaceSub, mapUnnamedPlace, monthChipAccessibilityLabel } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export const MAP_KINDS: MapKind[] = ['all', 'expense', 'income'];

export function parseKind(value: unknown): MapKind {
  return value === 'expense' || value === 'income' ? value : 'all';
}

export function kindLabel(kind: MapKind): string {
  return kind === 'expense' ? mapKindExpense() : kind === 'income' ? mapKindIncome() : mapKindAll();
}

// The current budget month and the 36 before it, newest first (as Reports offers).
export function useMapMonths(): { current: string; months: string[] } {
  const startDay = useMonthStartDay();
  return useMemo(() => {
    const current = periodOfDate(today(), startDay);
    const months: string[] = [];
    let p = current;
    for (let i = 0; i < 36; i++) {
      months.push(p);
      p = previousPeriod(p, startDay);
    }
    return { current, months };
  }, [startDay]);
}

export function placeName(place: Pick<MapPlace, 'name'>): string {
  return place.name ?? mapUnnamedPlace();
}

export function placeSub(place: Pick<MapPlace, 'topCategory' | 'count'>): string {
  return place.topCategory ? mapPlaceSub(place.topCategory, place.count) : mapPlaceCountOnly(place.count);
}

export interface MapHeaderProps {
  title: string;
  backLabel: string;
  period: string;
  kind: MapKind;
  onBack: () => void;
  onMonth: () => void;
  onKind: (kind: MapKind) => void;
  testID: string;
}

export function MapHeader({ title, backLabel, period, kind, onBack, onMonth, onKind, testID }: MapHeaderProps) {
  return (
    <View testID={testID}>
      <View style={styles.topRow}>
        <IconButton label={backLabel} onPress={onBack} style={styles.square} testID={`${testID}-back`}>
          <Icon name="chevron-left" size={20} color={MonoColors.text} />
        </IconButton>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <HeaderButton icon="chevron-down" text={monthShortLabel(period)} label={monthChipAccessibilityLabel(monthLabel(period))} onPress={onMonth} testID={`${testID}-month`} />
      </View>
      <View style={styles.chips}>
        {MAP_KINDS.map(k => (
          <Chip key={k} label={kindLabel(k)} selected={kind === k} onPress={() => onKind(k)} testID={`${testID}-kind-${k}`} />
        ))}
      </View>
    </View>
  );
}

export interface PlaceRowProps {
  icon: { category: string | null } | { glyph: IconName };
  title: string;
  sub: string;
  total: number;
  kind?: 'income' | 'expense';
  first?: boolean;
  onPress?: () => void;
  testID?: string;
}

// One row of the place list (and of "Tempat terbesar" when the map is offline).
export function PlaceRow({ icon, title, sub, total, kind, first = false, onPress, testID }: PlaceRowProps) {
  const body = (
    <>
      <View style={styles.tile}>{'glyph' in icon ? <Icon name={icon.glyph} size={20} color={MonoColors.accent} /> : <CategoryIcon iconKey={icon.category} size={20} />}</View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <Amount value={total} sign kind={kind ?? (total < 0 ? 'expense' : 'income')} variant="h2" style={styles.rowAmount} />
    </>
  );
  const style = [styles.row, !first && styles.rowBorder];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...style, pressed && styles.pressed]} testID={testID}>
      {body}
    </Pressable>
  ) : (
    <View style={style} testID={testID}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  square: { width: 48, height: 48, borderRadius: 16, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  title: { ...MonoText.titleM, fontSize: 22, lineHeight: 28, color: MonoColors.text, flex: 1 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 16 },
  rowBorder: { borderTopWidth: 1, borderTopColor: MonoColors.border },
  pressed: { backgroundColor: MonoColors.raised },
  tile: { width: 40, height: 40, borderRadius: 14, backgroundColor: MonoColors.raised, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...MonoText.bodyStrong, color: MonoColors.text },
  rowSub: { ...MonoText.caption, color: MonoColors.textSecond },
  rowAmount: { fontVariant: ['tabular-nums'] },
});
