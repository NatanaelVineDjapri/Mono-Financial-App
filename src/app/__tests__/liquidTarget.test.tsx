// The liquid target, end to end against the real schema: the row on the Overview's liquid card (set one, under it, on it)
// and the screen that sets, changes and removes it.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useHideAmounts } from '@/components/hide-amounts-store';
import { openMigratedTestDb } from '@/data/db/openTestDb';
import type { Db } from '@/data/db/types';
import { getLiquidTarget, liquiditySplit, setLiquidTarget } from '@/domain/liquidity';
import { LiquidityCard } from '@/features/overview/LiquidityCard';

import LiquidTargetScreen from '../liquid-target';

const mockRouter = { back: jest.fn(), push: jest.fn() };
let mockDb: Db;

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
}));
jest.mock('@/data/db/DbProvider', () => ({ useDb: () => mockDb }));

const METRICS = { insets: { top: 0, left: 0, right: 0, bottom: 0 }, frame: { x: 0, y: 0, width: 400, height: 800 } };

async function renderNode(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}

// 7.605.000 liquid and 1.275.000 not: 85,64 % liquid
const SPLIT = liquiditySplit([
  { balance: 7_605_000, isLiquid: true },
  { balance: 1_275_000, isLiquid: false },
]);

beforeEach(async () => {
  jest.clearAllMocks();
  await act(async () => useHideAmounts.getState().setHidden(false));
  mockDb = await openMigratedTestDb();
});

describe('the target on the liquid card', () => {
  const card = (target: number | null) => renderNode(<LiquidityCard split={SPLIT} targetPercent={target} onEditTarget={() => mockRouter.push('/liquid-target')} />);

  test('without a target: one row that opens the screen', async () => {
    await card(null);
    await fireEvent.press(screen.getByTestId('liquid-target-set'));
    expect(mockRouter.push).toHaveBeenCalledWith('/liquid-target');
    expect(screen.queryByTestId('liquid-target-row')).toBeNull();
  });

  test('on the target: said in words, with no number of points', async () => {
    await card(70);
    expect(screen.getByText('Target: minimal 70% likuid')).toBeTruthy();
    expect(screen.getByTestId('liquid-target-verdict').props.children).toBe('Sesuai target');
  });

  test('under the target: by how many points, in the calm tone, never red', async () => {
    await card(90);
    expect(screen.getByTestId('liquid-target-verdict').props.children).toBe('4,36 poin di bawah target');
    expect(JSON.stringify(screen.getByTestId('liquid-target-verdict').props.style)).not.toContain('#FF6B6B');
    await fireEvent.press(screen.getByTestId('liquid-target-row'));
    expect(mockRouter.push).toHaveBeenCalledWith('/liquid-target');
  });

  test('hidden amounts: the figure of how far under is not shown', async () => {
    await act(async () => useHideAmounts.getState().setHidden(true));
    await card(90);
    expect(screen.getByTestId('liquid-target-verdict').props.children).toBe('Di bawah target');
  });
});

describe('the target screen', () => {
  async function open() {
    await renderNode(<LiquidTargetScreen />);
    await waitFor(() => expect(screen.getByTestId('liquid-target-save')).toBeTruthy());
  }

  test('a new target: Save is off while empty, only a whole number from 1 to 100 turns it on, saving stores it', async () => {
    await open();
    expect(screen.queryByTestId('liquid-target-remove')).toBeNull();
    expect(screen.getByTestId('liquid-target-save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('liquid-target-input'), '0');
    expect(screen.getByTestId('liquid-target-save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('liquid-target-input'), '7x0'); // letters are dropped: 70
    expect(screen.getByTestId('liquid-target-input').props.value).toBe('70');
    expect(screen.getByTestId('liquid-target-save').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByTestId('liquid-target-save'));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(await getLiquidTarget(mockDb)).toBe(70);
  });

  test('an existing target is prefilled and can be removed', async () => {
    await setLiquidTarget(mockDb, 65);
    await open();
    expect(screen.getByTestId('liquid-target-input').props.value).toBe('65');
    await fireEvent.press(screen.getByTestId('liquid-target-remove'));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(await getLiquidTarget(mockDb)).toBeNull();
  });

  test('the quick picks fill the field, and the summary says where the accounts stand against what is typed', async () => {
    await mockDb.runAsync("insert into accounts (name, type, opening_balance, opening_date, is_liquid, created_at) values ('Cash', 'cash', 7605000, '2026-01-01', 1, '2026-01-01T00:00:00+07:00')");
    await mockDb.runAsync("insert into accounts (name, type, opening_balance, opening_date, is_liquid, created_at) values ('Jago', 'savings', 1275000, '2026-01-01', 0, '2026-01-01T00:00:00+07:00')");
    await open();
    await waitFor(() => expect(screen.getByTestId('liquid-target-now')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('liquid-target-preset-90'));
    expect(screen.getByTestId('liquid-target-input').props.value).toBe('90');
    expect(screen.getByTestId('liquid-target-preset-90').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('4,36 poin di bawah target')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('liquid-target-preset-80'));
    expect(screen.getByText('Sesuai target')).toBeTruthy();
  });

  test('over 100 is refused with its message once the field is left', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('liquid-target-input'), '150');
    await fireEvent(screen.getByTestId('liquid-target-input'), 'blur');
    expect(screen.getByTestId('liquid-target-invalid')).toBeTruthy();
    expect(screen.getByTestId('liquid-target-save').props.accessibilityState.disabled).toBe(true);
  });
});
