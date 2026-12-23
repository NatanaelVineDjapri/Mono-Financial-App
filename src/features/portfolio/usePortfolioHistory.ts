// The market value of the stocks in view, day by day (src/domain/portfolioHistory), for the Portfolio page's line.
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDb } from '@/data/db/DbProvider';
import { queryKeys } from '@/data/queryKeys';
import type { AccountChartRange } from '@/domain/accountDetail';
import { getPortfolioHistory } from '@/domain/portfolioHistory';

export function usePortfolioHistory(portfolioIds: readonly number[], range: AccountChartRange, nowValue: number) {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.transactions, 'portfolio-history', portfolioIds.join(','), range, nowValue],
    queryFn: () => getPortfolioHistory(db, portfolioIds, range, nowValue, new Date().toISOString()),
    enabled: portfolioIds.length > 0,
    placeholderData: keepPreviousData,
  });
}
