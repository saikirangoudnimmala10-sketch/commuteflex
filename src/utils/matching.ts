import type { GeoPoint, RankingWeights, RideListing, RideMatchResult, SortOption } from '../types/commute';

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  routeCompatibility: 0.30,
  pickupDropDistance: 0.20,
  timeCompatibility: 0.15,
  detourEfficiency: 0.15,
  fareCompatibility: 0.10,
  reliability: 0.10,
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Shortest distance from a point to a line segment in approximate local km coordinates.
 * Also returns projection parameter t in [0, 1] along the segment.
 */
export function pointToSegmentDistance(
  p: { lat: number; lng: number },
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): { distanceKm: number; t: number } {
  const refLat = toRadians((a.lat + b.lat + p.lat) / 3);
  const kmPerDegLat = 111.32;
  const kmPerDegLng = 111.32 * Math.cos(refLat);

  const ax = 0;
  const ay = 0;
  const bx = (b.lng - a.lng) * kmPerDegLng;
  const by = (b.lat - a.lat) * kmPerDegLat;
  const px = (p.lng - a.lng) * kmPerDegLng;
  const py = (p.lat - a.lat) * kmPerDegLat;

  const segLenSq = bx * bx + by * by;
  if (segLenSq < 1e-8) {
    return { distanceKm: Math.hypot(px - ax, py - ay), t: 0 };
  }
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / segLenSq));
  const projX = ax + t * bx;
  const projY = ay + t * by;
  return { distanceKm: Math.hypot(px - projX, py - projY), t };
}

function closestPointOnPolyline(
  point: { lat: number; lng: number },
  route: GeoPoint[]
): { distanceKm: number; progress: number } {
  if (route.length === 0) return { distanceKm: 99, progress: 0 };
  if (route.length === 1) return { distanceKm: haversineDistanceKm(point, route[0]), progress: 0 };

  let bestDist = Number.POSITIVE_INFINITY;
  let bestProgress = 0;
  const totalSegs = route.length - 1;

  for (let i = 0; i < totalSegs; i++) {
    const res = pointToSegmentDistance(point, route[i], route[i + 1]);
    if (res.distanceKm < bestDist) {
      bestDist = res.distanceKm;
      bestProgress = (i + res.t) / totalSegs;
    }
  }
  return { distanceKm: bestDist, progress: bestProgress };
}

export function parseTimeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export interface SearchQuery {
  pickup: GeoPoint;
  drop: GeoPoint;
  departureTime: string;
  flexibleMinutes: number;
  vehiclePreference: 'any' | 'car' | 'bike';
  passengers: number;
  maxBudget: number;
}

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function normalizeWeights(weights: RankingWeights): RankingWeights {
  const sum =
    weights.routeCompatibility +
    weights.pickupDropDistance +
    weights.timeCompatibility +
    weights.detourEfficiency +
    weights.fareCompatibility +
    weights.reliability;
  if (sum <= 0) return DEFAULT_RANKING_WEIGHTS;
  return {
    routeCompatibility: weights.routeCompatibility / sum,
    pickupDropDistance: weights.pickupDropDistance / sum,
    timeCompatibility: weights.timeCompatibility / sum,
    detourEfficiency: weights.detourEfficiency / sum,
    fareCompatibility: weights.fareCompatibility / sum,
    reliability: weights.reliability / sum,
  };
}

export function estimateSeatFare(ride: RideListing, segmentKm: number, detourKm: number, passengersJoining: number): number {
  const totalParticipants = Math.max(1, (ride.totalSeats - ride.availableSeats) + passengersJoining);
  const effectiveKm = Math.max(2, segmentKm + detourKm, ride.baseDistanceKm * 0.65);
  const baseUpkeep = ride.vehicleType === 'bike' ? 14 : 38;
  const fuel = effectiveKm * ride.fuelRatePerKm;
  const tollShare = segmentKm >= 6 ? ride.tollCost : ride.tollCost * 0.4;
  const poolable = (baseUpkeep + fuel + tollShare) * (1 - ride.driverContributionPct / 100);
  const divisor = Math.max(1, totalParticipants);
  return Math.max(ride.vehicleType === 'bike' ? 16 : 24, Math.round(poolable / divisor));
}

export function matchAndRankRides(
  rides: RideListing[],
  query: SearchQuery,
  weightsInput: RankingWeights = DEFAULT_RANKING_WEIGHTS,
  sortBy: SortOption = 'best-match'
): RideMatchResult[] {
  const w = normalizeWeights(weightsInput);
  const passengerTripKm = Math.max(1, haversineDistanceKm(query.pickup, query.drop) * 1.22);
  const wantedMin = parseTimeToMinutes(query.departureTime);

  const candidates = rides
    .filter((ride) => ride.availableSeats >= Math.max(1, query.passengers))
    .filter((ride) => query.vehiclePreference === 'any' || ride.vehicleType === query.vehiclePreference)
    .map((ride): RideMatchResult => {
      const polyline: GeoPoint[] = [ride.origin, ...ride.waypoints, ride.destination];
      const pickupHit = closestPointOnPolyline(query.pickup, polyline);
      const dropHit = closestPointOnPolyline(query.drop, polyline);

      const directionValid = dropHit.progress >= pickupHit.progress - 0.05;
      const rawOverlap = directionValid
        ? Math.max(0.1, Math.min(1, dropHit.progress - pickupHit.progress + 0.12))
        : 0.18;
      const distancePenalty = Math.min(0.45, (pickupHit.distanceKm + dropHit.distanceKm) * 0.045);
      const routeOverlapPct = Math.round(clamp((rawOverlap - distancePenalty) * 100, 12, 99));

      const detourKm = round1(Math.min(ride.maxDetourKm + 2, (pickupHit.distanceKm + dropHit.distanceKm) * 0.65));
      const additionalMinutes = Math.max(1, Math.round(detourKm * 2.8 + (pickupHit.distanceKm > 1 ? 2 : 0)));
      const speedKmPerMin = ride.vehicleType === 'bike' ? 0.44 : 0.38;
      const estimatedJourneyMinutes = Math.max(8, Math.round(passengerTripKm / speedKmPerMin + additionalMinutes));

      const rideMin = parseTimeToMinutes(ride.departureTime);
      const timeDiffMin = Math.abs(rideMin - wantedMin);
      const combinedFlex = Math.max(10, query.flexibleMinutes + ride.flexibleMinutes);

      const estimatedFare = estimateSeatFare(ride, passengerTripKm, detourKm, query.passengers);

      // Sub-scores (0 - 100)
      const routeScore = directionValid ? routeOverlapPct : Math.max(15, routeOverlapPct - 30);
      const distanceScore = clamp(100 - (pickupHit.distanceKm + dropHit.distanceKm) * 12, 10, 100);
      const timeScore =
        timeDiffMin <= combinedFlex
          ? clamp(100 - (timeDiffMin / combinedFlex) * 35, 65, 100)
          : clamp(65 - (timeDiffMin - combinedFlex) * 1.1, 10, 65);
      const detourScore =
        detourKm <= ride.maxDetourKm
          ? clamp(100 - (detourKm / Math.max(1, ride.maxDetourKm)) * 40, 55, 100)
          : clamp(50 - (detourKm - ride.maxDetourKm) * 15, 10, 50);
      const fareScore =
        estimatedFare <= query.maxBudget
          ? clamp(100 - (estimatedFare / Math.max(20, query.maxBudget)) * 28, 68, 100)
          : clamp(68 - (estimatedFare - query.maxBudget) * 0.8, 15, 68);
      const reliabilityScore = clamp(ride.driverReliability + (ride.driverVerified ? 5 : 0), 20, 100);

      const compatibilityPct = Math.round(
        clamp(
          routeScore * w.routeCompatibility +
            distanceScore * w.pickupDropDistance +
            timeScore * w.timeCompatibility +
            detourScore * w.detourEfficiency +
            fareScore * w.fareCompatibility +
            reliabilityScore * w.reliability,
          15,
          99
        )
      );

      let matchType: RideMatchResult['matchType'] = 'Nearby corridor';
      if (pickupHit.distanceKm <= 0.8 && dropHit.distanceKm <= 0.8 && routeOverlapPct >= 80) {
        matchType = 'Exact route';
      } else if (routeOverlapPct >= 52 && directionValid) {
        matchType = 'Partial overlap';
      }

      const explanations: string[] = [];
      if (routeOverlapPct >= 75) {
        explanations.push(`${routeOverlapPct}% of your journey sits directly along this driver's route.`);
      } else {
        explanations.push(`Partial corridor overlap (${routeOverlapPct}%) with a ${detourKm} km detour.`);
      }
      if (pickupHit.distanceKm <= 1.0) {
        explanations.push(`Pickup is only ${round1(pickupHit.distanceKm)} km from the planned corridor.`);
      } else {
        explanations.push(`Pickup lies ${round1(pickupHit.distanceKm)} km off the main line.`);
      }
      if (timeDiffMin <= query.flexibleMinutes) {
        explanations.push(`Departs ${timeDiffMin === 0 ? 'right on your target time' : `${timeDiffMin} min from target`} (inside your flexible window).`);
      } else {
        explanations.push(`Departs ${timeDiffMin} min away from your preferred time.`);
      }
      if (ride.driverVerified) {
        explanations.push(`Verified commuter account with ${ride.driverReliability}% completed-ride reliability.`);
      }

      return {
        ride,
        rank: 1,
        compatibilityPct,
        matchType,
        pickupDistanceKm: round1(pickupHit.distanceKm),
        dropDistanceKm: round1(dropHit.distanceKm),
        routeOverlapPct,
        detourKm,
        additionalMinutes,
        estimatedJourneyMinutes,
        estimatedFare,
        scoreBreakdown: {
          routeCompatibility: Math.round(routeScore),
          pickupDropDistance: Math.round(distanceScore),
          timeCompatibility: Math.round(timeScore),
          detourEfficiency: Math.round(detourScore),
          fareCompatibility: Math.round(fareScore),
          reliability: Math.round(reliabilityScore),
        },
        explanations,
      };
    });

  candidates.sort((a, b) => {
    switch (sortBy) {
      case 'closest-pickup':
        return a.pickupDistanceKm - b.pickupDistanceKm;
      case 'lowest-cost':
        return a.estimatedFare - b.estimatedFare;
      case 'earliest-departure':
        return parseTimeToMinutes(a.ride.departureTime) - parseTimeToMinutes(b.ride.departureTime);
      case 'highest-reliability':
        return b.ride.driverReliability - a.ride.driverReliability;
      case 'best-match':
      default:
        return b.compatibilityPct - a.compatibilityPct;
    }
  });

  return candidates.map((item, idx) => ({ ...item, rank: idx + 1 }));
}
