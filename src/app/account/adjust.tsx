// Correct balance (/account/adjust?id=): the person types what the bank or wallet app shows, and the difference is
// recorded as one ordinary transaction in the system category "Penyesuaian saldo", through the same checks and save as
// the manual form (src/domain/cards/adjustment). Nothing writes a balance. It is a transaction, not spending: budgets
// leave it out (migration v20). Nothing is recorded if the balance moved while the screen was open.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmountField } from '@/components/AmountField';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { nowIso } from '@/core/clock';
import { rp, shown } from '@/core/money';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { recordAdjustment, reconcile } from '@/domain/cards';
import { useAccountDetail } from '@/features/accounts/detail/useAccountDetail';
import { adjustActual, adjustActualHelp, adjustChanged, adjustDescription, adjustDifference, adjustNote, adjustNothing, adjustNow, adjustSave, adjustTitle, backLabel } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export default function AdjustBalanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const queryClient = useQueryClient();
  const hidden = useHideAmounts(s => s.hidden);
  const accountId = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: detail, refetch } = useAccountDetail(accountId);
  const [actual, setActual] = useState(0);
  const [typed, setTyped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const balance = detail?.balance ?? 0;
  const result = detail && typed && balance >= 0 ? reconcile(actual, balance) : null;

  const save = async () => {
    if (!result || result.action === 'none' || busy) return;
    setBusy(true);
    setError(null);
    const outcome = await recordAdjustment(db, { accountId, cardBalance: actual, expectedDiff: result.diff, now: nowIso(), source: 'manual', description: adjustDescription() });
    setBusy(false);
    if (outcome.ok) {
      await invalidateAfterWrite(queryClient);
      router.back();
      return;
    }
    if (outcome.reason === 'balance_changed') {
      setError(adjustChanged());
      void refetch();
    } else if (outcome.reason === 'refused') setError(outcome.message);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton label={backLabel()} onPress={() => router.back()} testID="adjust-back">
          <Icon name="chevron-left" color={MonoColors.text} />
        </IconButton>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
          {adjustTitle()}
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        {detail && (
          <>
            <Card style={styles.now}>
              <Text style={styles.caption}>{adjustNow()}</Text>
              <Text style={styles.name}>{detail.name}</Text>
              <Text style={styles.balance} testID="adjust-current">
                {shown(rp(balance), hidden)}
              </Text>
            </Card>
            <AmountField
              label={adjustActual()}
              helperText={adjustActualHelp()}
              value={actual}
              onChangeValue={value => {
                setActual(value);
                setTyped(true);
                setError(null);
              }}
              autoFocus
              testID="adjust-actual"
            />
            {result && (
              <Text style={[styles.diff, { color: result.action === 'income' ? MonoColors.positive : result.action === 'expense' ? MonoColors.negative : MonoColors.textSecond }]} testID="adjust-diff">
                {result.action === 'none' ? adjustNothing() : adjustDifference(result.action, shown(rp(result.amount), hidden))}
              </Text>
            )}
            {error && (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            )}
            <Text style={styles.note}>{adjustNote()}</Text>
            <Button label={adjustSave()} onPress={() => void save()} disabled={!result || result.action === 'none'} loading={busy} testID="adjust-save" />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { paddingHorizontal: 12, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...MonoText.titleM, color: MonoColors.text, flex: 1 },
  content: { padding: 16, gap: 16 },
  now: { gap: 4 },
  caption: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  name: { ...MonoText.bodyS, color: MonoColors.textSecond },
  balance: { ...MonoText.figureM, color: MonoColors.text },
  diff: { ...MonoText.bodyStrong },
  error: { ...MonoText.bodyS, color: MonoColors.negative },
  note: { ...MonoText.caption, color: MonoColors.textMeta },
});
