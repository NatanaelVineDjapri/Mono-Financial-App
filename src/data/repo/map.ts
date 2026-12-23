// The map (/map, /map/place/[key], /map/places): places and their totals, straight from v_map_tx (migration v22).
// Every number is computed here in SQL; the screens only format it. Only income and expense are on the map (a transfer
// never is), valued with amount_idr, the rupiah value when the record was made.
import type { Db } from '../db/types';

export type MapKind = 'all' | 'expense' | 'income';

export interface MapRange {
  from: string; // 'YYYY-MM-DD', inclusive
  to: string; // 'YYYY-MM-DD', inclusive
}

export interface MapPlace {
  key: string;
  kind: 'income' | 'expense';
  name: string | null; // null: "Tempat tanpa nama"
  latE6: number; // the average of its records' points
  lngE6: number;
  total: number; // signed: income positive, expense negative
  count: number;
  topCategory: string | null; // the category with the most records there
  topCategoryIcon: string | null; // its icon key (src/features/categories/icons.ts)
}

export interface MapSummary {
  expense: number; // located expenses, as a positive amount
  income: number; // located income
  located: number; // records with a location (the X of "X of Y")
  total: number; // every income and expense record of the range and kind (the Y)
  unlocated: number; // records without a location
  unlocatedTotal: number; // signed
}

// A category that has located records in the range and kind (the chips under the map's header).
export interface MapCategory {
  id: number;
  name: string;
  icon: string | null;
  kind: 'income' | 'expense';
  total: number; // signed
  count: number;
}

export interface MapPlaceTx {
  id: number;
  description: string;
  occurredOn: string;
  accountName: string;
  categoryName: string | null;
  signed: number;
}

export interface MapPlaceDetail extends MapPlace {
  average: number; // per record, positive
  transactions: MapPlaceTx[]; // newest first
}

const KIND_FILTER = "($kind = 'all' OR kind = $kind)";
const RANGE_FILTER = 'occurred_on BETWEEN $from AND $to';
// One category, or every category when none is chosen.
const CATEGORY_FILTER = '($cat IS NULL OR category_id = $cat)';

const params = (range: MapRange, kind: MapKind, categoryId: number | null) => ({ $from: range.from, $to: range.to, $kind: kind, $cat: categoryId });

interface PlaceRow {
  key: string;
  kind: 'income' | 'expense';
  name: string | null;
  lat_e6: number;
  lng_e6: number;
  total: number;
  count: number;
  top_category: string | null;
  top_category_icon: string | null;
}

const PLACE_COLUMNS = `
  place_key AS key,
  kind,
  (SELECT m3.place_name FROM v_map_tx m3
    WHERE m3.place_key = m.place_key AND m3.occurred_on BETWEEN $from AND $to
    ORDER BY m3.occurred_on DESC, m3.id DESC LIMIT 1) AS name,
  CAST(round(avg(lat_e6)) AS INTEGER) AS lat_e6,
  CAST(round(avg(lng_e6)) AS INTEGER) AS lng_e6,
  sum(signed_idr) AS total,
  count(*) AS count,
  (SELECT m2.category_name FROM v_map_tx m2
    WHERE m2.place_key = m.place_key AND m2.occurred_on BETWEEN $from AND $to AND ($cat IS NULL OR m2.category_id = $cat)
    GROUP BY m2.category_id ORDER BY count(*) DESC, sum(m2.amount_idr) DESC, m2.category_id LIMIT 1) AS top_category,
  (SELECT m2.category_icon FROM v_map_tx m2
    WHERE m2.place_key = m.place_key AND m2.occurred_on BETWEEN $from AND $to AND ($cat IS NULL OR m2.category_id = $cat)
    GROUP BY m2.category_id ORDER BY count(*) DESC, sum(m2.amount_idr) DESC, m2.category_id LIMIT 1) AS top_category_icon`;

function toPlace(r: PlaceRow): MapPlace {
  return { key: r.key, kind: r.kind, name: r.name, latE6: r.lat_e6, lngE6: r.lng_e6, total: r.total, count: r.count, topCategory: r.top_category, topCategoryIcon: r.top_category_icon };
}

// Every place of the range and kind, largest total first.
export async function mapPlaces(db: Db, range: MapRange, kind: MapKind, categoryId: number | null = null): Promise<MapPlace[]> {
  const rows = await db.getAllAsync<PlaceRow>(
    `SELECT ${PLACE_COLUMNS}
     FROM v_map_tx m
     WHERE place_key IS NOT NULL AND ${RANGE_FILTER} AND ${KIND_FILTER} AND ${CATEGORY_FILTER}
     GROUP BY place_key
     ORDER BY abs(sum(signed_idr)) DESC, place_key`,
    params(range, kind, categoryId),
  );
  return rows.map(toPlace);
}

// The categories with a located record in the range and kind, largest total first.
export async function mapCategories(db: Db, range: MapRange, kind: MapKind): Promise<MapCategory[]> {
  const rows = await db.getAllAsync<{ id: number; name: string; icon: string | null; kind: 'income' | 'expense'; total: number; count: number }>(
    `SELECT category_id AS id, category_name AS name, category_icon AS icon, kind, sum(signed_idr) AS total, count(*) AS count
     FROM v_map_tx
     WHERE place_key IS NOT NULL AND category_id IS NOT NULL AND ${RANGE_FILTER} AND ${KIND_FILTER}
     GROUP BY category_id
     ORDER BY abs(sum(signed_idr)) DESC, category_id`,
    { $from: range.from, $to: range.to, $kind: kind },
  );
  return rows;
}

// The sheet under the map and the "Tanpa lokasi" row.
export async function mapSummary(db: Db, range: MapRange, kind: MapKind, categoryId: number | null = null): Promise<MapSummary> {
  const row = await db.getFirstAsync<{ expense: number | null; income: number | null; located: number; total: number; unlocated: number; unlocated_total: number | null }>(
    `SELECT
       sum(CASE WHEN place_key IS NOT NULL AND kind = 'expense' THEN amount_idr END) AS expense,
       sum(CASE WHEN place_key IS NOT NULL AND kind = 'income' THEN amount_idr END) AS income,
       count(place_key) AS located,
       count(*) AS total,
       count(*) - count(place_key) AS unlocated,
       sum(CASE WHEN place_key IS NULL THEN signed_idr END) AS unlocated_total
     FROM v_map_tx
     WHERE ${RANGE_FILTER} AND ${KIND_FILTER} AND ${CATEGORY_FILTER}`,
    params(range, kind, categoryId),
  );
  return {
    expense: row?.expense ?? 0,
    income: row?.income ?? 0,
    located: row?.located ?? 0,
    total: row?.total ?? 0,
    unlocated: row?.unlocated ?? 0,
    unlocatedTotal: row?.unlocated_total ?? 0,
  };
}

// One place: its totals and its records within the range.
export async function mapPlaceDetail(db: Db, key: string, range: MapRange, categoryId: number | null = null): Promise<MapPlaceDetail | null> {
  const head = await db.getFirstAsync<PlaceRow & { average: number }>(
    `SELECT ${PLACE_COLUMNS}, CAST(round(avg(amount_idr)) AS INTEGER) AS average
     FROM v_map_tx m
     WHERE place_key = $key AND ${RANGE_FILTER} AND ${CATEGORY_FILTER}
     GROUP BY place_key`,
    { $key: key, $from: range.from, $to: range.to, $cat: categoryId },
  );
  if (!head) return null;
  const rows = await db.getAllAsync<{ id: number; description: string; occurred_on: string; account_name: string; category_name: string | null; signed_idr: number }>(
    `SELECT id, description, occurred_on, account_name, category_name, signed_idr
     FROM v_map_tx
     WHERE place_key = $key AND ${RANGE_FILTER} AND ${CATEGORY_FILTER}
     ORDER BY occurred_on DESC, id DESC`,
    { $key: key, $from: range.from, $to: range.to, $cat: categoryId },
  );
  return {
    ...toPlace(head),
    average: head.average,
    transactions: rows.map(r => ({ id: r.id, description: r.description, occurredOn: r.occurred_on, accountName: r.account_name, categoryName: r.category_name, signed: r.signed_idr })),
  };
}

// Whether anything at all has a location (the "Belum ada transaksi berlokasi" state).
export async function hasAnyLocatedRecord(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ x: number }>('SELECT EXISTS (SELECT 1 FROM v_map_tx WHERE place_key IS NOT NULL) AS x');
  return row?.x === 1;
}
