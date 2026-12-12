// "Saved location" on a record that is not saved yet (an AI chat draft, a notification waiting for review), with a way
// to drop it before Simpan, or to add the current position. The position itself is never shown or sent anywhere.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { aiDraftLocationRemove, aiDraftLocationRemoveA11y, locationAdd, locationSaved, txLocationCapturing, txLocationUnavailable } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export type LocationRowState = 'saved' | 'none' | 'capturing' | 'unavailable';

export interface LocationRowProps {
  state: LocationRowState;
  onRemove?: () => void; // 'saved'
  onAdd?: () => void; // 'none' and 'unavailable' (try again)
  testID: string;
}

export function LocationRow({ state, onRemove, onAdd, testID }: LocationRowProps) {
  const label = state === 'saved' ? locationSaved() : state === 'capturing' ? txLocationCapturing() : state === 'unavailable' ? txLocationUnavailable() : null;
  const action =
    state === 'saved' && onRemove
      ? { text: aiDraftLocationRemove(), a11y: aiDraftLocationRemoveA11y(), onPress: onRemove }
      : (state === 'none' || state === 'unavailable') && onAdd
        ? { text: locationAdd(), a11y: locationAdd(), onPress: onAdd }
        : null;
  if (!label && !action) return null;
  return (
    <View style={styles.row} testID={testID}>
      <Icon name="target" size={16} color={MonoColors.textSecond} />
      <Text style={styles.text}>{label ?? ''}</Text>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.a11y} hitSlop={12} style={styles.action} testID={`${testID}-action`}>
          <Text style={styles.actionText}>{action.text}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  text: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  actionText: { ...MonoText.bodyS, color: MonoColors.text },
});
