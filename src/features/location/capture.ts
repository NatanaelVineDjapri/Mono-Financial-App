import * as Location from 'expo-location';

const LAST_KNOWN_MAX_AGE_MS = 20 * 60 * 1000;

// Where a fix came from (transaction_locations.source): a fresh reading, the phone's cached last reading, or a
// point the person chose (the map, later). An older row has none.
export type LocationSource = 'current' | 'last_known' | 'picked';

export interface CapturedLocation {
  latE6: number;
  lngE6: number;
  accuracyM: number | null;
  capturedAt: string;
  source?: LocationSource;
}

export function toCapturedLocation(position: Location.LocationObject, source: LocationSource = 'current'): CapturedLocation {
  return {
    latE6: Math.round(position.coords.latitude * 1_000_000),
    lngE6: Math.round(position.coords.longitude * 1_000_000),
    accuracyM: position.coords.accuracy == null ? null : Math.round(position.coords.accuracy),
    capturedAt: new Date(position.timestamp).toISOString(),
    source,
  };
}

export function usableLocation(location: CapturedLocation): boolean {
  return location.accuracyM == null || location.accuracyM <= 500;
}

// Only ever checks the foreground permission; nothing here asks for it, and background location is never used.
async function granted(): Promise<boolean> {
  const permission = await Location.getForegroundPermissionsAsync();
  return permission.status === Location.PermissionStatus.GRANTED;
}

function freshLastKnown(position: Location.LocationObject | null, now: number, maxAgeMs: number, maxAccuracyM: number): CapturedLocation | null {
  if (!position || now - position.timestamp >= maxAgeMs) return null;
  if (position.coords.accuracy != null && position.coords.accuracy > maxAccuracyM) return null;
  const result = toCapturedLocation(position, 'last_known');
  return usableLocation(result) ? result : null;
}

// The manual form: the cached reading when it is fresh, otherwise a new one.
export async function captureForegroundLocation(now = Date.now()): Promise<CapturedLocation | null> {
  try {
    if (!(await granted())) return null;

    const last = freshLastKnown(await Location.getLastKnownPositionAsync(), now, LAST_KNOWN_MAX_AGE_MS, 200);
    if (last) return last;

    try {
      const current = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 6_000);
      const result = toCapturedLocation(current);
      return usableLocation(result) ? result : null;
    } catch (err) {
      if (__DEV__) console.warn('location: current position failed', err);
      // Balanced accuracy is answered from network (Wi-Fi and cell) positioning, which an emulator, or a
      // phone with no signal, does not have. Ask the GPS once more, for a little longer, before giving up.
      try {
        const gps = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 8_000);
        const result = toCapturedLocation(gps);
        return usableLocation(result) ? result : null;
      } catch (gpsErr) {
        if (__DEV__) console.warn('location: GPS position failed', gpsErr);
      }
      // Some Android emulator images deliver the GPS fix just after the native request
      // times out. Re-read the device cache once; it still has to be fresh and accurate.
      return freshLastKnown(await Location.getLastKnownPositionAsync(), now, LAST_KNOWN_MAX_AGE_MS, 200);
    }
  } catch (err) {
    if (__DEV__) console.warn('location: capture failed', err);
    return null;
  }
}

// The AI chat: a new reading first (Balanced, at most 4 seconds), then the cached one, otherwise none. The caller never
// waits on it before sending: the drafts are shown first and the location is attached when it arrives.
export const CHAT_CAPTURE_TIMEOUT_MS = 4_000;

export async function captureCurrentFirst(now = Date.now()): Promise<CapturedLocation | null> {
  try {
    if (!(await granted())) return null;
    try {
      const current = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), CHAT_CAPTURE_TIMEOUT_MS);
      const result = toCapturedLocation(current);
      if (usableLocation(result)) return result;
    } catch {
      // fall through to the cached reading
    }
    return freshLastKnown(await Location.getLastKnownPositionAsync(), now, LAST_KNOWN_MAX_AGE_MS, 200);
  } catch {
    return null;
  }
}

// The notification import: only the cached reading, at most 10 minutes old and 200 m accurate. No new reading is
// requested (a notification may arrive while the app is in the background, where Android does not allow one).
export const IMPORT_FIX_MAX_AGE_MS = 10 * 60 * 1000;
export const IMPORT_FIX_MAX_ACCURACY_M = 200;

export async function recentLastKnown(now = Date.now()): Promise<CapturedLocation | null> {
  try {
    if (!(await granted())) return null;
    return freshLastKnown(await Location.getLastKnownPositionAsync(), now, IMPORT_FIX_MAX_AGE_MS, IMPORT_FIX_MAX_ACCURACY_M);
  } catch {
    return null;
  }
}

async function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('location_timeout')), milliseconds); }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
