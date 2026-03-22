/** Approximate Manhattan bounds (lon/lat). */
export const MANHATTAN_BOUNDS = {
  west: -74.0479,
  east: -73.921,
  south: 40.6829,
  north: 40.882,
} as const;

export const MANHATTAN_CENTER: [number, number] = [-73.9857, 40.7489];

/** Light basemap; tactical grade (desaturation / contrast) applied in CSS on `.map-viewport--tactical`. */
export const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

/** Planet vector tiles used for OSM building footprints + heights (OpenFreeMap). */
export const OPENFREEMAP_PLANET_SOURCE = "https://tiles.openfreemap.org/planet";
