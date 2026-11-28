// "Record stock" (/portfolio/trade?kind=&portfolio=&position=): buy, sell or dividend, after the owner's board. Shows
// what will move before it is saved: the total out or in, the new average or the profit made, the account's balance
// after. "I already owned these" records a holding without moving money.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { MonoSwitch } from '@/components/MonoSwitch';
import { Segmented } from '@/components/Segmented';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { nowIso, today as todayLocal } from '@/core/clock';
import { formatShortDate } from '@/core/date';
import { pct, rp, shown } from '@/core/money';
import { formatE4, lotSize, parseE4, priceText } from '@/core/price';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { averageAfterBuy, getFxRateE4, getQuote, recordTrade, saveQuotes, shareBp, valueIdr, type TradeKind } from '@/domain/portfolio';
import { codeOf, Note, profitColor, quantityText, StockTile } from '@/features/portfolio/parts';
import { PickStockSheet, type PickedStock } from '@/features/portfolio/PickStockSheet';
import { useCashAccounts, usePortfolio } from '@/features/portfolio/usePortfolio';
import { fetchQuote } from '@/features/portfolio/yahoo';
import { AccountSheet, DateSheet } from '@/features/transactions/form/formSheets';
import {
  cancelLabel,
  closeLabel,
  portfolioDefaultName,
  portfolioErrorText,
  portfolioInvestAccountName,
  tradeAll,
  tradeAvailable,
  tradeBalanceAfter,
  tradeBuyLabel,
  tradeChooseAccount,
  tradeDate,
  tradeDescription,
  tradeDestination,
  tradeDividendInfo,
  tradeDividendLabel,
  tradeDividendLine,
  tradeDividendPerShare,
  tradeFee,
  tradeFeeDescription,
  tradeFillPrice,
  tradeFromAverage,
  tradeHeld,
  tradeLastPrice,
  tradeLess,
  tradeLotUnit,
  tradeMore,
  tradeNewAverage,
  tradeNoRate,
  tradeOnlyHave,
  tradeOwned,
  tradePickStock,
  tradePortfolio,
  tradePricePerShare,
  tradeQuantity,
  tradeRealized,
  tradeRealizedNote,
  tradeRupiahHelp,
  tradeRupiahTotal,
  tradeSaveBuy,
  tradeSaveDividend,
  tradeSaveOwned,
  tradeSaveSell,
  tradeSellHint,
  tradeSellLabel,
  tradeShareUnit,
  tradeSource,
  tradeStock,
  tradeSummaryBuy,
  tradeSummaryFee,
  tradeSummarySell,
  tradeSummaryTax,
  tradeTax,
  tradeTitle,
  tradeTotalIn,
  tradeTotalOut,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

type Kind = Exclude<TradeKind, 'open'>;

// the usual broker fee on the Indonesian exchange, in basis points; only a starting figure the person can change
const FEE_BP = { buy: 15, sell: 25 } as const;

// "9800" -> 9800; "" -> 0; anything else -> null
const rupiah = (text: string): number | null => {
  const t = text.replace(/[.\s]/g, '');
  return t === '' ? 0 : /^\d{1,13}$/.test(t) ? Number(t) : null;
};

function Field({ label, children, error }: { label: string; children: React.ReactNode; error?: string | null }) {
  return (
    <View style={styles.field}>
      <Text style={styles.cap}>{label}</Text>
      {children}
      {error ? (
        <View style={styles.errorLine}>
          <Icon name="alert" size={16} color={MonoColors.negative} />
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Line({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <View style={styles.sum}>
      <Text style={[strong ? styles.sumStrong : styles.sumLabel]}>{label}</Text>
      <Text style={[styles.sumValue, strong && styles.sumStrong, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export default function TradeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const queryClient = useQueryClient();
  const hidden = useHideAmounts(s => s.hidden);
  const today = todayLocal();
  const params = useLocalSearchParams<{ kind?: string; portfolio?: string; position?: string }>();
  const { data } = usePortfolio();
  const { data: accounts = [] } = useCashAccounts();

  const holdings = data?.holdings ?? [];
  const portfolios = data?.portfolios ?? [];
  const fromPosition = holdings.find(h => h.id === Number(params.position)) ?? null;

  const [kind, setKind] = useState<Kind>(params.kind === 'sell' || params.kind === 'dividend' ? params.kind : 'buy');
  const [pickedStock, setPickedStock] = useState<PickedStock | null>(null);
  const [pickedPortfolio, setPickedPortfolio] = useState<number | null>(null);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState<string | null>(null); // null: the last price
  const [fee, setFee] = useState<string | null>(null); // null: the usual fee
  const [total, setTotal] = useState<string | null>(null); // rupiah of a foreign trade; null: from the rate
  const [date, setDate] = useState(today);
  const [pickedAccount, setPickedAccount] = useState<number | null>(null);
  const [owned, setOwned] = useState(false);
  const [picking, setPicking] = useState<'stock' | 'account' | 'date' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const portfolioId = pickedPortfolio ?? fromPosition?.portfolio_id ?? (Number(params.portfolio) || (portfolios[0]?.id ?? null));
  const portfolio = portfolios.find(p => p.id === portfolioId) ?? null;
  const stock: PickedStock | null = pickedStock ?? (fromPosition ? { symbol: fromPosition.symbol, name: fromPosition.name, exchange: fromPosition.exchange, currency: fromPosition.currency } : null);
  const holding = stock ? (holdings.find(h => h.portfolio_id === portfolioId && h.symbol === stock.symbol) ?? null) : null;
  const symbol = stock?.symbol ?? '';
  const currency = stock?.currency ?? 'IDR';
  const foreign = currency !== 'IDR';
  const opening = kind === 'buy' && owned;
  const accountId = pickedAccount ?? accounts.find(a => a.id === portfolio?.cash_account_id)?.id ?? accounts[0]?.id ?? null;
  const account = accounts.find(a => a.id === accountId) ?? null;

  const { data: quote } = useQuery({ queryKey: ['portfolio', 'quote', symbol], queryFn: () => getQuote(db, symbol), enabled: symbol !== '', staleTime: 0 });
  const { data: rate = null } = useQuery({ queryKey: ['portfolio', 'rate', currency], queryFn: () => getFxRateE4(db, currency), enabled: foreign, staleTime: 0 });

  const lot = symbol ? lotSize(symbol) : 1;
  const held = holding?.qty_e4 ?? 0;
  const lastPrice = quote?.price_e4 ?? null;
  const priceInput = price ?? (kind !== 'dividend' && lastPrice != null ? formatE4(lastPrice) : '');
  const priceE4 = parseE4(priceInput);
  const typedUnits = parseE4(quantity);
  const qtyE4 = kind === 'dividend' ? held : typedUnits == null ? 0 : typedUnits * lot;

  const computed = priceE4 && qtyE4 ? valueIdr(qtyE4, priceE4, currency, foreign ? rate : null) : null;
  const gross = foreign && total != null ? rupiah(total) || null : computed;
  const defaultFee = !foreign && gross && kind !== 'dividend' ? Math.floor((gross * FEE_BP[kind] + 5000) / 10000) : 0;
  const feeIdr = opening ? 0 : fee != null ? (rupiah(fee) ?? 0) : defaultFee;
  const moved = gross == null ? null : kind === 'buy' ? gross + feeIdr : gross - feeIdr;
  const balanceAfter = account && moved != null ? (kind === 'buy' ? account.balance - moved : account.balance + moved) : null;
  const oversold = kind === 'sell' && qtyE4 > held;
  const feeBp = gross && feeIdr > 0 && kind !== 'dividend' ? shareBp(feeIdr, gross) : null;
  const money = (value: number, sign = false) => shown(rp(value, sign), hidden);
  const qty = (value: number) => shown(quantityText(value, symbol), hidden);
  const per = (value: number) => shown(priceText(value, currency), hidden);

  const pickStock = async (next: PickedStock) => {
    setPicking(null);
    setPrice(null);
    setTotal(null);
    setError(null);
    setPickedStock(next);
    if (next.currency != null && holdings.some(h => h.symbol === next.symbol)) return;
    setBusy(true);
    const result = await fetchQuote(next.symbol);
    setBusy(false);
    if (result.ok) {
      await saveQuotes(db, [result.value], nowIso());
      setPickedStock({ ...next, currency: result.value.currency });
      await queryClient.invalidateQueries({ queryKey: ['portfolio', 'quote', next.symbol] });
    } else {
      // without a price the currency follows the exchange; a code typed by hand already has one
      setPickedStock({ ...next, currency: next.currency ?? (next.symbol.endsWith('.JK') ? 'IDR' : 'USD') });
      if (next.currency == null) setError(result.error);
    }
  };

  const step = (by: number) => {
    const next = Math.max(0, Math.floor((typedUnits ?? 0) / 10_000) + by);
    setQuantity(next === 0 ? '' : String(next));
    setError(null);
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const code = codeOf(symbol);
    const result = await recordTrade(
      db,
      {
        kind: opening ? 'open' : kind,
        portfolioId: portfolio?.id ?? null,
        stock: stock ? { symbol: stock.symbol, name: stock.name, exchange: stock.exchange, currency } : null,
        qtyE4: kind === 'dividend' ? null : qtyE4 || null,
        priceE4,
        accountId,
        date,
        feeIdr,
        amountIdr: foreign && total != null ? rupiah(total) : null,
        texts: {
          cash: tradeDescription(kind, quantityText(qtyE4, symbol), code),
          fee: tradeFeeDescription(code),
          investAccount: portfolioInvestAccountName,
          defaultPortfolio: portfolioDefaultName(),
        },
      },
      today,
      nowIso(),
    );
    if (!result.ok) {
      setBusy(false);
      return setError(result.error);
    }
    await invalidateAfterWrite(queryClient);
    router.back();
  };

  const saveLabel = opening ? tradeSaveOwned() : kind === 'buy' ? tradeSaveBuy() : kind === 'sell' ? tradeSaveSell() : tradeSaveDividend();
  const holdingText = (value: number) => (kind === 'sell' ? tradeAvailable(qty(value)) : tradeHeld(qty(value)));
  const unit = lot > 1 ? tradeLotUnit() : tradeShareUnit();

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton label={closeLabel()} onPress={() => router.back()} testID="trade-close">
          <Icon name="close" color={MonoColors.text} />
        </IconButton>
        <Text style={styles.title} accessibilityRole="header">
          {tradeTitle()}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Segmented
          options={[
            { value: 'buy', label: tradeBuyLabel() },
            { value: 'sell', label: tradeSellLabel() },
            { value: 'dividend', label: tradeDividendLabel() },
          ]}
          value={kind}
          onChange={v => {
            setKind(v as Kind);
            setPrice(null);
            setFee(null);
            setTotal(null);
            setError(null);
          }}
          testID="trade-kind"
        />

        {portfolios.length > 1 && (
          <Field label={tradePortfolio()}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {portfolios.map(p => (
                <Pressable key={p.id} onPress={() => setPickedPortfolio(p.id)} accessibilityRole="button" accessibilityState={{ selected: p.id === portfolioId }} style={[styles.chip, p.id === portfolioId && styles.chipOn]} testID={`trade-portfolio-${p.id}`}>
                  <Text style={[styles.chipText, p.id === portfolioId && styles.chipTextOn]}>{p.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Field>
        )}

        <Field label={tradeStock()}>
          <Pressable onPress={() => setPicking('stock')} accessibilityRole="button" accessibilityLabel={stock ? `${codeOf(symbol)}, ${stock.name}` : tradePickStock()} style={styles.input} testID="trade-stock">
            {stock ? <StockTile symbol={symbol} size={36} /> : <Icon name="search" size={20} color={MonoColors.textMeta} />}
            <View style={styles.flex}>
              <Text style={stock ? styles.strong : styles.placeholder}>{stock ? codeOf(symbol) : tradePickStock()}</Text>
              {stock && <Text style={styles.sub}>{kind !== 'buy' || held > 0 ? holdingText(held) : stock.name}</Text>}
            </View>
            <Icon name="chevron-down" color={MonoColors.textMeta} />
          </Pressable>
        </Field>

        {kind !== 'dividend' ? (
          <>
            <View style={styles.pair}>
              <View style={styles.half}>
                <Field label={tradeQuantity()} error={oversold ? tradeOnlyHave(qty(held)) : null}>
                  <View style={[styles.input, oversold && styles.inputError]}>
                    <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel={tradeLess()} style={styles.stepper} testID="trade-less">
                      <Icon name="minus" size={18} color={MonoColors.textSecond} />
                    </Pressable>
                    <TextInput value={quantity} onChangeText={t => { setQuantity(t); setError(null); }} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={MonoColors.textDisabled} selectionColor={MonoColors.text} accessibilityLabel={`${tradeQuantity()} (${unit})`} style={[styles.number, styles.centered]} testID="trade-qty" />
                    <Text style={styles.unit}>{unit}</Text>
                    <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel={tradeMore()} style={styles.stepper} testID="trade-more">
                      <Icon name="plus" size={18} color={MonoColors.textSecond} />
                    </Pressable>
                  </View>
                </Field>
              </View>
              <View style={styles.half}>
                <Field label={tradePricePerShare()} error={error === 'price_required' && !priceE4 ? tradeFillPrice() : null}>
                  <View style={styles.input}>
                    <Text style={styles.unit}>{foreign ? currency : 'Rp'}</Text>
                    <TextInput value={priceInput} onChangeText={t => { setPrice(t); setError(null); }} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={MonoColors.textDisabled} selectionColor={MonoColors.text} accessibilityLabel={tradePricePerShare()} style={styles.number} testID="trade-price" />
                  </View>
                </Field>
              </View>
            </View>
            {stock && (
              <Text style={styles.help}>
                {[lot > 1 && qtyE4 > 0 ? `${quantityText(qtyE4, symbol)} = ${formatE4(qtyE4)} ${tradeShareUnit()}` : null, lastPrice != null ? tradeLastPrice(per(lastPrice)) : null].filter(Boolean).join(' · ')}
              </Text>
            )}
            {kind === 'sell' && held > 0 && (
              <View style={styles.chips}>
                {[5, 10].filter(n => n * lot * 10_000 < held).map(n => (
                  <Pressable key={n} onPress={() => setQuantity(String(n))} accessibilityRole="button" style={styles.chip} testID={`trade-quick-${n}`}>
                    <Text style={styles.chipText}>{`${n} ${unit}`}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => setQuantity(formatE4(Math.floor(held / lot)))} accessibilityRole="button" style={styles.chip} testID="trade-quick-all">
                  <Text style={styles.chipText}>{tradeAll(qty(held))}</Text>
                </Pressable>
              </View>
            )}
            {oversold && <Text style={styles.help}>{tradeSellHint()}</Text>}
          </>
        ) : (
          <Field label={tradeDividendPerShare()} error={error === 'price_required' && !priceE4 ? tradeFillPrice() : null}>
            <View style={styles.input}>
              <Text style={styles.unit}>{foreign ? currency : 'Rp'}</Text>
              <TextInput value={priceInput} onChangeText={t => { setPrice(t); setError(null); }} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={MonoColors.textDisabled} selectionColor={MonoColors.text} accessibilityLabel={tradeDividendPerShare()} style={styles.number} testID="trade-price" />
            </View>
          </Field>
        )}

        {kind === 'buy' && (
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>{tradeOwned()}</Text>
            <MonoSwitch value={owned} onValueChange={setOwned} label={tradeOwned()} testID="trade-owned" />
          </View>
        )}

        {foreign && !opening && (
          <Field label={tradeRupiahTotal()}>
            <View style={styles.input}>
              <Text style={styles.unit}>Rp</Text>
              <TextInput value={total ?? (computed != null ? String(computed) : '')} onChangeText={t => { setTotal(t); setError(null); }} keyboardType="number-pad" placeholder="0" placeholderTextColor={MonoColors.textDisabled} selectionColor={MonoColors.text} accessibilityLabel={tradeRupiahTotal()} style={styles.number} testID="trade-rupiah" />
            </View>
            <Text style={styles.help}>{rate == null ? tradeNoRate(currency) : tradeRupiahHelp()}</Text>
          </Field>
        )}

        <View style={styles.pair}>
          {!opening && (
            <View style={styles.half}>
              <Field label={kind === 'dividend' ? tradeTax() : tradeFee()}>
                <View style={styles.input}>
                  <Text style={styles.unit}>Rp</Text>
                  <TextInput value={fee ?? (defaultFee ? String(defaultFee) : '')} onChangeText={t => { setFee(t); setError(null); }} keyboardType="number-pad" placeholder="0" placeholderTextColor={MonoColors.textDisabled} selectionColor={MonoColors.text} accessibilityLabel={kind === 'dividend' ? tradeTax() : tradeFee()} style={styles.number} testID="trade-fee" />
                </View>
              </Field>
            </View>
          )}
          <View style={styles.half}>
            <Field label={tradeDate()}>
              <Pressable onPress={() => setPicking('date')} accessibilityRole="button" accessibilityLabel={`${tradeDate()}: ${formatShortDate(date)}`} style={styles.input} testID="trade-date">
                <Icon name="calendar" size={18} color={MonoColors.textMeta} />
                <Text style={styles.dateText}>{formatShortDate(date)}</Text>
              </Pressable>
            </Field>
          </View>
        </View>

        {!opening && (
          <Field label={kind === 'buy' ? tradeSource() : tradeDestination()}>
            <Pressable onPress={() => setPicking('account')} accessibilityRole="button" accessibilityLabel={`${kind === 'buy' ? tradeSource() : tradeDestination()}: ${account?.name ?? tradeChooseAccount()}`} style={styles.input} testID="trade-account">
              <View style={styles.bank}>
                <Icon name="bank" color={MonoColors.text} />
              </View>
              <View style={styles.flex}>
                <Text style={account ? styles.strong : styles.placeholder}>{account?.name ?? tradeChooseAccount()}</Text>
                <Text style={styles.sub}>{tradeBalanceAfter(balanceAfter == null || oversold ? '—' : money(balanceAfter))}</Text>
              </View>
              <Icon name="chevron-down" color={MonoColors.textMeta} />
            </Pressable>
          </Field>
        )}

        {!opening && gross != null && priceE4 != null && !oversold && (
          <View style={styles.card} testID="trade-summary">
            {kind === 'dividend' ? (
              <>
                <Line label={tradeDividendLine(qty(qtyE4), per(priceE4))} value={money(gross)} />
                {feeIdr > 0 && <Line label={tradeSummaryTax()} value={money(-feeIdr)} />}
              </>
            ) : (
              <>
                <Line label={kind === 'buy' ? tradeSummaryBuy() : tradeSummarySell()} value={money(gross)} />
                <Line label={tradeSummaryFee(feeBp != null ? pct(feeBp) : null)} value={money(kind === 'buy' ? feeIdr : -feeIdr)} />
              </>
            )}
            <View style={styles.rule} />
            <Line
              label={kind === 'buy' ? tradeTotalOut() : tradeTotalIn()}
              value={money(kind === 'buy' ? -(moved as number) : (moved as number), true)}
              strong
              color={kind === 'buy' ? MonoColors.negative : MonoColors.positive}
            />
            {kind === 'buy' && held > 0 && holding && (
              <>
                <Line label={tradeNewAverage()} value={per(averageAfterBuy(held, holding.avg_price_e4, qtyE4, priceE4))} />
                <Text style={styles.sumNote}>{tradeFromAverage(per(holding.avg_price_e4))}</Text>
              </>
            )}
            {kind === 'sell' && holding && (
              <>
                <Line
                  label={tradeRealized()}
                  value={money((priceE4 >= holding.avg_price_e4 ? 1 : -1) * (valueIdr(qtyE4, Math.abs(priceE4 - holding.avg_price_e4), currency, rate) ?? 0), true)}
                  color={profitColor(priceE4 - holding.avg_price_e4)}
                />
                <Text style={styles.sumNote}>{tradeRealizedNote(shown(formatE4(qtyE4), hidden), per(priceE4), per(holding.avg_price_e4), qty(held - qtyE4))}</Text>
              </>
            )}
          </View>
        )}

        {kind === 'dividend' && <Note>{tradeDividendInfo()}</Note>}
        {error && !(error === 'price_required' && !priceE4) && (
          <Text style={styles.error} accessibilityLiveRegion="polite" testID="trade-error">
            {portfolioErrorText(error)}
          </Text>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button label={cancelLabel()} variant="secondary" onPress={() => router.back()} />
        <Button label={saveLabel} onPress={() => void save()} disabled={!stock || oversold || busy} style={styles.save} testID="trade-save" />
      </View>

      <PickStockSheet
        visible={picking === 'stock'}
        holdings={holdings.filter(h => kind === 'buy' || h.portfolio_id === portfolioId)}
        selected={stock?.symbol ?? null}
        onlyHeld={kind !== 'buy'}
        onPick={next => void pickStock(next)}
        onClose={() => setPicking(null)}
      />
      <AccountSheet
        visible={picking === 'account'}
        role="account"
        accounts={accounts}
        selectedId={accountId}
        onSelect={id => {
          setPickedAccount(id);
          setPicking(null);
          setError(null);
        }}
        onClose={() => setPicking(null)}
      />
      <DateSheet
        visible={picking === 'date'}
        selected={date}
        today={today}
        onSelect={d => {
          setDate(d);
          setPicking(null);
          setError(null);
        }}
        onClose={() => setPicking(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56 },
  title: { ...MonoText.titleM, color: MonoColors.text, flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16, gap: 14 },
  field: { gap: 8 },
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputError: { borderWidth: 1.5, borderColor: MonoColors.negative },
  number: { ...MonoText.body, color: MonoColors.text, flex: 1, minWidth: 0, fontVariant: ['tabular-nums'], paddingVertical: 0 },
  centered: { textAlign: 'right' },
  unit: { ...MonoText.bodyS, color: MonoColors.textSecond },
  stepper: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, paddingVertical: 6 },
  strong: { ...MonoText.bodyStrong, color: MonoColors.text },
  placeholder: { ...MonoText.body, color: MonoColors.textDisabled },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  help: { ...MonoText.caption, color: MonoColors.textMeta },
  dateText: { ...MonoText.bodyS, color: MonoColors.text, flexShrink: 1 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexGrow: 1, flexBasis: 150 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516' },
  chipOn: { backgroundColor: MonoColors.text, borderColor: MonoColors.text },
  chipText: { ...MonoText.bodyS, color: MonoColors.text },
  chipTextOn: { color: MonoColors.bg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  switchText: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1 },
  bank: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: '#2A2A2B', backgroundColor: '#1D1D1E', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: MonoColors.surface, borderRadius: 20, borderWidth: 1, borderColor: '#242425', paddingHorizontal: 16, paddingVertical: 12 },
  sum: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  sumLabel: { ...MonoText.bodyS, color: MonoColors.textSecond, flexShrink: 1 },
  sumValue: { ...MonoText.figureRow, color: MonoColors.text },
  sumStrong: { ...MonoText.bodyStrong, color: MonoColors.text },
  sumNote: { ...MonoText.caption, color: MonoColors.textMeta, textAlign: 'right' },
  rule: { height: 1, backgroundColor: MonoColors.border, marginVertical: 6 },
  errorLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  error: { ...MonoText.caption, color: MonoColors.negative, flexShrink: 1 },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: MonoColors.border },
  save: { flex: 1 },
});
