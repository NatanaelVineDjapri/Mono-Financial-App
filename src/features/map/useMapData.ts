// The map's reads, through react-query under the transactions key, so every write refreshes them. The period is a
// budget month (the same month picker as Budgets and Reports), turned into a date range here.
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { periodEnd, periodStart } from '@/core/date';
import { useDb } from '@/data/db/DbProvider';
import { queryKeys } from '@/data/queryKeys';
import { hasAnyLocatedRecord, mapCategories, mapPlaceDetail, mapPlaces, mapSummary, type MapKind, type MapRange } from '@/data/repo/map';
import { useMonthStartDay } from '@/features/reports/useReport';

export function useMapRange(period: string): MapRange {
  const startDay = useMonthStartDay();
  return useMemo(() => ({ from: periodStart(period, startDay), to: periodEnd(period, startDay) }), [period, startDay]);
}

export function useMapPlaces(range: MapRange, kind: MapKind, categoryId: number | null = null) {
  const db = useDb();
  return useQuery({ queryKey: [...queryKeys.transactions, 'map', 'places', range.from, range.to, kind, categoryId], queryFn: () => mapPlaces(db, range, kind, categoryId) });
}

export function useMapSummary(range: MapRange, kind: MapKind, categoryId: number | null = null) {
  const db = useDb();
  return useQuery({ queryKey: [...queryKeys.transactions, 'map', 'summary', range.from, range.to, kind, categoryId], queryFn: () => mapSummary(db, range, kind, categoryId) });
}

export function useMapCategories(range: MapRange, kind: MapKind) {
  const db = useDb();
  return useQuery({ queryKey: [...queryKeys.transactions, 'map', 'categories', range.from, range.to, kind], queryFn: () => mapCategories(db, range, kind) });
}

export function useMapHasAny() {
  const db = useDb();
  return useQuery({ queryKey: [...queryKeys.transactions, 'map', 'any'], queryFn: () => hasAnyLocatedRecord(db) });
}

export function useMapPlaceDetail(key: string, range: MapRange, categoryId: number | null = null) {
  const db = useDb();
  return useQuery({ queryKey: [...queryKeys.transactions, 'map', 'place', key, range.from, range.to, categoryId], queryFn: () => mapPlaceDetail(db, key, range, categoryId) });
}
