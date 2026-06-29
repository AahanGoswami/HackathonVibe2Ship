import { useEffect, useState } from "react";
import type { GeoPoint } from "../types";

export type GeoStatus = "unsupported" | "locating" | "live" | "denied";

export interface LivePosition {
  point: GeoPoint;
  /** Reported accuracy radius in metres. */
  accuracy: number;
  at: number;
}

export interface GeoWatch {
  position: LivePosition | null;
  status: GeoStatus;
}

const SUPPORTED = typeof navigator !== "undefined" && "geolocation" in navigator;

/**
 * Continuously tracks the device's real position via the Geolocation API's
 * `watchPosition`. Updates live as the user moves and cleans up on unmount.
 * Lint-safe: state only mutates inside async geolocation callbacks.
 */
export function useGeoWatch(): GeoWatch {
  const [watch, setWatch] = useState<GeoWatch>(() => ({
    position: null,
    status: SUPPORTED ? "locating" : "unsupported",
  }));

  useEffect(() => {
    if (!SUPPORTED) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setWatch({
          position: {
            point: { lat: pos.coords.latitude, lng: pos.coords.longitude },
            accuracy: pos.coords.accuracy,
            at: pos.timestamp,
          },
          status: "live",
        });
      },
      (err) => {
        setWatch((prev) => ({
          position: prev.position,
          status: err.code === err.PERMISSION_DENIED ? "denied" : prev.status,
        }));
      },
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 12000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  return watch;
}
