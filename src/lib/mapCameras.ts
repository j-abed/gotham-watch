import { fetch511NyTrafficCameras, type Arcgis511Camera } from "./fetchArcgis511Cameras";
import { fetchNycTrafficCameras, NYCTMC_WEB_URL, type TrafficCamera } from "./fetchNycTrafficCameras";

export type MapCamera = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  isOnline: boolean;
  area: string | null;
  /** When set, JPEG snapshot works via NYCTMC proxy. */
  nyctmcCameraId?: string;
  /** 511NY map page or other viewer. */
  viewerUrl?: string | null;
};

const DEDUP_METERS = 80;

function haversineM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6_371_000;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(bLat - aLat);
  const dLon = toR(bLon - aLon);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toR(aLat)) * Math.cos(toR(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}

function nearAny(lat: number, lon: number, refs: { latitude: number; longitude: number }[]): boolean {
  return refs.some((p) => haversineM(lat, lon, p.latitude, p.longitude) < DEDUP_METERS);
}

function fromNyctmc(c: TrafficCamera): MapCamera {
  return {
    id: `nyctmc-${c.id}`,
    name: c.name,
    latitude: c.latitude,
    longitude: c.longitude,
    isOnline: c.isOnline,
    area: c.area,
    nyctmcCameraId: c.id,
    viewerUrl: NYCTMC_WEB_URL,
  };
}

function from511(a: Arcgis511Camera): MapCamera {
  return {
    id: `511-${a.objectId}`,
    name: a.name,
    latitude: a.latitude,
    longitude: a.longitude,
    isOnline: true,
    area: null,
    viewerUrl: a.url,
  };
}

/**
 * NYC DOT NYCTMC cameras plus 511NY-linked points from ArcGIS (often additional highway/arterial coverage).
 * Drops 511 points that sit within ~80m of an NYCTMC camera to limit double markers.
 */
export async function fetchMergedTrafficCameras(signal?: AbortSignal): Promise<MapCamera[]> {
  const [nyRes, arRes] = await Promise.allSettled([
    fetchNycTrafficCameras(signal),
    fetch511NyTrafficCameras(signal),
  ]);

  const nyctmc = nyRes.status === "fulfilled" ? nyRes.value : [];
  const arcgis = arRes.status === "fulfilled" ? arRes.value : [];

  if (nyctmc.length === 0 && arcgis.length === 0) {
    const err =
      nyRes.status === "rejected"
        ? nyRes.reason
        : arRes.status === "rejected"
          ? arRes.reason
          : new Error("No camera sources returned data");
    throw err instanceof Error ? err : new Error(String(err));
  }

  const nyRefs = nyctmc.map((c) => ({ latitude: c.latitude, longitude: c.longitude }));
  const extra = arcgis.filter((a) => !nearAny(a.latitude, a.longitude, nyRefs));

  return [...nyctmc.map(fromNyctmc), ...extra.map(from511)];
}
