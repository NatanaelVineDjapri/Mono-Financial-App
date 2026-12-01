// A row of the notification inbox opens the screen it is about.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openMigratedTestDb } from '@/data/db/openTestDb';
import type { Db } from '@/data/db/types';
import { insertInboxItems } from '@/data/repo/notifications';

import NotificationsScreen from '../notifications';

let mockDb: Db;
jest.mock('@/data/db/DbProvider', () => ({ useDb: () => mockDb }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ back: jest.fn(), push: mockPush }) }));

const METRICS = { insets: { top: 0, left: 0, right: 0, bottom: 0 }, frame: { x: 0, y: 0, width: 390, height: 844 } };

test('the daily reminder opens the add form, a screen that exists', async () => {
  mockDb = await openMigratedTestDb();
  await insertInboxItems(mockDb, [{ kind: 'daily', dedupe_key: 'daily:1', payload: { kind: 'daily' }, created_at: new Date().toISOString() }]);
  const view = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
        <NotificationsScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  await waitFor(() => expect(view.getByText('Hari ini')).toBeTruthy());
  const row = await mockDb.getFirstAsync<{ id: number }>('select id from notifications');
  await act(async () => {
    await fireEvent.press(view.getByTestId(`notif-item-${row!.id}`));
  });
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/tx/add'));
});
