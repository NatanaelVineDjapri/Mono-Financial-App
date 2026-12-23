// The map screens on fixtures (boards Map, Map-States, Map-List, Map-Place). The map module is missing here, so the
// map draws its plain grid: the "no internet" look, where the points and the numbers must still show.
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useHideAmounts } from '@/components/hide-amounts-store';
import type { MapCategory, MapPlace, MapPlaceDetail, MapSummary } from '@/data/repo/map';
import { foldPlaceRows } from '@/domain/map/place';

import { MapView, type MapViewProps } from '../MapView';
import { visibleSides } from '../parts';
import { PlaceSheetView } from '../PlaceSheetView';
import { PlacesView } from '../PlacesView';

jest.mock('@maplibre/maplibre-react-native', () => {
  throw new Error("Cannot find native module 'MLRNModule'");
});

const METRICS = { insets: { top: 0, left: 0, right: 0, bottom: 0 }, frame: { x: 0, y: 0, width: 390, height: 844 } };
const wrap = (node: React.ReactElement) => <SafeAreaProvider initialMetrics={METRICS}>{node}</SafeAreaProvider>;

const place = (over: Partial<MapPlace>): MapPlace => ({
  key: 'expense:n:warung bu tini',
  kind: 'expense',
  name: 'Warung Bu Tini',
  latE6: -6229000,
  lngE6: 106809000,
  total: -640000,
  count: 7,
  topCategory: 'Food & drink',
  topCategoryIcon: 'food',
  ...over,
});

const PLACES: MapPlace[] = [
  place({ key: 'income:n:kantor', kind: 'income', name: 'Kantor', total: 7500000, count: 1, topCategory: 'Salary', latE6: -6225000 }),
  place({}),
  place({ key: 'expense:c:1:2', name: null, total: -12000, count: 2, latE6: -6240000 }),
];
const CATEGORIES: MapCategory[] = [
  { id: 2, name: 'Food & drink', icon: 'food', kind: 'expense', total: -652000, count: 9 },
  { id: 5, name: 'Shopping', icon: 'shopping', kind: 'expense', total: -150000, count: 2 },
];
const SUMMARY: MapSummary = { expense: 3612000, income: 7500000, located: 28, total: 34, unlocated: 6, unlocatedTotal: -645000 };

function mapProps(over: Partial<MapViewProps> = {}): MapViewProps {
  return {
    period: '2026-10',
    kind: 'all',
    categories: CATEGORIES,
    categoryId: null,
    places: PLACES,
    summary: SUMMARY,
    hasAny: true,
    permissionOff: false,
    userPoint: null,
    onBack: jest.fn(),
    onMonth: jest.fn(),
    onKind: jest.fn(),
    onCategory: jest.fn(),
    onPressPlace: jest.fn(),
    onSeePlaces: jest.fn(),
    onLocate: jest.fn(),
    onAllowLocation: jest.fn(),
    onLater: jest.fn(),
    onRecord: jest.fn(),
    ...over,
  };
}

beforeEach(() => act(() => useHideAmounts.getState().setHidden(false)));

describe('Peta', () => {
  test('without the base map: the "no internet" banner, the points and the largest places still show', async () => {
    const props = mapProps();
    const view = await render(wrap(<MapView {...props} />));
    await act(async () => {
      fireEvent(view.getByTestId('map-canvas-offline'), 'layout', { nativeEvent: { layout: { width: 390, height: 844 } } });
    });
    expect(view.getByTestId('map-offline')).toBeTruthy();
    expect(view.getByText('Tidak ada internet')).toBeTruthy();
    expect(view.getByText('Tempat terbesar')).toBeTruthy();
    expect(view.getByText('Lihat semua 3 tempat')).toBeTruthy();
    // the circles are drawn on the plain grid, and a circle opens its place
    await fireEvent.press(view.getByTestId('map-mark-expense:n:warung bu tini'));
    expect(props.onPressPlace).toHaveBeenCalledWith('expense:n:warung bu tini');
    await fireEvent.press(view.getByTestId('map-top-income:n:kantor'));
    expect(props.onPressPlace).toHaveBeenCalledWith('income:n:kantor');
  });

  test('kind chips and the month chip call back', async () => {
    const props = mapProps();
    const view = await render(wrap(<MapView {...props} />));
    await fireEvent.press(view.getByTestId('map-header-kind-expense'));
    expect(props.onKind).toHaveBeenCalledWith('expense');
    await fireEvent.press(view.getByTestId('map-header-month'));
    expect(props.onMonth).toHaveBeenCalled();
  });

  test('category chips filter the map; the chosen one is checked, and tapping it again clears it', async () => {
    const props = mapProps();
    const view = await render(wrap(<MapView {...props} />));
    expect(view.getByText('Semua kategori')).toBeTruthy();
    await fireEvent.press(view.getByTestId('map-header-categories-2'));
    expect(props.onCategory).toHaveBeenCalledWith(2);
    await fireEvent.press(view.getByTestId('map-header-categories-all'));
    expect(props.onCategory).toHaveBeenLastCalledWith(null);

    const picked = mapProps({ categoryId: 5 });
    const chosen = await render(wrap(<MapView {...picked} />));
    expect(chosen.getByTestId('map-header-categories-5').props.accessibilityState).toMatchObject({ selected: true });
    expect(chosen.getByTestId('map-header-categories-all').props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(chosen.getByTestId('map-header-categories-5'));
    expect(picked.onCategory).toHaveBeenCalledWith(null);
  });

  test('the sheet leaves out the side that could only say 0', () => {
    const both = { expense: 100, income: 50 };
    expect(visibleSides('all', false, both)).toEqual({ expense: true, income: true });
    expect(visibleSides('expense', false, both)).toEqual({ expense: true, income: false });
    expect(visibleSides('income', false, both)).toEqual({ expense: false, income: true });
    // a category has one kind: the empty side goes, whatever the kind chip says
    expect(visibleSides('all', true, { expense: 100, income: 0 })).toEqual({ expense: true, income: false });
    expect(visibleSides('all', true, { expense: 0, income: 50 })).toEqual({ expense: false, income: true });
    // without a category an empty side stays: "Pemasukan Rp0" is real information
    expect(visibleSides('all', false, { expense: 100, income: 0 })).toEqual({ expense: true, income: true });
  });

  test('location permission off: the banner offers to allow it or later; the points stay', async () => {
    const props = mapProps({ permissionOff: true });
    const view = await render(wrap(<MapView {...props} />));
    expect(view.getByText('Izin lokasi mati')).toBeTruthy();
    await fireEvent.press(view.getByTestId('map-permission-allow'));
    expect(props.onAllowLocation).toHaveBeenCalled();
    await fireEvent.press(view.getByTestId('map-permission-later'));
    expect(props.onLater).toHaveBeenCalled();
    expect(view.queryByTestId('map-locate')).toBeNull();
  });

  test('nothing located yet: the empty card leads to the form', async () => {
    const props = mapProps({ hasAny: false, places: [], summary: { expense: 0, income: 0, located: 0, total: 0, unlocated: 0, unlocatedTotal: 0 } });
    const view = await render(wrap(<MapView {...props} />));
    expect(view.getByText('Belum ada transaksi berlokasi')).toBeTruthy();
    expect(view.queryByTestId('map-sheet')).toBeNull();
    await fireEvent.press(view.getByTestId('map-empty-record'));
    expect(props.onRecord).toHaveBeenCalled();
  });
});

describe('Tempat', () => {
  test('largest first, the count line, "Tanpa lokasi" with its total, and an unnamed place', async () => {
    const onPressPlace = jest.fn();
    const view = await render(wrap(<PlacesView period="2026-10" kind="all" places={PLACES} summary={SUMMARY} onBack={jest.fn()} onMonth={jest.fn()} onKind={jest.fn()} onPressPlace={onPressPlace} />));
    expect(view.getByTestId('map-places-summary').props.children).toBe('3 tempat · 28 transaksi · urut dari total terbesar');
    expect(view.getByText('Tempat tanpa nama')).toBeTruthy();
    expect(view.getByText('Food & drink · 7×')).toBeTruthy();
    expect(view.getByText('Tanpa lokasi')).toBeTruthy();
    expect(view.getByText('6 transaksi · tidak di peta')).toBeTruthy();
    expect(view.getByText('−Rp645.000')).toBeTruthy();
    await fireEvent.press(view.getByTestId('map-place-row-income:n:kantor'));
    expect(onPressPlace).toHaveBeenCalledWith('income:n:kantor');
  });
});

describe('detail tempat', () => {
  const detail: MapPlaceDetail = {
    ...place({ total: -640000, count: 5 }),
    average: 128000,
    transactions: [
      { id: 1, description: 'Makan siang', occurredOn: '2026-10-27', accountName: 'BCA Tabungan', categoryName: 'Food & drink', signed: -85000 },
      { id: 2, description: 'Makan malam', occurredOn: '2026-10-23', accountName: 'GoPay', categoryName: 'Food & drink', signed: -92000 },
      { id: 3, description: 'Makan siang', occurredOn: '2026-10-19', accountName: 'Cash', categoryName: 'Food & drink', signed: -78000 },
      { id: 4, description: 'Kopi', occurredOn: '2026-10-10', accountName: 'Cash', categoryName: 'Food & drink', signed: -185000 },
      { id: 5, description: 'Kopi', occurredOn: '2026-10-02', accountName: 'Cash', categoryName: 'Food & drink', signed: -200000 },
    ],
  };

  test('three records, the rest folded into "N lainnya", which opens them all; a record opens its transaction', async () => {
    const onOpenTransaction = jest.fn();
    const onOpenInMaps = jest.fn();
    const view = await render(wrap(<PlaceSheetView place={detail} onClose={jest.fn()} onOpenTransaction={onOpenTransaction} onOpenInMaps={onOpenInMaps} onSeeInTransactions={jest.fn()} />));
    expect(view.getByText('2 lainnya · Rp385.000')).toBeTruthy();
    expect(view.queryByTestId('map-place-tx-5')).toBeNull();
    await fireEvent.press(view.getByTestId('map-place-more'));
    expect(view.getByTestId('map-place-tx-5')).toBeTruthy();
    await fireEvent.press(view.getByTestId('map-place-tx-2'));
    expect(onOpenTransaction).toHaveBeenCalledWith(2);
    await fireEvent.press(view.getByTestId('map-place-open-maps'));
    expect(onOpenInMaps).toHaveBeenCalledWith(detail.latE6, detail.lngE6);
    expect(view.getByText('27 Oct · BCA Tabungan')).toBeTruthy(); // the app's short dates (formatDayMonth)
  });

  test('hidden amounts mask the folded total too', async () => {
    await act(() => useHideAmounts.getState().setHidden(true));
    const view = await render(wrap(<PlaceSheetView place={detail} onClose={jest.fn()} onOpenTransaction={jest.fn()} onOpenInMaps={jest.fn()} onSeeInTransactions={jest.fn()} />));
    expect(view.queryByText('2 lainnya · Rp385.000')).toBeNull();
    expect(view.queryByText(/Rp385/)).toBeNull();
  });

  test('foldPlaceRows: the first three and the rest with its signed total', () => {
    expect(foldPlaceRows(detail.transactions)).toMatchObject({ restCount: 2, restTotal: -385000 });
    expect(foldPlaceRows(detail.transactions.slice(0, 2))).toMatchObject({ restCount: 0, restTotal: 0 });
  });
});
