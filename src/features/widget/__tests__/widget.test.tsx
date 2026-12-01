// The widgets show the Overview's figures, their links are ones the app understands, and a tap ends on the right screen
// with something underneath.
import { act, render } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';

import { markAppReady, resetAppReady } from '@/core/appReady';
import { openMigratedTestDb } from '@/data/db/openTestDb';
import { getWidgetData } from '@/domain/widget';

import { widgetSnapshot } from '../snapshot';
import { WIDGET_ACTIONS, WidgetRedirect } from '../WidgetRedirect';

const mockRouter = { canGoBack: jest.fn(), replace: jest.fn(), push: jest.fn(), navigate: jest.fn(), dismissAll: jest.fn() };
let mockNeedsWelcome: boolean | undefined;
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => mockRouter }));
jest.mock('@/features/welcome/useNeedsWelcome', () => ({ useNeedsWelcome: () => mockNeedsWelcome }));

beforeEach(() => {
  jest.clearAllMocks();
  resetAppReady();
  mockNeedsWelcome = false;
});

const tap = async (action: string) => {
  await render(<WidgetRedirect action={action} />);
};

test('every link of the native widgets has an action here', () => {
  const kotlin = readFileSync(join(process.cwd(), 'modules/quick-widget/android/src/main/java/expo/modules/monoquickwidget/QuickWidget.kt'), 'utf8');
  const links = [...new Set([...kotlin.matchAll(/open\(context, "(\w+)"\)/g)].map(m => m[1]))];
  expect(links.sort()).toEqual([...WIDGET_ACTIONS].sort());
});

test('with the app open, the screen takes the place of the link', async () => {
  mockRouter.canGoBack.mockReturnValue(true);
  await tap('add');
  expect(mockRouter.replace).toHaveBeenCalledWith('/tx/add');
  await tap('transfer');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/tx/add?type=transfer');
  await tap('budget');
  expect(mockRouter.dismissAll).toHaveBeenCalled();
  expect(mockRouter.navigate).toHaveBeenCalledWith('/budgets');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

test('when the tap opened the app, the Overview goes underneath first', async () => {
  jest.useFakeTimers();
  mockRouter.canGoBack.mockReturnValue(false);
  await tap('scan');
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
  expect(mockRouter.push).not.toHaveBeenCalled();
  await act(async () => {
    markAppReady();
    await jest.advanceTimersByTimeAsync(300);
  });
  expect(mockRouter.push).toHaveBeenCalledWith('/tx/scan');
  jest.useRealTimers();
});

test('before Welcome is done, or for an unknown link, the app just opens', async () => {
  mockRouter.canGoBack.mockReturnValue(true);
  mockNeedsWelcome = true;
  await tap('add');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/');
  mockNeedsWelcome = false;
  await tap('toString');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

test('the figures are the ones of the sample month, formatted and masked', async () => {
  const db = await openMigratedTestDb();
  await db.execAsync(readFileSync(join(process.cwd(), 'tools/sample_data.sql'), 'utf8'));
  const data = await getWidgetData(db, '2026-10-28');
  expect(data).toMatchObject({ netWorth: 8_880_000, income: 7_500_000, expense: 4_257_000, net: 3_243_000, budget: { percent: 85, remaining: 743_000, overBy: 0 } });
  expect(data.bars).toHaveLength(6);
  expect(Math.max(...data.line)).toBeLessThanOrEqual(1000);

  // the change against last month follows the computer's own date in the database view, so it is given here
  const snapshot = JSON.parse(widgetSnapshot({ ...data, changeBp: 5753, vsMonth: '2026-09' }, true));
  expect(snapshot.appHidden).toBe(true);
  expect(snapshot.shown).toMatchObject({ netValue: 'Rp8.880.000', netChange: '+57,53%', income: '+Rp7.500.000', expense: '−Rp4.257.000', net: '+Rp3.243.000', budgetPercent: '85%', budgetAmount: 'Rp743.000' });
  for (const text of Object.values(snapshot.hidden as Record<string, string>)) expect(text).not.toMatch(/Rp\d|\d%/);
  expect(snapshot.words).toMatchObject({ vs: 'vs Sep', budgetBefore: '' });
});
