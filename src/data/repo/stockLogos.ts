// Where each downloaded stock logo is (migration 18 -> 19). SQL in, plain objects out.
import type { Db } from '../db/types';

export interface StockLogoRow {
  symbol: string;
  exchange: string;
  logo_path: string | null; // relative to the app's document folder; null: the service had none
  checked_at: string;
}

export async function listStockLogoRows(db: Db): Promise<StockLogoRow[]> {
  return db.getAllAsync<StockLogoRow>('select * from stock_logos');
}

export async function saveStockLogoRow(db: Db, row: StockLogoRow): Promise<void> {
  await db.runAsync(
    `insert into stock_logos (symbol, exchange, logo_path, checked_at) values ($symbol, $exchange, $path, $at)
     on conflict(symbol) do update set exchange = excluded.exchange, logo_path = excluded.logo_path, checked_at = excluded.checked_at`,
    { $symbol: row.symbol, $exchange: row.exchange, $path: row.logo_path, $at: row.checked_at },
  );
}

export async function deleteStockLogoRow(db: Db, symbol: string): Promise<void> {
  await db.runAsync('delete from stock_logos where symbol = $symbol', { $symbol: symbol });
}
