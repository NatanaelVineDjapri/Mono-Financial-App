// Reads and writes of the Valas screens. The screens only read through these hooks; every figure comes
// from valasDetail.ts (views underneath) and is refetched after any write.
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { nowIso, today } from '@/core/clock';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite, queryKeys } from '@/data/queryKeys';
import { autoUpdateRates } from '@/domain/fx';
import { getPocketFacts, getPocketHistory, getValasHistory, type MarketRates, type ValasRange } from '@/domain/valasHistory';
import { fetchFxHistory } from '@/features/portfolio/yahoo';
import { activityKindLabel } from '@/i18n';

import type { CreateForexAccountInput, PocketInput } from './forexAccount';
import { saveNewPocket, saveNewValasAccount, savePocketArchived, saveValasName } from './save';
import { getValasDetail, listValasActivity } from './valasDetail';

export function useValasDetail(id: number) {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.accounts, 'valas', id],
    queryFn: () => getValasDetail(db, id, nowIso()),
  });
}

export function useValasActivity(id: number, period: string | undefined, currency: string | 'all') {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.accounts, 'valas-activity', id, period ?? null, currency],
    queryFn: () => listValasActivity(db, id, period as string, currency, kind => activityKindLabel(kind)),
    enabled: !!period,
  });
}

// The Valas value over a range (money added and the rates moving); the previous range stays drawn while the next loads.
// Daily rates from Yahoo for the currencies on screen, in memory only (never stored), asked again after 30 minutes.
// Offline or refused: no market rates, and the charts use the stored ones.
export function useMarketRates(codes: readonly string[], range: ValasRange) {
  const list = [...codes].sort();
  return useQuery({
    queryKey: ['fx-market', list.join(','), range],
    queryFn: async (): Promise<MarketRates> => {
      const results = await Promise.all(list.map(async code => [code, await fetchFxHistory(code, range)] as const));
      return Object.fromEntries(results.filter(([, r]) => r.ok).map(([code, r]) => [code, r.ok ? r.value : []]));
    },
    enabled: list.length > 0,
    staleTime: 30 * 60 * 1000,
    retry: false,
  });
}

const hasMarket = (market: MarketRates | undefined) => !!market && Object.values(market).some(days => days.length >= 2);

export function useValasHistory(id: number, range: ValasRange, codes: readonly string[]) {
  const db = useDb();
  const market = useMarketRates(codes, range).data;
  const query = useQuery({
    queryKey: [...queryKeys.accounts, 'valas-history', id, range, hasMarket(market) ? 'market' : 'stored'],
    queryFn: () => getValasHistory(db, id, range, nowIso(), market),
    placeholderData: keepPreviousData,
  });
  return { ...query, market: hasMarket(market) };
}

// One currency pocket: its rate, value and amount over a range, and its facts for the month.
export function usePocketHistory(id: number, currency: string, range: ValasRange) {
  const db = useDb();
  const market = useMarketRates([currency], range).data;
  const query = useQuery({
    queryKey: [...queryKeys.accounts, 'pocket-history', id, currency, range, hasMarket(market) ? 'market' : 'stored'],
    queryFn: () => getPocketHistory(db, id, currency, range, nowIso(), market),
    placeholderData: keepPreviousData,
  });
  return { ...query, market: hasMarket(market) };
}

export function usePocketFacts(id: number, currency: string, period: string | undefined) {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.accounts, 'pocket-facts', id, currency, period ?? null],
    queryFn: () => getPocketFacts(db, id, currency, period as string),
    enabled: !!period,
  });
}

export function useValasActions() {
  const db = useDb();
  const queryClient = useQueryClient();

  // A pocket just added has no rate yet. When "Perbarui otomatis" is on, ask for the rates right away
  // (autoUpdateRates only does so for a currency with no rate, and obeys the switch and the 429 lockout),
  // and never wait for it: the screen shows "No rate yet" until it lands, and a failure keeps things as they are.
  const fillMissingRates = useCallback(async () => {
    try {
      const outcome = await autoUpdateRates(db, nowIso());
      if (outcome.status === 'updated') await invalidateAfterWrite(queryClient);
    } catch {
      // The rate can still be set by hand or refreshed on the Rates screen.
    }
  }, [db, queryClient]);

  const create = useCallback(
    async (input: CreateForexAccountInput) => {
      const result = await saveNewValasAccount(db, input, nowIso());
      if (result.ok) {
        await invalidateAfterWrite(queryClient);
        void fillMissingRates();
      }
      return result;
    },
    [db, queryClient, fillMissingRates],
  );

  const rename = useCallback(
    async (accountId: number, name: string, isLiquid?: boolean) => {
      const result = await saveValasName(db, accountId, name, isLiquid);
      if (result.ok) await invalidateAfterWrite(queryClient);
      return result;
    },
    [db, queryClient],
  );

  // A new pocket starts empty today; the person records what they hold as a transaction.
  const addPocket = useCallback(
    async (accountId: number, currency: string, openingMinor = 0) => {
      const pocket: PocketInput = { currency, openingMinor };
      const result = await saveNewPocket(db, accountId, pocket, today(), nowIso());
      if (result.ok) {
        await invalidateAfterWrite(queryClient);
        void fillMissingRates();
      }
      return result;
    },
    [db, queryClient, fillMissingRates],
  );

  const archivePocket = useCallback(
    async (accountId: number, currency: string) => {
      const result = await savePocketArchived(db, accountId, currency);
      if (result.ok) await invalidateAfterWrite(queryClient);
      return result;
    },
    [db, queryClient],
  );

  return { create, rename, addPocket, archivePocket };
}
