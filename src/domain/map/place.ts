// A place sheet's list (board Map-Place): the first records, and the rest folded into "N lainnya · Rp…". Pure.
export const PLACE_FIRST_ROWS = 3;

export function foldPlaceRows<T extends { signed: number }>(rows: readonly T[], first = PLACE_FIRST_ROWS): { shown: T[]; restCount: number; restTotal: number } {
  const rest = rows.slice(first);
  return { shown: rows.slice(0, first), restCount: rest.length, restTotal: rest.reduce((sum, r) => sum + r.signed, 0) };
}
