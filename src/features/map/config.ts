// Where the map's base tiles come from (CLAUDE.md rule 8): one constant for the map screen and the transaction detail's
// small map. OpenFreeMap: free vector tiles, no API key, no account. What leaves the phone is the style and the tiles of
// the area on screen (the tile coordinates), never a transaction, an amount or a place name. The markers and figures are
// drawn by the app itself with its own fonts. The disclosure line is in Settings → About.
export const MAP_TILE_PROVIDER = 'OpenFreeMap';
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

// The view when there is nothing to fit yet (central Jakarta), and the zoom for "to my location".
export const MAP_FALLBACK_CENTER: [number, number] = [106.8272, -6.1754];
export const MAP_FALLBACK_ZOOM = 11;
export const MAP_LOCATE_ZOOM = 15;
