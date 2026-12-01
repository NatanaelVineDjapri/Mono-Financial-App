// Logos of stocks the person holds or finds in a search, for those not bundled with the app: US listings from logoapi.sh
// (SVG; free, no key; its terms allow caching in an app) and Indonesian ones from Financial Modeling Prep's public company
// pictures, then Stockbit's public logo files for what FMP lacks (new listings; PNG; free, no key, no stated licence: either
// may change or stop). CLAUDE.md rule 8: one of the places that may reach
// the network, only while a portfolio screen is used, and what leaves the phone is the stock's code. Each is fetched once and
// kept as a file; stock_logos keeps the path. The marks belong to their companies. Other markets are not covered.
import { listStockLogoRows, saveStockLogoRow } from '@/data/repo/stockLogos';
import type { Db } from '@/data/db/types';

import { writeLogo } from './logoFiles';
import { ISSUER_SLUGS } from './stockIssuers';
import { STOCK_PICTURES, STOCK_VECTORS } from './stockLogos';

const US_BASE = 'https://logoapi.sh/icon/ticker';
const IDX_BASE = 'https://financialmodelingprep.com/image-stock';
const IDX_SECOND = 'https://assets.stockbit.com/logos/companies';
const TIMEOUT_MS = 20_000;
const MAX_BYTES = 100_000;
const MAX_PNG_BYTES = 200_000;
const RETRY_MISSING_MS = 30 * 24 * 60 * 60 * 1000;

export interface LogoStock {
  symbol: string;
  currency: string;
  exchange: string;
}

// A US listing: a bare code (no ".L" or ".JK" market suffix) priced in dollars.
export const isUsStock = (s: Pick<LogoStock, 'symbol' | 'currency'>): boolean => s.currency === 'USD' && /^[A-Z]{1,5}([-.][A-Z])?$/.test(s.symbol.toUpperCase());

export const isIdxStock = (s: Pick<LogoStock, 'symbol'>): boolean => /^[A-Z]{4}(-[A-Z])?\.JK$/.test(s.symbol.toUpperCase());

// A search result has no currency yet: the search service gives US listings a bare code ("SOUN", "BRK-B") and every
// other market a suffix ("VOD.L", "BBCA.JK"). The ones a logo can be asked for.
export const logoSearchResults = (matches: readonly { symbol: string; exchange: string }[]): LogoStock[] =>
  matches.flatMap(m => {
    const currency = isIdxStock(m) ? 'IDR' : /^[A-Z]{1,5}(-[A-Z])?$/.test(m.symbol) ? 'USD' : null;
    return currency ? [{ symbol: m.symbol, currency, exchange: m.exchange }] : [];
  });

// Where to ask, in order: the next one only when the one before has no logo.
export const logoUrls = (symbol: string): string[] => {
  const code = symbol.toUpperCase();
  if (!isIdxStock({ symbol })) return [`${US_BASE}/${encodeURIComponent(code.replace('-', '.'))}.svg?fallback=none`];
  return [`${IDX_BASE}/${encodeURIComponent(code)}.png`, `${IDX_SECOND}/${encodeURIComponent(code.replace(/\.JK$/, ''))}.png`];
};

export const logoPath = (stock: LogoStock) => {
  const idx = isIdxStock(stock);
  return `stocks/${stock.exchange.replace(/[^A-Za-z0-9]/g, '') || (idx ? 'IDX' : 'US')}/${stock.symbol.toUpperCase().replace(/[^A-Z0-9.-]/g, '')}.${idx ? 'png' : 'svg'}`;
};

// The bytes of a PNG of a sensible size, or null (an error page, something else).
export function cleanPng(data: ArrayBuffer): Uint8Array | null {
  if (data.byteLength < 8 || data.byteLength > MAX_PNG_BYTES) return null;
  const bytes = new Uint8Array(data);
  return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b) ? bytes : null;
}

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

type Answer = { kind: 'logo'; content: string | Uint8Array } | { kind: 'none' } | { kind: 'later' };

async function askOne(url: string, png: boolean): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    // a missing file: 404, or 403 from a storage bucket
    if (response.status === 404 || response.status === 403) return { kind: 'none' };
    if (!response.ok) return { kind: 'later' };
    const content = png ? cleanPng(await response.arrayBuffer()) : cleanSvg(await response.text());
    return content ? { kind: 'logo', content } : { kind: 'none' };
  } catch {
    return { kind: 'later' };
  } finally {
    clearTimeout(timer);
  }
}

async function ask(symbol: string): Promise<Answer> {
  const png = isIdxStock({ symbol });
  for (const url of logoUrls(symbol)) {
    const answer = await askOne(url, png);
    if (answer.kind !== 'none') return answer;
  }
  return { kind: 'none' };
}

const AT_ONCE = 4;

// The US and Indonesian stocks among these that have no picture yet, a few at a time; `onArrived` runs after each group that brought
// one, so a list fills in as they come. Returns how many arrived. Offline or a busy service: nothing is noted, so the
// next visit asks again.
export async function downloadMissingLogos(db: Db, stocks: readonly LogoStock[], now: string, onArrived?: () => unknown): Promise<number> {
  const known = new Map((await listStockLogoRows(db)).map(r => [r.symbol, r]));
  const wanted = new Map<string, LogoStock>();
  for (const s of stocks) {
    if (!(isUsStock(s) || isIdxStock(s)) || STOCK_VECTORS[s.symbol] || ISSUER_SLUGS[s.symbol] || STOCK_PICTURES[s.symbol] != null) continue;
    const row = known.get(s.symbol);
    if (row && (row.logo_path != null || new Date(now).getTime() - new Date(row.checked_at).getTime() < RETRY_MISSING_MS)) continue;
    wanted.set(s.symbol, s);
  }
  const queue = [...wanted.values()];
  let arrived = 0;
  for (let i = 0; i < queue.length; i += AT_ONCE) {
    const group = queue.slice(i, i + AT_ONCE);
    const answers = await Promise.all(group.map(s => ask(s.symbol)));
    let fresh = 0;
    // written one after another: the database takes one write at a time
    for (const [n, answer] of answers.entries()) {
      if (answer.kind === 'later') continue;
      const stock = group[n];
      let path: string | null = null;
      if (answer.kind === 'logo') {
        path = logoPath(stock);
        await writeLogo(path, answer.content);
        fresh++;
      }
      await saveStockLogoRow(db, { symbol: stock.symbol, exchange: stock.exchange, logo_path: path, checked_at: now });
    }
    arrived += fresh;
    if (fresh > 0) onArrived?.();
    if (answers.some(a => a.kind === 'later')) break;
  }
  return arrived;
}
