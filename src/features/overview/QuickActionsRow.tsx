// The one row of actions under the pager (the owner's layout): Income, Expense, a larger silver Scan in the middle, Transfer and
// More, each a round action (src/components/RoundAction). The Summary opens from the balance, the fixed expenses from More.
import { View, StyleSheet } from 'react-native';

import { RoundAction } from '@/components/RoundAction';
import { heroActionExpense, heroActionIncome, heroActionScan, heroActionTransfer, quickActionMore } from '@/i18n';

export interface QuickActionsRowProps {
  onIncome: () => void;
  onExpense: () => void;
  onScan: () => void;
  onTransfer: () => void;
  onMore: () => void;
}

export function QuickActionsRow({ onIncome, onExpense, onScan, onTransfer, onMore }: QuickActionsRowProps) {
  return (
    <View style={styles.row} testID="overview-quick-actions">
      <RoundAction icon="arrow-down" label={heroActionIncome()} onPress={onIncome} testID="hero-action-income" />
      <RoundAction icon="arrow-up" label={heroActionExpense()} onPress={onExpense} testID="hero-action-expense" />
      <RoundAction icon="scan" label={heroActionScan()} onPress={onScan} testID="hero-action-scan" main />
      <RoundAction icon="transfer" label={heroActionTransfer()} onPress={onTransfer} testID="hero-action-transfer" />
      <RoundAction icon="dots" label={quickActionMore()} onPress={onMore} testID="quick-action-more" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
});
