import { HeatmapLayer, HexagonLayer } from "@deck.gl/aggregation-layers";
import type { Layer, PickingInfo } from "@deck.gl/core";
import { GeoJsonLayer, ScatterplotLayer } from "@deck.gl/layers";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { type MapRef } from "react-map-gl/maplibre";
import type { MapEvent } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import type { AnalyticPoint } from "../lib/analyticPoint";
import { makeDemoPoints } from "../lib/demoAnalytics";
import {
  fetchManhattanBuildingFootprints,
  roofHeightMetersFromProps,
} from "../lib/fetchManhattanFootprints";
import { fetchManhattan311Points } from "../lib/fetchManhattan311";
import {
  fetchManhattanComplaints,
  lawCategoryColor,
  type CrimeReport,
} from "../lib/fetchManhattanComplaints";
import { fetchMergedTrafficCameras, type MapCamera } from "../lib/mapCameras";
import { MANHATTAN_CENTER, OPENFREEMAP_STYLE } from "../lib/manhattan";
import {
  applyStudioLighting,
  configureBuildingLayers,
  NYC_MAPLIBRE_BUILDING_LAYER_IDS,
} from "../map/configureBuildingLayers";
import { GothamNavigationControl } from "../map/GothamNavigationControl";
import { CameraModal } from "./CameraModal";
import { DeckOverlay } from "./DeckOverlay";

const SYNTHETIC_POINTS = makeDemoPoints(12_000, 42);

type DobFeature = Feature<Geometry, { height_roof?: string }>;

const HEX_COLOR_RANGE: [number, number, number][] = [
  [24, 36, 52],
  [32, 68, 108],
  [48, 112, 168],
  [72, 168, 220],
  [140, 214, 255],
  [210, 244, 255],
];

const USES_CUSTOM_TILES = Boolean(import.meta.env.VITE_BUILDINGS_TILEJSON_URL?.trim());

/** Matches `initialViewState` — used to restore after overhead / compass reset. */
const DEFAULT_OBLIQUE_CAMERA = { pitch: 52, bearing: -28 };
const OVERHEAD_PITCH_THRESHOLD = 10;

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function Toggle({
  id,
  label,
  checked,
  onChange,
  disabled,
  ariaLabel,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <div className="hud-toggle">
      <label htmlFor={id}>{label}</label>
      <button
        type="button"
        id={id}
        className="toggle"
        role="switch"
        aria-label={ariaLabel}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
      />
    </div>
  );
}

export function ManhattanMap() {
  const mapRef = useRef<MapRef>(null);
  const navControlRef = useRef<GothamNavigationControl | null>(null);
  const [mapReady, setMapReady] = useState(false);
  /** Last meaningful oblique camera; not overwritten when pitch is flat (overhead). */
  const savedObliqueRef = useRef(DEFAULT_OBLIQUE_CAMERA);

  const [showHex, setShowHex] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [hexRadius, setHexRadius] = useState(90);
  const [analyticPoints, setAnalyticPoints] = useState<AnalyticPoint[]>(SYNTHETIC_POINTS);

  const [showDobFootprints, setShowDobFootprints] = useState(true);
  const [dobFootprints, setDobFootprints] = useState<FeatureCollection | null>(null);

  const [showTrafficCams, setShowTrafficCams] = useState(true);
  const [trafficCams, setTrafficCams] = useState<MapCamera[] | null>(null);
  const [selectedCamera, setSelectedCamera] = useState<MapCamera | null>(null);

  const [showCrimes, setShowCrimes] = useState(false);
  const [crimes, setCrimes] = useState<CrimeReport[] | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchManhattan311Points(10_000, ac.signal)
      .then((live) => {
        if (ac.signal.aborted) return;
        if (live.length >= 200) setAnalyticPoints(live);
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);

  useEffect(() => {
    if (USES_CUSTOM_TILES) return;
    const ac = new AbortController();
    fetchManhattanBuildingFootprints(ac.signal)
      .then((fc) => {
        if (ac.signal.aborted) return;
        setDobFootprints(fc);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setDobFootprints(null);
        setShowDobFootprints(false);
      });
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetchMergedTrafficCameras(ac.signal)
      .then((cams) => {
        if (ac.signal.aborted) return;
        setTrafficCams(cams);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setTrafficCams(null);
        setShowTrafficCams(false);
      });
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetchManhattanComplaints(14_000, ac.signal)
      .then((rows) => {
        if (ac.signal.aborted) return;
        setCrimes(rows);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setCrimes(null);
        setShowCrimes(false);
      });
    return () => ac.abort();
  }, []);

  const deckUsesDobFootprints =
    !USES_CUSTOM_TILES &&
    showDobFootprints &&
    dobFootprints !== null &&
    dobFootprints.features.length > 0;

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map?.isStyleLoaded()) return;

    const hideOsmStack = deckUsesDobFootprints;
    const osmIds = [
      NYC_MAPLIBRE_BUILDING_LAYER_IDS.osmExtrusion,
      NYC_MAPLIBRE_BUILDING_LAYER_IDS.osmFootprintOutline,
    ];
    for (const id of osmIds) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, "visibility", hideOsmStack ? "none" : "visible");
    }

    if (USES_CUSTOM_TILES) {
      const cid = NYC_MAPLIBRE_BUILDING_LAYER_IDS.customExtrusion;
      if (map.getLayer(cid)) {
        map.setLayoutProperty(cid, "visibility", "visible");
      }
    }
  }, [deckUsesDobFootprints, mapReady]);

  const syncSavedObliqueFromMap = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const pitch = map.getPitch();
    if (pitch >= 12) {
      savedObliqueRef.current = { pitch, bearing: map.getBearing() };
    }
  }, []);

  const onMapLoad = useCallback(
    (evt: MapEvent) => {
      const map = evt.target as MapLibreMap;
      configureBuildingLayers(map);
      applyStudioLighting(map);
      if (navControlRef.current) {
        map.removeControl(navControlRef.current);
        navControlRef.current = null;
      }
      const nav = new GothamNavigationControl({
        savedObliqueRef,
        defaultOblique: DEFAULT_OBLIQUE_CAMERA,
        overheadPitchThreshold: OVERHEAD_PITCH_THRESHOLD,
      });
      map.addControl(nav, "top-right");
      navControlRef.current = nav;
      setMapReady(true);
      queueMicrotask(syncSavedObliqueFromMap);
    },
    [syncSavedObliqueFromMap],
  );

  const deckTooltip = useCallback((info: PickingInfo) => {
    if (info.layer?.id === "nyc-traffic-cams") {
      const cam = info.object as MapCamera | undefined;
      if (!cam?.id) return null;
      const borough = cam.area ? escHtml(cam.area) : "NYC";
      const status = cam.isOnline ? "" : " · offline";
      const feed = cam.nyctmcCameraId ? "NYC DOT snapshot" : "511 / viewer link";
      const hint = cam.nyctmcCameraId ? "Click for snapshot" : "Click to open viewer";
      return {
        html: `<div class="cam-tip"><strong>${escHtml(cam.name)}</strong><br/><span>${borough}${status} · ${feed}</span><br/><em style="opacity:0.75;font-size:11px">${hint}</em></div>`,
        style: {
          backgroundColor: "rgba(18, 20, 23, 0.96)",
          color: "#e6e8e4",
          fontSize: "11px",
          fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
          padding: "8px 10px",
          borderRadius: "2px",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          maxWidth: "280px",
        },
      };
    }
    if (info.layer?.id === "nypd-complaints-manhattan") {
      const c = info.object as CrimeReport | undefined;
      if (!c?.id) return null;
      const dt = c.reportedDate ? escHtml(c.reportedDate.slice(0, 10)) : "";
      return {
        html: `<div class="crime-tip"><strong>${escHtml(c.ofnsDesc)}</strong><br/><span>${escHtml(c.lawCat)}${dt ? ` · ${dt}` : ""}</span></div>`,
        style: {
          backgroundColor: "rgba(18, 20, 23, 0.96)",
          color: "#e6e8e4",
          fontSize: "11px",
          fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
          padding: "8px 10px",
          borderRadius: "2px",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          maxWidth: "300px",
        },
      };
    }
    return null;
  }, []);

  const handleDeckClick = useCallback((info: PickingInfo) => {
    if (info.layer?.id === "nypd-complaints-manhattan") return;
    if (info.layer?.id === "nyc-traffic-cams" && info.object) {
      setSelectedCamera(info.object as MapCamera);
      return;
    }
    setSelectedCamera(null);
  }, []);

  const layers = useMemo((): Layer[] => {
    const out: Layer[] = [];

    if (deckUsesDobFootprints && dobFootprints) {
      out.push(
        new GeoJsonLayer<DobFeature["properties"]>({
          id: "nyc-dob-footprints-extruded",
          data: dobFootprints,
          pickable: false,
          stroked: true,
          filled: true,
          extruded: true,
          wireframe: true,
          getElevation: (f: DobFeature) => roofHeightMetersFromProps(f.properties ?? {}),
          getFillColor: (f: DobFeature) => {
            const m = roofHeightMetersFromProps(f.properties ?? {});
            const t = Math.min(1, m / 130);
            const r = Math.round(48 + t * 110);
            const g = Math.round(50 + t * 105);
            const b = Math.round(58 + t * 115);
            return [r, g, b, 238];
          },
          getLineColor: [232, 240, 255, 200],
          lineWidthMinPixels: 0.85,
          material: {
            ambient: 0.42,
            diffuse: 0.58,
            shininess: 48,
            specularColor: [210, 225, 255],
          },
          updateTriggers: {
            getElevation: [dobFootprints.features.length],
            getFillColor: [dobFootprints.features.length],
          },
        }),
      );
    }

    if (showHeatmap) {
      out.push(
        new HeatmapLayer({
          id: "demo-heat",
          data: analyticPoints,
          getPosition: (d) => d.position,
          getWeight: (d) => d.weight,
          radiusPixels: 38,
          intensity: 1.15,
          threshold: 0.04,
        }),
      );
    }
    if (showHex) {
      out.push(
        new HexagonLayer({
          id: "demo-hex",
          data: analyticPoints,
          getPosition: (d) => d.position,
          getElevationWeight: (d) => d.weight,
          extruded: true,
          radius: hexRadius,
          elevationScale: 18,
          coverage: 0.88,
          colorAggregation: "SUM",
          elevationAggregation: "SUM",
          colorRange: HEX_COLOR_RANGE,
          pickable: true,
          material: {
            ambient: 0.35,
            diffuse: 0.65,
            shininess: 32,
            specularColor: [200, 228, 255],
          },
        }),
      );
    }

    if (showCrimes && crimes && crimes.length > 0) {
      out.push(
        new ScatterplotLayer<CrimeReport>({
          id: "nypd-complaints-manhattan",
          data: crimes,
          pickable: true,
          radiusUnits: "meters",
          getPosition: (d) => d.position,
          getRadius: 5,
          radiusMinPixels: 2.5,
          radiusMaxPixels: 14,
          stroked: true,
          lineWidthMinPixels: 0.6,
          getFillColor: (d) => lawCategoryColor(d.lawCat),
          getLineColor: [20, 22, 28, 140],
        }),
      );
    }

    if (showTrafficCams && trafficCams && trafficCams.length > 0) {
      out.push(
        new ScatterplotLayer<MapCamera>({
          id: "nyc-traffic-cams",
          data: trafficCams,
          pickable: true,
          radiusUnits: "meters",
          getPosition: (d) => [d.longitude, d.latitude],
          getRadius: 5,
          radiusMinPixels: 2.5,
          radiusMaxPixels: 14,
          stroked: true,
          lineWidthMinPixels: 0.6,
          getFillColor: (d) =>
            d.isOnline ? [52, 210, 120, 230] : [120, 128, 125, 210],
          getLineColor: [20, 22, 28, 140],
        }),
      );
    }

    return out;
  }, [
    analyticPoints,
    crimes,
    deckUsesDobFootprints,
    dobFootprints,
    showCrimes,
    showHex,
    showHeatmap,
    hexRadius,
    showTrafficCams,
    trafficCams,
  ]);

  return (
    <div className="map-shell map-shell--watch">
      <aside className="hud hud--compact" aria-label="Map layers">
        <header className="hud-brand">
          <span className="hud-brand__title">Gotham Watch</span>
          <span className="hud-brand__sub">Manhattan grid</span>
        </header>
        <div className="hud-toggles">
          <Toggle
            id="toggle-cams"
            label="Cams"
            ariaLabel="Traffic cameras"
            checked={showTrafficCams}
            disabled={!trafficCams || trafficCams.length === 0}
            onChange={() => setShowTrafficCams((v) => !v)}
          />
          {!USES_CUSTOM_TILES && (
            <Toggle
              id="toggle-dob"
              label="DOB"
              ariaLabel="Building footprints"
              checked={showDobFootprints}
              disabled={!dobFootprints || dobFootprints.features.length === 0}
              onChange={() => setShowDobFootprints((v) => !v)}
            />
          )}
          <Toggle
            id="toggle-hex"
            label="Hex"
            ariaLabel="Hexagon bins"
            checked={showHex}
            onChange={() => setShowHex((v) => !v)}
          />
          <Toggle
            id="toggle-heat"
            label="Heat"
            ariaLabel="Heatmap"
            checked={showHeatmap}
            onChange={() => setShowHeatmap((v) => !v)}
          />
          <Toggle
            id="toggle-crime"
            label="Crime"
            ariaLabel="NYPD complaints Manhattan"
            checked={showCrimes}
            disabled={!crimes || crimes.length === 0}
            onChange={() => setShowCrimes((v) => !v)}
          />
        </div>
        {showHex && (
          <label className="hud-hex" htmlFor="hex-radius">
            <span>Radius</span>
            <input
              id="hex-radius"
              className="slider slider--compact"
              type="range"
              min={40}
              max={160}
              step={5}
              value={hexRadius}
              onChange={(e) => setHexRadius(Number(e.target.value))}
            />
          </label>
        )}
      </aside>

      <CameraModal camera={selectedCamera} onClose={() => setSelectedCamera(null)} />

      <div className="map-viewport map-viewport--tactical">
        <Map
          ref={mapRef}
          initialViewState={{
            longitude: MANHATTAN_CENTER[0],
            latitude: MANHATTAN_CENTER[1],
            zoom: 13.2,
            pitch: DEFAULT_OBLIQUE_CAMERA.pitch,
            bearing: DEFAULT_OBLIQUE_CAMERA.bearing,
          }}
          maxPitch={72}
          style={{ width: "100%", height: "100%" }}
          mapStyle={OPENFREEMAP_STYLE}
          onLoad={onMapLoad}
          onMoveEnd={syncSavedObliqueFromMap}
          reuseMaps
        >
          <DeckOverlay layers={layers} getTooltip={deckTooltip} onClick={handleDeckClick} />
        </Map>
      </div>
    </div>
  );
}
