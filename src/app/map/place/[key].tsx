// One place (/map/place/[key], board Map-Place): a sheet over the map, shown as a transparent modal so the map stays
// visible behind it. The route wires the data and navigation; the sheet is src/features/map/PlaceSheetView.tsx.
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, View } from 'react-native';

import { PlaceSheetView } from '@/features/map/PlaceSheetView';
import { parseCategory, useMapMonths } from '@/features/map/parts';
import { useMapPlaceDetail, useMapRange } from '@/features/map/useMapData';

export default function MapPlaceRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ key: string; period?: string; category?: string }>();
  const { current } = useMapMonths();
  const period = params.period && /^\d{4}-\d{2}$/.test(params.period) ? params.period : current;
  const key = decodeURIComponent(params.key ?? '');
  const range = useMapRange(period);
  const detail = useMapPlaceDetail(key, range, parseCategory(params.category));

  return (
    <>
      <Stack.Screen options={{ presentation: 'transparentModal', animation: 'slide_from_bottom' }} />
      {detail.isLoading ? (
        <View style={{ flex: 1 }} />
      ) : (
        <PlaceSheetView
          place={detail.data ?? null}
          onClose={() => router.back()}
          onOpenTransaction={id => router.push(`/tx/${id}` as never)}
          // Only the point goes to the phone's maps app: no amount and no place name.
          onOpenInMaps={(latE6, lngE6) => {
            const point = `${latE6 / 1e6},${lngE6 / 1e6}`;
            void Linking.openURL(`geo:${point}?q=${point}`).catch(() => {});
          }}
          onSeeInTransactions={() => router.push('/transactions' as never)}
        />
      )}
    </>
  );
}
