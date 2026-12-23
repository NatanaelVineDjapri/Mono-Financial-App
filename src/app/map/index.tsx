// Peta (/map, board Map): the route wires the data, the month picker, the location permission and navigation; the screen
// is src/features/map/MapView.tsx. The entry is the "Peta" row in More.
import * as Location from 'expo-location';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import type { MapKind } from '@/data/repo/map';
import { MonthSheet } from '@/features/budgets/MonthSheet';
import { captureForegroundLocation } from '@/features/location/capture';
import type { MapCanvasHandle } from '@/features/map/MapCanvas';
import { MapView } from '@/features/map/MapView';
import { parseCategory, parseKind, useMapMonths } from '@/features/map/parts';
import { useMapCategories, useMapHasAny, useMapPlaces, useMapRange, useMapSummary } from '@/features/map/useMapData';
import { MonoColors } from '@/theme/tokens';

export default function MapRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ period?: string; kind?: string; category?: string }>();
  const { current, months } = useMapMonths();
  const [period, setPeriod] = useState(params.period && /^\d{4}-\d{2}$/.test(params.period) ? params.period : current);
  const [kind, setKind] = useState<MapKind>(parseKind(params.kind));
  const [categoryId, setCategoryId] = useState<number | null>(parseCategory(params.category));
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const [permissionOff, setPermissionOff] = useState(false);
  const [permissionLater, setPermissionLater] = useState(false);
  const [userPoint, setUserPoint] = useState<{ latE6: number; lngE6: number } | null>(null);
  const canvas = useRef<MapCanvasHandle>(null);

  const range = useMapRange(period);
  const places = useMapPlaces(range, kind, categoryId);
  const summary = useMapSummary(range, kind, categoryId);
  const categories = useMapCategories(range, kind);
  const hasAny = useMapHasAny();

  // Checked (never asked) every time the screen comes to the front: the person may have changed it in Android's settings.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      Location.getForegroundPermissionsAsync()
        .then(p => active && setPermissionOff(p.status !== Location.PermissionStatus.GRANTED))
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );

  if (!places.data || !summary.data || hasAny.data == null) return <View style={{ flex: 1, backgroundColor: MonoColors.bg }} />;

  const query = `period=${period}&kind=${kind}${categoryId != null ? `&category=${categoryId}` : ''}`;
  return (
    <>
      <MapView
        ref={canvas}
        period={period}
        kind={kind}
        categories={categories.data ?? []}
        categoryId={categoryId}
        places={places.data}
        summary={summary.data}
        hasAny={hasAny.data}
        permissionOff={permissionOff && !permissionLater}
        userPoint={userPoint}
        onBack={() => router.back()}
        onMonth={() => setMonthSheetOpen(true)}
        onKind={next => {
          setKind(next);
          setCategoryId(null);
        }}
        onCategory={setCategoryId}
        onPressPlace={key => router.push(`/map/place/${encodeURIComponent(key)}?${query}` as never)}
        onSeePlaces={() => router.push(`/map/places?${query}` as never)}
        onLocate={() => {
          void captureForegroundLocation().then(fix => {
            if (!fix) return;
            setUserPoint({ latE6: fix.latE6, lngE6: fix.lngE6 });
            canvas.current?.focus(fix.latE6, fix.lngE6);
          });
        }}
        onAllowLocation={() => {
          void Location.requestForegroundPermissionsAsync().then(p => {
            if (p.status === Location.PermissionStatus.GRANTED) setPermissionOff(false);
            else if (!p.canAskAgain) void Linking.openSettings();
          });
        }}
        onLater={() => setPermissionLater(true)}
        onRecord={() => router.push('/tx/add' as never)}
      />
      <MonthSheet
        visible={monthSheetOpen}
        months={months}
        selected={period}
        onSelect={next => {
          setPeriod(next);
          setCategoryId(null);
          setMonthSheetOpen(false);
        }}
        onClose={() => setMonthSheetOpen(false)}
      />
    </>
  );
}
