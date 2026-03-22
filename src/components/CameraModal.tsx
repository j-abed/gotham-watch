import { useCallback, useEffect, useState } from "react";

import type { MapCamera } from "../lib/mapCameras";
import { NYCTMC_WEB_URL, nyctmcCameraSnapshotUrl } from "../lib/fetchNycTrafficCameras";

type Props = {
  camera: MapCamera | null;
  onClose: () => void;
};

export function CameraModal({ camera, onClose }: Props) {
  const [bust, setBust] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const nyctmcId = camera?.nyctmcCameraId;

  useEffect(() => {
    setImageFailed(false);
    setBust(Date.now());
  }, [camera?.id]);

  useEffect(() => {
    if (!camera) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [camera, onClose]);

  const refresh = useCallback(() => {
    setImageFailed(false);
    setBust(Date.now());
  }, []);

  if (!camera) return null;

  const imgSrc = nyctmcId ? nyctmcCameraSnapshotUrl(nyctmcId, bust) : "";

  const sourceBits = [
    camera.area,
    nyctmcId ? "NYCTMC" : "511NY / ArcGIS",
    camera.isOnline ? "Online" : "Offline",
  ].filter(Boolean);

  return (
    <div className="cam-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="cam-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cam-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="cam-modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2 id="cam-modal-title" className="cam-modal-title">
          {camera.name}
        </h2>
        <p className="cam-modal-meta">{sourceBits.join(" · ")}</p>
        <div className="cam-modal-img-wrap">
          {!nyctmcId ? (
            <p className="cam-modal-img-fallback">
              No NYC DOT snapshot for this marker — use the viewer link (often a 511NY page).
            </p>
          ) : imageFailed ? (
            <p className="cam-modal-img-fallback">Snapshot unavailable (try refresh).</p>
          ) : (
            <img
              src={imgSrc}
              alt={`Traffic camera: ${camera.name}`}
              className="cam-modal-img"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <div className="cam-modal-actions">
          {camera.viewerUrl && (
            <a
              className="cam-modal-link"
              href={camera.viewerUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {nyctmcId ? "NYCTMC map" : "Open viewer"}
            </a>
          )}
          {!camera.viewerUrl && nyctmcId && (
            <a
              className="cam-modal-link"
              href={NYCTMC_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              NYCTMC map
            </a>
          )}
          {nyctmcId && (
            <>
              <a className="cam-modal-link" href={imgSrc} target="_blank" rel="noopener noreferrer">
                Open snapshot
              </a>
              <button type="button" className="cam-modal-btn" onClick={refresh}>
                Refresh
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
