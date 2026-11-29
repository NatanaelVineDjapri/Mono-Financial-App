// Portfolio (/portfolio, from More), after the owner's "M · Portofolio" board: market value with what each stock is of
// it, when the prices were set, buy / sell / dividend, the stocks, this year's dividends, and how the stocks count in
// net worth. Chips pick one portfolio or all those counted in "All".
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount } from '@/components/Amount';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ListSkeleton } from '@/components/ListSkeleton';
import { Segmented } from '@/components/Segmented';
import { Sheet } from '@/components/Sheet';
import { useHideAmounts } from '@/components/hide-amounts-store';
import { nowIso, today as todayLocal } from '@/core/clock';
import { daysBetween, formatDateTime, formatShortDate } from '@/core/date';
import { pct, rp, shown } from '@/core/money';
import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite } from '@/data/queryKeys';
import {
  allocationOf,
  createPortfolio,
  deletePortfolio,
  holdingProfit,
  renamePortfolio,
  setInTotal,
  setNetWorthMode,
  STALE_PRICE_DAYS,
  totalsOf,
  type HoldingRow,
  type NetWorthMode,
} from '@/domain/portfolio';
import { codeOf, HeroCard, NameSheet, Note, ProfitText, quantityText, StockTile } from '@/features/portfolio/parts';
import { PricesSheet } from '@/features/portfolio/PricesSheet';
import { usePortfolio, usePriceUpdate } from '@/features/portfolio/usePortfolio';
import { useLogoDownload } from '@/features/portfolio/useStockLogos';
import {
  backLabel,
  cancelLabel,
  closeLabel,
  moreScreenTitle,
  portfolioAddRecordA11y,
  portfolioAll,
  portfolioAllocationA11y,
  portfolioCountInAll,
  portfolioDelete,
  portfolioDeleteBody,
  portfolioDeleteTitle,
  portfolioDividendsSummary,
  portfolioDividendsYear,
  portfolioEditPrices,
  portfolioEmptyAction,
  portfolioEmptyBody,
  portfolioEmptyNote,
  portfolioEmptyTitle,
  portfolioErrorText,
  portfolioFootnote,
  portfolioIncomplete,
  portfolioInvested,
  portfolioInvestAccountName,
  portfolioMarketValue,
  portfolioMarketValueEstimate,
  portfolioMenu,
  portfolioModeCost,
  portfolioModeHelp,
  portfolioModeMarket,
  portfolioModeOff,
  portfolioNetWorthLabel,
  portfolioNew,
  portfolioNoPrices,
  portfolioNotCountedInAll,
  portfolioOldTag,
  portfolioOtherSlice,
  portfolioPricesOld,
  portfolioPricesUpdated,
  portfolioRefresh,
  portfolioRefreshing,
  portfolioRename,
  portfolioStaleWarning,
  portfolioStocks,
  portfolioTitle,
  portfolioUnrealizedNote,
  portfolioYourStocks,
  priceSourceName,
  removeConfirmLabel,
  tradeBuyLabel,
  tradeDividendLabel,
  tradeSellLabel,
} from '@/i18n';
import { CHART_CATEGORY_COLORS, MonoColors } from '@/theme/tokens';
import { MonoText } from '@/theme/typography';

const daysOld = (iso: string) => daysBetween(iso.slice(0, 10), todayLocal());

function Chip({ label, selected, onPress, icon, testID }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName; testID?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label} style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]} testID={testID}>
      {icon && <Icon name={icon} size={16} color={selected ? MonoColors.bg : MonoColors.text} />}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function StockRow({ holding, portfolioName, stale, onPress }: { holding: HoldingRow; portfolioName: string | null; stale: boolean; onPress: () => void }) {
  const hidden = useHideAmounts(s => s.hidden);
  const profit = holdingProfit(holding);
  const value = holding.qty_e4 > 0 ? (holding.market_idr ?? holding.cost_idr) : 0;
  const detail = [shown(quantityText(holding.qty_e4, holding.symbol), hidden), portfolioName, stale ? portfolioOldTag() : null].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${codeOf(holding.symbol)}, ${detail}${value != null ? `, ${shown(rp(value), hidden)}` : ''}`} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID={`stock-${holding.symbol}`}>
      <StockTile symbol={holding.symbol} />
      <View style={styles.rowText}>
        <Text style={styles.code}>{codeOf(holding.symbol)}</Text>
        <Text style={styles.sub}>{detail}</Text>
      </View>
      <View style={styles.rowValues}>
        {value != null && <Amount value={value} variant="figureRow" />}
        {profit ? <ProfitText profit={profit.profit} bp={profit.profitBp} /> : holding.qty_e4 === 0 && holding.realized_idr !== 0 ? <ProfitText profit={holding.realized_idr} bp={null} /> : null}
      </View>
    </Pressable>
  );
}

export default function PortfolioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const queryClient = useQueryClient();
  const hidden = useHideAmounts(s => s.hidden);
  const { data } = usePortfolio();
  const { update, updating, error } = usePriceUpdate(true);
  useLogoDownload(data?.holdings ?? []);
  const [scope, setScope] = useState<number | null>(null); // null: all
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showDividends, setShowDividends] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const refresh = () => invalidateAfterWrite(queryClient);

  const portfolios = data?.portfolios ?? [];
  const selected = portfolios.find(p => p.id === scope) ?? null;
  const inScope = new Set((selected ? [selected] : portfolios.filter(p => p.in_total === 1)).map(p => p.id));
  const stocks = (data?.holdings ?? []).filter(h => inScope.has(h.portfolio_id));
  const held = stocks.filter(h => h.qty_e4 > 0);
  const dividends = (data?.dividends ?? []).filter(d => inScope.has(d.portfolio_id));
  const dividendTotal = dividends.reduce((sum, d) => sum + d.amount_idr, 0);
  const totals = totalsOf(held);
  const slices = allocationOf(held);
  const status = data?.status ?? null;
  const age = status ? daysOld(status.at) : null;
  const stale = age != null && age >= STALE_PRICE_DAYS;
  const nameOf = (id: number) => portfolios.find(p => p.id === id)?.name ?? '';

  const trade = (kind: 'buy' | 'sell' | 'dividend') =>
    router.push({ pathname: '/portfolio/trade', params: { kind, ...(selected ? { portfolio: String(selected.id) } : {}) } } as never);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton label={backLabel()} onPress={() => router.back()} testID="portfolio-back">
          <Icon name="chevron-left" color={MonoColors.text} />
        </IconButton>
        <Text style={styles.backText}>{moreScreenTitle()}</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]} testID="portfolio-scroll">
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            {portfolioTitle()}
          </Text>
          {selected && (
            <Pressable onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel={portfolioMenu(selected.name)} style={styles.square} testID="portfolio-menu">
              <Icon name="dots" color={MonoColors.text} />
            </Pressable>
          )}
          <Pressable onPress={() => trade('buy')} accessibilityRole="button" accessibilityLabel={portfolioAddRecordA11y()} style={styles.square} testID="portfolio-add">
            <Icon name="plus" color={MonoColors.text} />
          </Pressable>
        </View>

        {portfolios.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={portfolioAll()} selected={!selected} onPress={() => setScope(null)} testID="scope-all" />
            {portfolios.map(p => (
              <Chip key={p.id} label={p.name} selected={selected?.id === p.id} onPress={() => setScope(p.id)} testID={`scope-${p.id}`} />
            ))}
            <Chip label={portfolioNew()} icon="plus" onPress={() => setNaming('new')} testID="portfolio-new" />
          </ScrollView>
        )}

        {!data ? (
          <ListSkeleton rows={4} testID="portfolio-skeleton" />
        ) : stocks.length === 0 && dividends.length === 0 ? (
          <View style={styles.empty} testID="portfolio-empty">
            <View style={styles.emptyIcon}>
              <Icon name="trend" size={28} color={MonoColors.accent} />
            </View>
            <Text style={styles.emptyTitle}>{portfolioEmptyTitle()}</Text>
            <Text style={styles.emptyBody}>{portfolioEmptyBody()}</Text>
            <Button label={portfolioEmptyAction()} icon="plus" onPress={() => trade('buy')} testID="portfolio-first" />
            <Text style={styles.emptyNote}>{portfolioEmptyNote()}</Text>
          </View>
        ) : (
          <>
            {stale && (
              <Note icon="alert">
                <View style={styles.staleRow}>
                  <Text style={styles.staleText}>{portfolioStaleWarning(age as number)}</Text>
                  <Chip label={portfolioRefresh()} onPress={() => void update()} testID="portfolio-stale-update" />
                </View>
              </Note>
            )}

            <HeroCard testID="portfolio-total">
              <Text style={styles.cap}>{stale ? portfolioMarketValueEstimate() : portfolioMarketValue()}</Text>
              <Amount value={totals.value} variant="displayS" style={styles.value} />
              {totals.profit != null ? (
                <View style={styles.profitLine}>
                  <ProfitText profit={totals.profit} bp={totals.profitBp} size="large" />
                  <Text style={styles.sub}>{portfolioUnrealizedNote()}</Text>
                </View>
              ) : (
                <Text style={styles.sub}>{portfolioNoPrices()}</Text>
              )}
              <View style={styles.between}>
                <Text style={styles.muted}>{portfolioInvested()}</Text>
                <Amount value={totals.cost} variant="figureS" />
              </View>

              {slices.length > 0 && (
                <View accessible accessibilityLabel={portfolioAllocationA11y(slices.map(s => `${s.label ? codeOf(s.label) : portfolioOtherSlice()} ${pct(s.bp)}`).join(', '))}>
                  <View style={styles.bar}>
                    {slices.map((s, i) => (
                      <View key={s.label ?? 'other'} style={[styles.slice, { flex: Math.max(s.bp, 100), backgroundColor: CHART_CATEGORY_COLORS[i] }]} />
                    ))}
                  </View>
                  <View style={styles.legend}>
                    {slices.map((s, i) => (
                      <View key={s.label ?? 'other'} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: CHART_CATEGORY_COLORS[i] }]} />
                        <Text style={styles.legendName}>{s.label ? codeOf(s.label) : portfolioOtherSlice()}</Text>
                        <Text style={styles.legendValue}>{pct(s.bp)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.divider} />
              <View style={styles.status}>
                <View style={[styles.statusDot, { backgroundColor: stale || !status ? MonoColors.textMeta : MonoColors.accent }]} />
                <View style={styles.statusText}>
                  <Text style={styles.statusTitle}>{updating ? portfolioRefreshing() : stale || !status ? portfolioPricesOld() : portfolioPricesUpdated()}</Text>
                  <Text style={styles.sub}>{status ? `${formatDateTime(status.at)} · ${priceSourceName(status.source)}` : portfolioNoPrices()}</Text>
                </View>
                <Chip label={portfolioEditPrices()} icon="pencil" onPress={() => setEditing(true)} testID="portfolio-edit-prices" />
                <Chip label={portfolioRefresh()} icon="refresh" onPress={() => void update()} testID="portfolio-refresh" />
              </View>
              {error && <Text style={styles.warn}>{portfolioErrorText(error)}</Text>}
              {totals.incomplete && <Text style={styles.warn}>{portfolioIncomplete()}</Text>}
            </HeroCard>

            <View style={styles.actions}>
              <Button label={tradeBuyLabel()} icon="buy" onPress={() => trade('buy')} style={styles.action} testID="portfolio-buy" />
              <Button label={tradeSellLabel()} icon="sell" variant="secondary" onPress={() => trade('sell')} style={styles.action} testID="portfolio-sell" />
              <Button label={tradeDividendLabel()} icon="coin" variant="secondary" onPress={() => trade('dividend')} style={styles.action} testID="portfolio-dividend" />
            </View>

            {stocks.length > 0 && (
              <View>
                <View style={styles.sectionHead}>
                  <Text style={styles.cap}>{portfolioYourStocks()}</Text>
                  <Text style={styles.sub}>{portfolioStocks(held.length)}</Text>
                </View>
                <View style={styles.card}>
                  {stocks.map(h => (
                    <StockRow
                      key={h.id}
                      holding={h}
                      portfolioName={!selected && inScope.size > 1 ? nameOf(h.portfolio_id) : null}
                      stale={h.as_of != null && h.qty_e4 > 0 && daysOld(h.as_of) >= STALE_PRICE_DAYS}
                      onPress={() => router.push(`/portfolio/stock/${h.id}` as never)}
                    />
                  ))}
                </View>
              </View>
            )}

            {dividends.length > 0 && (
              <View>
                <View style={styles.sectionHead}>
                  <Text style={styles.cap}>{portfolioDividendsYear(data.year)}</Text>
                </View>
                <View style={styles.card}>
                  <Pressable onPress={() => setShowDividends(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: showDividends }} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID="portfolio-dividends">
                    <View style={styles.roundIcon}>
                      <Icon name="coin" color={MonoColors.text} />
                    </View>
                    <View style={styles.rowText}>
                      <Amount value={dividendTotal} variant="figureRow" />
                      <Text style={styles.sub}>{portfolioDividendsSummary(dividends.length, codeOf(dividends[0].symbol), formatShortDate(dividends[0].traded_on))}</Text>
                    </View>
                    <Icon name={showDividends ? 'chevron-down' : 'chevron-right'} size={16} color={MonoColors.textMeta} />
                  </Pressable>
                  {showDividends &&
                    dividends.map(d => (
                      <View key={d.id} style={styles.row}>
                        <View style={styles.rowText}>
                          <Text style={styles.code}>{codeOf(d.symbol)}</Text>
                          <Text style={styles.sub}>{formatShortDate(d.traded_on)}</Text>
                        </View>
                        <Text style={styles.gain}>{shown(rp(d.amount_idr, true), hidden)}</Text>
                      </View>
                    ))}
                </View>
              </View>
            )}

            <View style={styles.modeBlock}>
              <Text style={styles.cap}>{portfolioNetWorthLabel()}</Text>
              <Segmented
                options={[
                  { value: 'market', label: portfolioModeMarket() },
                  { value: 'cost', label: portfolioModeCost() },
                  { value: 'off', label: portfolioModeOff() },
                ]}
                value={data.mode}
                onChange={value => void setNetWorthMode(db, value as NetWorthMode).then(refresh)}
                testID="portfolio-mode"
              />
              {data.mode === 'off' && <Text style={styles.sub}>{portfolioModeHelp()}</Text>}
            </View>

            <Note>{portfolioFootnote()}</Note>
          </>
        )}
      </ScrollView>

      <PricesSheet visible={editing} stocks={held} onClose={() => setEditing(false)} />

      <NameSheet
        visible={naming != null}
        title={naming === 'rename' ? portfolioRename() : portfolioNew()}
        initialName={naming === 'rename' ? (selected?.name ?? '') : ''}
        onSave={async name => {
          if (naming === 'rename' && selected) {
            const result = await renamePortfolio(db, selected.id, name, portfolioInvestAccountName);
            if (!result.ok) return result.error;
          } else {
            const result = await createPortfolio(db, name, null, nowIso());
            if (!result.ok) return result.error;
            setScope(result.value);
          }
          await refresh();
          return null;
        }}
        onClose={() => setNaming(null)}
      />

      <Sheet visible={menu} onClose={() => setMenu(false)} closeLabel={closeLabel()} testID="portfolio-menu-sheet">
        {selected && (
          <View style={styles.menu}>
            <Text style={styles.menuTitle} accessibilityRole="header">
              {selected.name}
            </Text>
            <Button label={portfolioRename()} icon="pencil" variant="secondary" onPress={() => { setMenu(false); setNaming('rename'); }} testID="portfolio-rename" />
            <Button
              label={selected.in_total === 1 ? portfolioCountInAll() : portfolioNotCountedInAll()}
              icon={selected.in_total === 1 ? 'check' : 'close'}
              variant="secondary"
              onPress={() => void setInTotal(db, selected.id, selected.in_total !== 1).then(refresh)}
              testID="portfolio-in-total"
            />
            <Button label={portfolioDelete()} icon="trash" variant="secondary" onPress={() => { setMenu(false); setFailed(null); setDeleting(true); }} testID="portfolio-delete" />
          </View>
        )}
      </Sheet>

      <ConfirmDialog
        visible={deleting}
        icon="trash"
        title={portfolioDeleteTitle(selected?.name ?? '')}
        message={[{ text: failed ? portfolioErrorText(failed) : portfolioDeleteBody() }]}
        cancelLabel={cancelLabel()}
        confirmLabel={removeConfirmLabel()}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          if (!selected) return;
          void deletePortfolio(db, selected.id).then(async result => {
            if (!result.ok) return setFailed(result.error);
            setDeleting(false);
            setScope(null);
            await refresh();
          });
        }}
        testID="portfolio-delete-dialog"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MonoColors.bg },
  header: { paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  backText: { ...MonoText.bodyS, color: MonoColors.textSecond },
  content: { paddingHorizontal: 16, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  title: { ...MonoText.titleL, color: MonoColors.text, flex: 1 },
  square: { width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#2A2A2B', backgroundColor: '#1D1D1E', alignItems: 'center', justifyContent: 'center' },
  chips: { gap: 8 },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516' },
  chipOn: { backgroundColor: MonoColors.text, borderColor: MonoColors.text },
  chipText: { ...MonoText.bodyS, color: MonoColors.text },
  chipTextOn: { color: MonoColors.bg },
  pressed: { opacity: 0.75 },
  cap: { ...MonoText.label, color: MonoColors.textMeta, textTransform: 'uppercase' },
  value: { marginTop: 4 },
  profitLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  between: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 14 },
  muted: { ...MonoText.bodyS, color: MonoColors.textSecond },
  sub: { ...MonoText.caption, color: MonoColors.textMeta },
  warn: { ...MonoText.caption, color: MonoColors.textSecond, marginTop: 8 },
  bar: { flexDirection: 'row', gap: 2, height: 8, marginTop: 16 },
  slice: { borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 2 },
  legendName: { ...MonoText.caption, color: MonoColors.textSecond },
  legendValue: { ...MonoText.caption, color: MonoColors.text },
  divider: { height: 1, backgroundColor: MonoColors.border, marginTop: 18, marginBottom: 14 },
  status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { flexGrow: 1, flexShrink: 1, minWidth: 120 },
  statusTitle: { ...MonoText.bodyS, color: MonoColors.text },
  staleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  staleText: { ...MonoText.bodyS, color: MonoColors.textSecond, flex: 1, minWidth: 160 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, minWidth: 96 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, paddingBottom: 8 },
  card: { backgroundColor: MonoColors.surface, borderRadius: 20, borderWidth: 1, borderColor: '#242425', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#272728' },
  rowText: { flex: 1 },
  rowValues: { alignItems: 'flex-end', gap: 2, flexShrink: 1 },
  code: { ...MonoText.bodyStrong, color: MonoColors.text },
  gain: { ...MonoText.figureRow, color: MonoColors.positive },
  roundIcon: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: '#2A2A2B', backgroundColor: '#1D1D1E', alignItems: 'center', justifyContent: 'center' },
  modeBlock: { gap: 8 },
  empty: { alignItems: 'center', paddingHorizontal: 16, paddingVertical: 48, gap: 10 },
  emptyIcon: { width: 96, height: 96, borderRadius: 32, borderWidth: 1, borderColor: MonoColors.border, backgroundColor: '#151516', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { ...MonoText.titleM, color: MonoColors.text, textAlign: 'center' },
  emptyBody: { ...MonoText.body, color: MonoColors.textSecond, textAlign: 'center', marginBottom: 14 },
  emptyNote: { ...MonoText.caption, color: MonoColors.textMeta, textAlign: 'center', marginTop: 4 },
  menu: { gap: 10 },
  menuTitle: { ...MonoText.titleM, color: MonoColors.text },
});
