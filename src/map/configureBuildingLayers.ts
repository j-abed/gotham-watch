import type {
  ExpressionSpecification,
  FillExtrusionLayerSpecification,
  FilterSpecification,
  LineLayerSpecification,
  Map as MapLibreMap,
} from "maplibre-gl";
import { OPENFREEMAP_PLANET_SOURCE } from "../lib/manhattan";

const OSM_SOURCE_ID = "gotham-watch-openfreemap-planet";
const OSM_LAYER_ID = "gotham-watch-3d-buildings-osm";
const OSM_FOOTPRINT_LINE_ID = "gotham-watch-building-footprints-line";

const CUSTOM_SOURCE_ID = "gotham-watch-custom-buildings";
const CUSTOM_LAYER_ID = "gotham-watch-3d-buildings-custom";

/** MapLibre ids for toggling visibility when deck.gl NYC footprint layer is active. */
export const NYC_MAPLIBRE_BUILDING_LAYER_IDS = {
  osmExtrusion: OSM_LAYER_ID,
  osmFootprintOutline: OSM_FOOTPRINT_LINE_ID,
  customExtrusion: CUSTOM_LAYER_ID,
} as const;

/** Shared planet MVT when custom footprints are used (roads + glow still from OSM). */
const PLANET_STREETS_SOURCE_ID = "gotham-watch-planet-streets";

const STREET_HALO_ID = "gotham-watch-transport-glow-halo";
const STREET_CORE_ID = "gotham-watch-transport-glow-core";

const ROAD_FILTER: FilterSpecification = [
  "all",
  [
    "match",
    ["get", "class"],
    ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"],
    true,
    false,
  ],
  ["!=", ["coalesce", ["get", "brunnel"], ""], "tunnel"],
];

function firstSymbolLayerId(map: MapLibreMap): string | undefined {
  const layers = map.getStyle().layers ?? [];
  for (const layer of layers) {
    if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
      return layer.id;
    }
  }
  return undefined;
}

function readCustomBuildingsConfig():
  | { tilejsonUrl: string; sourceLayer: string; heightField: string }
  | undefined {
  const tilejsonUrl = import.meta.env.VITE_BUILDINGS_TILEJSON_URL?.trim();
  if (!tilejsonUrl) return undefined;
  const sourceLayer = import.meta.env.VITE_BUILDINGS_SOURCE_LAYER?.trim() || "buildings";
  const heightField = import.meta.env.VITE_BUILDINGS_HEIGHT_FIELD?.trim() || "height";
  return { tilejsonUrl, sourceLayer, heightField };
}

/** Tactical monochrome extrusion — cool slate / OD grays, restrained highlights (no bright studio white). */
function monochromeExtrusionPaint(
  heightExpr: ExpressionSpecification,
): FillExtrusionLayerSpecification["paint"] {
  return {
    "fill-extrusion-color": [
      "interpolate",
      ["linear"],
      heightExpr,
      0,
      "#1a1d1c",
      40,
      "#2a2f2d",
      100,
      "#3d4542",
      200,
      "#525952",
      380,
      "#6b726c",
      600,
      "#8a918a",
    ],
    "fill-extrusion-height": [
      "interpolate",
      ["linear"],
      ["zoom"],
      14,
      0,
      14.5,
      ["*", heightExpr, 0.35],
      15,
      heightExpr,
    ],
    "fill-extrusion-base": [
      "case",
      [">=", ["zoom"], 16],
      ["coalesce", ["get", "render_min_height"], 0],
      0,
    ],
    "fill-extrusion-opacity": 0.97,
    "fill-extrusion-vertical-gradient": true,
  };
}

function customExtrusionPaint(heightField: string): FillExtrusionLayerSpecification["paint"] {
  const h: ExpressionSpecification = ["coalesce", ["get", heightField], 12];
  return {
    "fill-extrusion-color": [
      "interpolate",
      ["linear"],
      h,
      0,
      "#1a1d1c",
      40,
      "#2f3532",
      100,
      "#454d48",
      220,
      "#5f6760",
      450,
      "#7a827a",
    ],
    "fill-extrusion-height": [
      "interpolate",
      ["linear"],
      ["zoom"],
      13,
      0,
      13.5,
      ["*", h, 0.4],
      14.5,
      h,
    ],
    "fill-extrusion-base": 0,
    "fill-extrusion-opacity": 0.97,
    "fill-extrusion-vertical-gradient": true,
  };
}

function osmExtrusionPaint(): FillExtrusionLayerSpecification["paint"] {
  const heightExpr: ExpressionSpecification = ["coalesce", ["get", "render_height"], 0];
  return monochromeExtrusionPaint(heightExpr);
}

/** Muted OD / stone road emphasis — reads as map grid, not neon. */
function streetGlowLinePaint(
  kind: "halo" | "core",
): LineLayerSpecification["paint"] {
  if (kind === "halo") {
    return {
      "line-color": "#3d4a3c",
      "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.2, 13, 4.5, 15, 9, 17, 14],
      "line-blur": 2.8,
      "line-opacity": 0.22,
    };
  }
  return {
    "line-color": "#7a8874",
    "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.35, 13, 0.9, 15, 1.8, 17, 2.8],
    "line-blur": 0.35,
    "line-opacity": 0.55,
  };
}

function addStreetGlowLayers(map: MapLibreMap, vectorSourceId: string, beforeId?: string): void {
  if (map.getLayer(STREET_HALO_ID)) return;

  const halo: LineLayerSpecification = {
    id: STREET_HALO_ID,
    type: "line",
    source: vectorSourceId,
    "source-layer": "transportation",
    minzoom: 11,
    filter: ROAD_FILTER,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: streetGlowLinePaint("halo"),
  };

  const core: LineLayerSpecification = {
    id: STREET_CORE_ID,
    type: "line",
    source: vectorSourceId,
    "source-layer": "transportation",
    minzoom: 11,
    filter: ROAD_FILTER,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: streetGlowLinePaint("core"),
  };

  map.addLayer(halo, beforeId);
  map.addLayer(core, beforeId);
}

/** Subtle ground-level footprint edges (polygon → line). Helps read OSM massing. */
function addBuildingFootprintOutlines(
  map: MapLibreMap,
  vectorSourceId: string,
  beforeId: string | undefined,
  filter: FilterSpecification,
): void {
  if (map.getLayer(OSM_FOOTPRINT_LINE_ID)) return;

  const lineLayer: LineLayerSpecification = {
    id: OSM_FOOTPRINT_LINE_ID,
    type: "line",
    source: vectorSourceId,
    "source-layer": "building",
    minzoom: 14,
    filter,
    paint: {
      "line-color": "rgba(200, 206, 198, 0.28)",
      "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.25, 16, 0.65, 18, 1.1],
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0.18, 16, 0.4, 18, 0.5],
    },
  };

  map.addLayer(lineLayer, beforeId);
}

/**
 * 3D buildings + tactical map treatment:
 * - Optional custom TileJSON footprints; else OSM (OpenFreeMap planet).
 * - Transportation emphasis (OpenMapTiles `transportation` layer) in muted OD/stone tones.
 * - Monochrome height ramp + vertical gradient + flat directional light (see `applyStudioLighting`).
 *
 * For footprints as detailed as survey/CAD data, use NYC Building Footprints in Tippecanoe
 * (`VITE_BUILDINGS_TILEJSON_URL`); OSM MVT simplifies geometry at low zooms.
 */
export function configureBuildingLayers(map: MapLibreMap): void {
  const beforeId = firstSymbolLayerId(map);
  const custom = readCustomBuildingsConfig();

  const osmBuildingFilter: FilterSpecification = ["!=", ["get", "hide_3d"], true];

  if (custom) {
    if (!map.getSource(PLANET_STREETS_SOURCE_ID)) {
      map.addSource(PLANET_STREETS_SOURCE_ID, {
        type: "vector",
        url: OPENFREEMAP_PLANET_SOURCE,
      });
    }
    addStreetGlowLayers(map, PLANET_STREETS_SOURCE_ID, beforeId);

    if (map.getSource(CUSTOM_SOURCE_ID)) return;

    map.addSource(CUSTOM_SOURCE_ID, {
      type: "vector",
      url: custom.tilejsonUrl,
    });

    map.addLayer(
      {
        id: CUSTOM_LAYER_ID,
        source: CUSTOM_SOURCE_ID,
        "source-layer": custom.sourceLayer,
        type: "fill-extrusion",
        minzoom: 12,
        paint: customExtrusionPaint(custom.heightField),
      },
      beforeId,
    );
    return;
  }

  if (map.getSource(OSM_SOURCE_ID)) return;

  map.addSource(OSM_SOURCE_ID, {
    type: "vector",
    url: OPENFREEMAP_PLANET_SOURCE,
  });

  addStreetGlowLayers(map, OSM_SOURCE_ID, beforeId);

  map.addLayer(
    {
      id: OSM_LAYER_ID,
      source: OSM_SOURCE_ID,
      "source-layer": "building",
      type: "fill-extrusion",
      minzoom: 14,
      filter: osmBuildingFilter,
      paint: osmExtrusionPaint(),
    },
    beforeId,
  );

  addBuildingFootprintOutlines(map, OSM_SOURCE_ID, beforeId, osmBuildingFilter);
}

/** Cool flat daylight for extrusions — avoids glossy studio highlights. */
export function applyStudioLighting(map: MapLibreMap): void {
  map.setLight({
    anchor: "viewport",
    color: "#d2d8d4",
    intensity: 0.4,
    position: [1.2, 205, 50],
  });
}
