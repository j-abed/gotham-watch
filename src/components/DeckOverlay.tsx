import { MapboxOverlay } from "@deck.gl/mapbox";
import type { Layer, PickingInfo } from "@deck.gl/core";
import { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";

type DeckTooltipReturn = null | string | { html?: string; style?: Partial<CSSStyleDeclaration> };

type Props = {
  layers: Layer[];
  /** Optional hover tooltip (e.g. traffic camera names). */
  getTooltip?: (info: PickingInfo) => DeckTooltipReturn;
  /** Map / deck click (e.g. open camera modal). */
  onClick?: (info: PickingInfo) => void;
};

/**
 * Interleaved deck.gl layers (Hexagon, Heatmap, etc.) with MapLibre.
 */
export function DeckOverlay({ layers, getTooltip, onClick }: Props) {
  const { current: mapRef } = useMap();
  const overlayRef = useRef<MapboxOverlay | null>(null);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;

    const overlay = new MapboxOverlay({
      interleaved: true,
      layers: [],
    });
    map.addControl(overlay);
    overlayRef.current = overlay;

    return () => {
      map.removeControl(overlay);
      overlayRef.current = null;
    };
  }, [mapRef]);

  useEffect(() => {
    overlayRef.current?.setProps({ layers, getTooltip, onClick });
  }, [layers, getTooltip, onClick]);

  return null;
}
