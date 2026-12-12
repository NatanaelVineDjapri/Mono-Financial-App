// One place (/map/place/[key], board Map-Place): a sheet over the map with the place's total, number of records and
// average, its records (each opens the transaction), "Buka di peta" (the phone's own maps app, through a geo: link)
// and "Lihat di Transaksi". Numbers from SQL (mapPlaceDetail); this file only lays them out.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount } from '@/components/Amount';
import { Button } from '@/components/Button';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { formatDayMonth } from '@/core/date';
import { rp, shown } from '@/core/money';
import type { MapPlaceDetail } from '@/data/repo/map';
import { foldPlaceRows } from '@/domain/map/place';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import {
  mapCloseA11y,
  mapOpenInMaps,
  mapPlaceAverage,
  mapPlaceCount,
  mapPlaceGone,
  mapPlaceMore,
  mapPlaceTotal,
  mapPlaceTxHeading,
  mapPlaceTxSub,
  mapSeeInTransactions,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { placeName } from './parts';


export interface PlaceSheetViewProps {
  place: MapPlaceDetail | null;
  onClose: () => void;
  onOpenTransaction: (id: number) => void;
  onOpenInMaps: (latE6: number, lngE6: number) => void;
  onSeeInTransactions: () => void;
}

export function PlaceSheetView({ place, onClose, onOpenTransaction, onOpenInMaps, onSeeInTransactions }: PlaceSheetViewProps) {
  const insets = useSafeAreaInsets();
  const hidden = useHideAmounts(s => s.hidden);
  const [all, setAll] = useState(false);

  // The board lists three records and folds the rest into "N lainnya · Rp…"; tapping that shows them all.
  const folded = foldPlaceRows(place?.transactions ?? []);
  const rows = all ? (place?.transactions ?? []) : folded.shown;

  return (
    <View style={styles.backdrop} testID="map-place">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={mapCloseA11y()} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.handle} />
        {place == null ? (
          <View style={styles.headRow}>
            <Text style={[styles.sub, styles.flex]}>{mapPlaceGone()}</Text>
            <CloseButton onClose={onClose} />
          </View>
        ) : (
          <>
            <View style={styles.headRow}>
              <View style={styles.tile}>
                <CategoryIcon iconKey={place.topCategoryIcon} size={22} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.name} accessibilityRole="header">
                  {placeName(place)}
                </Text>
                {!!place.topCategory && <Text style={styles.sub}>{place.topCategory}</Text>}
              </View>
              <CloseButton onClose={onClose} />
            </View>

            <View style={styles.stats}>
              <View style={styles.statWide}>
                <Text style={styles.sub}>{mapPlaceTotal()}</Text>
                <Amount value={place.total} sign kind={place.kind} variant="figureS" style={styles.statValue} testID="map-place-total" />
              </View>
              <View style={styles.stat}>
                <Text style={styles.sub}>{mapPlaceCount()}</Text>
                <Text style={[MonoText.figureS, styles.statValue, styles.text]} testID="map-place-count">
                  {place.count}
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.sub}>{mapPlaceAverage()}</Text>
                <Amount value={place.average} variant="figureS" style={styles.statValue} testID="map-place-average" />
              </View>
            </View>

            <Text style={styles.cap}>{mapPlaceTxHeading()}</Text>
            <ScrollView style={styles.list}>
              {rows.map((t, index) => (
                <Pressable
                  key={t.id}
                  onPress={() => onOpenTransaction(t.id)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.txRow, index > 0 && styles.border, pressed && styles.pressed]}
                  testID={`map-place-tx-${t.id}`}
                >
                  <View style={styles.flex}>
                    <Text style={styles.txTitle} numberOfLines={2}>
                      {t.description || t.categoryName || ''}
                    </Text>
                    <Text style={styles.sub}>{mapPlaceTxSub(formatDayMonth(t.occurredOn), t.accountName)}</Text>
                  </View>
                  <Amount value={t.signed} sign kind={place.kind} variant="figureRow" />
                </Pressable>
              ))}
              {!all && folded.restCount > 0 && (
                <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={[styles.txRow, styles.border, styles.moreRow]} testID="map-place-more">
                  <Text style={[styles.sub, styles.flex]}>{mapPlaceMore(folded.restCount, shown(rp(Math.abs(folded.restTotal)), hidden))}</Text>
                  <Icon name="chevron-right" size={16} color={MonoColors.textSecond} />
                </Pressable>
              )}
            </ScrollView>

            <View style={styles.actions}>
              <Button label={mapOpenInMaps()} variant="secondary" onPress={() => onOpenInMaps(place.latE6, place.lngE6)} style={styles.flex} testID="map-place-open-maps" />
              <Button label={mapSeeInTransactions()} onPress={onSeeInTransactions} style={styles.flex} testID="map-place-transactions" />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <IconButton label={mapCloseA11y()} onPress={onClose} style={styles.close} testID="map-place-close">
      <Icon name="close" size={18} color={MonoColors.text} />
    </IconButton>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '78%', backgroundColor: MonoColors.card, borderTopWidth: 1, borderColor: MonoColors.border, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 16 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: MonoColors.border, alignSelf: 'center', marginBottom: 14 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  tile: { width: 48, height: 48, borderRadius: 16, backgroundColor: MonoColors.raised, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  name: { ...MonoText.titleM, fontSize: 20, lineHeight: 26, color: MonoColors.text },
  sub: { ...MonoText.caption, color: MonoColors.textSecond },
  text: { color: MonoColors.text },
  close: { width: 44, height: 44, borderRadius: 14, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 16, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: MonoColors.border, borderRadius: 16, backgroundColor: MonoColors.surface },
  statWide: { flex: 1.3 },
  stat: { flex: 1 },
  statValue: { fontFamily: MonoText.figureCard.fontFamily, fontSize: 16, lineHeight: 22 },
  cap: { ...MonoText.label, color: MonoColors.textSecond, textTransform: 'uppercase', marginTop: 18 },
  list: { marginTop: 4, flexGrow: 0 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8 },
  border: { borderTopWidth: 1, borderTopColor: MonoColors.border },
  pressed: { opacity: 0.7 },
  moreRow: { minHeight: 48 },
  txTitle: { ...MonoText.body, fontFamily: MonoText.figureRow.fontFamily, fontSize: 14, color: MonoColors.text },
  actions: { flexDirection: 'row', gap: 8, paddingTop: 12 },
});
