# Chat summary: Gotham Watch (`nyc-grid` workspace)

This thread is about a **Vite + React + TypeScript** app: a **3D Manhattan map** (MapLibre + deck.gl) with NYC data layers, **traffic cameras**, **311 analytics**, **NYPD complaints**, and optional **DOB footprints**. The product name is **Gotham Watch**; the npm package is **`gotham-watch`**. The local folder may still be named `nyc-grid`, but **GitHub / package naming** uses **`gotham-watch`**, and **MapLibre layer/source IDs** were renamed from `nyc-grid-*` to **`gotham-watch-*`** in `configureBuildingLayers.ts`.

---

## Core stack

- **Basemap:** OpenFreeMap **Positron** + planet vector tiles; building extrusions from OSM or optional custom TileJSON.
- **deck.gl:** Hexagon, heatmap, GeoJSON (DOB), scatterplots (cameras, crimes), interleaved with MapLibre via `@deck.gl/mapbox`.
- **Data:** NYC Open Data (311, DOB footprints, NYPD complaints), **NYCTMC** GraphQL + JPEG snapshots (proxied), **511NY / ArcGIS** camera points merged and deduped (~80 m).
- **UI:** Compact HUD toggles; **custom navigation control** (zoom + compass) replacing stock MapLibre behavior for pitch.

---

## Major features built or refined

### Cameras

- **Merged feed:** NYCTMC + ArcGIS `TrafficCameras_NYC`; **`Promise.allSettled`** so one source failing doesn’t block the other.
- **Deduping:** 511 points within ~80 m of an NYCTMC camera are dropped.
- **Modal:** NYCTMC IDs get proxied snapshots; 511-only points use viewer links (no DOT snapshot).
- **Dot size:** Iterated from large “visible when zoomed out” halos to **roughly matching crime scatter size** (single layer, same radius / pixel bounds as crime layer).

### 311 / analytics

- **Hex off by default** (`showHex` initial `false`).
- Heatmap / hex from Manhattan 311 points (`erm2-nwe9`).

### Crime layer

- **NYPD Complaint Data (YTD)** `5uac-w243`, Manhattan + bbox clip; scatter by law category; **default off**; tooltips, no modal on click.

### Camera / map navigation

- Stock **`NavigationControl` + `visualizePitch`** calls **`resetNorthPitch`** every time (north + flat); it does **not** toggle back to 3D.
- **Solution:** **`GothamNavigationControl`** (`src/map/GothamNavigationControl.ts`) — same zoom + compass cluster; **compass click toggles** overhead (pitch/bearing 0) vs **saved oblique** (pitch ≥ 12° stored in `savedObliqueRef` on `moveend`). A separate HUD “3D / Overhead” button was added then **removed** in favor of the compass-only flow.

### Styling evolution

- Early “studio” / phosphor / heavy effects → user asked for **premium tactical**, **no gradient text**, **no forced polish**.
- **Final direction:** Flat **`IBM Plex Sans` + `IBM Plex Mono`**, charcoal/slate surfaces, **muted OD green** accent, **amber** for on-toggles, minimal motion, no aurora/scan gimmicks on the HUD.
- **Map “tactical” treatment:** CSS on **`.map-viewport--tactical`** (`saturate` / `contrast` / `brightness`); **`configureBuildingLayers`**: darker building ramp, **muted OD/stone roads** instead of blue glow, softer footprint lines, **`applyStudioLighting`** cooler and lower intensity.

### Branding

- **App name:** Gotham Watch; **`package.json` `name`:** `gotham-watch`; **`index.html` title** updated; **README** title adjusted (no `nyc-grid` repo naming).

---

## Git / GitHub

- Repo was **initialized** (or partially); **`main`** branch naming discussed.
- **`.gitignore`:** `!.env.example` so example env is tracked.
- **No `Made-with: Cursor` trailers:** **`scripts/git-hooks/prepare-commit-msg`** strips `Made-with:` lines; **`core.hooksPath`** documented; **README** section on commits/trailers.
- User asked **not** to use **`--trailer "Made-with: Cursor"`** — addressed via hook + docs (not via automated commits in this chat).

---

## Vite proxy / GraphQL error (`http proxy error: /graphql`)

- **Issue:** Requests to **`/graphql`** weren’t proxied; only **`/api/nyctmc-graphql`** was, so mis-set **`VITE_NYCTMC_GRAPHQL_URL=/graphql`** (or similar) broke dev.
- **Fix:** Proxy **`/graphql`** → `https://nyctmc.org` as well; **`trafficCamerasGraphqlUrl()`** in dev maps direct **`https://nyctmc.org/graphql`** env to **`/api/nyctmc-graphql`** (CORS); **`.env.example`** clarified.

---

## Important file paths (reference)

| Area | Path |
|------|------|
| Main map UI | `src/components/ManhattanMap.tsx` |
| Camera modal | `src/components/CameraModal.tsx` |
| Deck overlay | `src/components/DeckOverlay.tsx` |
| Nav control | `src/map/GothamNavigationControl.ts` |
| Buildings / streets / light | `src/map/configureBuildingLayers.ts` |
| Cameras merge | `src/lib/mapCameras.ts`, `fetchNycTrafficCameras.ts`, `fetchArcgis511Cameras.ts` |
| 311 / crimes | `fetchManhattan311.ts`, `fetchManhattanComplaints.ts` |
| Basemap URL | `src/lib/manhattan.ts` |
| Styles | `src/index.css` |
| Proxies | `vite.config.ts` |
| Env template | `.env.example` |
| Git hook | `scripts/git-hooks/prepare-commit-msg` |

---

## What we did **not** fully automate here

- **Creating/pushing a GitHub remote** (some `git commit` / `gh` steps were aborted or skipped in the environment).
- **Production deploy:** same **`/api/nyctmc-graphql`** and **`/api/nyctmc-cameras`** (or `VITE_*` URLs) must exist on the host reverse proxy.

---

## Net outcome

A **Manhattan situational-awareness map** with **tactical-looking UI**, **merged camera feeds**, **311 + crime + optional DOB**, **compass-based 3D/overhead toggle**, **Vite-proxied NYCTMC** (including **`/graphql`** path), and **repo hygiene** (naming, hooks, env docs) aligned with **Gotham Watch** / **`gotham-watch`**.
