// Map clusters (/map): pure, no database and no React. Places whose circles would overlap at the current zoom are
// drawn as one silver circle with the number of records; a place on its own keeps its own circle (red for an expense,
// green for income). A circle's radius grows with the square root of its total, between a minimum and a maximum, so
// the area, not the width, follows the money.
export interface ClusterInput {
  key: string;
  kind: 'income' | 'expense';
  latE6: number;
  lngE6: number;
  total: number; // signed
  count: number;
}

export type MapMark<P extends ClusterInput = ClusterInput> =
  | { type: 'place'; place: P; latE6: number; lngE6: number; total: number; count: number; radius: number }
  | { type: 'cluster'; key: string; places: P[]; latE6: number; lngE6: number; total: number; count: number; radius: number };

export const MIN_RADIUS = 14;
export const MAX_RADIUS = 30;
// At most this many places are drawn in one view: the largest ones (CPU and legibility).
export const MAX_PLACES_PER_VIEW = 200;
// Two circles closer than this (screen points, centre to centre) are drawn as one.
export const CLUSTER_DISTANCE = 56;

const TILE_SIZE = 256;

// Web Mercator, in screen points at `zoom` (the projection MapLibre draws with).
export function project(latE6: number, lngE6: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * 2 ** zoom;
  const lat = Math.max(-85.05112878, Math.min(85.05112878, latE6 / 1e6));
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lngE6 / 1e6 + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

export function radiusFor(total: number, largest: number): number {
  if (largest <= 0) return MIN_RADIUS;
  const share = Math.sqrt(Math.min(1, Math.abs(total) / largest));
  return Math.round((MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * share) * 10) / 10;
}

// The places to draw in a view: only those inside the bounds (when given), the largest MAX_PLACES_PER_VIEW of them.
export function placesInView<P extends ClusterInput>(places: readonly P[], bounds?: { west: number; south: number; east: number; north: number } | null): P[] {
  const inside = bounds
    ? places.filter(p => {
        const lat = p.latE6 / 1e6;
        const lng = p.lngE6 / 1e6;
        const inLng = bounds.west <= bounds.east ? lng >= bounds.west && lng <= bounds.east : lng >= bounds.west || lng <= bounds.east;
        return lat >= bounds.south && lat <= bounds.north && inLng;
      })
    : [...places];
  return inside.sort((a, b) => Math.abs(b.total) - Math.abs(a.total) || a.key.localeCompare(b.key)).slice(0, MAX_PLACES_PER_VIEW);
}

// Greedy: the largest place not yet taken starts a group and takes every other free place within CLUSTER_DISTANCE of
// it. A group of one is a place; more is a cluster, centred on the count-weighted average of its members.
export function clusterPlaces<P extends ClusterInput>(places: readonly P[], zoom: number, distance = CLUSTER_DISTANCE): MapMark<P>[] {
  const sorted = [...places].sort((a, b) => Math.abs(b.total) - Math.abs(a.total) || a.key.localeCompare(b.key));
  const points = sorted.map(p => project(p.latE6, p.lngE6, zoom));
  const taken = new Array<boolean>(sorted.length).fill(false);
  const groups: P[][] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (taken[i]) continue;
    taken[i] = true;
    const group = [sorted[i]];
    for (let j = i + 1; j < sorted.length; j++) {
      if (taken[j]) continue;
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < distance) {
        taken[j] = true;
        group.push(sorted[j]);
      }
    }
    groups.push(group);
  }

  const totals = groups.map(g => g.reduce((sum, p) => sum + p.total, 0));
  const largest = Math.max(0, ...totals.map(t => Math.abs(t)));
  return groups.map((group, index) => {
    const total = totals[index];
    const count = group.reduce((sum, p) => sum + p.count, 0);
    const radius = radiusFor(total, largest);
    if (group.length === 1) {
      const place = group[0];
      return { type: 'place', place, latE6: place.latE6, lngE6: place.lngE6, total, count, radius };
    }
    const weight = group.reduce((sum, p) => sum + p.count, 0) || group.length;
    const latE6 = Math.round(group.reduce((sum, p) => sum + p.latE6 * (p.count || 1), 0) / weight);
    const lngE6 = Math.round(group.reduce((sum, p) => sum + p.lngE6 * (p.count || 1), 0) / weight);
    const key = `cluster:${group.map(p => p.key).sort()[0]}:${group.length}`;
    return { type: 'cluster', key, places: group, latE6, lngE6, total, count, radius };
  });
}

// The zoom that opens a cluster: two steps in, at most street level.
export function zoomIntoCluster(zoom: number): number {
  return Math.min(18, zoom + 2);
}
