// The liquid target (whole percent, or null) through react-query; a write calls invalidateAfterWrite, which refreshes the
// accounts key, so the Overview card and the Analysis chart pick a change up at once.
import { useQuery } from '@tanstack/react-query';

import { useDb } from '@/data/db/DbProvider';
import { queryKeys } from '@/data/queryKeys';
import { getLiquidTarget } from '@/domain/liquidity';

export function useLiquidTarget() {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.accounts, 'liquid-target'],
    queryFn: () => getLiquidTarget(db),
  });
}
