import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCoPassengerCancellation,
  applyReplacementFound,
  calculateFairFare,
  createFareLock,
  getRewardRankForPoints,
  hasDuplicateIdempotencyKey,
} from './fare';

test('calculateFairFare splits fuel, tolls, and detour fairly minus driver share', () => {
  const breakdown = calculateFairFare({
    distanceKm: 10,
    vehicleType: 'car',
    tollCost: 20,
    detourKm: 2,
    driverContributionPct: 25,
    participantCount: 3,
  });
  // Fuel 85 + Toll 20 + Detour round(2*8.5*0.9=15.3)=15 => gross 120, driver 30, poolable 90 => 30 each
  assert.equal(breakdown.fuelCost, 85);
  assert.equal(breakdown.driverShare, 30);
  assert.equal(breakdown.totalPoolableCost, 90);
  assert.equal(breakdown.perPassengerFare, 30);
});

test('FareLock never silently increases remaining passenger fare when someone cancels', () => {
  const locked = createFareLock({
    bookingRef: 'CF-1042',
    rideId: 'r1',
    currentUserId: 'u1',
    currentUserName: 'Ananya',
    coPassengers: [{ userId: 'u2', name: 'Rohan', paymentMode: 'prepaid' }],
    agreedFarePerPassenger: 48,
    paymentMode: 'prepaid',
  });
  const afterCancel = applyCoPassengerCancellation(locked, 'u2');
  assert.equal(afterCancel.status, 'searching_replacement');
  assert.equal(afterCancel.agreedFarePerPassenger, 48);
  const remaining = afterCancel.participants.find((p) => p.userId === 'u1');
  assert.equal(remaining?.agreedFare, 48);

  const afterReplacement = applyReplacementFound(afterCancel, 'Sneha');
  assert.equal(afterReplacement.status, 'replacement_found');
  assert.equal(afterReplacement.agreedFarePerPassenger, 48);
  assert.equal(afterReplacement.auditLog.length, 3);
});

test('duplicate idempotency key is detected', () => {
  const txs = [
    {
      id: 't1',
      idempotencyKey: 'idem_abc',
      type: 'topup' as const,
      title: 'Added funds',
      amount: 300,
      status: 'completed' as const,
      paymentMethod: 'UPI',
      reference: 'UPI-1',
      createdAt: '2026-12-19T00:00:00Z',
    },
  ];
  assert.equal(hasDuplicateIdempotencyKey(txs, 'idem_abc'), true);
  assert.equal(hasDuplicateIdempotencyKey(txs, 'idem_xyz'), false);
});

test('reward rank tiers compute accurately', () => {
  assert.equal(getRewardRankForPoints(120).rank, 'Bronze');
  assert.equal(getRewardRankForPoints(750).rank, 'Silver');
  assert.equal(getRewardRankForPoints(1600).rank, 'Gold');
  assert.equal(getRewardRankForPoints(3400).rank, 'Platinum');
  assert.equal(getRewardRankForPoints(6500).rank, 'Diamond');
  assert.equal(getRewardRankForPoints(6500).nextRank, null);
});
