import { useMemo } from "react";
import { APIProvider, Map, Marker } from "@vis.gl/react-google-maps";
import type { Issue, GeoPoint } from "../types";
import { CATEGORIES, CITY_CENTER, STATUSES } from "../lib/constants";
import { CivicMap } from "./CivicMap";

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

function pinIcon(hex: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='40' viewBox='0 0 30 40'>
    <path d='M15 0C6.7 0 0 6.7 0 15c0 10.4 15 25 15 25s15-14.6 15-25C30 6.7 23.3 0 15 0z' fill='${hex}'/>
    <circle cx='15' cy='15' r='6' fill='white'/></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function userDotIcon(): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>
    <circle cx='12' cy='12' r='11' fill='#0ea5e9' fill-opacity='0.22'/>
    <circle cx='12' cy='12' r='5' fill='#0ea5e9' stroke='white' stroke-width='2.5'/></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function MapView({
  issues,
  onSelect,
  height = 360,
  colorBy = "category",
  heatmap = true,
  userPosition = null,
}: {
  issues: Issue[];
  onSelect?: (issue: Issue) => void;
  height?: number;
  colorBy?: "category" | "status";
  heatmap?: boolean;
  userPosition?: GeoPoint | null;
}) {
  const center = useMemo(() => {
    if (userPosition) return userPosition;
    if (!issues.length) return CITY_CENTER;
    const lat = issues.reduce((s, i) => s + i.location.lat, 0) / issues.length;
    const lng = issues.reduce((s, i) => s + i.location.lng, 0) / issues.length;
    return { lat, lng };
  }, [issues, userPosition]);

  if (!MAPS_KEY) {
    return (
      <CivicMap
        issues={issues}
        onSelect={onSelect}
        height={height}
        colorBy={colorBy}
        heatmap={heatmap}
        userPosition={userPosition}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-white/60 shadow-[0_18px_50px_-24px_rgba(2,44,34,0.5)]" style={{ height }}>
      <APIProvider apiKey={MAPS_KEY}>
        <Map
          defaultCenter={center}
          defaultZoom={12}
          gestureHandling="greedy"
          disableDefaultUI
          zoomControl
          style={{ width: "100%", height: "100%" }}
        >
          {issues.map((issue) => {
            const hex =
              colorBy === "status"
                ? STATUSES[issue.status].hex
                : CATEGORIES[issue.category].hex;
            return (
              <Marker
                key={issue.id}
                position={issue.location}
                icon={pinIcon(hex)}
                title={issue.title}
                onClick={() => onSelect?.(issue)}
              />
            );
          })}
          {userPosition && (
            <Marker
              position={userPosition}
              icon={userDotIcon()}
              title="You are here"
              zIndex={9999}
            />
          )}
        </Map>
      </APIProvider>
    </div>
  );
}
