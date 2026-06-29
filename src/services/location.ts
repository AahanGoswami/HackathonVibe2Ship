import type { GeoPoint } from "../types";
import exifr from "exifr";
import { CITY_CENTER } from "../lib/constants";
import { distanceKm } from "../lib/format";

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

export const WARD_CENTERS: Record<string, GeoPoint> = {
  Koramangala: { lat: 12.9352, lng: 77.6245 },
  Indiranagar: { lat: 12.9719, lng: 77.6412 },
  Jayanagar: { lat: 12.925, lng: 77.5938 },
  "HSR Layout": { lat: 12.9116, lng: 77.6389 },
  "BTM Layout": { lat: 12.9166, lng: 77.6101 },
  Whitefield: { lat: 12.9698, lng: 77.75 },
};

/** Small random offset so demo reports don't all stack on the exact centre. */
function jitter(p: GeoPoint, amt = 0.01): GeoPoint {
  return {
    lat: p.lat + (Math.random() - 0.5) * amt,
    lng: p.lng + (Math.random() - 0.5) * amt,
  };
}

export interface PositionResult {
  point: GeoPoint;
  /** Reported accuracy radius in metres (smaller = better); null when unknown. */
  accuracy: number | null;
  /** "gps" = a real device fix; "fallback" = denied/failed, so we used the city centre. */
  source: "gps" | "fallback";
}

/**
 * Request a fresh, high-accuracy device position. Unlike a silent fallback, the
 * result reports its accuracy and whether it is a real fix or an approximate
 * city-centre guess, so the UI can be honest about precision.
 */
export function getPosition(): Promise<PositionResult> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve({ point: jitter(CITY_CENTER), accuracy: null, source: "fallback" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          point: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          source: "gps",
        }),
      () => resolve({ point: jitter(CITY_CENTER), accuracy: null, source: "fallback" }),
      // maximumAge: 0 forces a fresh reading; a longer timeout gives GPS time to lock on.
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

/** Backward-compatible helper that returns just the coordinates. */
export function getCurrentPosition(): Promise<GeoPoint> {
  return getPosition().then((r) => r.point);
}

export function nearestWard(p: GeoPoint): string {
  let best = "Koramangala";
  let bestDist = Infinity;
  for (const [ward, center] of Object.entries(WARD_CENTERS)) {
    const d = distanceKm(p, center);
    if (d < bestDist) {
      bestDist = d;
      best = ward;
    }
  }
  return best;
}

export function approxAddress(p: GeoPoint, ward: string): string {
  return `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} · ${ward}`;
}

export interface ResolvedPlace {
  address: string;
  ward: string;
  /** true when the address came from real reverse geocoding (Maps key set). */
  precise: boolean;
}

interface GeocodeComponent {
  long_name: string;
  types: string[];
}

let geocodeWarned = false;

/**
 * Turn raw coordinates into a real street address + locality using the Google
 * Geocoding API. Returns null when no Maps key is configured or the lookup
 * fails, so callers can fall back to coordinates gracefully.
 */
export async function reverseGeocode(p: GeoPoint): Promise<ResolvedPlace | null> {
  if (!MAPS_KEY) return null;
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${p.lat},${p.lng}&key=${MAPS_KEY}`;
    const res = await fetch(url);
    const data = (await res.json()) as {
      status: string;
      error_message?: string;
      results?: Array<{ formatted_address: string; address_components: GeocodeComponent[] }>;
    };
    if (data.status !== "OK" || !data.results?.length) {
      if (!geocodeWarned && data.status && data.status !== "ZERO_RESULTS") {
        geocodeWarned = true;
        console.warn(
          `[CivicLens] Reverse geocoding unavailable (${data.status}). ${data.error_message ?? ""} ` +
            `Enable the "Geocoding API" on your VITE_GOOGLE_MAPS_API_KEY in Google Cloud Console.`,
        );
      }
      return null;
    }
    const best = data.results[0];
    const comps = best.address_components ?? [];
    const find = (t: string) => comps.find((c) => c.types.includes(t))?.long_name;
    const ward =
      find("sublocality_level_1") ||
      find("sublocality") ||
      find("locality") ||
      find("administrative_area_level_2") ||
      nearestWard(p);
    return { address: best.formatted_address, ward, precise: true };
  } catch {
    return null;
  }
}

/**
 * Best-effort human-readable place for a point: a real reverse-geocoded address
 * when a Maps key is available, otherwise coordinates snapped to the nearest ward.
 */
export async function describeLocation(p: GeoPoint): Promise<ResolvedPlace> {
  const geo = await reverseGeocode(p);
  if (geo) return geo;
  const ward = nearestWard(p);
  return { address: approxAddress(p, ward), ward, precise: false };
}

/**
 * Extract GPS coordinates embedded in a photo's EXIF metadata — how phones
 * geotag pictures. Must read the ORIGINAL file (canvas re-encoding strips EXIF).
 * Returns null for images without location data, or for videos.
 */
export async function extractPhotoGps(file: File): Promise<GeoPoint | null> {
  try {
    const gps = await exifr.gps(file);
    if (
      gps &&
      typeof gps.latitude === "number" &&
      typeof gps.longitude === "number" &&
      Number.isFinite(gps.latitude) &&
      Number.isFinite(gps.longitude) &&
      Math.abs(gps.latitude) <= 90 &&
      Math.abs(gps.longitude) <= 180 &&
      !(gps.latitude === 0 && gps.longitude === 0)
    ) {
      return { lat: gps.latitude, lng: gps.longitude };
    }
  } catch {
    /* not a geotagged image */
  }
  return null;
}
