// "Update prices": type the closing price of each stock for a day. No connection needed; only the rows that were filled
// in are saved.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { nowIso, today as todayLocal } from '@/core/clock';
import { formatShortDate } from '@/core/date';
import { parseE4, priceText } from '@/core/price';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { saveManualPrice } from '@/domain/portfolio';
import { DateSheet } from '@/features/transactions/form/formSheets';
import { cancelLabel, portfolioErrorText, portfolioNoPrices, pricesA11y, pricesDate, pricesPrevious, pricesSave, pricesSub, pricesTitle } from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { codeOf, InputSheet, StockTile } from './parts';

export interface PricedStock {
  symbol: string;
  currency: string;
  price_e4: number | null;
}

export function PricesSheet({ visible, stocks, onClose }: { visible: boolean; stocks: readonly PricedStock[]; onClose: () => void }) {
  const db = useDb();
  const queryClient = useQueryClient();
  const today = todayLocal();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setTyped({});
      setDate(today);
      setError(null);
    }
  }

  const unique = [...new Map(stocks.map(s => [s.symbol, s])).values()];

  const save = async () => {
    const entries = unique.filter(s => (typed[s.symbol] ?? '').trim() !== '').map(s => ({ stock: s, priceE4: parseE4(typed[s.symbol]) }));
    if (entries.length === 0 || entries.some(e => e.priceE4 == null)) return setError('price_required');
    for (const e of entries) await saveManualPrice(db, e.stock, e.priceE4 as number, date, nowIso());
    await invalidateAfterWrite(queryClient);
    onClose();
  };

  return (
    <>
      <InputSheet visible={visible && !picking} onClose={onClose} testID="prices-sheet">
        <View style={styles.sheet}>
          <Text style={styles.title} accessibilityRole="header">
            {pricesTitle()}
          </Text>
          <Text style={styles.sub}>{pricesSub()}</Text>
          <Pressable onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel={pricesDate(formatShortDate(date))} style={styles.date} testID="prices-date">
            <Icon name="calendar" size={18} color={MonoColors.textMeta} />
            <Text style={styles.dateText}>{pricesDate(formatShortDate(date))}</Text>
            <Icon name="chevron-down" size={18} color={MonoColors.textMeta} />
          </Pressable>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {unique.map(s => (
              <View key={s.symbol} style={styles.row}>
                <StockTile symbol={s.symbol} size={40} />
                <View style={styles.rowText}>
                  <Text style={styles.code}>{codeOf(s.symbol)}</Text>
                  <Text style={styles.sub}>{s.price_e4 != null ? pricesPrevious(priceText(s.price_e4, s.currency)) : portfolioNoPrices()}</Text>
                </View>
                <View style={styles.priceBox}>
                  <Text style={styles.unit}>{s.currency === 'IDR' ? 'Rp' : s.currency}</Text>
                  <TextInput
                    value={typed[s.symbol] ?? ''}
                    onChangeText={text => {
                      setTyped(all => ({ ...all, [s.symbol]: text }));
                      setError(null);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={MonoColors.textDisabled}
                    selectionColor={MonoColors.text}
                    accessibilityLabel={pricesA11y(codeOf(s.symbol))}
                    style={styles.priceInput}
                    testID={`price-${s.symbol}`}
                  />
                </View>
              </View>
            ))}
          </ScrollView>
          {error && <Text style={styles.error}>{portfolioErrorText(error)}</Text>}
          <View style={styles.actions}>
            <Button label={cancelLabel()} variant="secondary" onPress={onClose} />
            <Button label={pricesSave()} onPress={() => void save()} style={styles.save} testID="prices-save" />
          </View>
        </View>
      </InputSheet>
      <DateSheet
        visible={visible && picking}
        selected={date}
        today={today}
        onSelect={d => {
          setDate(d);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 10, maxHeight: 560 },
  title: { ...MonoText.titleM, color: MonoColors.text },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  date: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingHorizontal: 14 },
  dateText: { ...MonoText.bodyS, color: MonoColors.text, flex: 1 },
  list: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderTopWidth: 1, borderTopColor: MonoColors.border, paddingVertical: 8 },
  rowText: { flex: 1 },
  code: { ...MonoText.bodyStrong, color: MonoColors.text },
  priceBox: { width: 140, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingHorizontal: 12 },
  unit: { ...MonoText.bodyS, color: MonoColors.textSecond },
  priceInput: { ...MonoText.body, color: MonoColors.text, flex: 1, textAlign: 'right', paddingVertical: 0 },
  error: { ...MonoText.caption, color: MonoColors.negative },
  actions: { flexDirection: 'row', gap: 8 },
  save: { flex: 1 },
});
