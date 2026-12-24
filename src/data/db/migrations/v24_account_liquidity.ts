// Migration 23 -> 24: which accounts are liquid (the owner's request). The person ticks it on each account; the app only
// keeps that tick (accounts.is_liquid, 1 by default, so every account that exists today counts as liquid until it is
// changed). Everything else (the split on the Overview, the month by month history) is read from views, never stored.
//
//   v_account_value_by_month   what each account was worth in rupiah at the end of each month, valued exactly like
//                              v_net_worth_by_month (the newest rate on or before that month end, or the oldest rate
//                              when none is that old; a pocket without any rate counts 0 there, as in the net worth line).
import type { Db } from '../types';

export async function addAccountLiquidity(db: Db): Promise<void> {
  await db.execAsync(`
ALTER TABLE accounts ADD COLUMN is_liquid INTEGER NOT NULL DEFAULT 1 CHECK (is_liquid IN (0,1));

CREATE VIEW v_account_value_by_month AS
WITH RECURSIVE months(ms) AS (
  SELECT date(MIN(opening_date), 'start of month') FROM v_pocket
  UNION ALL
  SELECT date(ms, '+1 month') FROM months
  WHERE ms < date('now', 'localtime', 'start of month')
),
pm AS (SELECT strftime('%Y-%m', ms) AS month, date(ms, '+1 month', '-1 day') AS me FROM months WHERE ms IS NOT NULL),
bal AS (
  SELECT pm.month, pm.me, p.account_id, p.currency, c.minor_factor,
         CASE WHEN p.opening_date <= pm.me THEN p.opening_balance ELSE 0 END
         + COALESCE((SELECT SUM(CASE kind WHEN 'income' THEN amount ELSE -amount END) FROM transactions t
                     WHERE t.account_id = p.account_id AND t.currency = p.currency AND t.occurred_on <= pm.me), 0)
         + COALESCE((SELECT SUM(amount_to) FROM transactions t
                     WHERE t.to_account_id = p.account_id AND t.to_currency = p.currency AND t.occurred_on <= pm.me), 0) AS balance
  FROM pm CROSS JOIN v_pocket p JOIN currencies c ON c.code = p.currency
),
priced AS (
  SELECT bal.*,
         COALESCE((SELECT f.rate_e4 FROM fx_rates f WHERE f.currency = bal.currency AND substr(f.fetched_at, 1, 10) <= bal.me
                   ORDER BY f.fetched_at DESC, f.id DESC LIMIT 1),
                  (SELECT f.rate_e4 FROM fx_rates f WHERE f.currency = bal.currency ORDER BY f.fetched_at, f.id LIMIT 1)) AS rate_e4
  FROM bal
)
SELECT month, account_id,
       COALESCE(SUM(CASE WHEN currency = 'IDR' THEN balance
                         WHEN rate_e4 IS NULL  THEN 0
                         ELSE (2 * balance * rate_e4 + CASE WHEN balance >= 0 THEN 1 ELSE -1 END * minor_factor * 10000)
                              / (2 * minor_factor * 10000) END), 0) AS value_idr
FROM priced GROUP BY month, account_id;
`);
}
