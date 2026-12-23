// Peta (/map, boards Map and Map-States): every income and expense with a location as a circle per place, the month
// and kind on top, and the month's located totals in a sheet at the bottom. The states: location permission off (the
// old points still show), nothing located yet, and no internet (the plain grid, the points and the numbers stay).
// Every number comes from SQL (src/data/repo/map.ts) or the pure clustering; this file only lays them out.
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount } from '@/components/Amount';
import { Button } from '@/components/Button';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { monthShortLabel } from '@/core/date';
import { rp, shown } from '@/core/money';
import type { MapCategory, MapKind, MapPlace, MapSummary } from '@/data/repo/map';
import {
  mapA11y,
  mapBackA11y,
  mapCircleNote,
  mapEmptyAction,
  mapEmptyBody,
  mapEmptyFoot,
  mapEmptyTitle,
  mapExpenseLabel,
  mapIncomeLabel,
  mapLocatedOf,
  mapLocateMeA11y,
  mapOfflineBody,
  mapOfflineTitle,
  mapPermAllow,
  mapPermBody,
  mapPermLater,
  mapPermTitle,
  mapSeeAllPlaces,
  mapSeePlaces,
  mapSheetCaption,
  mapSheetCaptionCategory,
  mapSheetCollapseA11y,
  mapSheetExpandA11y,
  mapTitle,
  mapTopPlaces,
  mapUnlocatedNote,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { MapCanvas, type MapCanvasHandle, type MapLoadState } from './MapCanvas';
import { MapHeader, PlaceRow, placeName, placeSub, visibleSides } from './parts';

export interface MapViewProps {
  period: string;
  kind: MapKind;
  categories: readonly MapCategory[];
  categoryId: number | null;
  places: readonly MapPlace[];
  summary: MapSummary;
  hasAny: boolean;
  permissionOff: boolean; // the foreground location permission is not given (and the banner was not put away)
  userPoint: { latE6: number; lngE6: number } | null;
  onBack: () => void;
  onMonth: () => void;
  onKind: (kind: MapKind) => void;
  onCategory: (id: number | null) => void;
  onPressPlace: (key: string) => void;
  onSeePlaces: () => void;
  onLocate: () => void;
  onAllowLocation: () => void;
  onLater: () => void;
  onRecord: () => void;
}

const TOP_PLACES = 3;

export const MapView = forwardRef<MapCanvasHandle, MapViewProps>(function MapView(props, ref) {
  const { period, kind, categories, categoryId, places, summary, hasAny, permissionOff, userPoint } = props;
  const insets = useSafeAreaInsets();
  const hidden = useHideAmounts(s => s.hidden);
  const [loadState, setLoadState] = useState<MapLoadState>('loading');
  const [headerHeight, setHeaderHeight] = useState(176);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const offline = loadState === 'offline';
  const empty = !hasAny;
  const category = categoryId != null ? categories.find(c => c.id === categoryId) : undefined;
  const { expense: showExpense, income: showIncome } = visibleSides(kind, !!category, summary);

  return (
    <View style={styles.screen} accessible={false} testID="map-screen">
      <View style={StyleSheet.absoluteFill} accessibilityLabel={mapA11y()} accessible={false}>
        <MapCanvas ref={ref} places={places} userPoint={userPoint} padding={{ top: headerHeight, bottom: sheetHeight }} onPressPlace={props.onPressPlace} onLoadState={setLoadState} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 16 }]} onLayout={e => setHeaderHeight(e.nativeEvent.layout.height)}>
        <MapHeader title={mapTitle()} backLabel={mapBackA11y()} period={period} kind={kind} onBack={props.onBack} onMonth={props.onMonth} onKind={props.onKind} categories={categories} categoryId={categoryId} onCategory={props.onCategory} testID="map-header" />
        {permissionOff && (
          <View style={styles.banner} testID="map-permission">
            <View style={styles.bannerHead}>
              <Icon name="pin-off" size={20} color={MonoColors.textSecond} />
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>{mapPermTitle()}</Text>
                <Text style={styles.bannerBody}>{mapPermBody()}</Text>
              </View>
            </View>
            <View style={styles.bannerActions}>
              <Button label={mapPermAllow()} onPress={props.onAllowLocation} style={styles.bannerAllow} testID="map-permission-allow" />
              <Button label={mapPermLater()} variant="secondary" onPress={props.onLater} style={styles.bannerLater} testID="map-permission-later" />
            </View>
          </View>
        )}
        {offline && !empty && (
          <View style={styles.banner} testID="map-offline">
            <View style={styles.bannerHead}>
              <Icon name="wifi-off" size={20} color={MonoColors.textSecond} />
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>{mapOfflineTitle()}</Text>
                <Text style={styles.bannerBody}>{mapOfflineBody()}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {empty ? (
        <View style={styles.emptyWrap} pointerEvents="box-none">
          <View style={styles.emptyCard} testID="map-empty">
            <Icon name="pin" size={26} color={MonoColors.accent} />
            <Text style={styles.emptyTitle}>{mapEmptyTitle()}</Text>
            <Text style={styles.emptyBody}>{mapEmptyBody()}</Text>
            <Button label={mapEmptyAction()} icon="plus" onPress={props.onRecord} style={styles.emptyButton} testID="map-empty-record" />
          </View>
          <Text style={styles.emptyFoot}>{mapEmptyFoot()}</Text>
        </View>
      ) : (
        <>
          {!offline && !permissionOff && (
            <IconButton label={mapLocateMeA11y()} onPress={props.onLocate} style={{ ...styles.locate, bottom: sheetHeight + 16 }} testID="map-locate">
              <Icon name="locate" size={20} color={MonoColors.text} />
            </IconButton>
          )}
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 22 }]} onLayout={e => setSheetHeight(e.nativeEvent.layout.height)} testID="map-sheet">
            <Pressable onPress={() => setCollapsed(c => !c)} accessibilityRole="button" accessibilityLabel={collapsed ? mapSheetExpandA11y() : mapSheetCollapseA11y()} hitSlop={{ top: 8, bottom: 8, left: 60, right: 60 }} style={styles.handleHit} testID="map-sheet-handle">
              <View style={styles.handle} />
            </Pressable>
            {offline ? (
              <>
                <Text style={styles.cap}>{mapTopPlaces()}</Text>
                <View style={styles.topList}>
                  {places.slice(0, TOP_PLACES).map((place, index) => (
                    <PlaceRow
                      key={place.key}
                      icon={{ category: place.topCategoryIcon }}
                      title={placeName(place)}
                      sub={placeSub(place)}
                      total={place.total}
                      kind={place.kind}
                      first={index === 0}
                      onPress={() => props.onPressPlace(place.key)}
                      testID={`map-top-${place.key}`}
                    />
                  ))}
                </View>
                <SeePlacesLink label={mapSeeAllPlaces(places.length)} onPress={props.onSeePlaces} />
              </>
            ) : (
              <>
                <View style={styles.capRow}>
                  <Text style={styles.cap}>{category ? mapSheetCaptionCategory(monthShortLabel(period), category.name) : mapSheetCaption(monthShortLabel(period))}</Text>
                  <Text style={styles.sub} testID="map-located-of">
                    {mapLocatedOf(summary.located, summary.total)}
                  </Text>
                </View>
                <View style={styles.totals}>
                  {showExpense && (
                    <View style={styles.total}>
                      <Text style={styles.sub}>{mapExpenseLabel()}</Text>
                      <Amount value={-summary.expense} kind="expense" variant="figureCard" testID="map-expense" />
                    </View>
                  )}
                  {showIncome && (
                    <View style={styles.total}>
                      <Text style={styles.sub}>{mapIncomeLabel()}</Text>
                      <Amount value={summary.income} sign kind="income" variant="figureCard" testID="map-income" />
                    </View>
                  )}
                </View>
                {!collapsed && (
                  <>
                    <SeePlacesLink label={mapSeePlaces()} onPress={props.onSeePlaces} />
                    <Text style={[styles.sub, styles.note]} testID="map-note">
                      {summary.unlocated > 0 ? mapUnlocatedNote(summary.unlocated, shown(rp(Math.abs(summary.unlocatedTotal)), hidden)) : mapCircleNote()}
                    </Text>
                  </>
                )}
              </>
            )}
          </View>
        </>
      )}
    </View>
  );
});

function SeePlacesLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.linkPressed]} testID="map-see-places">
      <Icon name="list" size={18} color={MonoColors.text} />
      <Text style={styles.linkText}>{label}</Text>
      <Icon name="chevron-right" size={16} color={MonoColors.textSecond} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: 'rgba(10,10,10,0.88)' },
  banner: { marginTop: 12, padding: 14, borderRadius: 16, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, gap: 12 },
  bannerHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bannerText: { flex: 1 },
  bannerTitle: { ...MonoText.bodyStrong, color: MonoColors.text },
  bannerBody: { ...MonoText.bodyS, color: MonoColors.textSecond },
  bannerActions: { flexDirection: 'row', gap: 8 },
  bannerAllow: { flex: 1 },
  bannerLater: { flex: 1 },
  emptyWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 14 },
  emptyCard: { width: '100%', maxWidth: 360, padding: 24, borderRadius: 20, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', gap: 10 },
  emptyTitle: { ...MonoText.titleM, color: MonoColors.text, textAlign: 'center' },
  emptyBody: { ...MonoText.bodyS, color: MonoColors.textSecond, textAlign: 'center' },
  emptyButton: { alignSelf: 'stretch', marginTop: 6 },
  emptyFoot: { ...MonoText.caption, color: MonoColors.textMeta, textAlign: 'center' },
  locate: { position: 'absolute', right: 16, width: 48, height: 48, borderRadius: 16, backgroundColor: MonoColors.card, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: MonoColors.card, borderTopWidth: 1, borderColor: MonoColors.border, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 16 },
  handleHit: { alignSelf: 'stretch', alignItems: 'center', paddingBottom: 14 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: MonoColors.border },
  capRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  cap: { ...MonoText.label, color: MonoColors.textSecond, textTransform: 'uppercase' },
  sub: { ...MonoText.caption, color: MonoColors.textSecond },
  totals: { flexDirection: 'row', gap: 12, marginTop: 10 },
  total: { flex: 1 },
  topList: { marginTop: 6, marginHorizontal: -16 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, minHeight: 48, borderRadius: 16, backgroundColor: MonoColors.raised, borderWidth: 1, borderColor: MonoColors.border, paddingHorizontal: 14 },
  linkPressed: { opacity: 0.8 },
  linkText: { ...MonoText.bodyStrong, fontSize: 14, color: MonoColors.text, flex: 1 },
  note: { marginTop: 10 },
});
