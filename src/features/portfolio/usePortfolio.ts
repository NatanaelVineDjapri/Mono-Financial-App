// Reads for the portfolio screens, and the price update: prices from Yahoo (features/portfolio/yahoo), then exchange
// rates for foreign stocks through the normal rate refresh. Never blocks the screen; a failure keeps what is stored.
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { PriceRange } from '@/core/candles';
import { nowIso, today as todayLocal } from '@/core/clock';
import { addMonths } from '@/core/date';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { refreshRates } from '@/domain/fx';
import {
  getHolding,
  getNetWorthMode,
  getPriceStatus,
  listCashAccounts,
  listDividends,
  listHoldings,
  listPortfolios,
  listPrices,
  listTrades,
  savePriceHistory,
  saveQuotes,
  symbolsToFetch,
  listSymbols,
} from '@/domain/portfolio';

import { fetchCandles, fetchHistory, fetchQuotes, type StockError } from './yahoo';

const STALE_MS = 5 * 60 * 1000;

export function usePortfolio() {
  const db = useDb();
  const year = todayLocal().slice(0, 4);
  return useQuery({
    queryKey: ['portfolio', 'all'],
    queryFn: async () => ({
      portfolios: await listPortfolios(db),
      holdings: await listHoldings(db),
      dividends: await listDividends(db, year),
      status: await getPriceStatus(db),
      mode: await getNetWorthMode(db),
      year,
    }),
    staleTime: 0,
  });
}

export function useStock(positionId: number) {
  const db = useDb();
  return useQuery({
    queryKey: ['portfolio', 'stock', positionId],
    queryFn: async () => {
      const holding = await getHolding(db, positionId);
      return {
        holding,
        trades: holding ? await listTrades(db, positionId) : [],
        prices: holding ? await listPrices(db, holding.symbol, addMonths(todayLocal(), -12)) : [],
        quote: holding?.as_of ? { asOf: holding.as_of, source: holding.price_source ?? 'yahoo' } : null,
      };
    },
    staleTime: 0,
  });
}

// The chart's past prices, asked for once per stock per run of the app.
export function usePriceHistory(symbol: string | null) {
  const db = useDb();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!symbol) return;
    void queryClient
      .fetchQuery({
        queryKey: ['portfolio', 'history', symbol],
        queryFn: async () => {
          const result = await fetchHistory(symbol);
          if (!result.ok || result.value.length === 0) return false;
          await savePriceHistory(db, symbol, result.value);
          await queryClient.invalidateQueries({ queryKey: ['portfolio', 'stock'] });
          return true;
        },
        staleTime: Infinity,
      })
      .catch(() => undefined);
  }, [symbol, db, queryClient]);
}

// The chart's candles for one range: held in memory only, asked again after five minutes. A failure is not cached.
export function useCandles(symbol: string, range: PriceRange) {
  return useQuery({
    queryKey: ['portfolio', 'candles', symbol, range],
    queryFn: async () => {
      const result = await fetchCandles(symbol, range);
      if (!result.ok) throw new Error(result.error);
      return { range, ...result.value };
    },
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

// The rupiah accounts money can leave or enter, in the shape the account picker takes.
export function useCashAccounts() {
  const db = useDb();
  return useQuery({
    queryKey: ['portfolio', 'cash-accounts'],
    queryFn: async () => (await listCashAccounts(db)).map(a => ({ id: a.id, name: a.name, type: a.type, icon: a.icon, balance: a.balance, openingDate: a.opening_date })),
    staleTime: 0,
  });
}

// `auto`: update on opening when the prices are older than five minutes, leaving alone what was typed in lately. The
// button (`update()`) asks for everything held.
export function usePriceUpdate(auto: boolean) {
  const db = useDb();
  const queryClient = useQueryClient();
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<StockError | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (onlyDue: boolean) => {
      if (running.current) return;
      running.current = true;
      setUpdating(true);
      setError(null);
      try {
        const symbols = onlyDue ? await symbolsToFetch(db, nowIso()) : await listSymbols(db);
        if (symbols.length > 0) {
          const { quotes, failed } = await fetchQuotes(symbols);
          await saveQuotes(db, quotes, nowIso());
          // rates for foreign stocks (its own throttle; no foreign currency, nothing is asked)
          await refreshRates(db, nowIso());
          setError(failed);
          await invalidateAfterWrite(queryClient);
        }
      } catch {
        setError('invalid');
      } finally {
        running.current = false;
        setUpdating(false);
      }
    },
    [db, queryClient],
  );

  useEffect(() => {
    if (!auto) return;
    void (async () => {
      const last = await getPriceStatus(db);
      if (!last || Date.now() - new Date(last.at).getTime() > STALE_MS) await run(true);
    })().catch(() => undefined);
  }, [auto, db, run]);

  return { update: useCallback(() => run(false), [run]), updating, error };
}
