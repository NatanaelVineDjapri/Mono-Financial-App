// Tempat (/map/places, board Map-List): every place of the month and kind, largest total first, then the records
// without a location. Numbers from SQL (src/data/repo/map.ts); this file only lays them out.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MapCategory, MapKind, MapPlace, MapSummary } from '@/data/repo/map';
import { mapBackToMapA11y, mapNoLocationRow, mapNoLocationSub, mapPlacesFoot, mapPlacesSummary, mapPlacesTitle } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { MapHeader, PlaceRow, placeName, placeSub } from './parts';

export interface PlacesViewProps {
  period: string;
  kind: MapKind;
  categories?: readonly MapCategory[];
  categoryId?: number | null;
  places: readonly MapPlace[];
  summary: MapSummary;
  onBack: () => void;
  onMonth: () => void;
  onKind: (kind: MapKind) => void;
  onCategory?: (id: number | null) => void;
  onPressPlace: (key: string) => void;
}

export function PlacesView({ period, kind, categories, categoryId, places, summary, onBack, onMonth, onKind, onCategory, onPressPlace }: PlacesViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen} testID="map-places">
      <FlatList
        data={places}
        keyExtractor={p => p.key}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}
        ListHeaderComponent={
          <>
            <MapHeader title={mapPlacesTitle()} backLabel={mapBackToMapA11y()} period={period} kind={kind} onBack={onBack} onMonth={onMonth} onKind={onKind} categories={categories} categoryId={categoryId} onCategory={onCategory} testID="map-places-header" />
            <Text style={styles.summary} testID="map-places-summary">
              {mapPlacesSummary(places.length, summary.located)}
            </Text>
          </>
        }
        renderItem={({ item, index }) => (
          <View style={[styles.cardPart, index === 0 && styles.cardTop, index === places.length - 1 && styles.cardBottom]}>
            <PlaceRow
              icon={{ category: item.topCategoryIcon }}
              title={placeName(item)}
              sub={placeSub(item)}
              total={item.total}
              kind={item.kind}
              first={index === 0}
              onPress={() => onPressPlace(item.key)}
              testID={`map-place-row-${item.key}`}
            />
          </View>
        )}
        ListFooterComponent={
          <>
            {summary.unlocated > 0 && (
              <View style={[styles.card, styles.unlocated]}>
                <PlaceRow icon={{ glyph: 'pin-off' }} title={mapNoLocationRow()} sub={mapNoLocationSub(summary.unlocated)} total={summary.unlocatedTotal} first testID="map-places-unlocated" />
              </View>
            )}
            <Text style={styles.foot}>{mapPlacesFoot()}</Text>
          </>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  content: { paddingHorizontal: 16 },
  summary: { ...MonoText.caption, color: MonoColors.textSecond, marginTop: 16, marginBottom: 8, marginHorizontal: 4 },
  card: { backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, borderRadius: 20, overflow: 'hidden' },
  cardPart: { backgroundColor: MonoColors.card, borderLeftWidth: 1, borderRightWidth: 1, borderColor: MonoColors.border, overflow: 'hidden' },
  cardTop: { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardBottom: { borderBottomWidth: 1, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  unlocated: { marginTop: 12 },
  foot: { ...MonoText.caption, color: MonoColors.textSecond, marginTop: 14, marginHorizontal: 4, lineHeight: 17 },
});
