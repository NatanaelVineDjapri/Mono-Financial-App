// The map area of /map: MapLibre Native over OpenFreeMap tiles (config.ts), with the circles drawn by the app as React
// Native views (MapMarker), so no map text layer and no glyph server are needed for them. Circles that would overlap are
// grouped by the pure clusterPlaces (src/domain/map), at most MAX_PLACES_PER_VIEW of the largest in view.
//
// When the base map cannot load (no internet) or the build has no map module, the same points are drawn on a plain grid
// with the app's own Web Mercator projection, fitted to the points; nothing about the numbers changes (Map-States).
//
// The map library is a native module, loaded with a guarded require like the transaction detail's map, so a build
// without it shows the plain grid instead of crashing.
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";

import type { MapPlace } from "@/data/repo/map";
import {
  clusterPlaces,
  placesInView,
  project,
  zoomIntoCluster,
  type MapMark,
} from "@/domain/map/cluster";
import {
  mapClusterA11y,
  mapPlaceA11y,
  mapUnnamedPlace,
  mapYourPositionA11y,
} from "@/i18n";
import { rp, shown } from "@/core/money";
import { useHideAmounts } from "@/components/hide-amounts-store";
import { MonoColors } from "@/theme/tokens";

import {
  MAP_FALLBACK_CENTER,
  MAP_FALLBACK_ZOOM,
  MAP_LOCATE_ZOOM,
  MAP_STYLE_URL,
} from "./config";
import { MapMarker } from "./MapMarker";

type MapLibre = typeof import("@maplibre/maplibre-react-native");
type CameraRef = import("@maplibre/maplibre-react-native").CameraRef;

function loadMapLibre(): MapLibre | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberately lazy and guarded, see above
    return require("@maplibre/maplibre-react-native") as MapLibre;
  } catch {
    return null;
  }
}

export type MapLoadState = "loading" | "ready" | "offline";

export interface MapCanvasHandle {
  // "Ke lokasiku": centre on a point (and show it as the person's position).
  focus: (latE6: number, lngE6: number) => void;
}

export interface MapCanvasProps {
  places: readonly MapPlace[];
  userPoint: { latE6: number; lngE6: number } | null;
  // Room the header and the bottom sheet take, so fitted points are not hidden under them.
  padding: { top: number; bottom: number };
  onPressPlace: (key: string) => void;
  onLoadState?: (state: MapLoadState) => void;
}

type Bounds = { west: number; south: number; east: number; north: number };

function boundsOf(
  places: readonly MapPlace[],
): [number, number, number, number] | null {
  if (places.length === 0) return null;
  const lats = places.map((p) => p.latE6 / 1e6);
  const lngs = places.map((p) => p.lngE6 / 1e6);
  const pad = 0.002; // a single place still gets some street around it
  return [
    Math.min(...lngs) - pad,
    Math.min(...lats) - pad,
    Math.max(...lngs) + pad,
    Math.max(...lats) + pad,
  ];
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas(
    { places, userPoint, padding, onPressPlace, onLoadState },
    ref,
  ) {
    const maplibre = useMemo(() => loadMapLibre(), []);
    const hidden = useHideAmounts((s) => s.hidden);
    const [loadState, setLoadState] = useState<MapLoadState>(
      maplibre ? "loading" : "offline",
    );
    const [view, setView] = useState<{ zoom: number; bounds: Bounds | null }>({
      zoom: MAP_FALLBACK_ZOOM,
      bounds: null,
    });
    const [size, setSize] = useState<{ width: number; height: number } | null>(
      null,
    );
    const camera = useRef<CameraRef>(null);

    const changeLoadState = useCallback(
      (next: MapLoadState) => {
        setLoadState(next);
        onLoadState?.(next);
      },
      [onLoadState],
    );

    // The first state too: without the map module the canvas starts (and stays) offline, and the screen must know it.
    useEffect(() => {
      onLoadState?.(loadState);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount; later changes go through changeLoadState
    }, []);

    const initialBounds = useMemo(() => boundsOf(places), [places]);

    // The camera only reads its initial view once, so a new set of places (another month, kind or category) has to be
    // fitted by hand, or the points would sit outside the screen. The first set is the initial view itself.
    const placeSet = useMemo(() => places.map((p) => p.key).join("|"), [places]);
    const fittedSet = useRef(placeSet);
    useEffect(() => {
      if (fittedSet.current === placeSet) return;
      fittedSet.current = placeSet;
      if (!initialBounds) return;
      camera.current?.fitBounds(initialBounds, {
        padding: {
          top: padding.top + 24,
          bottom: padding.bottom + 24,
          left: 48,
          right: 48,
        },
        duration: 600,
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps -- only a different set of places moves the camera
    }, [placeSet]);
    const offline = loadState === "offline";

    // The plain grid's own view: every point fitted into the free space between the header and the sheet.
    const fallback = useMemo(() => {
      if (!offline || !size) return null;
      const free = {
        width: size.width - 64,
        height: Math.max(80, size.height - padding.top - padding.bottom - 64),
      };
      let zoom = 16;
      if (places.length > 1) {
        for (; zoom > 2; zoom--) {
          const pts = places.map((p) => project(p.latE6, p.lngE6, zoom));
          const w =
            Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
          const h =
            Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
          if (w <= free.width && h <= free.height) break;
        }
      }
      const centre =
        places.length > 0
          ? project(
              places.reduce((s, p) => s + p.latE6, 0) / places.length,
              places.reduce((s, p) => s + p.lngE6, 0) / places.length,
              zoom,
            )
          : { x: 0, y: 0 };
      const origin = {
        x: centre.x - size.width / 2,
        y:
          centre.y -
          (padding.top + (size.height - padding.top - padding.bottom) / 2),
      };
      return { zoom, origin };
    }, [offline, size, places, padding.top, padding.bottom]);

    const zoom = fallback ? fallback.zoom : view.zoom;
    const marks = useMemo(
      () =>
        clusterPlaces(
          placesInView(places, fallback ? null : view.bounds),
          zoom,
        ),
      [places, view.bounds, zoom, fallback],
    );

    useImperativeHandle(
      ref,
      () => ({
        focus: (latE6, lngE6) =>
          camera.current?.easeTo({
            center: [lngE6 / 1e6, latE6 / 1e6],
            zoom: MAP_LOCATE_ZOOM,
            duration: 600,
          }),
      }),
      [],
    );

    const pressMark = (mark: MapMark<MapPlace>) => {
      if (mark.type === "place") {
        onPressPlace(mark.place.key);
        return;
      }
      if (offline) {
        // No zooming on the plain grid: open the largest place of the group.
        onPressPlace(mark.places[0].key);
        return;
      }
      camera.current?.easeTo({
        center: [mark.lngE6 / 1e6, mark.latE6 / 1e6],
        zoom: zoomIntoCluster(view.zoom),
        duration: 500,
      });
    };

    const markerFor = (mark: MapMark<MapPlace>) => {
      const amount = shown(rp(mark.total, true), hidden);
      const label =
        mark.type === "place"
          ? mapPlaceA11y(
              mark.place.name ?? mapUnnamedPlace(),
              amount,
              mark.count,
            )
          : mapClusterA11y(mark.count, amount);
      const tone = mark.type === "cluster" ? "cluster" : mark.place.kind;
      return (
        <MapMarker
          tone={tone}
          radius={mark.radius}
          total={mark.total}
          count={mark.count}
          iconKey={mark.type === "place" ? mark.place.topCategoryIcon : undefined}
          accessibilityLabel={label}
          onPress={() => pressMark(mark)}
          testID={
            mark.type === "place"
              ? `map-mark-${mark.place.key}`
              : `map-cluster-${mark.key}`
          }
        />
      );
    };

    const keyOf = (mark: MapMark<MapPlace>) =>
      mark.type === "place" ? mark.place.key : mark.key;

    let content: ReactNode;
    if (maplibre && !offline) {
      // Drawn only once the area has a measured, non-zero size, and with that size in numbers: a GL surface created at
      // 0×0 (before layout) is what Android answers with EGL errors and an empty map. TextureView, not the default
      // SurfaceView, because the header, the sheet and the place sheet (a transparent modal) are layered over the map.
      content =
        size && size.width > 0 && size.height > 0 ? (
          <maplibre.Map
            androidView="texture"
            style={{ width: size.width, height: size.height }}
            mapStyle={MAP_STYLE_URL}
            compass={false}
            logo={false}
            touchPitch={false}
            touchRotate={false}
            onDidFinishLoadingMap={() => changeLoadState("ready")}
            onDidFailLoadingMap={() => changeLoadState("offline")}
            onRegionDidChange={(event) => {
              const { zoom: z, bounds } = event.nativeEvent;
              setView({
                zoom: z,
                bounds: {
                  west: bounds[0],
                  south: bounds[1],
                  east: bounds[2],
                  north: bounds[3],
                },
              });
            }}
          >
            <maplibre.Camera
              ref={camera}
              initialViewState={
                initialBounds
                  ? {
                      bounds: initialBounds,
                      padding: {
                        top: padding.top + 24,
                        bottom: padding.bottom + 24,
                        left: 48,
                        right: 48,
                      },
                    }
                  : { center: MAP_FALLBACK_CENTER, zoom: MAP_FALLBACK_ZOOM }
              }
            />
            {marks.map((mark) => (
              <maplibre.Marker
                key={keyOf(mark)}
                id={keyOf(mark)}
                lngLat={[mark.lngE6 / 1e6, mark.latE6 / 1e6]}
                anchor="top"
                offset={[0, -mark.radius]}
              >
                {markerFor(mark)}
              </maplibre.Marker>
            ))}
            {userPoint && (
              <maplibre.Marker
                id="me"
                lngLat={[userPoint.lngE6 / 1e6, userPoint.latE6 / 1e6]}
                anchor="center"
              >
                <UserDot />
              </maplibre.Marker>
            )}
          </maplibre.Map>
        ) : null;
    } else {
      content = (
        <>
          <PlainGrid />
          {fallback &&
            marks.map((mark) => {
              const p = project(mark.latE6, mark.lngE6, fallback.zoom);
              return (
                <View
                  key={keyOf(mark)}
                  style={[
                    styles.fallbackMark,
                    {
                      left: p.x - fallback.origin.x - 60,
                      top: p.y - fallback.origin.y - mark.radius,
                    },
                  ]}
                >
                  {markerFor(mark)}
                </View>
              );
            })}
        </>
      );
    }

    return (
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e: LayoutChangeEvent) =>
          setSize({
            width: e.nativeEvent.layout.width,
            height: e.nativeEvent.layout.height,
          })
        }
        testID={offline ? "map-canvas-offline" : "map-canvas"}
      >
        {content}
      </View>
    );
  },
);

function UserDot() {
  return (
    <View style={styles.userHalo} accessibilityLabel={mapYourPositionA11y()}>
      <View style={styles.userDot} />
    </View>
  );
}

// The offline look: the board's dark base with a faint street grid.
function PlainGrid() {
  return (
    <View style={styles.grid} pointerEvents="none">
      {Array.from({ length: 12 }, (_, i) => (
        <View
          key={`h${i}`}
          style={[styles.gridLineH, { top: `${(i + 1) * 8}%` }]}
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <View
          key={`v${i}`}
          style={[styles.gridLineV, { left: `${(i + 1) * 15}%` }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    ...StyleSheet.absoluteFill,
    backgroundColor: MonoColors.bg,
    overflow: "hidden",
  },
  gridLineH: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: MonoColors.card,
  },
  gridLineV: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: MonoColors.card,
  },
  fallbackMark: { position: "absolute", width: 120, alignItems: "center" },
  userHalo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(245,245,245,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  userDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: MonoColors.text,
    borderWidth: 2,
    borderColor: MonoColors.bg,
  },
});
