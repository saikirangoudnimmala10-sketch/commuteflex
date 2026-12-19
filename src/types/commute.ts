export type VehicleType = 'car' | 'bike';
export type PaymentMode = 'prepaid' | 'postpaid';
export type RewardRank = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';
export type ThemeId =
  | 'sakura-dream'
  | 'neon-tokyo'
  | 'cyber-city'
  | 'sky-adventure'
  | 'midnight-galaxy'
  | 'minimal-pastel'
  | 'sunset-journey'
  | 'forest-spirit';
export type SupportedLanguage = 'en' | 'te' | 'hi' | 'ur';
export type MiloMood = 'happy' | 'thinking' | 'confused' | 'helpful' | 'safety-alert';
export type NavTab = 'home' | 'explore' | 'rides' | 'wallet' | 'profile';
export type SortOption = 'best-match' | 'closest-pickup' | 'lowest-cost' | 'earliest-departure' | 'highest-reliability';

export interface GeoPoint {
  name: string;
  area: string;
  lat: number;
  lng: number;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  verified: boolean;
  consentGiven: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: 'commuter' | 'driver' | 'admin';
  verified: boolean;
  verificationLabel: string;
  communityName: string;
  avatarUrl: string;
  xp: number;
  rewardPoints: number;
  rank: RewardRank;
  completedRides: number;
  co2SavedKg: number;
  reliabilityScore: number;
  cancellationsCount: number;
  postpaidEligible: boolean;
  postpaidLimit: number;
  premiumActive: boolean;
  activeTheme: ThemeId;
  unlockedThemes: ThemeId[];
  language: SupportedLanguage;
  personalizedRecs: boolean;
  reducedMotion: boolean;
  lowPowerMode: boolean;
  batteryThresholds: {
    reminder: number;
    strong: number;
    critical: number;
  };
  autoBatteryAlert: boolean;
  smsFallback: boolean;
  emergencyContacts: EmergencyContact[];
  savedRoutes: Array<{ id: string; from: string; to: string; typicalTime: string; days: string }>;
}

export interface RideListing {
  id: string;
  driverId: string;
  driverName: string;
  driverVerified: boolean;
  driverReliability: number;
  driverCompletedRides: number;
  driverAvatarSeed: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  vehiclePlate: string;
  origin: GeoPoint;
  destination: GeoPoint;
  waypoints: GeoPoint[];
  departureTime: string; // HH:MM
  travelDate: string; // YYYY-MM-DD
  flexibleMinutes: number;
  totalSeats: number;
  availableSeats: number;
  maxDetourKm: number;
  baseDistanceKm: number;
  fuelRatePerKm: number;
  tollCost: number;
  driverContributionPct: number;
  recurringDays: string[];
  communityTag: string;
  notes: string;
  allowPostpaid: boolean;
  pickupPhotoUrl?: string;
}

export interface RankingWeights {
  routeCompatibility: number;
  pickupDropDistance: number;
  timeCompatibility: number;
  detourEfficiency: number;
  fareCompatibility: number;
  reliability: number;
}

export interface RideMatchResult {
  ride: RideListing;
  rank: number;
  compatibilityPct: number;
  matchType: 'Exact route' | 'Partial overlap' | 'Nearby corridor';
  pickupDistanceKm: number;
  dropDistanceKm: number;
  routeOverlapPct: number;
  detourKm: number;
  additionalMinutes: number;
  estimatedJourneyMinutes: number;
  estimatedFare: number;
  scoreBreakdown: {
    routeCompatibility: number;
    pickupDropDistance: number;
    timeCompatibility: number;
    detourEfficiency: number;
    fareCompatibility: number;
    reliability: number;
  };
  explanations: string[];
}

export interface FareBreakdown {
  distanceKm: number;
  fuelCost: number;
  tollCost: number;
  detourCost: number;
  sharedExtras: number;
  driverShare: number;
  totalPoolableCost: number;
  participantCount: number;
  perPassengerFare: number;
  formulaVersion: string;
  calculatedAt: string;
}

export interface FareLockParticipant {
  userId: string;
  name: string;
  agreedFare: number;
  status: 'confirmed' | 'cancelled' | 'replacement';
  paymentMode: PaymentMode;
}

export interface FareLockRecord {
  id: string;
  bookingRef: string;
  rideId: string;
  status: 'locked' | 'searching_replacement' | 'replacement_found' | 'settled_pre_agreed' | 'disputed';
  lockedAt: string;
  originalParticipantCount: number;
  agreedFarePerPassenger: number;
  driverSettlement: number;
  cancellationPolicy: string;
  replacementStatus: string;
  protectionReserveFundedBy: string;
  participants: FareLockParticipant[];
  auditLog: Array<{ timestamp: string; event: string; detail: string }>;
}

export interface BookingRecord {
  id: string;
  bookingRef: string;
  rideId: string;
  passengerId: string;
  driverName: string;
  driverVerified: boolean;
  vehicleLabel: string;
  pickup: GeoPoint;
  drop: GeoPoint;
  travelDate: string;
  departureTime: string;
  seats: number;
  status: 'confirmed' | 'active' | 'completed' | 'cancelled';
  paymentMode: PaymentMode;
  paymentStatus: 'paid' | 'due_after_ride' | 'refunded';
  dueDate?: string;
  fareBreakdown: FareBreakdown;
  fareLock: FareLockRecord;
  pickupPhotoUrl?: string;
  lastSyncedAt: string;
}

export interface WalletTransaction {
  id: string;
  idempotencyKey: string;
  type: 'topup' | 'prepaid_booking' | 'postpaid_settlement' | 'refund' | 'reward_bonus' | 'membership';
  title: string;
  amount: number; // positive credit, negative debit
  status: 'completed' | 'pending' | 'refunded';
  paymentMethod: string;
  reference: string;
  createdAt: string;
}

export interface WalletAccount {
  balance: number;
  pendingAmount: number;
  postpaidDue: number;
  postpaidNextDeadline?: string;
  transactions: WalletTransaction[];
}

export interface CommuteCircle {
  id: string;
  name: string;
  category: 'College' | 'Office' | 'Residential' | 'Local Group';
  verified: boolean;
  memberCount: number;
  joined: boolean;
  corridor: string;
  activeChallenge: string;
  challengeProgressPct: number;
  announcement: string;
  topContributor: string;
}

export interface SafetyAlertLog {
  id: string;
  createdAt: string;
  batteryPct: number;
  triggerType: 'low_battery_auto' | 'manual_share_trip' | 'test_drill';
  locationLabel: string;
  mapLink: string;
  isLiveLocation: boolean;
  contactsNotified: Array<{ name: string; channel: 'Push' | 'SMS Fallback'; status: 'sent' | 'queued_offline' }>;
  activeRideRef?: string;
}

export interface DisputeRecord {
  id: string;
  bookingRef: string;
  category: 'FareLock recalculation' | 'Cancellation record' | 'No-show report' | 'Payment refund';
  description: string;
  status: 'open' | 'under_review' | 'resolved';
  createdAt: string;
  resolutionNote?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: 'booking' | 'farelock' | 'payment' | 'safety' | 'reward';
  createdAt: string;
  read: boolean;
}

export interface MiloMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  mood?: MiloMood;
  createdAt: string;
  pendingAction?: {
    type: 'book' | 'navigate';
    label: string;
    targetTab?: NavTab;
  };
  source: 'automated_assistant';
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  community: string;
  rank: RewardRank;
  points: number;
  co2SavedKg: number;
  isCurrentUser?: boolean;
}

export interface CommuteAppState {
  profile: UserProfile;
  rides: RideListing[];
  bookings: BookingRecord[];
  wallet: WalletAccount;
  circles: CommuteCircle[];
  safetyAlerts: SafetyAlertLog[];
  disputes: DisputeRecord[];
  notifications: AppNotification[];
  leaderboard: LeaderboardEntry[];
  rankingWeights: RankingWeights;
  platformStats: {
    totalUsers: number;
    verifiedDrivers: number;
    activeFareLocks: number;
    openDisputes: number;
    flaggedRewards: number;
    monthlyPoolSavings: number;
  };
  lastSyncedAt: string;
}
