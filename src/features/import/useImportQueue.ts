// The review queue for the screens: reads through react-query, every write through src/domain/importQueue.ts
// (Simpan goes through the same save function as a manual transaction) and then refreshes everything.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { locationAllowed } from '@/core/tx/save';

import { useDb } from '@/data/db/DbProvider';
import { invalidateAfterWrite, queryKeys } from '@/data/queryKeys';
import type { QueuePatch, QueueRowWithNames } from '@/data/repo/importQueue';
import {
  getQueueEntry,
  listQueue,
  rejectQueueItem,
  removeQueueItemLocation,
  saveAllComplete,
  saveQueueItem,
  setQueueItemLocation,
  updateQueueEntry,
  wantsLocationNow,
  type SaveOptions,
} from '@/domain/importQueue';
import { captureCurrentFirst, type CapturedLocation } from '@/features/location/capture';

export function useImportQueue() {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.importQueue, 'list'],
    queryFn: () => listQueue(db),
    staleTime: 0,
  });
}

export function useImportQueueItem(id: number) {
  const db = useDb();
  return useQuery({
    queryKey: [...queryKeys.importQueue, 'item', id],
    queryFn: () => getQueueEntry(db, id),
    staleTime: 0,
    gcTime: 0,
  });
}

export function useImportQueueActions() {
  const db = useDb();
  const queryClient = useQueryClient();

  const refresh = useCallback(() => invalidateAfterWrite(queryClient), [queryClient]);

  return {
    save: useCallback(
      async (id: number, options?: SaveOptions) => {
        const outcome = await saveQueueItem(db, id, options);
        if (outcome.ok) await refresh();
        return outcome;
      },
      [db, refresh],
    ),
    saveAll: useCallback(async () => {
      const result = await saveAllComplete(db);
      if (result.saved > 0) await refresh();
      return result;
    }, [db, refresh]),
    reject: useCallback(
      async (id: number) => {
        await rejectQueueItem(db, id);
        await refresh();
      },
      [db, refresh],
    ),
    // "Tambah lokasi" on the edit screen (the position of now) and "Hapus" on the review and edit screens.
    setLocation: useCallback(
      async (id: number, location: CapturedLocation) => {
        await setQueueItemLocation(db, id, { latE6: location.latE6, lngE6: location.lngE6, accuracyM: location.accuracyM, source: location.source ?? 'current', capturedAt: location.capturedAt });
        await refresh();
      },
      [db, refresh],
    ),
    removeLocation: useCallback(
      async (id: number) => {
        await removeQueueItemLocation(db, id);
        await refresh();
      },
      [db, refresh],
    ),
    update: useCallback(
      async (id: number, patch: Omit<QueuePatch, 'guessed'>) => {
        await updateQueueEntry(db, id, patch);
        await refresh();
      },
      [db, refresh],
    ),
  };
}

// When the review screen opens (the app in front), items that came in during the last 10 minutes without a location get
// the position of now, once per opening, and only while both location switches are on. Older items stay without one.
export function useFreshQueueLocations(items: readonly QueueRowWithNames[] | undefined): void {
  const db = useDb();
  const queryClient = useQueryClient();
  const done = useRef(false);
  useEffect(() => {
    if (!items || done.current) return;
    done.current = true;
    const wanting = items.filter(item => wantsLocationNow(item, Date.now()));
    if (wanting.length === 0) return;
    void (async () => {
      if (!(await locationAllowed(db, 'import'))) return;
      const fix = await captureCurrentFirst();
      if (!fix) return;
      for (const item of wanting) {
        await setQueueItemLocation(db, item.id, { latE6: fix.latE6, lngE6: fix.lngE6, accuracyM: fix.accuracyM, source: fix.source ?? 'current', capturedAt: fix.capturedAt });
      }
      await invalidateAfterWrite(queryClient);
    })().catch(() => {});
  }, [items, db, queryClient]);
}

// Whether the edit screen may offer "Tambah lokasi": the person adds it herself, so only "Save transaction location"
// has to be on (not "Include automatic records").
export function useImportLocationAllowed(): boolean {
  const db = useDb();
  const { data } = useQuery({ queryKey: [...queryKeys.importQueue, 'location-allowed'], queryFn: () => locationAllowed(db, 'import', true), staleTime: 0 });
  return data === true;
}
