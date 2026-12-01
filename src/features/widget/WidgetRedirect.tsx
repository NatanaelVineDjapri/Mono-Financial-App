// Where a tap on a home screen widget lands (monofinance://widget/<action>), only to move on to the real screen with the
// tabs underneath, so Back and "saved" return somewhere. When the tap opened the app there is nothing underneath yet: go to
// the Overview first and push once it has settled (a push while the first screen is being built can leave a white screen).
// A tab (Overview, Budgets) is gone to directly. Before the first-launch Welcome is done, the tap just opens the app.
// Draws the background only.
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { runAfterReady } from '@/core/appReady';
import { useNeedsWelcome } from '@/features/welcome/useNeedsWelcome';
import { MonoColors } from '@/theme/tokens';

const SCREENS = { add: '/tx/add', transfer: '/tx/add?type=transfer', scan: '/tx/scan', reports: '/reports' } as const;
const TABS = { home: '/', budget: '/budgets' } as const;

export const WIDGET_ACTIONS = [...Object.keys(SCREENS), ...Object.keys(TABS)];

export function WidgetRedirect({ action }: { action: string }) {
  const router = useRouter();
  const needsWelcome = useNeedsWelcome();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || needsWelcome === undefined) return;
    done.current = true;
    const hasScreenUnder = router.canGoBack();
    const screen = Object.hasOwn(SCREENS, action) ? SCREENS[action as keyof typeof SCREENS] : null;
    const tab = Object.hasOwn(TABS, action) ? TABS[action as keyof typeof TABS] : null;

    if (needsWelcome || (!screen && !tab)) return router.replace('/');
    if (tab) {
      if (!hasScreenUnder) return router.replace(tab as never);
      router.dismissAll();
      return router.navigate(tab as never);
    }
    if (hasScreenUnder) return router.replace(screen as never);
    router.replace('/');
    // not cancelled on unmount: this screen is gone by the time it runs
    runAfterReady(() => router.push(screen as never), 300);
  }, [action, needsWelcome, router]);

  return <View style={{ flex: 1, backgroundColor: MonoColors.bg }} />;
}
