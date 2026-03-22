import { MANHATTAN_BOUNDS } from "./manhattan";

const NYPD_CURRENT_YTD = "https://data.cityofnewyork.us/resource/5uac-w243.json";

export type CrimeReport = {
  id: string;
  position: [number, number];
  ofnsDesc: string;
  lawCat: string;
  reportedDate: string;
};

type Row = {
  cmplnt_num?: string;
  latitude?: string;
  longitude?: string;
  ofns_desc?: string;
  law_cat_cd?: string;
  cmplnt_fr_dt?: string;
};

function inBounds(lon: number, lat: number): boolean {
  const { west, east, south, north } = MANHATTAN_BOUNDS;
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

/**
 * NYPD Complaint Data Current (YTD) — Manhattan only, recent first.
 * https://data.cityofnewyork.us/Public-Safety/NYPD-Complaint-Data-Current-Year-To-Date-/5uac-w243
 */
export async function fetchManhattanComplaints(
  limit = 12_000,
  signal?: AbortSignal,
): Promise<CrimeReport[]> {
  const params = new URLSearchParams({
    $select: "cmplnt_num,latitude,longitude,ofns_desc,law_cat_cd,cmplnt_fr_dt",
    $where: "boro_nm = 'MANHATTAN'",
    $order: "cmplnt_fr_dt DESC",
    $limit: String(Math.min(Math.max(limit, 1), 50_000)),
  });

  const headers = new Headers({ Accept: "application/json" });
  const token = import.meta.env.VITE_NYC_APP_TOKEN;
  if (token) {
    headers.set("X-App-Token", token);
  }

  const res = await fetch(`${NYPD_CURRENT_YTD}?${params}`, { signal, headers });
  if (!res.ok) {
    throw new Error(`NYPD complaints request failed (${res.status})`);
  }

  const rows = (await res.json()) as Row[];
  const out: CrimeReport[] = [];

  for (const row of rows) {
    const lat = row.latitude != null ? Number.parseFloat(row.latitude) : NaN;
    const lon = row.longitude != null ? Number.parseFloat(row.longitude) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (!inBounds(lon, lat)) continue;
    const id = row.cmplnt_num?.trim() || `${lon},${lat},${row.cmplnt_fr_dt}`;
    out.push({
      id,
      position: [lon, lat],
      ofnsDesc: row.ofns_desc?.trim() || "Unknown",
      lawCat: row.law_cat_cd?.trim() || "UNKNOWN",
      reportedDate: row.cmplnt_fr_dt?.trim() || "",
    });
  }

  return out;
}

export function lawCategoryColor(lawCat: string): [number, number, number, number] {
  const u = lawCat.toUpperCase();
  if (u === "FELONY") return [255, 92, 92, 210];
  if (u === "MISDEMEANOR") return [255, 168, 72, 200];
  if (u === "VIOLATION") return [255, 230, 120, 185];
  return [180, 190, 210, 165];
}
