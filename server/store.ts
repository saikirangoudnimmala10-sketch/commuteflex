import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createInitialSeedState } from '../src/data/seed';
import type { CommuteAppState, GeoPoint, VehicleType } from '../src/types/commute';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface DriverRecord {
  id: string;
  userId: string;
  name: string;
  licenseNumber: string;
  verified: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  registeredAt: string;
}

export interface VehicleRecord {
  id: string;
  driverId: string;
  type: VehicleType;
  model: string;
  plate: string;
  capacity: number;
  verified: boolean;
}

export interface RecurringRideRecord {
  id: string;
  driverId: string;
  origin: GeoPoint;
  destination: GeoPoint;
  departureTime: string;
  days: string[];
  vehicleType: VehicleType;
  seats: number;
  active: boolean;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  bookingRef?: string;
  userId: string;
  amount: number;
  currency: 'INR';
  method: string;
  status: 'created' | 'verified' | 'refunded' | 'failed';
  providerRef: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  bookingRef: string;
  amount: number;
  reason: string;
  status: 'requested' | 'processed' | 'rejected';
  createdAt: string;
}

export interface RewardAccount {
  userId: string;
  coins: number;
  dailyStreak: number;
  weeklyStreak: number;
  referralCode: string;
  referredBy?: string;
  claimedReferrals: string[];
  usedCoupons: string[];
  lastActivityDate: string;
}

export interface RewardTransaction {
  id: string;
  userId: string;
  coins: number;
  reason: string;
  createdAt: string;
}

export interface CouponRecord {
  code: string;
  discountAmount: number;
  minFare: number;
  studentOnly: boolean;
  expiresAt: string;
  active: boolean;
}

export interface StudentVerificationRecord {
  id: string;
  userId: string;
  institutionEmail: string;
  institutionName: string;
  status: 'pending' | 'verified' | 'rejected';
  submittedAt: string;
}

export interface ExtendedBackendState {
  app: CommuteAppState;
  drivers: DriverRecord[];
  vehicles: VehicleRecord[];
  recurringRides: RecurringRideRecord[];
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  rewardAccounts: Record<string, RewardAccount>;
  rewardTransactions: RewardTransaction[];
  coupons: CouponRecord[];
  studentVerifications: StudentVerificationRecord[];
  webhookEventsSeen: string[];
}

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'commuteflex-state.json');
const EXT_FILE = path.join(DATA_DIR, 'commuteflex-backend.json');

function createInitialExtensions(base: CommuteAppState): ExtendedBackendState {
  const uid = base.profile.id;
  return {
    app: base,
    drivers: [
      {
        id: 'drv-aarav',
        userId: 'drv-aarav',
        name: 'Aarav Mehta',
        licenseNumber: 'TS09-XXXX-4120',
        verified: true,
        verificationStatus: 'verified',
        registeredAt: '2026-09-12T08:00:00Z',
      },
      {
        id: 'drv-divya',
        userId: 'drv-divya',
        name: 'Divya Nair',
        licenseNumber: 'TS07-XXXX-8812',
        verified: true,
        verificationStatus: 'verified',
        registeredAt: '2026-10-03T09:15:00Z',
      },
    ],
    vehicles: [
      { id: 'veh-1', driverId: 'drv-aarav', type: 'car', model: 'Tata Nexon EV', plate: 'TS 09 EV 4120', capacity: 4, verified: true },
      { id: 'veh-2', driverId: 'drv-divya', type: 'car', model: 'Honda Amaze', plate: 'TS 07 JC 8812', capacity: 3, verified: true },
    ],
    recurringRides: [
      {
        id: 'rec-1',
        driverId: 'drv-aarav',
        origin: base.rides[0].origin,
        destination: base.rides[0].destination,
        departureTime: '08:45',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        vehicleType: 'car',
        seats: 2,
        active: true,
        createdAt: '2026-11-01T08:00:00Z',
      },
    ],
    payments: base.wallet.transactions.map((tx) => ({
      id: `pay-${tx.id}`,
      bookingRef: tx.reference,
      userId: uid,
      amount: Math.abs(tx.amount),
      currency: 'INR' as const,
      method: tx.paymentMethod,
      status: tx.status === 'refunded' ? 'refunded' : 'verified',
      providerRef: tx.reference,
      idempotencyKey: tx.idempotencyKey,
      createdAt: tx.createdAt,
    })),
    refunds: [],
    rewardAccounts: {
      [uid]: {
        userId: uid,
        coins: 420,
        dailyStreak: 4,
        weeklyStreak: 3,
        referralCode: 'ANANYA-CF',
        claimedReferrals: [],
        usedCoupons: [],
        lastActivityDate: '2026-12-19',
      },
    },
    rewardTransactions: [
      { id: 'rtx-1', userId: uid, coins: 120, reason: 'Completed 3 eco-pool weekday rides', createdAt: '2026-12-18T18:00:00Z' },
      { id: 'rtx-2', userId: uid, coins: 300, reason: 'University verification bonus', createdAt: '2026-12-10T10:00:00Z' },
    ],
    coupons: [
      { code: 'STUDENT20', discountAmount: 20, minFare: 25, studentOnly: true, expiresAt: '2027-06-30T23:59:59Z', active: true },
      { code: 'POOL10', discountAmount: 10, minFare: 20, studentOnly: false, expiresAt: '2027-03-31T23:59:59Z', active: true },
    ],
    studentVerifications: [
      {
        id: 'sv-1',
        userId: uid,
        institutionEmail: base.profile.email,
        institutionName: 'IIIT Hyderabad',
        status: 'verified',
        submittedAt: '2026-11-15T12:00:00Z',
      },
    ],
    webhookEventsSeen: [],
  };
}

function writeFileAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function loadBackendStore(): ExtendedBackendState {
  let baseApp: CommuteAppState;
  try {
    baseApp = fs.existsSync(STATE_FILE)
      ? (JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) as CommuteAppState)
      : createInitialSeedState();
  } catch {
    baseApp = createInitialSeedState();
  }

  try {
    if (fs.existsSync(EXT_FILE)) {
      const ext = JSON.parse(fs.readFileSync(EXT_FILE, 'utf-8')) as ExtendedBackendState;
      ext.app = baseApp;
      return ext;
    }
  } catch {
    // re-initialize extension layer while preserving baseApp
  }

  const fresh = createInitialExtensions(baseApp);
  saveBackendStore(fresh);
  return fresh;
}

export function saveBackendStore(store: ExtendedBackendState): void {
  try {
    store.app.lastSyncedAt = new Date().toISOString();
    writeFileAtomic(STATE_FILE, store.app);
    writeFileAtomic(EXT_FILE, { ...store, app: undefined });
  } catch (err) {
    console.warn('Backend store persistence skipped:', err);
  }
}
