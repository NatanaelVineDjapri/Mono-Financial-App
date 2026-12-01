// Where a tap on the home screen widget lands (monofinance://widget/<action>), only to move on to the real screen with the
// tabs underneath, so Back and "saved" return somewhere. When the tap opened the app there is nothing underneath yet: go to
// the Overview first and push once it has settled (a push while the first screen is being built can leave a white screen).
// Before the first-launch Welcome is done, the tap just opens the app. Draws the background only.
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { runAfterReady } from '@/core/appReady';
import { useDb } from '@/data/db/DbProvider';
import { aiEntryRoute } from '@/features/ai_chat/aiEntry';
import { isAiConfigured } from '@/features/ai_chat/aiSettings';
import { useNeedsWelcome } from '@/features/welcome/useNeedsWelcome';
import { MonoColors } from '@/theme/tokens';

export const WIDGET_ACTIONS = ['scan', 'ai', 'add'] as const;

export function WidgetRedirect({ action }: { action: string }) {
  const router = useRouter();
  const db = useDb();
  const needsWelcome = useNeedsWelcome();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || needsWelcome === undefined) return;
    done.current = true;
    const hasScreenUnder = router.canGoBack();
    void (async () => {
      let target: string | null = action === 'scan' ? '/tx/scan' : action === 'add' ? '/tx/add' : null;
      if (action === 'ai') target = aiEntryRoute(await isAiConfigured(db).catch(() => false));
      if (needsWelcome || target === null) return router.replace('/');
      if (hasScreenUnder) return router.replace(target as never);
      router.replace('/');
      // not cancelled on unmount: this screen is gone by the time it runs
      runAfterReady(() => router.push(target as never), 300);
    })();
  }, [action, db, needsWelcome, router]);

  return <View style={{ flex: 1, backgroundColor: MonoColors.bg }} />;
}
