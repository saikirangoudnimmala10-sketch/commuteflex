import test from 'node:test';
import assert from 'node:assert/strict';
import { haversineDistanceKm, matchAndRankRides, DEFAULT_RANKING_WEIGHTS } from './matching';
import type { RideListing } from '../types/commute';

const sampleRides: RideListing[] = [
  {
    id: 'r1',
    driverId: 'd1',
    driverName: 'Aarav',
    driverVerified: true,
    driverReliability: 96,
    driverCompletedRides: 48,
    driverAvatarSeed: 'AV',
    vehicleType: 'car',
    vehicleModel: 'Hyundai i20 EV',
    vehiclePlate: 'TS 09 EX 4120',
    origin: { name: 'Gachibowli Circle', area: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
    destination: { name: 'HITEC Cyber Towers', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
    waypoints: [{ name: 'Biodiversity Park', area: 'Raidurg', lat: 17.4435, lng: 78.366 }],
    departureTime: '08:45',
    travelDate: '2026-12-20',
    flexibleMinutes: 15,
    totalSeats: 4,
    availableSeats: 2,
    maxDetourKm: 2.5,
    baseDistanceKm: 5.8,
    fuelRatePerKm: 8.5,
    tollCost: 0,
    driverContributionPct: 25,
    recurringDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    communityTag: 'IIIT & Cyberabad Loop',
    notes: 'Quiet morning commute.',
    allowPostpaid: true,
  },
  {
    id: 'r2',
    driverId: 'd2',
    driverName: 'Kavya',
    driverVerified: true,
    driverReliability: 91,
    driverCompletedRides: 22,
    driverAvatarSeed: 'KV',
    vehicleType: 'bike',
    vehicleModel: 'Ather 450X',
    vehiclePlate: 'TS 07 HM 9021',
    origin: { name: 'Kondapur X Roads', area: 'Kondapur', lat: 17.4698, lng: 78.3578 },
    destination: { name: 'Banjara Hills Rd 12', area: 'Banjara Hills', lat: 17.4156, lng: 78.4347 },
    waypoints: [{ name: 'Jubilee Checkpost', area: 'Jubilee Hills', lat: 17.429, lng: 78.409 }],
    departureTime: '09:30',
    travelDate: '2026-12-20',
    flexibleMinutes: 10,
    totalSeats: 2,
    availableSeats: 1,
    maxDetourKm: 1.5,
    baseDistanceKm: 11.4,
    fuelRatePerKm: 3.2,
    tollCost: 0,
    driverContributionPct: 20,
    recurringDays: ['Mon', 'Wed', 'Fri'],
    communityTag: 'West Hyd Bike Pool',
    notes: 'Extra helmet provided.',
    allowPostpaid: false,
  },
];

test('haversineDistanceKm calculates realistic distance between Hyderabad landmarks', () => {
  const km = haversineDistanceKm(
    { lat: 17.4401, lng: 78.3489 },
    { lat: 17.4504, lng: 78.3808 }
  );
  assert.ok(km > 3.0 && km < 4.2, `expected ~3.6 km, got ${km}`);
});

test('exact route corridor ranks ahead of distant corridor on best match', () => {
  const results = matchAndRankRides(
    sampleRides,
    {
      pickup: { name: 'Gachibowli Circle', area: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
      drop: { name: 'HITEC Cyber Towers', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
      departureTime: '08:45',
      flexibleMinutes: 15,
      vehiclePreference: 'any',
      passengers: 1,
      maxBudget: 120,
    },
    DEFAULT_RANKING_WEIGHTS,
    'best-match'
  );
  assert.equal(results.length, 2);
  assert.equal(results[0].ride.id, 'r1');
  assert.equal(results[0].rank, 1);
  assert.equal(results[0].matchType, 'Exact route');
  assert.ok(results[0].compatibilityPct > results[1].compatibilityPct);
});

test('vehicle preference filter excludes non-matching vehicle types', () => {
  const results = matchAndRankRides(
    sampleRides,
    {
      pickup: { name: 'Gachibowli Circle', area: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
      drop: { name: 'HITEC Cyber Towers', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
      departureTime: '08:45',
      flexibleMinutes: 30,
      vehiclePreference: 'bike',
      passengers: 1,
      maxBudget: 120,
    },
    DEFAULT_RANKING_WEIGHTS,
    'lowest-cost'
  );
  assert.equal(results.length, 1);
  assert.equal(results[0].ride.vehicleType, 'bike');
});
