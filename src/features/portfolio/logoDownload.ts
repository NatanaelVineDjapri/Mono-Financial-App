// Logos of US stocks the person holds, from logoapi.sh (free, no key; its terms allow caching in an app). CLAUDE.md
// rule 8: one of the places that may reach the network, only while a portfolio screen is used, and what leaves the phone
// is the stock's code. Each is fetched once and kept as a file; stock_logos keeps the path. The marks belong to their
// companies. Indonesian and other markets are not covered by this service.
import { listStockLogoRows, saveStockLogoRow } from '@/data/repo/stockLogos';
import type { Db } from '@/data/db/types';

import { writeLogo } from './logoFiles';
import { STOCK_PICTURES, STOCK_VECTORS } from './stockLogos';

const BASE = 'https://logoapi.sh/icon/ticker';
const TIMEOUT_MS = 20_000;
const MAX_BYTES = 100_000;
const RETRY_MISSING_MS = 30 * 24 * 60 * 60 * 1000;

export interface LogoStock {
  symbol: string;
  currency: string;
  exchange: string;
}

// A US listing: a bare code (no ".L" or ".JK" market suffix) priced in dollars.
export const isUsStock = (s: Pick<LogoStock, 'symbol' | 'currency'>): boolean => s.currency === 'USD' && /^[A-Z]{1,5}([-.][A-Z])?$/.test(s.symbol.toUpperCase());

export const logoUrl = (symbol: string) => `${BASE}/${encodeURIComponent(symbol.toUpperCase().replace('-', '.'))}.svg?fallback=none`;

export const logoPath = (stock: LogoStock) => `stocks/${stock.exchange.replace(/[^A-Za-z0-9]/g, '') || 'US'}/${stock.symbol.toUpperCase().replace(/[^A-Z0-9.-]/g, '')}.svg`;

// A picture from outside is drawn only when it is a plain vector: no script, no embedded or linked pictures, nothing
// the drawing library cannot do (style sheets). null: show the letters instead.
export function cleanSvg(text: string): string | null {
  if (text.length > MAX_BYTES) return null;
  const svg = text.replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/gi, '').trim();
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) return null;
  if (/<(script|foreignObject|image|style|iframe|use\s[^>]*href\s*=\s*["'](?!#))/i.test(svg)) return null;
  if (/\son\w+\s*=/i.test(svg) || /(href\s*=\s*["']|url\(\s*["']?)(?!#)/i.test(svg)) return null;
  return svg;
}

type Answer = { kind: 'logo'; svg: string } | { kind: 'none' } | { kind: 'later' };

async function ask(symbol: string): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(logoUrl(symbol), { signal: controller.signal });
    if (response.status === 404) return { kind: 'none' };
    if (!response.ok) return { kind: 'later' };
    const svg = cleanSvg(await response.text());
    return svg ? { kind: 'logo', svg } : { kind: 'none' };
  } catch {
    return { kind: 'later' };
  } finally {
    clearTimeout(timer);
  }
}

// The held US stocks that have no picture yet. Returns how many arrived. Offline or a busy service: nothing is noted,
// so the next visit asks again.
export async function downloadMissingLogos(db: Db, stocks: readonly LogoStock[], now: string): Promise<number> {
  const known = new Map((await listStockLogoRows(db)).map(r => [r.symbol, r]));
  const wanted = new Map<string, LogoStock>();
  for (const s of stocks) {
    if (!isUsStock(s) || STOCK_VECTORS[s.symbol] || STOCK_PICTURES[s.symbol] != null) continue;
    const row = known.get(s.symbol);
    if (row && (row.logo_path != null || new Date(now).getTime() - new Date(row.checked_at).getTime() < RETRY_MISSING_MS)) continue;
    wanted.set(s.symbol, s);
  }
  let arrived = 0;
  for (const stock of wanted.values()) {
    const answer = await ask(stock.symbol);
    if (answer.kind === 'later') break;
    let path: string | null = null;
    if (answer.kind === 'logo') {
      path = logoPath(stock);
      await writeLogo(path, answer.svg);
      arrived++;
    }
    await saveStockLogoRow(db, { symbol: stock.symbol, exchange: stock.exchange, logo_path: path, checked_at: now });
  }
  return arrived;
}
