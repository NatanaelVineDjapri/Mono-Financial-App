// Keeps the home screen widgets up to date while MONO runs: mounted in the tabs layout, which stays under every screen.
// The figures are read again after any write (invalidateAfterWrite) and on returning to the app, and only handed over when
// a widget with figures is actually on the home screen. Draws nothing.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useHideAmounts } from '@/components/hide-amounts-store';
import { today } from '@/core/clock';
import { useDb } from '@/data/db/DbProvider';
import { getSetting } from '@/data/repo/settings';
import { getWidgetData } from '@/domain/widget';

import { hasMoneyWidgets, setWidgetSnapshot, syncQuickWidgetWords, widgetsAvailable } from './quickWidget';
import { widgetSnapshot } from './snapshot';

function Sync() {
  const db = useDb();
  const hidden = useHideAmounts(s => s.hidden);
  const { data, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['widget'],
    queryFn: async () => {
      if (!hasMoneyWidgets()) return null;
      return { figures: await getWidgetData(db, today()), hideOnLaunch: (await getSetting(db, 'hide_on_launch')) === '1' };
    },
    staleTime: 0,
  });

  // the widgets speak the app's language
  useEffect(() => syncQuickWidgetWords(), []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refetch();
    });
    return () => subscription.remove();
  }, [refetch]);

  // after every read, also when the figures are unchanged: a widget added again starts empty
  useEffect(() => {
    // someone who starts the app with amounts hidden never has them uncovered on the home screen by revealing them here
    if (data) setWidgetSnapshot(widgetSnapshot(data.figures, hidden || data.hideOnLaunch));
  }, [data, dataUpdatedAt, hidden]);

  return null;
}

export function WidgetSync() {
  return widgetsAvailable ? <Sync /> : null;
}
