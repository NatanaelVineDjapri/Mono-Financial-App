// The downloaded logos, read from their files, and the fetch of the ones still missing.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { nowIso } from '@/core/clock';
import { useDb } from '@/data/db/DbProvider';
import { deleteStockLogoRow, listStockLogoRows } from '@/data/repo/stockLogos';

import { downloadMissingLogos, type LogoStock } from './logoDownload';
import { readLogo } from './logoFiles';

const KEY = ['portfolio', 'logos'];

// symbol -> the vector, for the stocks whose logo is on the phone.
export function useStockLogos(): Record<string, string> {
  const db = useDb();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const logos: Record<string, string> = {};
      for (const row of await listStockLogoRows(db)) {
        if (!row.logo_path) continue;
        const svg = await readLogo(row.logo_path).catch(() => null);
        // the file is gone: forget it, so it is fetched again
        if (svg) logos[row.symbol] = svg;
        else await deleteStockLogoRow(db, row.symbol);
      }
      return logos;
    },
    staleTime: Infinity,
  });
  return data ?? {};
}

export function useLogoDownload(stocks: readonly LogoStock[]): void {
  const db = useDb();
  const queryClient = useQueryClient();
  const wanted = stocks.map(s => `${s.symbol}:${s.currency}`).join(',');
  useEffect(() => {
    if (!wanted) return;
    void downloadMissingLogos(db, stocks, nowIso())
      .then(arrived => (arrived > 0 ? queryClient.invalidateQueries({ queryKey: KEY }) : undefined))
      .catch(() => undefined);
    // `wanted` stands for the stocks: the list itself is new on every read
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, db, queryClient]);
}
