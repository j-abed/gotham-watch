/**
 * NYC DOT Traffic Management Center public GraphQL (same backend as https://nyctmc.org/).
 * Browsers cannot call https://nyctmc.org/graphql directly (no CORS); use Vite proxy
 * `/api/nyctmc-graphql` or set `VITE_NYCTMC_GRAPHQL_URL` to your own reverse proxy URL.
 */

const CAMERAS_QUERY = `
  query TrafficCameras {
    cameras {
      id
      name
      latitude
      longitude
      isOnline
      area
    }
  }
`;

export type TrafficCamera = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  isOnline: boolean;
  area: string | null;
};

type GraphQLResponse = {
  data?: { cameras: TrafficCamera[] };
  errors?: { message: string }[];
};

/** Official viewer (no per-camera deep links; use map to find the same location). */
export const NYCTMC_WEB_URL = "https://nyctmc.org/";

/**
 * Same-origin URL for POSTing the cameras query. In dev, must go through Vite proxy
 * (`/api/nyctmc-graphql` or `/graphql`); do not use `https://nyctmc.org/graphql` in the
 * browser — CORS will block it.
 */
export function trafficCamerasGraphqlUrl(): string {
  const fromEnv = import.meta.env.VITE_NYCTMC_GRAPHQL_URL?.trim();
  if (fromEnv) {
    // Mis-copy from docs: "/graphql" alone now works (vite proxies it) but canonical is below.
    if (fromEnv === "/graphql") return "/graphql";
    if (import.meta.env.DEV && /^https?:\/\/(www\.)?nyctmc\.org\/graphql\/?$/i.test(fromEnv)) {
      return "/api/nyctmc-graphql";
    }
    return fromEnv;
  }
  return "/api/nyctmc-graphql";
}

/**
 * Proxied JPEG snapshot (`/api/nyctmc-cameras/:id/image` in dev/preview).
 * Set `VITE_NYCTMC_CAMERA_API_BASE` in production to the same path on your origin.
 */
export function nyctmcCameraSnapshotUrl(cameraId: string, cacheBust = Date.now()): string {
  const base = import.meta.env.VITE_NYCTMC_CAMERA_API_BASE?.trim();
  if (base) {
    const clean = base.replace(/\/$/, "");
    return `${clean}/${cameraId}/image?t=${cacheBust}`;
  }
  return `/api/nyctmc-cameras/${cameraId}/image?t=${cacheBust}`;
}

export async function fetchNycTrafficCameras(signal?: AbortSignal): Promise<TrafficCamera[]> {
  const res = await fetch(trafficCamerasGraphqlUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: CAMERAS_QUERY }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Traffic cameras request failed (${res.status})`);
  }

  const json = (await res.json()) as GraphQLResponse;
  if (json.errors?.length) {
    throw new Error(json.errors[0]?.message || "GraphQL error");
  }

  const cameras = json.data?.cameras;
  if (!Array.isArray(cameras)) {
    throw new Error("Invalid cameras response");
  }

  return cameras;
}
