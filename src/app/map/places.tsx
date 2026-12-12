// Tempat (/map/places, board Map-List): the route wires the data, the month picker and navigation; the screen is
// src/features/map/PlacesView.tsx. It starts on the map's month and kind.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { MapKind } from '@/data/repo/map';
import { MonthSheet } from '@/features/budgets/MonthSheet';
import { parseKind, useMapMonths } from '@/features/map/parts';
import { PlacesView } from '@/features/map/PlacesView';
import { useMapPlaces, useMapRange, useMapSummary } from '@/features/map/useMapData';
import { MonoColors } from '@/theme/tokens';

export default function MapPlacesRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ period?: string; kind?: string }>();
  const { current, months } = useMapMonths();
  const [period, setPeriod] = useState(params.period && /^\d{4}-\d{2}$/.test(params.period) ? params.period : current);
  const [kind, setKind] = useState<MapKind>(parseKind(params.kind));
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const range = useMapRange(period);
  const places = useMapPlaces(range, kind);
  const summary = useMapSummary(range, kind);

  if (!places.data || !summary.data) return <View style={{ flex: 1, backgroundColor: MonoColors.bg }} />;

  return (
    <>
      <PlacesView
        period={period}
        kind={kind}
        places={places.data}
        summary={summary.data}
        onBack={() => router.back()}
        onMonth={() => setMonthSheetOpen(true)}
        onKind={setKind}
        onPressPlace={key => router.push(`/map/place/${encodeURIComponent(key)}?period=${period}&kind=${kind}` as never)}
      />
      <MonthSheet
        visible={monthSheetOpen}
        months={months}
        selected={period}
        onSelect={next => {
          setPeriod(next);
          setMonthSheetOpen(false);
        }}
        onClose={() => setMonthSheetOpen(false)}
      />
    </>
  );
}
