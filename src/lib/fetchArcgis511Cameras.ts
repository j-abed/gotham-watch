const QUERY_URL =
  "https://services6.arcgis.com/ic35UUORHLupAbxq/ArcGIS/rest/services/TrafficCameras_NYC/FeatureServer/0/query";

const PAGE = 2000;

export type Arcgis511Camera = {
  objectId: number;
  name: string;
  latitude: number;
  longitude: number;
  url: string | null;
};

type GeoJsonFeature = {
  id?: number;
  geometry?: { type: string; coordinates: [number, number] };
  properties?: {
    OBJECTID?: number;
    name?: string;
    url?: string | null;
  };
};

/**
 * Traffic camera point layer (511NY map links). Public ArcGIS; separate from NYCTMC GraphQL list.
 */
export async function fetch511NyTrafficCameras(signal?: AbortSignal): Promise<Arcgis511Camera[]> {
  const out: Arcgis511Camera[] = [];
  let offset = 0;

  while (true) {
    const params = new URLSearchParams({
      where: "1=1",
      outFields: "OBJECTID,name,url",
      returnGeometry: "true",
      outSR: "4326",
      f: "geojson",
      resultOffset: String(offset),
      resultRecordCount: String(PAGE),
    });

    const res = await fetch(`${QUERY_URL}?${params}`, { signal });
    if (!res.ok) {
      throw new Error(`511 camera layer failed (${res.status})`);
    }

    const fc = (await res.json()) as { features?: GeoJsonFeature[] };
    const batch = fc.features ?? [];

    for (const f of batch) {
      const coords = f.geometry?.coordinates;
      const p = f.properties;
      if (!coords || !p?.OBJECTID) continue;
      const [lon, lat] = coords;
      out.push({
        objectId: p.OBJECTID,
        name: p.name?.trim() || `Camera ${p.OBJECTID}`,
        latitude: lat,
        longitude: lon,
        url: p.url ?? null,
      });
    }

    if (batch.length < PAGE) break;
    offset += PAGE;
  }

  return out;
}
