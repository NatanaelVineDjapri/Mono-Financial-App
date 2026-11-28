// Migration 17 -> 18: a fixed expense can carry a sub-category too, so the expense it records on confirming does. Added
// with ALTER TABLE (a NULL default), SET NULL when the sub-category is deleted. The same rule as for a transaction: it
// must belong to the template's category (subcategory_category_mismatch), skipped while a restore runs.
import type { Db } from '../types';

const guard = (name: string, event: string) => `
CREATE TRIGGER ${name} BEFORE ${event} ON recurring
WHEN NEW.subcategory_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM meta WHERE key = 'guards_off' AND value = '1')
BEGIN
  SELECT RAISE(ABORT, 'subcategory_category_mismatch')
  WHERE NOT EXISTS (SELECT 1 FROM subcategories WHERE id = NEW.subcategory_id AND category_id IS NEW.category_id);
END;`;

export async function addRecurringSubcategory(db: Db): Promise<void> {
  await db.execAsync(`
ALTER TABLE recurring ADD COLUMN subcategory_id INTEGER REFERENCES subcategories(id) ON DELETE SET NULL;
${guard('trg_recurring_sub_ins', 'INSERT')}
${guard('trg_recurring_sub_upd', 'UPDATE OF category_id, subcategory_id')}
`);
}
