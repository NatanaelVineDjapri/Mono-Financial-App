// Migration 16 -> 17: a sub-category can have a budget (asked for by the owner), INSIDE its category's budget of that
// month: Food & drink 1.800.000, of which Coffee 300.000. It hangs on the category budget row, so it takes that row's
// month and "repeat", goes when the budget goes, and adds nothing to the monthly limit (the category already counts).
//
//   subcategory_budgets          one amount per category budget and sub-category
//   over_category_budget         the sub-category amounts of a budget may not add up past it (writing either side)
//   subcategory_category_mismatch  the sub-category must belong to the budget's category
//   v_subcategory_spend          expenses per period and sub-category, like v_category_spend
//   v_subcategory_budget_status  each sub-category budget with what was spent, like v_budget_status
//
// Guards are skipped while a restore runs (meta.guards_off = '1'); v_integrity_issues then checks the same.
import type { Db } from '../types';

const OFF = "NOT EXISTS (SELECT 1 FROM meta WHERE key = 'guards_off' AND value = '1')";

const OVER = (budget: string) => `
  SELECT RAISE(ABORT, 'over_category_budget')
  WHERE (SELECT COALESCE(SUM(limit_amount), 0) FROM subcategory_budgets WHERE budget_id = ${budget})
        > (SELECT limit_amount FROM budgets WHERE id = ${budget});`;

const SAME_CATEGORY = `
  SELECT RAISE(ABORT, 'subcategory_category_mismatch')
  WHERE NOT EXISTS (SELECT 1 FROM subcategories s JOIN budgets b ON b.category_id = s.category_id
                    WHERE s.id = NEW.subcategory_id AND b.id = NEW.budget_id);`;

export async function addSubcategoryBudgets(db: Db): Promise<void> {
  await db.execAsync(`
CREATE TABLE subcategory_budgets (
  id             INTEGER PRIMARY KEY,
  budget_id      INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  subcategory_id INTEGER NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
  limit_amount   INTEGER NOT NULL CHECK (limit_amount > 0),
  UNIQUE (budget_id, subcategory_id)
);

CREATE TRIGGER trg_subbudget_ins AFTER INSERT ON subcategory_budgets
WHEN ${OFF}
BEGIN${SAME_CATEGORY}${OVER('NEW.budget_id')}
END;

CREATE TRIGGER trg_subbudget_upd AFTER UPDATE ON subcategory_budgets
WHEN ${OFF}
BEGIN${SAME_CATEGORY}${OVER('NEW.budget_id')}
END;

CREATE TRIGGER trg_budget_subs_upd AFTER UPDATE OF limit_amount ON budgets
WHEN ${OFF}
BEGIN${OVER('NEW.id')}
END;

CREATE VIEW v_subcategory_spend AS
SELECT period, subcategory_id, SUM(amount_idr) AS spent
FROM v_tx
WHERE kind = 'expense' AND subcategory_id IS NOT NULL
GROUP BY period, subcategory_id;

CREATE VIEW v_subcategory_budget_status AS
SELECT b.month, b.category_id, sb.budget_id, sb.subcategory_id, s.name AS subcategory, sb.limit_amount,
       COALESCE(p.spent, 0)                  AS spent,
       sb.limit_amount - COALESCE(p.spent, 0) AS remaining,
       (COALESCE(p.spent, 0) * 20000 + sb.limit_amount) / (2 * sb.limit_amount) AS used_bp,
       s.sort_order, s.archived
FROM subcategory_budgets sb
JOIN budgets b ON b.id = sb.budget_id
JOIN subcategories s ON s.id = sb.subcategory_id
LEFT JOIN v_subcategory_spend p ON p.period = b.month AND p.subcategory_id = sb.subcategory_id;
`);

  // the audit a restore ends with learns the new rule: the view keeps its body, with one branch more
  const row = await db.getFirstAsync<{ sql: string }>("select sql from sqlite_master where type = 'view' and name = 'v_integrity_issues'");
  const body = row!.sql.trim().replace(/;$/, '');
  await db.execAsync(`
DROP VIEW v_integrity_issues;
${body}
UNION ALL
SELECT 'over_category_budget', CAST(b.id AS TEXT) FROM budgets b JOIN subcategory_budgets sb ON sb.budget_id = b.id
  GROUP BY b.id HAVING SUM(sb.limit_amount) > b.limit_amount;
`);
}
