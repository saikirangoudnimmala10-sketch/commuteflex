import React, { useState } from 'react';
import { LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import type { GeoPoint, RideListing, RideMatchResult } from '../types/commute';
import { HYDERABAD_LOCATIONS } from '../data/seed';

interface RouteMapProps {
  pickup: GeoPoint;
  drop: GeoPoint;
  ride?: RideListing;
  allMatches?: RideMatchResult[];
  selectedRideId?: string | null;
  onSelectRide?: (rideId: string) => void;
  onPickLocation?: (loc: GeoPoint) => void;
  className?: string;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  pickup,
  drop,
  ride,
  allMatches = [],
  selectedRideId,
  onSelectRide,
  onPickLocation,
  className = '',
}) => {
  const [zoom, setZoom] = useState(1);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  const lats = HYDERABAD_LOCATIONS.map((p) => p.lat);
  const lngs = HYDERABAD_LOCATIONS.map((p) => p.lng);
  const baseMinLat = Math.min(...lats) - 0.012;
  const baseMaxLat = Math.max(...lats) + 0.012;
  const baseMinLng = Math.min(...lngs) - 0.014;
  const baseMaxLng = Math.max(...lngs) + 0.014;

  const width = 640;
  const height = 290;
  const pad = 32;

  const project = (pt: { lat: number; lng: number }) => {
    const x = pad + ((pt.lng - baseMinLng) / Math.max(0.001, baseMaxLng - baseMinLng)) * (width - pad * 2);
    const y = height - pad - ((pt.lat - baseMinLat) / Math.max(0.001, baseMaxLat - baseMinLat)) * (height - pad * 2);
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: cx + (x - cx) * zoom,
      y: cy + (y - cy) * zoom,
    };
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable.');
      return;
    }
    setGeoMessage('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoMessage('Location permission granted.');
      },
      () => {
        setGeoMessage('Location permission denied — select a pickup hub directly.');
      },
      { timeout: 6000 }
    );
  };

  const activeRide = ride ?? allMatches.find((m) => m.ride.id === selectedRideId)?.ride;
  const driverLine = activeRide
    ? [activeRide.origin, ...activeRide.waypoints, activeRide.destination]
        .map((pt) => {
          const p = project(pt);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(' ')
    : '';

  const pStart = project(pickup);
  const pEnd = project(drop);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border cf-border cf-surface-muted ${className}`}
      role="region"
      aria-label={`Interactive route corridor map from ${pickup.name} to ${drop.name}`}
    >
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full block">
        <defs>
          <pattern id="cf-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#cf-grid)" />

        {/* Arterial road aesthetic */}
        <path
          d={`M 0 ${height * 0.72} Q ${width * 0.35} ${height * 0.52}, ${width} ${height * 0.25}`}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.09"
          strokeWidth="12"
        />
        <path
          d={`M ${width * 0.16} 0 Q ${width * 0.44} ${height * 0.48}, ${width * 0.76} ${height}`}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.07"
          strokeWidth="8"
        />

        {/* Clickable suggested pickup hubs */}
        {HYDERABAD_LOCATIONS.map((loc) => {
          const pt = project(loc);
          const isEndpoint = loc.name === pickup.name || loc.name === drop.name;
          if (isEndpoint) return null;
          return (
            <g
              key={loc.name}
              transform={`translate(${pt.x}, ${pt.y})`}
              className={onPickLocation ? 'cursor-pointer' : ''}
              onClick={() => onPickLocation?.(loc)}
            >
              <circle r="5" fill="var(--cf-surface)" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <title>{loc.name} — Click to set pickup</title>
            </g>
          );
        })}

        {/* Active driver route */}
        {activeRide && (
          <>
            <polyline
              points={driverLine}
              fill="none"
              stroke="var(--cf-secondary)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.3"
            />
            <polyline
              points={driverLine}
              fill="none"
              stroke="var(--cf-secondary)"
              strokeWidth="2.5"
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Driver / vehicle markers synchronized with ride cards */}
        {allMatches.map((m) => {
          const pos = project(m.ride.origin);
          const isSel = m.ride.id === (selectedRideId ?? activeRide?.id);
          return (
            <g
              key={m.ride.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className="cursor-pointer"
              onClick={() => onSelectRide?.(m.ride.id)}
            >
              {isSel ? (
                <>
                  <rect
                    x={-20}
                    y={-28}
                    width={40}
                    height={19}
                    rx="6"
                    fill="var(--cf-accent)"
                    stroke="var(--cf-surface)"
                    strokeWidth="1.5"
                  />
                  <text
                    y={-15}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="var(--cf-accent-fg)"
                  >
                    {m.ride.vehicleType === 'bike' ? 'BK' : 'EV'}#{m.rank}
                  </text>
                </>
              ) : (
                <>
                  <circle
                    cy={-10 - ((m.rank % 3) * 11)}
                    r="8"
                    fill="var(--cf-surface)"
                    stroke="var(--cf-secondary)"
                    strokeWidth="1.5"
                  />
                  <text
                    y={-7 - ((m.rank % 3) * 11)}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="currentColor"
                  >
                    {m.rank}
                  </text>
                </>
              )}
              <title>
                Rank #{m.rank}: {m.ride.driverName} ({m.compatibilityPct}% match)
              </title>
            </g>
          );
        })}

        {/* Passenger route segment */}
        <line
          x1={pStart.x}
          y1={pStart.y}
          x2={pEnd.x}
          y2={pEnd.y}
          stroke="var(--cf-accent)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Pickup marker */}
        <g transform={`translate(${pStart.x}, ${pStart.y})`}>
          <circle r="11" fill="var(--cf-accent)" fillOpacity="0.18" />
          <circle r="6" fill="var(--cf-accent)" stroke="var(--cf-surface)" strokeWidth="2" />
          <text y="18" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
            {pickup.area}
          </text>
        </g>

        {/* Drop marker */}
        <g transform={`translate(${pEnd.x}, ${pEnd.y})`}>
          <circle r="11" fill="var(--cf-secondary)" fillOpacity="0.2" />
          <circle r="6" fill="var(--cf-secondary)" stroke="var(--cf-surface)" strokeWidth="2" />
          <text y="18" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
            {drop.area}
          </text>
        </g>

        {userCoords && (
          <g transform={`translate(${width * 0.5}, ${height * 0.5})`}>
            <circle r="6" fill="#0ea5e9" stroke="#ffffff" strokeWidth="2" />
          </g>
        )}
      </svg>

      {/* Map controls */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
        <button
          type="button"
          onClick={handleUseLocation}
          title="Use current location"
          aria-label="Use current location"
          className="cf-surface w-8 h-8 rounded-lg flex items-center justify-center hover:opacity-90 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5 cf-accent-text" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(1))))}
          aria-label="Zoom in map"
          className="cf-surface w-8 h-8 rounded-lg flex items-center justify-center hover:opacity-90 cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))))}
          aria-label="Zoom out map"
          className="cf-surface w-8 h-8 rounded-lg flex items-center justify-center hover:opacity-90 cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-medium cf-text-muted pointer-events-none">
        <span>{geoMessage ?? 'Your corridor (solid) · Driver route (dashed)'}</span>
        <span>West Hyderabad</span>
      </div>
    </div>
  );
};
