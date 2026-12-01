// The portfolio screens over a real database, with the price service faked: from the empty state, buy a stock found by
// search, see it on the portfolio, choose how it counts, sell it all from its own screen and delete that record.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openMigratedTestDb } from '@/data/db/openTestDb';
import type { Db } from '@/data/db/types';
import { createAccount } from '@/domain/accounts';
import { listHoldings, listPortfolios } from '@/domain/portfolio';

import { PortfolioCard } from '@/features/portfolio/PortfolioCard';

import PortfolioScreen from '../portfolio/index';
import StockScreen from '../portfolio/stock/[id]';
import TradeScreen from '../portfolio/trade';

let mockDb: Db;
let mockParams: Record<string, string> = {};
jest.mock('@/data/db/DbProvider', () => ({ useDb: () => mockDb }));
const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ back: mockBack, push: mockPush }), useLocalSearchParams: () => mockParams }));
const mockQuote = { symbol: 'BBCA.JK', currency: 'IDR', priceE4: 60_000_000, prevCloseE4: null, asOf: new Date().toISOString() };
jest.mock('@/features/portfolio/yahoo', () => ({
  searchSymbols: jest.fn(async () => ({ ok: true, value: [{ symbol: 'BBCA.JK', name: 'Bank Central Asia', exchange: 'Jakarta' }] })),
  fetchQuote: jest.fn(async () => ({ ok: true, value: mockQuote })),
  fetchQuotes: jest.fn(async () => ({ quotes: [mockQuote], failed: null })),
  fetchCandles: jest.fn(async () => ({ ok: true, value: { prevClose: 55_000_000, candles: [{ at: '2026-10-27', open: 56_000_000, high: 58_500_000, low: 55_500_000, close: 58_000_000 }, { at: '2026-10-28', open: 58_000_000, high: 61_000_000, low: 57_000_000, close: 60_000_000 }] } })),
  fetchHistory: jest.fn(async () => ({ ok: true, value: [{ date: '2026-09-07', priceE4: 55_000_000 }, { date: '2026-10-05', priceE4: 58_000_000 }] })),
}));

const METRICS = { insets: { top: 0, left: 0, right: 0, bottom: 0 }, frame: { x: 0, y: 0, width: 390, height: 844 } };
const wrap = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>{node}</QueryClientProvider>
  </SafeAreaProvider>
);
const press = async (element: Parameters<typeof fireEvent.press>[0]) => {
  await act(async () => {
    await fireEvent.press(element);
  });
};
const balance = async () => (await mockDb.getFirstAsync<{ balance: number }>("select balance from v_account_balance where name = 'BCA'"))!.balance;

test('buy, look, sell and undo', async () => {
  mockDb = await openMigratedTestDb();
  await createAccount(mockDb, { name: 'BCA', type: 'bank', openingBalance: 10_000_000, openingDate: '2026-01-01' }, '2026-01-01T08:00:00+07:00');

  const empty = await render(wrap(<PortfolioScreen />));
  await waitFor(() => expect(empty.getByTestId('portfolio-empty')).toBeTruthy());
  await press(empty.getByTestId('portfolio-first'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/portfolio/trade', params: { kind: 'buy' } });
  await empty.unmount();

  mockParams = { kind: 'buy' };
  const buy = await render(wrap(<TradeScreen />));
  await press(buy.getByTestId('trade-stock'));
  await fireEvent.changeText(buy.getByTestId('stock-search'), 'bbca');
  await press(buy.getByTestId('stock-search-go'));
  await press(buy.getByTestId('pick-BBCA.JK'));
  await waitFor(() => expect(buy.getByTestId('trade-price').props.value).toBe('6.000'));
  await fireEvent.changeText(buy.getByTestId('trade-qty'), '10');
  await fireEvent.changeText(buy.getByTestId('trade-price'), '5.000');
  expect(buy.getByTestId('trade-fee').props.value).toBe('7500'); // 0,15% to start with
  await waitFor(() => expect(buy.getByText('−Rp5.007.500')).toBeTruthy());
  await press(buy.getByTestId('trade-save'));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(await balance()).toBe(10_000_000 - 5_007_500);
  expect((await listHoldings(mockDb))[0]).toMatchObject({ symbol: 'BBCA.JK', qty_e4: 10_000_000, avg_price_e4: 50_000_000, market_idr: 6_000_000 });
  expect(await listPortfolios(mockDb)).toHaveLength(1);
  await buy.unmount();

  // the Overview's way in
  const open = jest.fn();
  const card = await render(wrap(<PortfolioCard onOpen={open} />));
  await waitFor(() => expect(card.getByText('Rp6.000.000')).toBeTruthy());
  expect(card.getByText('+Rp1.000.000')).toBeTruthy();
  expect(card.getByText('+20,00%')).toBeTruthy();
  expect(card.getByText('Rp5.000.000')).toBeTruthy();
  expect(card.queryByTestId('logo-BBCA.JK', { includeHiddenElements: true })).toBeNull();
  await press(card.getByTestId('overview-portfolio-open'));
  expect(open).toHaveBeenCalled();
  await card.unmount();

  mockParams = {};
  const main = await render(wrap(<PortfolioScreen />));
  await waitFor(() => expect(main.getByTestId('portfolio-total')).toBeTruthy());
  expect(main.getAllByText('Rp6.000.000').length).toBeGreaterThan(0);
  expect(main.getAllByText('+Rp1.000.000 · +20,00%').length).toBeGreaterThan(0);
  expect(main.getAllByTestId('logo-BBCA.JK', { includeHiddenElements: true }).length).toBe(1);
  expect(main.getByText('10 lot')).toBeTruthy();
  await press(main.getByText('Tidak dihitung'));
  await waitFor(async () => expect(await mockDb.getFirstAsync('select net_worth from v_net_worth')).toEqual({ net_worth: 4_992_500 }));
  await main.unmount();

  const [held] = await listHoldings(mockDb);
  mockParams = { id: String(held.id) };
  const stock = await render(wrap(<StockScreen />));
  await waitFor(() => expect(stock.getByTestId('stock-holdings')).toBeTruthy());
  await waitFor(() => expect(stock.getByTestId('price-chart')).toBeTruthy());
  await waitFor(() => expect(stock.getByText('+Rp500 (+9,09%)')).toBeTruthy());
  await press(stock.getByTestId('stock-chart-style-candle'));
  await press(stock.getByTestId('price-table-toggle'));
  expect(stock.getByText('Buka 5.600 · Tertinggi 5.850 · Terendah 5.550')).toBeTruthy();
  await press(stock.getByTestId('stock-range-1D'));
  expect(stock.getByText('Beli 10 lot')).toBeTruthy();
  await stock.unmount();

  mockBack.mockClear();
  mockParams = { kind: 'sell', position: String(held.id) };
  const sell = await render(wrap(<TradeScreen />));
  await waitFor(() => expect(sell.getByTestId('trade-quick-all')).toBeTruthy());
  await fireEvent.changeText(sell.getByTestId('trade-qty'), '11');
  expect(sell.getByText('Hanya ada 10 lot')).toBeTruthy();
  await press(sell.getByTestId('trade-quick-all'));
  await waitFor(() => expect(sell.getByTestId('trade-summary')).toBeTruthy());
  await press(sell.getByTestId('trade-save'));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(await balance()).toBe(4_992_500 + 6_000_000 - 15_000);
  await sell.unmount();

  mockParams = { id: String(held.id) };
  const after = await render(wrap(<StockScreen />));
  await waitFor(() => expect(after.getByText('Jual 10 lot')).toBeTruthy());
  const sale = (await mockDb.getFirstAsync<{ id: number }>("select id from stock_trades where kind = 'sell'"))!;
  await press(after.getByTestId(`trade-${sale.id}`));
  await press(after.getByText('Hapus'));
  await waitFor(async () => expect(await balance()).toBe(4_992_500));
});
