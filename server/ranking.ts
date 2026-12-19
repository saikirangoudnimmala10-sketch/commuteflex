import type { GeoPoint, RideListing, RideMatchResult } from '../src/types/commute';
import {
  DEFAULT_RANKING_WEIGHTS,
  matchAndRankRides,
  parseTimeToMinutes,
  type SearchQuery,
} from '../src/utils/matching';

export interface DistanceFirstResult extends RideMatchResult {
  routeSource: 'corridor_geometry' | 'google_routes_api';
  timeDiffMinutes: number;
}

/**
 * Server-side Distance-First ride ranking engine.
 * Strict priority order:
 * 1. Lowest pickup distance
 * 2. Lowest additional detour
 * 3. Lowest drop-off distance
 * 4. Highest route overlap
 * 5. Departure compatibility (closest to requested time)
 * 6. Lowest fare
 * 7. Highest reliability
 */
export function rankRidesDistanceFirst(
  rides: RideListing[],
  query: SearchQuery,
  maxPickupKm?: number,
  maxDetourKm?: number
): DistanceFirstResult[] {
  const baseMatches = matchAndRankRides(rides, query, DEFAULT_RANKING_WEIGHTS, 'best-match');
  const wantedMin = parseTimeToMinutes(query.departureTime);

  const enriched: DistanceFirstResult[] = baseMatches
    .filter((m) => (maxPickupKm !== undefined ? m.pickupDistanceKm <= maxPickupKm : true))
    .filter((m) => (maxDetourKm !== undefined ? m.detourKm <= maxDetourKm : true))
    .map((m) => ({
      ...m,
      routeSource: 'corridor_geometry' as const,
      timeDiffMinutes: Math.abs(parseTimeToMinutes(m.ride.departureTime) - wantedMin),
    }));

  enriched.sort((a, b) => {
    if (Math.abs(a.pickupDistanceKm - b.pickupDistanceKm) > 0.05) {
      return a.pickupDistanceKm - b.pickupDistanceKm;
    }
    if (Math.abs(a.detourKm - b.detourKm) > 0.05) {
      return a.detourKm - b.detourKm;
    }
    if (Math.abs(a.dropDistanceKm - b.dropDistanceKm) > 0.05) {
      return a.dropDistanceKm - b.dropDistanceKm;
    }
    if (a.routeOverlapPct !== b.routeOverlapPct) {
      return b.routeOverlapPct - a.routeOverlapPct;
    }
    if (a.timeDiffMinutes !== b.timeDiffMinutes) {
      return a.timeDiffMinutes - b.timeDiffMinutes;
    }
    if (a.estimatedFare !== b.estimatedFare) {
      return a.estimatedFare - b.estimatedFare;
    }
    return b.ride.driverReliability - a.ride.driverReliability;
  });

  return enriched.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

/**
 * Optional server-side Google Routes API distance lookup.
 * Only executes when GOOGLE_MAPS_SERVER_API_KEY is configured in server env.
 * Never exposes keys to the browser.
 */
export async function computeRoadRouteIfConfigured(
  origin: GeoPoint,
  destination: GeoPoint
): Promise<{ distanceKm: number; durationMinutes: number; source: 'google_routes_api' } | null> {
  const apiKey = process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
        destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_UNAWARE',
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      routes?: Array<{ distanceMeters?: number; duration?: string }>;
    };
    const first = data.routes?.[0];
    if (!first || typeof first.distanceMeters !== 'number') return null;
    const durationSec = first.duration ? Number(first.duration.replace('s', '')) : 0;
    return {
      distanceKm: Math.round((first.distanceMeters / 1000) * 10) / 10,
      durationMinutes: Math.max(1, Math.round(durationSec / 60)),
      source: 'google_routes_api',
    };
  } catch {
    return null;
  }
}
