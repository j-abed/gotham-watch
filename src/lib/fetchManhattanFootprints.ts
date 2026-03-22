import type { Feature, FeatureCollection } from "geojson";

const BUILDING_FOOTPRINTS_GEOJSON =
  "https://data.cityofnewyork.us/resource/5zhs-2jue.geojson";

/** Manhattan bbox for Socrata `within_box` (nw_lat, nw_lon, se_lat, se_lon). */
const MANHATTAN_WITHIN_BOX = "within_box(the_geom,40.882,-74.0479,40.6829,-73.921)";

const PAGE_SIZE = 4000;
const MAX_FEATURES = 20_000;

type DobProps = {
  height_roof?: string | number;
  shape_area?: string | number;
};

/** `height_roof` is feet in this dataset; deck.gl extrusion expects meters. */
export function roofHeightMetersFromProps(props: DobProps): number {
  const raw = props.height_roof;
  const ft = typeof raw === "string" ? Number.parseFloat(raw) : typeof raw === "number" ? raw : NaN;
  if (!Number.isFinite(ft) || ft < 1) return 3.7;
  return ft * 0.3048;
}

/**
 * NYC Open Data BUILDING footprints (DOB) clipped to Manhattan via `within_box`.
 * Paginates until empty or `MAX_FEATURES`. Optional `VITE_NYC_APP_TOKEN` for Socrata limits.
 */
export async function fetchManhattanBuildingFootprints(
  signal?: AbortSignal,
): Promise<FeatureCollection> {
  const headers = new Headers({ Accept: "application/json" });
  const token = import.meta.env.VITE_NYC_APP_TOKEN;
  if (token) {
    headers.set("X-App-Token", token);
  }

  const all: Feature[] = [];
  let offset = 0;

  while (all.length < MAX_FEATURES) {
    const params = new URLSearchParams({
      $where: MANHATTAN_WITHIN_BOX,
      $order: "objectid ASC",
      $limit: String(PAGE_SIZE),
      $offset: String(offset),
    });

    const res = await fetch(`${BUILDING_FOOTPRINTS_GEOJSON}?${params}`, { signal, headers });
    if (!res.ok) {
      throw new Error(`Footprints request failed (${res.status})`);
    }

    const chunk = (await res.json()) as FeatureCollection;
    const batch = chunk.features ?? [];
    all.push(...batch);

    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return { type: "FeatureCollection", features: all };
}
