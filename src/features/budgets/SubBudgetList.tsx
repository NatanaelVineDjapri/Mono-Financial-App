// The sub-category budgets inside one category's budget: name, spent against its amount, and the same bar as the
// category (striped red and "Over by" when over). Figures come from v_subcategory_budget_status.
import { StyleSheet, Text, View } from 'react-native';

import { Amount } from '@/components/Amount';
import { rp, shown } from '@/core/money';
import type { SubBudgetRow } from '@/domain/budget';
import { ofLimitLabel } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { BudgetBar } from './BudgetBar';

export function SubBudgetList({ subs, hidden }: { subs: readonly SubBudgetRow[]; hidden: boolean }) {
  return (
    <View style={styles.list}>
      {subs.map(sub => (
        <View key={sub.subcategory_id} style={styles.item} testID={`sub-budget-${sub.subcategory_id}`}>
          <View style={styles.top}>
            <View style={styles.text}>
              <Text style={styles.name}>{sub.subcategory}</Text>
              <Text style={styles.meta}>{ofLimitLabel(shown(rp(sub.limit_amount), hidden))}</Text>
            </View>
            <Amount value={sub.spent} variant="figureRow" />
          </View>
          <BudgetBar
            subject={sub.subcategory}
            figures={{ spent: sub.spent, limit: sub.limit_amount, remaining: sub.remaining, overBy: sub.over_by, usedBp: sub.used_bp }}
            layout="category"
            hidden={hidden}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // a rule down the side says these are inside the row above
  list: { borderLeftWidth: 2, borderLeftColor: MonoColors.border, paddingLeft: 12, gap: 12 },
  item: { gap: 6 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
  text: { flex: 1 },
  name: { ...MonoText.bodyS, color: MonoColors.text },
  meta: { ...MonoText.caption, color: MonoColors.textMeta },
});
