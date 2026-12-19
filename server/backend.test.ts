import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { rankRidesDistanceFirst } from './ranking';
import { decodeJwtClaimsSafely, isValidHHMM, sanitizeText, verifyWebhookSignature } from './middleware';
import type { RideListing } from '../src/types/commute';

const testRides: RideListing[] = [
  {
    id: 'far',
    driverId: 'd-far',
    driverName: 'Far Driver',
    driverVerified: true,
    driverReliability: 99,
    driverCompletedRides: 80,
    driverAvatarSeed: 'FD',
    vehicleType: 'car',
    vehicleModel: 'Sedan',
    vehiclePlate: 'TS 09 AA 0001',
    origin: { name: 'Kukatpally', area: 'KPHB', lat: 17.4933, lng: 78.3996 },
    destination: { name: 'HITEC', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
    waypoints: [],
    departureTime: '08:45',
    travelDate: '2026-12-20',
    flexibleMinutes: 15,
    totalSeats: 4,
    availableSeats: 2,
    maxDetourKm: 2,
    baseDistanceKm: 9,
    fuelRatePerKm: 8.5,
    tollCost: 0,
    driverContributionPct: 25,
    recurringDays: ['Mon'],
    communityTag: 'Test',
    notes: '',
    allowPostpaid: true,
  },
  {
    id: 'near',
    driverId: 'd-near',
    driverName: 'Near Driver',
    driverVerified: true,
    driverReliability: 90,
    driverCompletedRides: 20,
    driverAvatarSeed: 'ND',
    vehicleType: 'car',
    vehicleModel: 'EV Hatch',
    vehiclePlate: 'TS 09 AA 0002',
    origin: { name: 'Gachibowli Circle', area: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
    destination: { name: 'HITEC', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
    waypoints: [],
    departureTime: '08:50',
    travelDate: '2026-12-20',
    flexibleMinutes: 15,
    totalSeats: 4,
    availableSeats: 2,
    maxDetourKm: 2,
    baseDistanceKm: 4.5,
    fuelRatePerKm: 8.5,
    tollCost: 0,
    driverContributionPct: 25,
    recurringDays: ['Mon'],
    communityTag: 'Test',
    notes: '',
    allowPostpaid: true,
  },
];

test('distance-first ranking prioritizes lowest pickup distance over reliability', () => {
  const ranked = rankRidesDistanceFirst(testRides, {
    pickup: { name: 'Gachibowli Circle', area: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
    drop: { name: 'HITEC', area: 'Madhapur', lat: 17.4504, lng: 78.3808 },
    departureTime: '08:45',
    flexibleMinutes: 20,
    vehiclePreference: 'any',
    passengers: 1,
    maxBudget: 150,
  });
  assert.equal(ranked[0].ride.id, 'near');
  assert.equal(ranked[0].pickupDistanceKm, 0);
  assert.ok(ranked[0].pickupDistanceKm < ranked[1].pickupDistanceKm);
});

test('HMAC payment webhook verifier accepts valid signature and rejects tampering', () => {
  const secret = 'test_webhook_secret_key_123';
  const payload = JSON.stringify({ eventId: 'evt_1', amount: 250 });
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(verifyWebhookSignature(payload, sig, secret).valid, true);
  assert.equal(verifyWebhookSignature(payload, `sha256=${sig}`, secret).valid, true);
  assert.equal(verifyWebhookSignature(payload, 'bad_signature', secret).valid, false);
  assert.equal(verifyWebhookSignature(payload, sig, undefined).valid, false);
});

test('input validation helpers sanitize HTML and enforce HH:MM', () => {
  assert.equal(sanitizeText('<b>hello</b>'), 'bhello/b');
  assert.equal(isValidHHMM('08:45'), true);
  assert.equal(isValidHHMM('25:99'), false);
});

test('decodeJwtClaimsSafely parses valid structure and flags expired tokens', () => {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'u123', email: 'test@example.com', exp: Math.floor(Date.now() / 1000) - 60 })).toString('base64url');
  const token = `${header}.${payload}.sig`;
  const result = decodeJwtClaimsSafely(token);
  assert.equal(result.validFormat, true);
  assert.equal(result.uid, 'u123');
  assert.equal(result.expired, true);
});
