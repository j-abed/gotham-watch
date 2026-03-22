import type { AnalyticPoint } from "./analyticPoint";
import { MANHATTAN_BOUNDS } from "./manhattan";

const NYC_311_URL = "https://data.cityofnewyork.us/resource/erm2-nwe9.json";

function complaintTypeWeight(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return 0.45 + (Math.abs(h) % 160) / 160;
}

function inManhattan(lon: number, lat: number): boolean {
  const { west, east, south, north } = MANHATTAN_BOUNDS;
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

type SodaRow = {
  latitude?: string;
  longitude?: string;
  complaint_type?: string;
};

/**
 * Recent 311 service requests in Manhattan (NYC Open Data / Socrata).
 * Optional `VITE_NYC_APP_TOKEN` raises rate limits (create at data.cityofnewyork.us profile).
 */
export async function fetchManhattan311Points(
  limit = 8000,
  signal?: AbortSignal,
): Promise<AnalyticPoint[]> {
  const params = new URLSearchParams({
    $select: "latitude,longitude,complaint_type",
    $where: "latitude IS NOT NULL AND longitude IS NOT NULL AND borough = 'MANHATTAN'",
    $order: "created_date DESC",
    $limit: String(Math.min(Math.max(limit, 1), 50_000)),
  });

  const headers = new Headers({ Accept: "application/json" });
  const token = import.meta.env.VITE_NYC_APP_TOKEN;
  if (token) {
    headers.set("X-App-Token", token);
  }

  const res = await fetch(`${NYC_311_URL}?${params}`, { signal, headers });
  if (!res.ok) {
    throw new Error(`311 request failed (${res.status})`);
  }

  const rows = (await res.json()) as SodaRow[];
  const out: AnalyticPoint[] = [];

  for (const row of rows) {
    const lat = row.latitude != null ? Number.parseFloat(row.latitude) : NaN;
    const lon = row.longitude != null ? Number.parseFloat(row.longitude) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (!inManhattan(lon, lat)) continue;
    const complaintType = row.complaint_type?.trim() || "Unknown";
    out.push({
      position: [lon, lat],
      weight: complaintTypeWeight(complaintType),
      complaintType,
    });
  }

  return out;
}
