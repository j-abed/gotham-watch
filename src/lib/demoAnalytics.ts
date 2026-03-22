import type { AnalyticPoint } from "./analyticPoint";
import { MANHATTAN_BOUNDS } from "./manhattan";

/** Deterministic pseudo-random for stable demo data. */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Synthetic points biased toward Midtown / Lower Manhattan (demo analytics only).
 * Replace with real feeds (311, Citi Bike, etc.) in production.
 */
export function makeDemoPoints(count: number, seed = 42): AnalyticPoint[] {
  const rand = mulberry32(seed);
  const { west, east, south, north } = MANHATTAN_BOUNDS;
  const midLat = (south + north) / 2;
  const midLon = (west + east) / 2;
  const out: AnalyticPoint[] = [];

  for (let i = 0; i < count; i++) {
    const u = rand();
    const v = rand();
    // Bias toward core (Gaussian-ish via averaging uniforms).
    const u2 = (u + rand() + rand()) / 3;
    const v2 = (v + rand() + rand()) / 3;
    const lon = west + u2 * (east - west);
    const lat =
      midLat +
      (v2 - 0.5) * 2 * Math.max(north - midLat, midLat - south) * 0.95;

    const distCore =
      Math.hypot(lon - midLon, (lat - midLat) * 1.35) /
      Math.hypot((east - west) / 2, (north - south) / 2);
    const weight = Math.max(0.2, 3 - distCore * 2.5 + rand());

    out.push({ position: [lon, lat], weight });
  }

  return out;
}
