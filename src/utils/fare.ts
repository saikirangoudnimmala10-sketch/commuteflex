import type {
  FareBreakdown,
  FareLockRecord,
  PaymentMode,
  RewardRank,
  VehicleType,
  WalletTransaction,
} from '../types/commute';

export interface FareCalcInput {
  distanceKm: number;
  vehicleType: VehicleType;
  tollCost: number;
  detourKm: number;
  sharedExtras?: number;
  driverContributionPct: number;
  participantCount: number;
}

export function calculateFairFare(input: FareCalcInput): FareBreakdown {
  const safeDistance = Math.max(1, Number(input.distanceKm) || 1);
  const safeDetour = Math.max(0, Number(input.detourKm) || 0);
  const safeParticipants = Math.max(1, Math.min(6, Math.floor(input.participantCount || 1)));
  const driverPct = Math.max(0, Math.min(60, Number(input.driverContributionPct) || 0));

  const fuelRate = input.vehicleType === 'bike' ? 3.2 : 8.5;
  const fuelCost = Math.round(safeDistance * fuelRate);
  const detourCost = Math.round(safeDetour * fuelRate * 0.9);
  const tollCost = Math.max(0, Math.round(input.tollCost || 0));
  const sharedExtras = Math.max(0, Math.round(input.sharedExtras || 0));

  const grossTripCost = fuelCost + tollCost + detourCost + sharedExtras;
  const driverShare = Math.round((grossTripCost * driverPct) / 100);
  const totalPoolableCost = Math.max(0, grossTripCost - driverShare);
  const perPassengerFare = Math.max(15, Math.ceil(totalPoolableCost / safeParticipants));

  return {
    distanceKm: Math.round(safeDistance * 10) / 10,
    fuelCost,
    tollCost,
    detourCost,
    sharedExtras,
    driverShare,
    totalPoolableCost,
    participantCount: safeParticipants,
    perPassengerFare,
    formulaVersion: 'fair-split-1.0',
    calculatedAt: new Date().toISOString(),
  };
}

export function createFareLock(params: {
  bookingRef: string;
  rideId: string;
  currentUserId: string;
  currentUserName: string;
  coPassengers: Array<{ userId: string; name: string; paymentMode: PaymentMode }>;
  agreedFarePerPassenger: number;
  paymentMode: PaymentMode;
}): FareLockRecord {
  const participants = [
    {
      userId: params.currentUserId,
      name: params.currentUserName,
      agreedFare: params.agreedFarePerPassenger,
      status: 'confirmed' as const,
      paymentMode: params.paymentMode,
    },
    ...params.coPassengers.map((p) => ({
      userId: p.userId,
      name: p.name,
      agreedFare: params.agreedFarePerPassenger,
      status: 'confirmed' as const,
      paymentMode: p.paymentMode,
    })),
  ];

  const count = participants.length;
  return {
    id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    bookingRef: params.bookingRef,
    rideId: params.rideId,
    status: 'locked',
    lockedAt: new Date().toISOString(),
    originalParticipantCount: count,
    agreedFarePerPassenger: params.agreedFarePerPassenger,
    driverSettlement: count * params.agreedFarePerPassenger,
    cancellationPolicy:
      'Remaining riders never pay more than their locked fare without explicit consent. If a rider cancels, replacement search runs automatically; any shortfall follows the pre-agreed cancellation charge funded by the cancelling rider.',
    replacementStatus: 'All locked seats confirmed.',
    protectionReserveFundedBy: 'Pre-agreed cancelling-rider fee (no silent platform subsidy claim)',
    participants,
    auditLog: [
      {
        timestamp: new Date().toISOString(),
        event: 'Fare locked',
        detail: `${count} rider(s) confirmed ₹${params.agreedFarePerPassenger} each under FareLock terms.`,
      },
    ],
  };
}

/**
 * Transitions a FareLock when a co-passenger cancels.
 * Critical invariant: remaining participants' agreedFare NEVER silently increases.
 */
export function applyCoPassengerCancellation(record: FareLockRecord, cancelledUserId: string): FareLockRecord {
  const target = record.participants.find((p) => p.userId === cancelledUserId);
  if (!target || target.status === 'cancelled') return record;

  const updatedParticipants = record.participants.map((p) =>
    p.userId === cancelledUserId ? { ...p, status: 'cancelled' as const } : p
  );

  return {
    ...record,
    status: 'searching_replacement',
    replacementStatus: `Searching for a replacement for ${target.name}. Your fare stays locked at ₹${record.agreedFarePerPassenger}.`,
    participants: updatedParticipants,
    auditLog: [
      ...record.auditLog,
      {
        timestamp: new Date().toISOString(),
        event: 'Participant cancelled',
        detail: `${target.name} cancelled. Remaining riders remain locked at ₹${record.agreedFarePerPassenger}; automatic replacement matching started.`,
      },
    ],
  };
}

export function applyReplacementFound(record: FareLockRecord, replacementName: string): FareLockRecord {
  const idx = record.participants.findIndex((p) => p.status === 'cancelled');
  if (idx === -1) return record;

  const updatedParticipants = record.participants.map((p, i) =>
    i === idx
      ? {
          userId: `rep_${Date.now()}`,
          name: replacementName,
          agreedFare: record.agreedFarePerPassenger,
          status: 'replacement' as const,
          paymentMode: 'prepaid' as const,
        }
      : p
  );

  return {
    ...record,
    status: 'replacement_found',
    replacementStatus: `Replacement confirmed: ${replacementName}. Fare remains ₹${record.agreedFarePerPassenger} for everyone.`,
    participants: updatedParticipants,
    auditLog: [
      ...record.auditLog,
      {
        timestamp: new Date().toISOString(),
        event: 'Replacement confirmed',
        detail: `${replacementName} filled the open seat at ₹${record.agreedFarePerPassenger}. Full driver settlement restored.`,
      },
    ],
  };
}

export function hasDuplicateIdempotencyKey(existing: WalletTransaction[], key: string): boolean {
  return existing.some((tx) => tx.idempotencyKey === key);
}

export function getRewardRankForPoints(points: number): {
  rank: RewardRank;
  nextRank: RewardRank | null;
  nextThreshold: number;
  progressPct: number;
} {
  const tiers: Array<{ rank: RewardRank; min: number }> = [
    { rank: 'Bronze', min: 0 },
    { rank: 'Silver', min: 500 },
    { rank: 'Gold', min: 1500 },
    { rank: 'Platinum', min: 3000 },
    { rank: 'Diamond', min: 6000 },
  ];

  let currentIdx = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (points >= tiers[i].min) currentIdx = i;
  }

  const current = tiers[currentIdx];
  const next = tiers[currentIdx + 1] ?? null;
  if (!next) {
    return { rank: current.rank, nextRank: null, nextThreshold: current.min, progressPct: 100 };
  }
  const span = next.min - current.min;
  const pct = Math.max(0, Math.min(100, Math.round(((points - current.min) / span) * 100)));
  return { rank: current.rank, nextRank: next.rank, nextThreshold: next.min, progressPct: pct };
}
