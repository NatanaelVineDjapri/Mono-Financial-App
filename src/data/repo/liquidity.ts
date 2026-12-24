// What the liquid and the not liquid accounts held at the end of each month (v_account_value_by_month, migration 24),
// in rupiah. Only the accounts shown in the app count (not archived: that leaves the hidden accounts of debts and of
// portfolios out), and only what is above zero, like the account shares on the Overview.
import type { Db } from '../db/types';

export interface LiquidityMonthRow {
  month: string; // 'YYYY-MM'
  liquid: number;
  not_liquid: number;
}

export async function listLiquidityByMonth(db: Db): Promise<LiquidityMonthRow[]> {
  return db.getAllAsync<LiquidityMonthRow>(
    `select v.month as month,
            coalesce(sum(case when a.is_liquid = 1 and v.value_idr > 0 then v.value_idr end), 0) as liquid,
            coalesce(sum(case when a.is_liquid = 0 and v.value_idr > 0 then v.value_idr end), 0) as not_liquid
     from v_account_value_by_month v
     join accounts a on a.id = v.account_id
     where a.archived = 0
     group by v.month
     order by v.month`,
  );
}
