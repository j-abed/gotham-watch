# Gotham Watch

Interactive 3D map of Manhattan: MapLibre (OpenFreeMap) basemap with building extrusions, optional NYC DOB footprints in deck.gl, 311-based analytics (hex off by default; heatmap optional), merged traffic cameras (NYCTMC + 511NY ArcGIS), and optional NYPD complaint dots.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

```bash
npm run build   # production bundle in dist/
npm run preview # serves dist/ with the same dev proxies
```

## Layer controls (in-app)

The compact panel toggles **Cams**, **DOB**, **Hex**, **Heat**, and **Crime** (NYPD complaints, Manhattan bbox, off by default). **Click a camera** for a modal: NYC DOT markers get a JPEG snapshot (proxied); extra markers from the 511 layer open the **511NY** map page linked in the dataset. The **compass under the zoom buttons** toggles **overhead** (north-up, flat) vs your last **oblique 3D** view (saved while pitch ≥ 12°).

## Data sources

| Layer | Source |
| --- | --- |
| Basemap & OSM buildings | [OpenFreeMap](https://openfreemap.org/) Positron + planet `building` layer |
| Road emphasis | OpenMapTiles `transportation` (muted OD/stone lines, same planet tiles) |
| DOB footprints | [NYC Open Data — BUILDING / 5zhs-2jue](https://data.cityofnewyork.us/), Manhattan `within_box`, paginated (cap 20k features) |
| 311 analytics | [NYC Open Data — 311 Service Requests / erm2-nwe9](https://data.cityofnewyork.us/), Manhattan, recent by `created_date` |
| Traffic cameras | **Merged:** [NYCTMC GraphQL](https://nyctmc.org/) (~940) + [ArcGIS TrafficCameras_NYC](https://services6.arcgis.com/ic35UUORHLupAbxq/ArcGIS/rest/services/TrafficCameras_NYC/FeatureServer) (511NY `url` field). Points within ~80 m of an NYCTMC camera drop the duplicate 511 dot. |
| Crime | [NYPD Complaint Data Current (YTD) / 5uac-w243](https://data.cityofnewyork.us/), `boro_nm = 'MANHATTAN'`, clipped to the app’s Manhattan bbox, recent first (cap 14k rows requested). Felony / misdemeanor / violation colors differ. |
| Snapshots | NYCTMC only: proxied `/api/cameras/:id/image` |

Weights on the heatmap are derived from `complaint_type` (visual hashing), not an official 311 metric.

## Environment variables

See `.env.example`. Common entries:

- **`VITE_NYC_APP_TOKEN`** — Socrata app token for higher rate limits on NYC Open Data.
- **`VITE_BUILDINGS_TILEJSON_URL`** — Optional Tippecanoe TileJSON for your own building MVT (replaces OSM extrusions).
- **`VITE_NYCTMC_GRAPHQL_URL`** — Override GraphQL endpoint (default same-origin `/api/nyctmc-graphql`).
- **`VITE_NYCTMC_CAMERA_API_BASE`** — Override camera JPEG API prefix (default `/api/nyctmc-cameras`).

## Proxies (CORS)

`nyctmc.org` does not send browser CORS headers. **Vite** proxies (see `vite.config.ts`):

- `/api/nyctmc-graphql` → `https://nyctmc.org/graphql`
- `/api/nyctmc-cameras/*` → `https://nyctmc.org/api/cameras/*`

For static hosting of `dist/`, configure the same paths on your reverse proxy or set the `VITE_*` URLs to endpoints you control.

## Tippecanoe pipeline

`scripts/build-manhattan-tiles.sh` documents clipping NYC footprints and running Tippecanoe for custom building tiles.

## Git commits (no tooling trailers)

This repository sets **`core.hooksPath`** to `scripts/git-hooks`. The `prepare-commit-msg` hook strips lines like `Made-with: Cursor` so commits are not annotated with automated trailers. See `scripts/git-hooks/README.md`. After a fresh clone, run:

```bash
chmod +x scripts/git-hooks/prepare-commit-msg
git config core.hooksPath scripts/git-hooks
```

In your editor, avoid enabling options that add `git commit --trailer` (e.g. “Made with Cursor”) to every commit.

## Notes

- Live camera **video** may require a separate agreement with NYC DOT; this app uses the same **JPEG snapshot** URL the public site uses for NYCTMC ids only.
- More feeds (e.g. full 511 API) often need a **developer key**; the ArcGIS 511 camera list used here is public.
- Complaints are **reported** incidents (allegations), not adjudicated outcomes. DOB / 311 / NYPD limits depend on Socrata throttling; use **`VITE_NYC_APP_TOKEN`** for heavier use.
