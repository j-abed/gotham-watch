/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Socrata app token for higher NYC Open Data rate limits (optional). */
  readonly VITE_NYC_APP_TOKEN?: string;
  /** TileJSON URL for Tippecanoe MVT building footprints (optional). */
  readonly VITE_BUILDINGS_TILEJSON_URL?: string;
  /** MVT source-layer name (default `buildings`). */
  readonly VITE_BUILDINGS_SOURCE_LAYER?: string;
  /** Feature property used for extrusion height (default `height`). */
  readonly VITE_BUILDINGS_HEIGHT_FIELD?: string;
  /**
   * Full URL to NYCTMC GraphQL (default: same-origin `/api/nyctmc-graphql` — use Vite proxy or
   * your deployment’s reverse proxy to https://nyctmc.org/graphql).
   */
  readonly VITE_NYCTMC_GRAPHQL_URL?: string;
  /** Origin path prefix for camera JPEG API (default `/api/nyctmc-cameras`). */
  readonly VITE_NYCTMC_CAMERA_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
