// The last 30 days of net worth, day by day (src/domain/netWorthDaily), for the Overview's 1W and 1M. It follows the net worth
// figure, so a new record redraws it.
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDb } from '@/data/db/DbProvider';
import { queryKeys } from '@/data/queryKeys';
import { getNetWorthDaily } from '@/domain/netWorthDaily';

export const DAILY_DAYS = 30;

export function useNetWorthDaily(netWorth: number | undefined) {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.transactions, 'net-worth-daily', netWorth],
    queryFn: () => getNetWorthDaily(db, DAILY_DAYS, netWorth as number, new Date().toISOString()),
    enabled: netWorth != null,
    placeholderData: keepPreviousData,
  });
}
