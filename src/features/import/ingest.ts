// Notifications from the native listener into the review queue, one at a time (docs/IMPORT_PLAN.md, section 6).
// Three arrivals share one path: the live event (the app is open), the queue the service filled while the app was
// closed, and what is still in the notification shade (both read at start and on every return to the front). Each one is parsed by the domain, which
// stores only the parsed fields; this file never keeps, logs or rethrows a notification's text.
import { locationAllowed } from '../../core/tx/save';
import type { Db } from '../../data/db/types';
import { enqueueNotification, pruneOldQueue, type EnqueueOptions, type IncomingNotification } from '../../domain/importQueue';
import { recentLastKnown } from '../location/capture';

// The phone's cached position for a notification, when both location switches are on: no new reading is asked for
// (the app may be in the background, and background location is never requested), only one at most 10 minutes old.
async function queueFix(db: Db): Promise<EnqueueOptions['location']> {
  if (!(await locationAllowed(db, 'import'))) return null;
  const fix = await recentLastKnown();
  return fix ? { latE6: fix.latE6, lngE6: fix.lngE6, accuracyM: fix.accuracyM, source: 'last_known', capturedAt: fix.capturedAt } : null;
}

export interface Ingestor {
  // Queue one notification; resolves when it has been handled (never rejects).
  push: (raw: IncomingNotification, options?: EnqueueOptions) => Promise<void>;
  // Resolves when everything pushed so far has been handled.
  idle: () => Promise<void>;
}

// `onAdded` runs after a notification became a queue row (to refresh the screens).
export function createIngestor(db: Db, onAdded: () => void): Ingestor {
  let chain: Promise<void> = Promise.resolve();
  const push = (raw: IncomingNotification, options?: EnqueueOptions): Promise<void> => {
    chain = chain.then(async () => {
      try {
        const location = options?.location !== undefined ? options.location : await queueFix(db).catch(() => null);
        if ((await enqueueNotification(db, raw, { ...options, location })) === 'added') onAdded();
      } catch {
        // One bad notification never stops the next one, and nothing about it is logged.
      }
    });
    return chain;
  };
  return { push, idle: () => chain };
}

// Old rejected and saved rows are only there to stop a notification coming back twice; clear the old ones.
export async function prune(db: Db): Promise<void> {
  try {
    await pruneOldQueue(db);
  } catch {
    // Nothing to do: the next start tries again.
  }
}
