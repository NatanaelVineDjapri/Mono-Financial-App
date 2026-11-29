// A screen with nothing to show yet (DESIGN.md section 15, the Budgets tab's look): one line icon, why it is empty, and
// at most one action, in the middle of the space left. A scrolling parent needs `flexGrow: 1` on its content for the
// centring to take.
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export interface EmptyStateProps {
  icon: IconName;
  title?: string;
  body: string;
  action?: { label: string; onPress: () => void; icon?: IconName; testID?: string };
  testID?: string;
}

export function EmptyState({ icon, title, body, action, testID }: EmptyStateProps) {
  return (
    <View style={styles.fill} testID={testID}>
      <Icon name={icon} size={26} color={MonoColors.textDisabled} />
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={styles.body}>{body}</Text>
      {action && <Button label={action.label} icon={action.icon ?? 'plus'} onPress={action.onPress} testID={action.testID} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32, paddingVertical: 24 },
  title: { ...MonoText.bodyStrong, color: MonoColors.text, textAlign: 'center' },
  body: { ...MonoText.body, color: MonoColors.textSecond, textAlign: 'center' },
});
