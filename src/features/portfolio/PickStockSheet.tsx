// "Choose a stock": what is already held, a search by name or code (Yahoo, only what was typed is sent), and adding a
// code by hand when the search does not have it or there is no connection.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Segmented } from '@/components/Segmented';
import type { HoldingRow } from '@/domain/portfolio';
import {
  pickClear,
  pickHeld,
  pickManualCode,
  pickManualName,
  pickManualSub,
  pickManualTitle,
  pickManualUse,
  pickMarketIdx,
  pickMarketUs,
  pickNoMatch,
  pickSearchGo,
  pickSearching,
  pickSearchPlaceholder,
  pickTitle,
  portfolioErrorText,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

import { logoSearchResults } from './logoDownload';
import { codeOf, InputSheet, quantityText, StockTile } from './parts';
import { useLogoDownload } from './useStockLogos';
import { searchSymbols, type SymbolMatch } from './yahoo';

export interface PickedStock {
  symbol: string;
  name: string;
  exchange: string;
  currency: string | null; // null: not known until its price is asked for
}

function Row({ symbol, name, held, selected, onPress }: { symbol: string; name: string; held: number; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${codeOf(symbol)}, ${name}${held > 0 ? `, ${pickHeld(quantityText(held, symbol))}` : ''}`} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID={`pick-${symbol}`}>
      <StockTile symbol={symbol} size={40} />
      <View style={styles.rowText}>
        <Text style={styles.code}>{codeOf(symbol)}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {name}
        </Text>
      </View>
      {held > 0 && <Text style={styles.sub}>{pickHeld(quantityText(held, symbol))}</Text>}
      {selected && <Icon name="check" size={18} color={MonoColors.accent} />}
    </Pressable>
  );
}

export function PickStockSheet({ visible, holdings, selected, onlyHeld = false, onPick, onClose }: { visible: boolean; holdings: readonly HoldingRow[]; selected: string | null; onlyHeld?: boolean; onPick: (stock: PickedStock) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<SymbolMatch[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [market, setMarket] = useState<'idx' | 'us'>('idx');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setQuery('');
      setMatches(null);
      setError(null);
      setManual(false);
    }
  }

  const held = new Map<string, HoldingRow & { total: number }>();
  for (const h of holdings) {
    const before = held.get(h.symbol)?.total ?? 0;
    held.set(h.symbol, { ...h, total: before + h.qty_e4 });
  }
  const wanted = query.trim().toLowerCase();
  const own = [...held.values()].filter(h => (!onlyHeld || h.total > 0) && (!wanted || h.symbol.toLowerCase().includes(wanted) || h.name.toLowerCase().includes(wanted)));
  const found = (matches ?? []).filter(m => !held.has(m.symbol));
  // the US results get their logos while the list is on screen
  useLogoDownload(logoSearchResults(found));

  const search = async () => {
    if (!query.trim() || busy) return;
    setBusy(true);
    setError(null);
    const result = await searchSymbols(query);
    setBusy(false);
    if (result.ok) setMatches(result.value);
    else setError(result.error);
  };

  const useManual = () => {
    const typed = code.trim().toUpperCase().replace(/\s/g, '').replace(/\.JK$/, '');
    if (!typed) return setError('stock_required');
    onPick({ symbol: market === 'idx' ? `${typed}.JK` : typed, name: name.trim() || typed, exchange: market === 'idx' ? 'Jakarta' : '', currency: market === 'idx' ? 'IDR' : 'USD' });
  };

  return (
    <InputSheet visible={visible} onClose={onClose} testID="pick-stock-sheet">
      <View style={styles.sheet}>
        <Text style={styles.title} accessibilityRole="header">
          {pickTitle()}
        </Text>
        {!onlyHeld && !manual && (
          <View style={styles.search}>
            <Icon name="search" size={18} color={MonoColors.textMeta} />
            <TextInput
              value={query}
              onChangeText={text => {
                setQuery(text);
                setMatches(null);
              }}
              onSubmitEditing={() => void search()}
              returnKeyType="search"
              autoCapitalize="characters"
              placeholder={pickSearchPlaceholder()}
              placeholderTextColor={MonoColors.textDisabled}
              selectionColor={MonoColors.text}
              accessibilityLabel={pickSearchPlaceholder()}
              style={styles.searchInput}
              testID="stock-search"
            />
            {query !== '' && (
              <Pressable onPress={() => { setQuery(''); setMatches(null); }} accessibilityRole="button" accessibilityLabel={pickClear()} style={styles.clear}>
                <Icon name="close" size={16} color={MonoColors.textMeta} />
              </Pressable>
            )}
          </View>
        )}
        {!manual && !onlyHeld && query.trim() !== '' && matches == null && <Button label={busy ? pickSearching() : pickSearchGo()} onPress={() => void search()} disabled={busy} testID="stock-search-go" />}

        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {manual ? (
            <View style={styles.manual}>
              <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" placeholder={pickManualCode()} placeholderTextColor={MonoColors.textDisabled} accessibilityLabel={pickManualCode()} maxLength={12} style={styles.input} testID="manual-code" />
              <TextInput value={name} onChangeText={setName} placeholder={pickManualName()} placeholderTextColor={MonoColors.textDisabled} accessibilityLabel={pickManualName()} maxLength={60} style={styles.input} testID="manual-name" />
              <Segmented options={[{ value: 'idx', label: pickMarketIdx() }, { value: 'us', label: pickMarketUs() }]} value={market} onChange={v => setMarket(v as 'idx' | 'us')} testID="manual-market" />
              <Button label={pickManualUse()} onPress={useManual} testID="manual-use" />
            </View>
          ) : (
            <>
              {own.map(h => (
                <Row key={h.symbol} symbol={h.symbol} name={h.name} held={h.total} selected={h.symbol === selected} onPress={() => onPick({ symbol: h.symbol, name: h.name, exchange: h.exchange, currency: h.currency })} />
              ))}
              {found.map(m => (
                <Row key={m.symbol} symbol={m.symbol} name={`${m.name}${m.exchange ? ` · ${m.exchange}` : ''}`} held={0} selected={m.symbol === selected} onPress={() => onPick({ ...m, currency: null })} />
              ))}
              {matches != null && found.length === 0 && own.length === 0 && <Text style={styles.sub}>{pickNoMatch()}</Text>}
              {!onlyHeld && (
                <Pressable onPress={() => { setManual(true); setCode(query.trim().toUpperCase()); setError(null); }} accessibilityRole="button" accessibilityLabel={pickManualTitle()} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID="pick-manual">
                  <View style={styles.plus}>
                    <Icon name="plus" size={18} color={MonoColors.text} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.code}>{pickManualTitle()}</Text>
                    <Text style={styles.sub}>{pickManualSub()}</Text>
                  </View>
                  <Icon name="chevron-right" size={16} color={MonoColors.textMeta} />
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
        {error && <Text style={styles.error}>{portfolioErrorText(error)}</Text>}
      </View>
    </InputSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 10, maxHeight: 520 },
  title: { ...MonoText.titleM, color: MonoColors.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingLeft: 14 },
  searchInput: { ...MonoText.body, color: MonoColors.text, flex: 1, minHeight: 50 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderTopWidth: 1, borderTopColor: MonoColors.border, paddingVertical: 8 },
  pressed: { opacity: 0.7 },
  rowText: { flex: 1 },
  code: { ...MonoText.bodyStrong, color: MonoColors.text },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  plus: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, borderColor: MonoColors.border, alignItems: 'center', justifyContent: 'center' },
  manual: { gap: 10 },
  input: { ...MonoText.body, color: MonoColors.text, minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: MonoColors.card, paddingHorizontal: 14 },
  error: { ...MonoText.caption, color: MonoColors.negative },
});
