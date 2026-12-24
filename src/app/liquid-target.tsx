// Set, change or remove the liquid target: the least share of the money (in whole percent) the person wants to keep in the
// accounts she ticked as liquid. Laid out like the savings target (src/app/budget/savings.tsx). Nothing is written before
// Save or Remove.
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount } from '@/components/Amount';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { useDb } from '@/data/db/DbProvider';
import { pct, shownPct } from '@/core/money';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { liquidTargetStatus, liquiditySplit, normalizeLiquidTarget, setLiquidTarget } from '@/domain/liquidity';
import { useAccountsOverview } from '@/features/accounts/useAccountsOverview';
import { useLiquidTarget } from '@/features/overview/useLiquidTarget';
import {
  budgetSaveFailedMessage,
  budgetsErrorMessage,
  cancelLabel,
  closeLabel,
  liquidTargetField,
  liquidLabel,
  liquidTargetBelow,
  liquidTargetBelowPlain,
  liquidTargetHelper,
  liquidTargetInvalid,
  liquidTargetMet,
  liquidTargetNowTitle,
  notLiquidLabel,
  liquidTargetRemove,
  liquidTargetSave,
  liquidTargetTitle,
  retryLabel,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

export default function LiquidTargetScreen() {
  const { data, isLoading, isError, refetch } = useLiquidTarget();

  if (isLoading) return <View style={styles.screen} />;
  if (isError || data === undefined) {
    return (
      <View style={[styles.screen, styles.centerFill]}>
        <Text style={styles.body}>{budgetsErrorMessage()}</Text>
        <Button label={retryLabel()} onPress={() => void refetch()} />
      </View>
    );
  }
  return <LiquidTargetForm current={data} />;
}

const PRESETS = [50, 60, 70, 80, 90] as const;

function NowCard({ value }: { value: number | null }) {
  const hidden = useHideAmounts(s => s.hidden);
  const { data } = useAccountsOverview();
  const split = liquiditySplit(data?.accounts ?? []);
  if (split.total <= 0) return null;
  const status = liquidTargetStatus(split, value);
  const verdict = !status ? null : status.met ? liquidTargetMet() : hidden ? liquidTargetBelowPlain() : liquidTargetBelow(pct(Math.abs(status.gapBp)).replace('%', ''));
  const rows = [
    { label: liquidLabel(), amount: split.liquid, bp: split.liquidBp },
    { label: notLiquidLabel(), amount: split.notLiquid, bp: split.notLiquidBp },
  ];
  return (
    <View style={styles.now} testID="liquid-target-now">
      <Text style={styles.cardLabel}>{liquidTargetNowTitle()}</Text>
      {rows.map(row => (
        <View key={row.label} style={styles.nowRow}>
          <Text style={styles.nowName}>{row.label}</Text>
          <Amount value={row.amount} variant="figureRow" />
          <Text style={styles.nowPct}>{shownPct(pct(row.bp), hidden)}</Text>
        </View>
      ))}
      {verdict && (
        <View style={styles.verdictRow} testID="liquid-target-preview">
          <Icon name={status?.met ? 'check' : 'target'} size={18} color={status?.met ? MonoColors.accent : MonoColors.textSecond} />
          <Text style={styles.verdict}>{verdict}</Text>
        </View>
      )}
    </View>
  );
}

function LiquidTargetForm({ current }: { current: number | null }) {
  const router = useRouter();
  const db = useDb();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(current === null ? '' : String(current));
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);

  const value = text.trim() === '' ? null : normalizeLiquidTarget(Number(text));
  const invalid = text.trim() !== '' && value === null;

  async function write(target: number | null) {
    setFailed(false);
    setSaving(true);
    try {
      await setLiquidTarget(db, target);
      await invalidateAfterWrite(queryClient);
      router.back();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen} testID="liquid-target-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <IconButton label={closeLabel()} onPress={() => router.back()} testID="liquid-target-close">
          <Icon name="close" color={MonoColors.text} />
        </IconButton>
        <Text style={styles.title} accessibilityRole="header">
          {liquidTargetTitle()}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* the field is a card like the amount cards of the other forms */}
        <View>
          <View style={[styles.card, focused && styles.cardFocused, invalid && touched && styles.cardError]}>
            <Text style={styles.cardLabel}>{liquidTargetField()}</Text>
            <View style={styles.amountRow}>
              <TextInput
                value={text}
                onChangeText={next => {
                  setText(next.replace(/[^0-9]/g, '').slice(0, 3));
                  setFailed(false);
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  setTouched(true);
                }}
                keyboardType="number-pad"
                maxLength={3}
                placeholder="70"
                placeholderTextColor={MonoColors.textDisabled}
                selectionColor={MonoColors.text}
                accessibilityLabel={liquidTargetField()}
                style={styles.input}
                testID="liquid-target-input"
              />
              <Text style={styles.suffix}>%</Text>
            </View>
            <View style={styles.presets}>
              {PRESETS.map(p => (
                <Chip key={p} label={`${p}%`} selected={value === p} onPress={() => { setText(String(p)); setFailed(false); }} style={styles.presetChip} testID={`liquid-target-preset-${p}`} />
              ))}
            </View>
          </View>
          <Text style={styles.help}>{liquidTargetHelper()}</Text>
          {invalid && touched && (
            <View style={styles.messageRow} accessibilityLiveRegion="assertive" testID="liquid-target-invalid">
              <Icon name="alert" size={16} color={MonoColors.negative} />
              <Text style={styles.errorText}>{liquidTargetInvalid()}</Text>
            </View>
          )}
        </View>

        {/* where the accounts stand now, and (calm, never red) what the number typed would make of it */}
        <NowCard value={value} />

        {current !== null && (
          <Button label={liquidTargetRemove()} icon="trash" variant="secondary" onPress={() => void write(null)} disabled={saving} testID="liquid-target-remove" />
        )}
        {failed && (
          <View style={styles.messageRow} accessibilityLiveRegion="assertive" testID="liquid-target-error">
            <Icon name="alert" size={16} color={MonoColors.negative} />
            <Text style={styles.errorText}>{budgetSaveFailedMessage()}</Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button label={cancelLabel()} variant="secondary" onPress={() => router.back()} style={styles.cancel} />
        <Button label={liquidTargetSave()} onPress={() => value !== null && void write(value)} disabled={value === null} loading={saving} style={styles.save} testID="liquid-target-save" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  centerFill: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  header: { paddingHorizontal: 8, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...MonoText.titleM, color: MonoColors.text, flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 20 },
  body: { ...MonoText.body, color: MonoColors.textSecond },
  card: { backgroundColor: '#151516', borderColor: '#272728', borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  cardFocused: { borderColor: MonoColors.text },
  cardError: { borderColor: MonoColors.negative },
  cardLabel: { ...MonoText.label, color: MonoColors.textSecond, textTransform: 'uppercase' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, ...MonoText.figureXL, color: MonoColors.text, padding: 0 },
  suffix: { fontFamily: MonoText.figureM.fontFamily, fontSize: 22, lineHeight: 28, color: MonoColors.textSecond },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  presetChip: { borderRadius: 14 },
  now: { borderRadius: 16, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, padding: 16, gap: 12 },
  nowRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nowName: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  nowPct: { ...MonoText.bodyStrong, color: MonoColors.text, width: 76, textAlign: 'right', fontVariant: ['tabular-nums'] },
  verdictRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: MonoColors.border },
  verdict: { ...MonoText.bodyS, color: MonoColors.text, flex: 1 },
  help: { ...MonoText.caption, color: MonoColors.textMeta, marginTop: 10 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  errorText: { ...MonoText.bodyS, color: MonoColors.negative, flexShrink: 1 },
  bottomBar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: MonoColors.border,
    backgroundColor: MonoColors.bg,
  },
  cancel: { flex: 1 },
  save: { flex: 2 },
});
