import type { IControl, Map } from "maplibre-gl";

export type SavedObliqueRef = { current: { pitch: number; bearing: number } };

export type GothamNavigationControlOptions = {
  savedObliqueRef: SavedObliqueRef;
  defaultOblique: { pitch: number; bearing: number };
  overheadPitchThreshold: number;
};

/**
 * Zoom + compass in one MapLibre control group. Compass **click** toggles overhead (pitch/bearing 0)
 * vs last oblique view (see `savedObliqueRef`, updated by the map host on move when pitch ≥ 12°).
 * Replaces the stock control, which always calls `resetNorthPitch` and cannot restore tilt.
 */
export class GothamNavigationControl implements IControl {
  _map!: Map;
  _options: GothamNavigationControlOptions;
  _container!: HTMLElement;
  _zoomInButton!: HTMLButtonElement;
  _zoomOutButton!: HTMLButtonElement;
  _compass!: HTMLButtonElement;
  _compassIcon!: HTMLElement;

  constructor(options: GothamNavigationControlOptions) {
    this._options = options;
  }

  onAdd(map: Map): HTMLElement {
    this._map = map;
    this._container = document.createElement("div");
    this._container.className = "maplibregl-ctrl maplibregl-ctrl-group gotham-nav-ctrl";
    this._container.addEventListener("contextmenu", (e) => e.preventDefault());

    this._zoomInButton = this._createButton("maplibregl-ctrl-zoom-in", (e) =>
      this._map.zoomIn({}, { originalEvent: e }),
    );
    this._appendIconSpan(this._zoomInButton);

    this._zoomOutButton = this._createButton("maplibregl-ctrl-zoom-out", (e) =>
      this._map.zoomOut({}, { originalEvent: e }),
    );
    this._appendIconSpan(this._zoomOutButton);

    this._compass = this._createButton("maplibregl-ctrl-compass", (e) => this._onCompassClick(e));
    this._compassIcon = document.createElement("span");
    this._compassIcon.className = "maplibregl-ctrl-icon";
    this._compassIcon.setAttribute("aria-hidden", "true");
    this._compass.appendChild(this._compassIcon);

    this._compass.title = "Toggle overhead / 3D view";
    this._compass.setAttribute("aria-label", "Toggle overhead and oblique 3D view");

    this._map.on("zoom", this._updateZoomButtons);
    this._map.on("pitch", this._rotateCompassArrow);
    this._map.on("rotate", this._rotateCompassArrow);
    this._updateZoomButtons();
    this._rotateCompassArrow();

    return this._container;
  }

  onRemove(): void {
    this._map.off("zoom", this._updateZoomButtons);
    this._map.off("pitch", this._rotateCompassArrow);
    this._map.off("rotate", this._rotateCompassArrow);
    this._container.remove();
  }

  private _appendIconSpan(button: HTMLButtonElement): void {
    const span = document.createElement("span");
    span.className = "maplibregl-ctrl-icon";
    span.setAttribute("aria-hidden", "true");
    button.appendChild(span);
  }

  private _onCompassClick(e: MouseEvent): void {
    const { overheadPitchThreshold, savedObliqueRef } = this._options;
    const overhead = this._map.getPitch() < overheadPitchThreshold;
    if (overhead) {
      const { pitch, bearing } = savedObliqueRef.current;
      this._map.easeTo({ pitch, bearing, duration: 850 }, { originalEvent: e });
    } else {
      this._map.easeTo({ pitch: 0, bearing: 0, duration: 850 }, { originalEvent: e });
    }
  }

  private _rotateCompassArrow = (): void => {
    const pitch = this._map.transform.pitch;
    const angleDeg = this._map.transform.angle * (180 / Math.PI);
    const rotate = `scale(${1 / Math.pow(Math.cos(pitch * (Math.PI / 180)), 0.5)}) rotateX(${pitch}deg) rotateZ(${angleDeg}deg)`;
    this._compassIcon.style.transform = rotate;
  };

  private _updateZoomButtons = (): void => {
    const zoom = this._map.getZoom();
    const isMax = zoom === this._map.getMaxZoom();
    const isMin = zoom === this._map.getMinZoom();
    this._zoomInButton.disabled = isMax;
    this._zoomOutButton.disabled = isMin;
    this._zoomInButton.setAttribute("aria-disabled", String(isMax));
    this._zoomOutButton.setAttribute("aria-disabled", String(isMin));
  };

  private _createButton(className: string, fn: (e: MouseEvent) => void): HTMLButtonElement {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.addEventListener("click", fn);
    this._container.appendChild(el);
    return el;
  }
}
