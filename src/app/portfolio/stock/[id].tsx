// One stock (/portfolio/stock/[id]): the last price and its chart, buy / sell / dividend, what is held and what it has
// made, and the history. A record can be deleted from the history; the money it moved goes back.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ListSkeleton } from '@/components/ListSkeleton';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { formatDayMonth, formatShortDate } from '@/core/date';
import { rp, shown } from '@/core/money';
import { priceText } from '@/core/price';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import { deleteStock, deleteTrade, holdingProfit, type TradeKind, type TradeRow } from '@/domain/portfolio';
import { codeOf, Note, PriceChart, profitColor, ProfitText, quantityText, StockTile } from '@/features/portfolio/parts';
import { PricesSheet } from '@/features/portfolio/PricesSheet';
import { usePriceHistory, usePriceUpdate, useStock } from '@/features/portfolio/usePortfolio';
import { useLogoDownload } from '@/features/portfolio/useStockLogos';
import {
  backLabel,
  cancelLabel,
  chartTableToggleLabel,
  portfolioEditPrices,
  portfolioErrorText,
  portfolioInvested,
  portfolioMarketValue,
  portfolioNoPrices,
  portfolioTitle,
  priceSourceName,
  removeConfirmLabel,
  stockAverage,
  stockChartA11y,
  stockChartManual,
  stockChartYahoo,
  stockDelete,
  stockDeleteBody,
  stockDeleteTitle,
  stockDividendDetail,
  stockFootnote,
  stockGone,
  stockHistory,
  stockHoldings,
  stockLastPrice,
  stockMenu,
  stockPerShare,
  stockQuantity,
  stockRealized,
  stockRecordedOn,
  stockRecords,
  stockSoldNote,
  stockTradeAt,
  stockTradeDeleteA11y,
  stockTradeTitle,
  stockUnrealized,
  tradeBuyLabel,
  tradeDeleteBody,
  tradeDeleteTitle,
  tradeDividendLabel,
  tradeSellLabel,
} from '@/i18n';
import { MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

const ICONS: Record<TradeKind, IconName> = { buy: 'buy', sell: 'sell', dividend: 'coin', open: 'archive' };

function Cell({ label, value, note, color }: { label: string; value: string; note?: string; color?: string }) {
  return (
    <View style={styles.cell} accessible accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ''}`}>
      <Text style={styles.cap}>{label}</Text>
      <Text style={[styles.cellValue, color ? { color } : null]}>{value}</Text>
      {note ? <Text style={styles.sub}>{note}</Text> : null}
    </View>
  );
}

function TradeLine({ trade, onPress }: { trade: TradeRow; onPress: () => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  const quantity = shown(quantityText(trade.qty_e4, trade.symbol), hidden);
  const price = shown(priceText(trade.price_e4, trade.currency), hidden);
  const title = stockTradeTitle(trade.kind, quantity);
  const detail = trade.kind === 'dividend' ? stockDividendDetail(price, quantity) : stockTradeAt(price, trade.account_name);
  const amount = trade.kind === 'buy' ? -trade.amount_idr : trade.amount_idr;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={stockTradeDeleteA11y(`${title}, ${formatShortDate(trade.traded_on)}`)} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID={`trade-${trade.id}`}>
      <View style={styles.roundIcon}>
        <Icon name={ICONS[trade.kind]} size={18} color={MonoColors.text} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.sub}>{detail}</Text>
      </View>
      <View style={styles.rowValues}>
        {trade.kind !== 'open' && <Text style={[styles.rowAmount, { color: amount < 0 ? MonoColors.negative : MonoColors.positive }]}>{shown(rp(amount, true), hidden)}</Text>}
        <Text style={styles.sub}>{formatShortDate(trade.traded_on)}</Text>
      </View>
    </Pressable>
  );
}

export default function StockScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const queryClient = useQueryClient();
  const hidden = useHideAmounts(s => s.hidden);
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data } = useStock(id);
  usePriceUpdate(true);
  usePriceHistory(data?.holding?.symbol ?? null);
  useLogoDownload(data?.holding ? [data.holding] : []);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<'stock' | TradeRow | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const holding = data?.holding ?? null;
  const trades = data?.trades ?? [];
  const prices = data?.prices ?? [];
  const profit = holding ? holdingProfit(holding) : null;
  const money = (value: number | null) => (value == null ? '—' : shown(rp(value), hidden));
  const monthly = [...new Map(prices.map(p => [p.on_date.slice(0, 7), p])).values()];

  const trade = (kind: 'buy' | 'sell' | 'dividend') =>
    holding && router.push({ pathname: '/portfolio/trade', params: { kind, position: String(holding.id) } } as never);

  const remove = async () => {
    if (!removing) return;
    const stock = removing === 'stock';
    const last = !stock && trades.length === 1;
    const result = stock ? await deleteStock(db, id) : await deleteTrade(db, removing.id);
    if (!result.ok) return setFailed(result.error);
    setRemoving(null);
    if (stock || last) router.back();
    await invalidateAfterWrite(queryClient);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton label={backLabel()} onPress={() => router.back()} testID="stock-back">
          <Icon name="chevron-left" color={MonoColors.text} />
        </IconButton>
        <Text style={styles.backText}>{portfolioTitle()}</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
        {!data ? (
          <ListSkeleton rows={4} testID="stock-skeleton" />
        ) : !holding ? (
          <Text style={styles.sub}>{stockGone()}</Text>
        ) : (
          <>
            <View style={styles.titleRow}>
              <StockTile symbol={holding.symbol} size={56} />
              <View style={styles.rowText}>
                <Text style={styles.title} accessibilityRole="header">
                  {codeOf(holding.symbol)}
                </Text>
                <Text style={styles.sub}>{holding.name}</Text>
              </View>
              <Pressable onPress={() => { setFailed(null); setRemoving('stock'); }} accessibilityRole="button" accessibilityLabel={`${stockMenu()}: ${stockDelete()}`} style={styles.square} testID="stock-delete">
                <Icon name="trash" color={MonoColors.text} />
              </Pressable>
            </View>

            <View style={styles.card}>
              <View style={styles.priceHead}>
                <View style={styles.rowText}>
                  <Text style={styles.cap}>{stockLastPrice()}</Text>
                  <Text style={styles.price}>{holding.price_e4 != null ? shown(priceText(holding.price_e4, holding.currency), hidden) : portfolioNoPrices()}</Text>
                  {data.quote && <Text style={styles.sub}>{stockRecordedOn(formatShortDate(data.quote.asOf.slice(0, 10)), priceSourceName(data.quote.source))}</Text>}
                </View>
                <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={portfolioEditPrices()} style={styles.chip} testID="stock-edit-price">
                  <Icon name="pencil" size={16} color={MonoColors.text} />
                  <Text style={styles.chipText}>{portfolioEditPrices()}</Text>
                </Pressable>
              </View>
              {prices.length >= 2 && !hidden && (
                <>
                  <PriceChart points={prices} label={stockChartA11y(codeOf(holding.symbol), priceText(prices[0].price_e4, holding.currency), priceText(prices[prices.length - 1].price_e4, holding.currency))} />
                  <Text style={styles.sub}>{prices.some(p => p.source === 'yahoo') ? stockChartYahoo() : stockChartManual()}</Text>
                  <Pressable onPress={() => setShowTable(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: showTable }} style={styles.toggle} testID="price-table-toggle">
                    <Text style={styles.muted}>{chartTableToggleLabel(showTable)}</Text>
                  </Pressable>
                  {showTable &&
                    monthly.map(p => (
                      <View key={p.on_date} style={styles.tableRow}>
                        <Text style={styles.muted}>{formatDayMonth(p.on_date)}</Text>
                        <Text style={styles.tableValue}>{priceText(p.price_e4, holding.currency)}</Text>
                      </View>
                    ))}
                </>
              )}
            </View>

            <View style={styles.actions}>
              <Button label={tradeBuyLabel()} icon="buy" onPress={() => trade('buy')} style={styles.action} testID="stock-buy" />
              <Button label={tradeSellLabel()} icon="sell" variant="secondary" onPress={() => trade('sell')} disabled={holding.qty_e4 === 0} style={styles.action} testID="stock-sell" />
              <Button label={tradeDividendLabel()} icon="coin" variant="secondary" onPress={() => trade('dividend')} style={styles.action} testID="stock-dividend" />
            </View>

            <View>
              <Text style={[styles.cap, styles.sectionHead]}>{stockHoldings()}</Text>
              <View style={[styles.card, styles.grid]} testID="stock-holdings">
                <Cell label={stockQuantity()} value={shown(quantityText(holding.qty_e4, holding.symbol), hidden)} />
                <Cell label={stockAverage()} value={holding.qty_e4 > 0 ? shown(priceText(holding.avg_price_e4, holding.currency), hidden) : '—'} note={stockPerShare()} />
                <Cell label={portfolioInvested()} value={money(holding.cost_idr)} />
                <Cell label={portfolioMarketValue()} value={money(holding.market_idr)} />
                <Cell label={stockUnrealized()} value={profit ? shown(rp(profit.profit, true), hidden) : '—'} color={profit ? profitColor(profit.profit) : undefined} />
                <Cell
                  label={stockRealized()}
                  value={holding.sold_qty_e4 > 0 ? shown(rp(holding.realized_idr, true), hidden) : '—'}
                  note={holding.sold_qty_e4 > 0 ? stockSoldNote(shown(quantityText(holding.sold_qty_e4, holding.symbol), hidden)) : undefined}
                  color={holding.sold_qty_e4 > 0 ? profitColor(holding.realized_idr) : undefined}
                />
              </View>
              {profit?.profitBp != null && (
                <View style={styles.percent}>
                  <ProfitText profit={profit.profit} bp={profit.profitBp} />
                </View>
              )}
            </View>

            <View>
              <View style={styles.sectionRow}>
                <Text style={styles.cap}>{stockHistory()}</Text>
                <Text style={styles.sub}>{stockRecords(trades.length)}</Text>
              </View>
              <View style={[styles.card, styles.flush]}>
                {trades.map(t => (
                  <TradeLine key={t.id} trade={t} onPress={() => { setFailed(null); setRemoving(t); }} />
                ))}
              </View>
            </View>

            <Note>{stockFootnote()}</Note>
          </>
        )}
      </ScrollView>

      <PricesSheet visible={editing} stocks={holding ? [holding] : []} onClose={() => setEditing(false)} />
      <ConfirmDialog
        visible={removing != null}
        icon="trash"
        title={removing === 'stock' ? stockDeleteTitle(codeOf(holding?.symbol ?? '')) : tradeDeleteTitle()}
        message={[{ text: failed ? portfolioErrorText(failed) : removing === 'stock' ? stockDeleteBody() : tradeDeleteBody() }]}
        cancelLabel={cancelLabel()}
        confirmLabel={removeConfirmLabel()}
        onCancel={() => setRemoving(null)}
        onConfirm={() => void remove()}
        testID="stock-delete-dialog"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  backText: { ...MonoText.bodyS, color: MonoColors.textSecond },
  content: { paddingHorizontal: 16, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72 },
  title: { ...MonoText.titleL, color: MonoColors.text },
  square: { width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#2A2A2B', backgroundColor: '#1D1D1E', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: MonoColors.surface, borderRadius: 20, borderWidth: 1, borderColor: '#242425', padding: 16, gap: 6 },
  flush: { padding: 0, gap: 0, overflow: 'hidden' },
  priceHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  price: { ...MonoText.titleL, color: MonoColors.text, fontVariant: ['tabular-nums'] },
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  muted: { ...MonoText.bodyS, color: MonoColors.textSecond },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516' },
  chipText: { ...MonoText.bodyS, color: MonoColors.text },
  toggle: { minHeight: 44, justifyContent: 'center' },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  tableValue: { ...MonoText.figureRow, color: MonoColors.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, minWidth: 96 },
  sectionHead: { paddingHorizontal: 4, paddingBottom: 8 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, paddingBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 0 },
  cell: { width: '50%', paddingRight: 8, gap: 2 },
  cellValue: { ...MonoText.figureS, color: MonoColors.text },
  percent: { paddingHorizontal: 4, paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#272728' },
  pressed: { opacity: 0.75 },
  roundIcon: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, borderColor: '#2A2A2B', backgroundColor: '#1D1D1E', alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { ...MonoText.bodyStrong, color: MonoColors.text },
  rowValues: { alignItems: 'flex-end', flexShrink: 1 },
  rowAmount: { ...MonoText.figureRow },
});
