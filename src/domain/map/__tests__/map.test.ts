// The map's numbers (v_map_tx + src/data/repo/map.ts) and its clusters (src/domain/map/cluster.ts), on a fixture of
// their own: places grouped by name or by ~100 m cell and by kind, the "X dari Y" summary and "Tanpa lokasi", the kind
// filter, transfers never on the map, and circles that merge only when they would overlap.
import { openMigratedTestDb } from '../../../data/db/openTestDb';
import type { Db } from '../../../data/db/types';
import { hasAnyLocatedRecord, mapCategories, mapPlaceDetail, mapPlaces, mapSummary, type MapRange } from '../../../data/repo/map';
import { insertTransactionLocation } from '../../../data/repo/transactionLocations';
import { createAccount } from '../../accounts';
import { addExpense, addIncome, addTransfer } from '../../transactions';
import { clusterPlaces, MAX_PLACES_PER_VIEW, MAX_RADIUS, MIN_RADIUS, placesInView, project, radiusFor, type ClusterInput } from '../cluster';

const NOW = '2026-10-28T12:00:00+07:00';
const OCT: MapRange = { from: '2026-10-01', to: '2026-10-31' };

// Senopati, Jakarta, and points about 30 m and about 400 m away.
const SENOPATI = { lat: -6229000, lng: 106809000 };
const NEAR = { lat: SENOPATI.lat + 300, lng: SENOPATI.lng + 100 }; // same 0.001° cell
const FAR = { lat: SENOPATI.lat + 4000, lng: SENOPATI.lng };

async function fixture(): Promise<{ db: Db; ids: Record<string, number> }> {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA Tabungan', type: 'bank', openingBalance: 10_000_000, openingDate: '2026-01-01' }, NOW);
  const gopay = await createAccount(db, { name: 'GoPay', type: 'ewallet', openingBalance: 500_000, openingDate: '2026-01-01' }, NOW);
  const cat = async (name: string) => (await db.getFirstAsync<{ id: number }>('select id from categories where name = ?', [name]))!.id;
  const food = await cat('Food & drink');
  const shopping = await cat('Shopping');
  const salary = await cat('Salary');

  const ids: Record<string, number> = {};
  const expense = async (label: string, amount: number, on: string, categoryId = food) =>
    (ids[label] = (await addExpense(db, { accountId: bca, currency: 'IDR', categoryId, amount, occurredOn: on, description: label }, NOW)).id);
  const income = async (label: string, amount: number, on: string) =>
    (ids[label] = (await addIncome(db, { accountId: bca, currency: 'IDR', categoryId: salary, amount, occurredOn: on, description: label }, NOW)).id);
  const at = (label: string, point: { lat: number; lng: number }, placeName: string | null = null) =>
    insertTransactionLocation(db, { transactionId: ids[label], latE6: point.lat, lngE6: point.lng, accuracyM: 20, placeName, capturedAt: NOW, source: 'current' });

  // "Warung Bu Tini": three meals, named, one with different case and spaces
  await expense('Makan siang 1', 85_000, '2026-10-27');
  await at('Makan siang 1', SENOPATI, 'Warung Bu Tini');
  await expense('Makan malam', 92_000, '2026-10-23');
  await at('Makan malam', NEAR, '  warung bu tini ');
  await expense('Belanja', 40_000, '2026-10-19', shopping);
  await at('Belanja', FAR, 'Warung Bu Tini'); // the same name far away is still the same named place
  // an unnamed spot: two expenses in one cell
  await expense('Parkir 1', 5_000, '2026-10-10');
  await at('Parkir 1', SENOPATI);
  await expense('Parkir 2', 7_000, '2026-10-11');
  await at('Parkir 2', NEAR);
  // income at the same named place is a separate place
  await income('Gaji', 7_500_000, '2026-10-25');
  await at('Gaji', SENOPATI, 'Warung Bu Tini');
  // no location
  await expense('Tanpa lokasi', 30_000, '2026-10-05');
  // September: outside the range
  await expense('September', 50_000, '2026-09-30');
  await at('September', FAR, 'Toko Lama');
  // a transfer with a location is never on the map
  ids.transfer = (await addTransfer(db, { accountId: bca, currency: 'IDR', toAccountId: gopay, amount: 100_000, occurredOn: '2026-10-20' }, NOW)).id;
  await at('transfer', SENOPATI, 'ATM');
  return { db, ids };
}

describe('places (v_map_tx)', () => {
  test('grouped by name (case and spaces ignored) or by ~100 m cell, and by kind; largest total first', async () => {
    const { db } = await fixture();
    const places = await mapPlaces(db, OCT, 'all');
    expect(places.map(p => [p.kind, p.name, p.total, p.count])).toEqual([
      ['income', 'Warung Bu Tini', 7_500_000, 1],
      ['expense', 'Warung Bu Tini', -217_000, 3],
      ['expense', null, -12_000, 2],
    ]);
    const meals = places[1];
    expect(meals.topCategory).toBe('Food & drink');
    // the point is the average of the records' points
    expect(meals.latE6).toBe(Math.round((SENOPATI.lat + NEAR.lat + FAR.lat) / 3));
  });

  test('the kind filter keeps one kind; transfers and records outside the range never appear', async () => {
    const { db } = await fixture();
    expect((await mapPlaces(db, OCT, 'expense')).map(p => p.total)).toEqual([-217_000, -12_000]);
    expect((await mapPlaces(db, OCT, 'income')).map(p => p.total)).toEqual([7_500_000]);
    const names = (await mapPlaces(db, { from: '2026-01-01', to: '2026-12-31' }, 'all')).map(p => p.name);
    expect(names).toContain('Toko Lama');
    expect(names).not.toContain('ATM');
  });

  test('summary: located totals, "X dari Y", and the records without a location', async () => {
    const { db } = await fixture();
    expect(await mapSummary(db, OCT, 'all')).toEqual({ expense: 229_000, income: 7_500_000, located: 6, total: 7, unlocated: 1, unlocatedTotal: -30_000 });
    expect(await mapSummary(db, OCT, 'income')).toEqual({ expense: 0, income: 7_500_000, located: 1, total: 1, unlocated: 0, unlocatedTotal: 0 });
    expect(await mapSummary(db, { from: '2027-01-01', to: '2027-01-31' }, 'all')).toEqual({ expense: 0, income: 0, located: 0, total: 0, unlocated: 0, unlocatedTotal: 0 });
  });

  test('a place: totals, the average per record and its records, newest first', async () => {
    const { db } = await fixture();
    const [, meals] = await mapPlaces(db, OCT, 'all');
    const detail = await mapPlaceDetail(db, meals.key, OCT);
    expect(detail).toMatchObject({ name: 'Warung Bu Tini', total: -217_000, count: 3, average: 72_333 });
    expect(detail!.transactions.map(t => [t.description, t.occurredOn, t.signed, t.accountName])).toEqual([
      ['Makan siang 1', '2026-10-27', -85_000, 'BCA Tabungan'],
      ['Makan malam', '2026-10-23', -92_000, 'BCA Tabungan'],
      ['Belanja', '2026-10-19', -40_000, 'BCA Tabungan'],
    ]);
    expect(await mapPlaceDetail(db, 'expense:n:nowhere', OCT)).toBeNull();
  });

  test('categories: the ones with a located record, largest total first, one kind when asked', async () => {
    const { db } = await fixture();
    expect((await mapCategories(db, OCT, 'all')).map(c => [c.name, c.kind, c.total, c.count])).toEqual([
      ['Salary', 'income', 7_500_000, 1],
      ['Food & drink', 'expense', -189_000, 4],
      ['Shopping', 'expense', -40_000, 1],
    ]);
    expect((await mapCategories(db, OCT, 'expense')).map(c => c.name)).toEqual(['Food & drink', 'Shopping']);
    expect(await mapCategories(db, { from: '2027-01-01', to: '2027-01-31' }, 'all')).toEqual([]);
  });

  test('a category filter narrows places, the summary and a place to that category', async () => {
    const { db } = await fixture();
    const shopping = (await mapCategories(db, OCT, 'all')).find(c => c.name === 'Shopping')!;
    const places = await mapPlaces(db, OCT, 'all', shopping.id);
    expect(places.map(p => [p.name, p.total, p.count, p.topCategory])).toEqual([['Warung Bu Tini', -40_000, 1, 'Shopping']]);
    expect(await mapSummary(db, OCT, 'all', shopping.id)).toEqual({ expense: 40_000, income: 0, located: 1, total: 1, unlocated: 0, unlocatedTotal: 0 });
    // the unfiltered place also holds two meals; filtered, only the shopping record is left
    const [, meals] = await mapPlaces(db, OCT, 'all');
    const detail = await mapPlaceDetail(db, meals.key, OCT, shopping.id);
    expect(detail!.transactions.map(t => t.description)).toEqual(['Belanja']);
    expect(detail).toMatchObject({ total: -40_000, count: 1 });
    // a category with nothing at that place leaves nothing
    const salary = (await mapCategories(db, OCT, 'all')).find(c => c.name === 'Salary')!;
    expect(await mapPlaceDetail(db, meals.key, OCT, salary.id)).toBeNull();
  });

  test('whether anything has a location at all', async () => {
    const db = await openMigratedTestDb();
    expect(await hasAnyLocatedRecord(db)).toBe(false);
    const { db: withPlaces } = await fixture();
    expect(await hasAnyLocatedRecord(withPlaces)).toBe(true);
  });
});

describe('clusters', () => {
  const place = (key: string, latE6: number, lngE6: number, total: number, count = 1): ClusterInput => ({ key, kind: total < 0 ? 'expense' : 'income', latE6, lngE6, total, count });

  test('far apart at street level: each place keeps its own circle', () => {
    const marks = clusterPlaces([place('a', SENOPATI.lat, SENOPATI.lng, -100_000), place('b', FAR.lat, FAR.lng, -50_000)], 16);
    expect(marks.map(m => m.type)).toEqual(['place', 'place']);
  });

  test('zoomed out, nearby places become one cluster with their record count and net total', () => {
    const marks = clusterPlaces([place('a', SENOPATI.lat, SENOPATI.lng, -100_000, 3), place('b', FAR.lat, FAR.lng, -50_000, 2), place('c', SENOPATI.lat, SENOPATI.lng + 200, 30_000, 1)], 11);
    expect(marks).toHaveLength(1);
    const [cluster] = marks;
    expect(cluster).toMatchObject({ type: 'cluster', count: 6, total: -120_000 });
    if (cluster.type !== 'cluster') throw new Error('expected a cluster');
    expect(cluster.places.map(p => p.key)).toEqual(['a', 'b', 'c']);
  });

  test('circle size follows the square root of the total, within the minimum and maximum', () => {
    expect(radiusFor(400, 400)).toBe(MAX_RADIUS);
    expect(radiusFor(0, 400)).toBe(MIN_RADIUS);
    expect(radiusFor(100, 400)).toBe(MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * 0.5);
    expect(radiusFor(-400, 400)).toBe(MAX_RADIUS);
    expect(radiusFor(10, 0)).toBe(MIN_RADIUS);
  });

  test('a view draws at most the largest 200 places inside its bounds', () => {
    const many = Array.from({ length: 250 }, (_, i) => place(`p${i}`, SENOPATI.lat + i, SENOPATI.lng, -(i + 1)));
    const shown = placesInView(many, null);
    expect(shown).toHaveLength(MAX_PLACES_PER_VIEW);
    expect(shown[0].key).toBe('p249');
    const bounds = { west: 106.8, south: -6.23, east: 106.81, north: -6.2289 };
    const inside = placesInView([place('in', SENOPATI.lat, SENOPATI.lng, -1), place('out', FAR.lat + 100_000, FAR.lng, -1)], bounds);
    expect(inside.map(p => p.key)).toEqual(['in']);
  });

  test('the projection is Web Mercator in screen points', () => {
    expect(project(0, 0, 0)).toEqual({ x: 128, y: 128 });
    const a = project(SENOPATI.lat, SENOPATI.lng, 15);
    const b = project(SENOPATI.lat, SENOPATI.lng, 16);
    expect(b.x / a.x).toBeCloseTo(2, 6);
  });
});
