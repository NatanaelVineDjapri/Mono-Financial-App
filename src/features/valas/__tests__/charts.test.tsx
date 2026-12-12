// The Valas charts over a real database: the account's value line with its split (money added, rates moving), a pocket
// row that opens the currency's own screen, and that screen's chart views and facts.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useHideAmounts } from '@/components/hide-amounts-store';
import { openMigratedTestDb } from '@/data/db/openTestDb';
import type { Db } from '@/data/db/types';
import { insertFxRate } from '@/data/repo/fx';
import { createAccount, createValasAccount } from '@/domain/accounts';
import { addTransfer } from '@/domain/transactions';

import { PocketDetailScreen } from '../PocketDetailScreen';
import { ValasDetailScreen } from '../ValasDetailScreen';

let mockDb: Db;
jest.mock('@/data/db/DbProvider', () => ({ useDb: () => mockDb }));
const mockPush = jest.fn();
// Yahoo's daily rates: none in the first test (offline), a month of them in the second
const mockFx = jest.fn(async (_code: string, _range: string) => ({ ok: false as const, error: 'offline' as const }) as unknown);
jest.mock('@/features/portfolio/yahoo', () => ({ fetchFxHistory: (code: string, range: string) => mockFx(code, range) }));
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ back: jest.fn(), push: mockPush }) }));

const METRICS = { insets: { top: 0, left: 0, right: 0, bottom: 0 }, frame: { x: 0, y: 0, width: 390, height: 844 } };
const NOW = '2026-06-01T10:00:00+07:00';

async function seed(): Promise<number> {
  mockDb = await openMigratedTestDb();
  const bca = await createAccount(mockDb, { name: 'BCA', type: 'bank', openingBalance: 5_000_000, openingDate: '2026-01-01' }, NOW);
  const valas = await createValasAccount(mockDb, { name: 'Valas', openingDate: '2026-01-01', pockets: [{ currency: 'USD', openingBalance: 25_000 }] }, NOW);
  await insertFxRate(mockDb, 'USD', 160_000_000, '2026-01-02T09:00:00+07:00', 'api');
  await insertFxRate(mockDb, 'USD', 162_500_000, '2026-05-30T09:00:00+07:00', 'manual');
  await addTransfer(mockDb, { accountId: bca, currency: 'IDR', toAccountId: valas, toCurrency: 'USD', amount: 1_625_000, amountTo: 10_000, occurredOn: '2026-05-20' }, NOW);
  return valas;
}

function wrap(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </SafeAreaProvider>
  );
}

beforeEach(async () => {
  mockPush.mockClear();
  mockFx.mockClear();
  await act(async () => useHideAmounts.getState().setHidden(false));
});

test('the Valas detail draws its value line, splits the change, and a pocket opens its own screen', async () => {
  const valas = await seed();
  const view = await render(wrap(<ValasDetailScreen accountId={valas} />));
  await waitFor(() => expect(view.getByTestId('valas-chart-block')).toBeTruthy());
  await fireEvent.press(view.getByTestId('valas-range-All'));
  await waitFor(() => expect(view.getByTestId('valas-chart')).toBeTruthy());
  expect(view.getByTestId('valas-from-flows')).toBeTruthy();
  expect(view.getByTestId('valas-from-rates')).toBeTruthy();
  expect(mockFx).toHaveBeenCalledWith('USD', 'All');

  await fireEvent.press(view.getByTestId('valas-pocket-USD'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/valas/[code]', params: { code: 'USD', account: String(valas) } });
});

test('a currency screen shows its amount, its rate and value lines, and its facts', async () => {
  const valas = await seed();
  mockFx.mockImplementation(async () => ({ ok: true, value: [{ date: '2026-05-25', rateE4: 158_000_000 }, { date: '2026-05-28', rateE4: 170_000_000 }] }));
  const view = await render(wrap(<PocketDetailScreen accountId={valas} currency="USD" />));
  await waitFor(() => expect(view.getByTestId('pocket-facts')).toBeTruthy());
  expect(view.getByTestId('pocket-balance').props.children).toBe('US$350,00');
  expect(view.getByTestId('pocket-fact-bought')).toBeTruthy();
  expect(view.getByTestId('pocket-fact-convert')).toBeTruthy();
  expect(view.getByText('Kurs tersimpan')).toBeTruthy();
  // the market's high shows in the facts once Yahoo's days are in
  await waitFor(() => expect(view.getByTestId('pocket-fact-high').props.accessibilityLabel).toContain('Rp17.000'));

  await fireEvent.press(view.getByTestId('pocket-range-All'));
  await waitFor(() => expect(view.getByTestId('pocket-chart')).toBeTruthy());
  await fireEvent.press(view.getByTestId('pocket-view-value'));
  expect(view.getByTestId('pocket-view-value').props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(view.getByTestId('pocket-chart-table-toggle'));
  expect(view.getAllByText(/^Rp/).length).toBeGreaterThan(0);
});

test('the pencil on the Valas detail opens the Valas form', async () => {
  const valas = await seed();
  const view = await render(wrap(<ValasDetailScreen accountId={valas} />));
  await waitFor(() => expect(view.getByTestId('valas-edit')).toBeTruthy());
  await fireEvent.press(view.getByTestId('valas-edit'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/account/edit', params: { id: String(valas) } });
});
