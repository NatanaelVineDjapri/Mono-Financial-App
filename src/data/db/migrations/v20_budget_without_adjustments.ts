// Migration 19 -> 20: a balance correction (the system category "Penyesuaian saldo", from an e-money card scan or the
// account's "Correct balance") is a transaction but not spending: the monthly limit's total no longer counts it (the
// owner asked). The name is its own literal here, as in v12: a migration never changes after it has shipped.
import type { Db } from '../types';

const ADJUSTMENT = 'Penyesuaian saldo';

export async function excludeAdjustmentsFromBudget(db: Db): Promise<void> {
  await db.execAsync(`
DROP VIEW IF EXISTS v_month_budget;
CREATE VIEW v_month_budget AS
WITH spent AS (
  SELECT t.period AS month, SUM(t.amount_idr) AS total
  FROM v_tx t
  LEFT JOIN categories c ON c.id = t.category_id
  WHERE t.kind = 'expense' AND COALESCE(c.name, '') <> '${ADJUSTMENT}'
  GROUP BY t.period
)
SELECT m.month, m.amount AS monthly_limit,
       COALESCE((SELECT SUM(spent) FROM v_budget_status WHERE month = m.month), 0) AS category_spent,
       COALESCE((SELECT SUM(limit_amount) FROM budgets WHERE month = m.month), 0)  AS allocated,
       COALESCE(s.total, 0)                                                        AS total_spent,
       m.amount - COALESCE(s.total, 0)                                             AS remaining
FROM monthly_limits m
LEFT JOIN spent s ON s.month = m.month;
`);
}
