// The widget's links are the ones the app understands, and a tap ends on the right screen with something underneath.
import { act, render } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';

import { markAppReady, resetAppReady } from '@/core/appReady';

import { WIDGET_ACTIONS, WidgetRedirect } from '../WidgetRedirect';

const mockRouter = { canGoBack: jest.fn(), replace: jest.fn(), push: jest.fn() };
let mockNeedsWelcome: boolean | undefined;
let mockAi = false;
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => mockRouter }));
jest.mock('@/data/db/DbProvider', () => ({ useDb: () => ({}) }));
jest.mock('@/features/welcome/useNeedsWelcome', () => ({ useNeedsWelcome: () => mockNeedsWelcome }));
jest.mock('@/features/ai_chat/aiSettings', () => ({ isAiConfigured: async () => mockAi }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  resetAppReady();
  mockNeedsWelcome = false;
  mockAi = false;
});
afterEach(() => jest.useRealTimers());

const tap = async (action: string) => {
  const view = await render(<WidgetRedirect action={action} />);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  return view;
};

test('every link of the native widget has an action here', () => {
  const kotlin = readFileSync(join(process.cwd(), 'modules/quick-widget/android/src/main/java/expo/modules/monoquickwidget/QuickWidget.kt'), 'utf8');
  const links = [...kotlin.matchAll(/monofinance:\/\/widget\/(\w+)/g)].map(m => m[1]);
  expect(links.sort()).toEqual([...WIDGET_ACTIONS].sort());
});

test('with the app open, the screen takes the place of the link', async () => {
  mockRouter.canGoBack.mockReturnValue(true);
  await tap('add');
  expect(mockRouter.replace).toHaveBeenCalledWith('/tx/add');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

test('when the tap opened the app, the Overview goes underneath first', async () => {
  mockRouter.canGoBack.mockReturnValue(false);
  await tap('scan');
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
  expect(mockRouter.push).not.toHaveBeenCalled();
  await act(async () => {
    markAppReady();
    await jest.advanceTimersByTimeAsync(300);
  });
  expect(mockRouter.push).toHaveBeenCalledWith('/tx/scan');
});

test('AI chat goes to the setup until it is connected', async () => {
  mockRouter.canGoBack.mockReturnValue(true);
  await tap('ai');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/ai-setup');
  mockAi = true;
  await tap('ai');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/ai-chat');
});

test('before Welcome is done, or for an unknown link, the app just opens', async () => {
  mockRouter.canGoBack.mockReturnValue(true);
  mockNeedsWelcome = true;
  await tap('add');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/');
  mockNeedsWelcome = false;
  await tap('nothing');
  expect(mockRouter.replace).toHaveBeenLastCalledWith('/');
  expect(mockRouter.push).not.toHaveBeenCalled();
});
