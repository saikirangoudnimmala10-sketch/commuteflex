import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  applyCoPassengerCancellation,
  applyReplacementFound,
  calculateFairFare,
  createFareLock,
  getRewardRankForPoints,
  hasDuplicateIdempotencyKey,
} from './src/utils/fare';
import type { PaymentMode, RankingWeights, SupportedLanguage } from './src/types/commute';
import {
  corsMiddleware,
  createRateLimiter,
  decodeJwtClaimsSafely,
  isSafeImageMime,
  isValidCoord,
  isValidHHMM,
  parseBearerToken,
  requestLogger,
  requireAdminAccess,
  sanitizeText,
  securityHeaders,
  verifyWebhookSignature,
} from './server/middleware';
import { computeRoadRouteIfConfigured, rankRidesDistanceFirst } from './server/ranking';
import { loadBackendStore, saveBackendStore } from './server/store';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const store = loadBackendStore();
const appState = store.app;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function syncUserRank(): void {
  const rankInfo = getRewardRankForPoints(appState.profile.xp);
  appState.profile.rank = rankInfo.rank;
  appState.profile.rewardPoints = appState.profile.xp;
  appState.leaderboard = appState.leaderboard
    .map((entry) =>
      entry.isCurrentUser
        ? { ...entry, points: appState.profile.xp, rank: rankInfo.rank, co2SavedKg: appState.profile.co2SavedKg }
        : entry
    )
    .sort((a, b) => b.points - a.points);
}

function grantCoins(userId: string, coins: number, reason: string): void {
  if (!store.rewardAccounts[userId]) {
    store.rewardAccounts[userId] = {
      userId,
      coins: 0,
      dailyStreak: 0,
      weeklyStreak: 0,
      referralCode: `CF-${userId.slice(0, 6).toUpperCase()}`,
      claimedReferrals: [],
      usedCoupons: [],
      lastActivityDate: new Date().toISOString().slice(0, 10),
    };
  }
  const acct = store.rewardAccounts[userId];
  acct.coins += coins;
  const today = new Date().toISOString().slice(0, 10);
  if (acct.lastActivityDate !== today) {
    acct.dailyStreak += 1;
    acct.lastActivityDate = today;
  }
  store.rewardTransactions.unshift({
    id: `rtx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    userId,
    coins,
    reason,
    createdAt: new Date().toISOString(),
  });
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: 'English',
  te: 'Telugu (use natural polite Telugu script mixed lightly with route names if helpful)',
  hi: 'Hindi (use natural polite Devanagari Hindi script)',
  ur: 'Urdu (use natural polite Urdu script)',
};

const API_DOCS = {
  service: 'CommuteFlex Backend API',
  version: '2.0.0',
  endpoints: [
    'GET  /api/health',
    'GET  /api/docs',
    'GET  /api/state',
    'POST /api/auth/verify',
    'GET  /api/auth/me',
    'PATCH /api/profile',
    'GET  /api/drivers',
    'POST /api/drivers/register',
    'POST /api/drivers/:id/verify (admin)',
    'GET  /api/rides',
    'POST /api/rides/search (distance-first ranking)',
    'GET  /api/rides/:id',
    'POST /api/rides',
    'PATCH /api/rides/:id',
    'DELETE /api/rides/:id',
    'GET  /api/recurring-rides',
    'POST /api/recurring-rides',
    'DELETE /api/recurring-rides/:id',
    'POST /api/fare/calculate',
    'GET  /api/bookings',
    'GET  /api/bookings/:id',
    'POST /api/bookings (requires explicit confirmation or preview flow)',
    'POST /api/bookings/:id/confirm',
    'POST /api/bookings/:id/cancel',
    'POST /api/bookings/:id/simulate-cancel',
    'POST /api/bookings/:id/find-replacement',
    'POST /api/refunds',
    'GET  /api/wallet',
    'GET  /api/payments',
    'POST /api/wallet/topup (idempotent)',
    'POST /api/wallet/settle-postpaid (idempotent)',
    'POST /api/wallet/toggle-premium',
    'POST /api/payments/webhook (HMAC-SHA256 verified)',
    'GET  /api/rewards',
    'POST /api/rewards/redeem',
    'POST /api/coupons/apply',
    'POST /api/referrals/claim',
    'POST /api/student-verifications',
    'POST /api/circles/:id/toggle',
    'GET  /api/safety/contacts',
    'PUT  /api/safety/contacts',
    'GET  /api/safety/alerts',
    'POST /api/safety/alert',
    'GET  /api/notifications',
    'POST /api/notifications/mark-read',
    'GET  /api/disputes',
    'POST /api/disputes',
    'GET  /api/admin/analytics (admin)',
    'POST /api/admin/disputes/:id/resolve (admin)',
    'POST /api/admin/weights (admin)',
    'POST /api/milo/chat (Gemini AI)',
    'POST /api/photo-to-place (Gemini Vision)',
  ],
};

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(requestLogger);

  // Capture raw body for HMAC payment webhook verification
  app.use(
    express.json({
      limit: '8mb',
      verify: (req: Request & { rawBody?: string }, _res, buf) => {
        if (req.url.startsWith('/api/payments/webhook')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );

  const generalLimiter = createRateLimiter(120, 60_000);
  const sensitiveLimiter = createRateLimiter(30, 60_000);
  app.use('/api', generalLimiter);

  // --- Health & Documentation ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'commuteflex-backend',
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      integrations: {
        geminiAi: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
        googleRoutesApi: Boolean(process.env.GOOGLE_MAPS_SERVER_API_KEY),
        firebaseProjectConfigured: Boolean(process.env.FIREBASE_PROJECT_ID),
        paymentWebhookConfigured: Boolean(process.env.PAYMENT_WEBHOOK_SECRET),
        adminKeyConfigured: Boolean(process.env.ADMIN_API_KEY),
      },
      counts: {
        rides: appState.rides.length,
        bookings: appState.bookings.length,
        drivers: store.drivers.length,
        payments: store.payments.length,
      },
    });
  });

  app.get('/api/docs', (_req, res) => {
    res.json(API_DOCS);
  });

  // --- Existing Unified State Endpoint (keeps frontend 100% compatible) ---
  app.get('/api/state', (_req, res) => {
    res.json(appState);
  });

  // --- Auth & User Profile ---
  app.post('/api/auth/verify', sensitiveLimiter, (req, res) => {
    const token = parseBearerToken(req.headers.authorization) || (typeof req.body?.idToken === 'string' ? req.body.idToken : null);
    if (!token) {
      res.status(401).json({ error: 'Bearer ID token is required.' });
      return;
    }
    const claims = decodeJwtClaimsSafely(token);
    if (!claims.validFormat) {
      res.status(401).json({ error: 'Malformed ID token format.' });
      return;
    }
    if (claims.expired) {
      res.status(401).json({ error: 'ID token has expired. Please sign in again.' });
      return;
    }
    const projectConfigured = Boolean(process.env.FIREBASE_PROJECT_ID);
    res.json({
      tokenParsed: true,
      cryptographicSignatureVerified: false,
      note: projectConfigured
        ? 'Firebase project ID detected. Enable firebase-admin service credentials on Cloud Run for cryptographic signature verification.'
        : 'FIREBASE_PROJECT_ID is not configured yet. Configure Firebase in AI Studio to enable verified cloud ID tokens.',
      claims: { uid: claims.uid, email: claims.email, projectId: claims.projectId },
    });
  });

  app.get('/api/auth/me', (_req, res) => {
    res.json({
      user: appState.profile,
      rewardAccount: store.rewardAccounts[appState.profile.id] ?? null,
    });
  });

  app.patch('/api/profile', (req, res) => {
    const updates = req.body ?? {};
    const allowedKeys = [
      'activeTheme',
      'language',
      'personalizedRecs',
      'reducedMotion',
      'lowPowerMode',
      'autoBatteryAlert',
      'smsFallback',
      'batteryThresholds',
      'emergencyContacts',
      'role',
    ] as const;

    for (const key of allowedKeys) {
      if (updates[key] !== undefined) {
        (appState.profile as unknown as Record<string, unknown>)[key] = updates[key];
      }
    }
    saveBackendStore(store);
    res.json({ state: appState });
  });

  // --- Driver Registration & Verification ---
  app.get('/api/drivers', (_req, res) => {
    res.json({ drivers: store.drivers, vehicles: store.vehicles });
  });

  app.post('/api/drivers/register', (req, res) => {
    const { name, licenseNumber, vehicleType, vehicleModel, vehiclePlate, capacity = 3 } = req.body ?? {};
    if (!sanitizeText(name, 80) || !sanitizeText(licenseNumber, 40) || !sanitizeText(vehicleModel, 60)) {
      res.status(400).json({ error: 'Driver name, license number, and vehicle model are required.' });
      return;
    }
    const driverId = `drv-${Date.now()}`;
    const driver = {
      id: driverId,
      userId: appState.profile.id,
      name: sanitizeText(name, 80),
      licenseNumber: sanitizeText(licenseNumber, 40),
      verified: false,
      verificationStatus: 'pending' as const,
      registeredAt: new Date().toISOString(),
    };
    const vehicle = {
      id: `veh-${Date.now()}`,
      driverId,
      type: (vehicleType === 'bike' ? 'bike' : 'car') as 'car' | 'bike',
      model: sanitizeText(vehicleModel, 60),
      plate: sanitizeText(vehiclePlate || 'PENDING', 20),
      capacity: Math.max(1, Math.min(6, Number(capacity) || 3)),
      verified: false,
    };
    store.drivers.unshift(driver);
    store.vehicles.unshift(vehicle);
    saveBackendStore(store);
    res.status(201).json({ driver, vehicle });
  });

  app.post('/api/drivers/:id/verify', requireAdminAccess, (req, res) => {
    const driver = store.drivers.find((d) => d.id === req.params.id);
    if (!driver) {
      res.status(404).json({ error: 'Driver not found.' });
      return;
    }
    const approved = req.body?.approved !== false;
    driver.verified = approved;
    driver.verificationStatus = approved ? 'verified' : 'rejected';
    saveBackendStore(store);
    res.json({ driver });
  });

  // --- Ride Management (Full CRUD + Distance-First Ranking + Recurring Rides) ---
  app.get('/api/rides', (_req, res) => {
    res.json({ rides: appState.rides, count: appState.rides.length });
  });

  app.post('/api/rides/search', async (req, res) => {
    const {
      pickup,
      drop,
      departureTime = '08:45',
      flexibleMinutes = 20,
      vehiclePreference = 'any',
      passengers = 1,
      maxBudget = 200,
      maxPickupKm,
      maxDetourKm,
    } = req.body ?? {};

    if (!isValidCoord(pickup) || !isValidCoord(drop)) {
      res.status(400).json({ error: 'Valid pickup and drop coordinates ({ name, area, lat, lng }) are required.' });
      return;
    }
    if (!isValidHHMM(departureTime)) {
      res.status(400).json({ error: 'departureTime must use HH:MM 24-hour format.' });
      return;
    }

    const roadEstimate = await computeRoadRouteIfConfigured(pickup, drop);
    const results = rankRidesDistanceFirst(
      appState.rides,
      {
        pickup,
        drop,
        departureTime,
        flexibleMinutes: Math.max(5, Math.min(120, Number(flexibleMinutes) || 20)),
        vehiclePreference: vehiclePreference === 'car' || vehiclePreference === 'bike' ? vehiclePreference : 'any',
        passengers: Math.max(1, Math.min(6, Number(passengers) || 1)),
        maxBudget: Math.max(15, Number(maxBudget) || 200),
      },
      typeof maxPickupKm === 'number' ? maxPickupKm : undefined,
      typeof maxDetourKm === 'number' ? maxDetourKm : undefined
    );

    res.json({
      rankingStrategy: 'distance_first',
      priorityOrder: [
        'lowest_pickup_distance',
        'lowest_additional_detour',
        'lowest_drop_distance',
        'highest_route_overlap',
        'departure_compatibility',
        'lowest_fare',
        'highest_reliability',
      ],
      roadRouteEstimate: roadEstimate,
      routeSource: roadEstimate ? 'google_routes_api' : 'corridor_geometry',
      count: results.length,
      results,
    });
  });

  app.get('/api/rides/:id', (req, res) => {
    const ride = appState.rides.find((r) => r.id === req.params.id);
    if (!ride) {
      res.status(404).json({ error: 'Ride not found.' });
      return;
    }
    res.json({ ride });
  });

  app.post('/api/rides', (req, res) => {
    const body = req.body ?? {};
    if (!isValidCoord(body.origin) || !isValidCoord(body.destination) || !isValidHHMM(body.departureTime) || !sanitizeText(body.vehicleModel, 60)) {
      res.status(400).json({ error: 'Valid origin, destination, HH:MM departureTime, and vehicleModel are required.' });
      return;
    }
    const seats = Math.max(1, Math.min(6, Number(body.totalSeats) || 2));
    const vehicleType = body.vehicleType === 'bike' ? 'bike' : 'car';
    const newRide = {
      id: `ride-${Date.now()}`,
      driverId: appState.profile.id,
      driverName: appState.profile.name,
      driverVerified: appState.profile.verified,
      driverReliability: appState.profile.reliabilityScore,
      driverCompletedRides: appState.profile.completedRides,
      driverAvatarSeed: 'AR',
      vehicleType: vehicleType as 'car' | 'bike',
      vehicleModel: sanitizeText(body.vehicleModel, 60),
      vehiclePlate: sanitizeText(body.vehiclePlate || 'TS 09 CF 1024', 20),
      origin: body.origin,
      destination: body.destination,
      waypoints: Array.isArray(body.waypoints) ? body.waypoints.filter(isValidCoord) : [],
      departureTime: body.departureTime,
      travelDate: sanitizeText(body.travelDate || '2026-12-20', 12),
      flexibleMinutes: Math.max(5, Math.min(60, Number(body.flexibleMinutes) || 15)),
      totalSeats: seats,
      availableSeats: seats,
      maxDetourKm: Math.max(0.5, Math.min(8, Number(body.maxDetourKm) || 2)),
      baseDistanceKm: Math.max(1, Number(body.baseDistanceKm) || 6.5),
      fuelRatePerKm: vehicleType === 'bike' ? 3.2 : 8.5,
      tollCost: Math.max(0, Number(body.tollCost) || 0),
      driverContributionPct: Math.max(0, Math.min(60, Number(body.driverContributionPct) || 25)),
      recurringDays: Array.isArray(body.recurringDays) ? body.recurringDays.slice(0, 7) : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      communityTag: sanitizeText(body.communityTag || appState.profile.communityName, 60),
      notes: sanitizeText(body.notes || '', 200),
      allowPostpaid: Boolean(body.allowPostpaid),
    };

    appState.rides.unshift(newRide);
    appState.profile.xp += 60;
    grantCoins(appState.profile.id, 30, `Published ride ${newRide.origin.area} → ${newRide.destination.area}`);
    appState.notifications.unshift({
      id: `nt-${Date.now()}`,
      title: 'Ride published to CommuteFlex',
      body: `${newRide.origin.name} to ${newRide.destination.name} at ${newRide.departureTime} is live (+60 XP).`,
      category: 'booking',
      createdAt: new Date().toISOString(),
      read: false,
    });
    syncUserRank();
    saveBackendStore(store);
    res.status(201).json({ state: appState, ride: newRide });
  });

  app.patch('/api/rides/:id', (req, res) => {
    const ride = appState.rides.find((r) => r.id === req.params.id);
    if (!ride) {
      res.status(404).json({ error: 'Ride not found.' });
      return;
    }
    const { departureTime, availableSeats, notes, maxDetourKm } = req.body ?? {};
    if (departureTime !== undefined) {
      if (!isValidHHMM(departureTime)) {
        res.status(400).json({ error: 'departureTime must be HH:MM.' });
        return;
      }
      ride.departureTime = departureTime;
    }
    if (availableSeats !== undefined) {
      ride.availableSeats = Math.max(0, Math.min(ride.totalSeats, Number(availableSeats)));
    }
    if (maxDetourKm !== undefined) {
      ride.maxDetourKm = Math.max(0.5, Math.min(10, Number(maxDetourKm)));
    }
    if (notes !== undefined) {
      ride.notes = sanitizeText(notes, 200);
    }
    saveBackendStore(store);
    res.json({ ride });
  });

  app.delete('/api/rides/:id', (req, res) => {
    const idx = appState.rides.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ride not found.' });
      return;
    }
    const [removed] = appState.rides.splice(idx, 1);
    saveBackendStore(store);
    res.json({ removedId: removed.id, message: 'Ride cancelled and removed from active search.' });
  });

  // --- Recurring Rides ---
  app.get('/api/recurring-rides', (_req, res) => {
    res.json({ recurringRides: store.recurringRides });
  });

  app.post('/api/recurring-rides', (req, res) => {
    const { origin, destination, departureTime, days, vehicleType = 'car', seats = 2 } = req.body ?? {};
    if (!isValidCoord(origin) || !isValidCoord(destination) || !isValidHHMM(departureTime) || !Array.isArray(days) || days.length === 0) {
      res.status(400).json({ error: 'Valid origin, destination, departureTime (HH:MM), and days[] are required.' });
      return;
    }
    const rec = {
      id: `rec-${Date.now()}`,
      driverId: appState.profile.id,
      origin,
      destination,
      departureTime,
      days: days.slice(0, 7).map((d: unknown) => sanitizeText(d, 10)),
      vehicleType: (vehicleType === 'bike' ? 'bike' : 'car') as 'car' | 'bike',
      seats: Math.max(1, Math.min(6, Number(seats) || 2)),
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.recurringRides.unshift(rec);
    saveBackendStore(store);
    res.status(201).json({ recurringRide: rec });
  });

  app.delete('/api/recurring-rides/:id', (req, res) => {
    const idx = store.recurringRides.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Recurring ride not found.' });
      return;
    }
    store.recurringRides.splice(idx, 1);
    saveBackendStore(store);
    res.json({ deleted: true });
  });

  // --- Server-Side Fair Fare Calculator ---
  app.post('/api/fare/calculate', (req, res) => {
    const { distanceKm, vehicleType = 'car', tollCost = 0, detourKm = 0, driverContributionPct = 25, participantCount = 2 } = req.body ?? {};
    if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm <= 0) {
      res.status(400).json({ error: 'distanceKm must be a positive number.' });
      return;
    }
    const breakdown = calculateFairFare({
      distanceKm,
      vehicleType: vehicleType === 'bike' ? 'bike' : 'car',
      tollCost: Number(tollCost) || 0,
      detourKm: Number(detourKm) || 0,
      driverContributionPct: Number(driverContributionPct) || 25,
      participantCount: Number(participantCount) || 2,
    });
    res.json({ fareBreakdown: breakdown });
  });

  // --- Booking & FareLock ---
  app.get('/api/bookings', (_req, res) => {
    res.json({ bookings: appState.bookings });
  });

  app.get('/api/bookings/:id', (req, res) => {
    const booking = appState.bookings.find((b) => b.id === req.params.id || b.bookingRef === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking });
  });

  app.post('/api/bookings', sensitiveLimiter, (req, res) => {
    const {
      rideId,
      seats = 1,
      paymentMode = 'prepaid',
      idempotencyKey,
      pickup,
      drop,
      passengerConfirmed,
      couponCode,
    } = req.body ?? {};

    // Explicit passenger confirmation check when caller uses explicit API contract
    if (passengerConfirmed === false) {
      res.status(400).json({ error: 'Explicit passenger confirmation is required before creating a booking.' });
      return;
    }

    const ride = appState.rides.find((r) => r.id === rideId);
    if (!ride) {
      res.status(404).json({ error: 'Ride listing not found.' });
      return;
    }
    const requestedSeats = Math.max(1, Math.min(4, Number(seats) || 1));
    if (ride.availableSeats < requestedSeats) {
      res.status(409).json({ error: 'Not enough available seats on this ride.' });
      return;
    }
    const headerKey = typeof req.headers['x-idempotency-key'] === 'string' ? req.headers['x-idempotency-key'] : undefined;
    const key = String(idempotencyKey || headerKey || `bkg-${rideId}-${Date.now()}`);
    if (hasDuplicateIdempotencyKey(appState.wallet.transactions, key)) {
      res.status(409).json({ error: 'Duplicate booking/payment request ignored safely.' });
      return;
    }

    const duplicateActive = appState.bookings.find(
      (b) => b.rideId === rideId && b.passengerId === appState.profile.id && b.status === 'confirmed'
    );
    if (duplicateActive && passengerConfirmed === true) {
      res.status(409).json({ error: `You already hold confirmed booking ${duplicateActive.bookingRef} for this ride.` });
      return;
    }

    const mode: PaymentMode =
      paymentMode === 'postpaid' && ride.allowPostpaid && appState.profile.postpaidEligible ? 'postpaid' : 'prepaid';

    const participants = Math.max(2, ride.totalSeats - ride.availableSeats + requestedSeats);
    const fareBreakdown = calculateFairFare({
      distanceKm: ride.baseDistanceKm,
      vehicleType: ride.vehicleType,
      tollCost: ride.tollCost,
      detourKm: 0.8,
      driverContributionPct: ride.driverContributionPct,
      participantCount: participants,
    });

    let discount = 0;
    if (typeof couponCode === 'string' && couponCode.trim()) {
      const code = couponCode.trim().toUpperCase();
      const coupon = store.coupons.find((c) => c.code === code && c.active);
      const acct = store.rewardAccounts[appState.profile.id];
      if (coupon && acct && !acct.usedCoupons.includes(code) && fareBreakdown.perPassengerFare * requestedSeats >= coupon.minFare) {
        discount = coupon.discountAmount;
        acct.usedCoupons.push(code);
      }
    }

    const totalCharge = Math.max(10, fareBreakdown.perPassengerFare * requestedSeats - discount);
    if (mode === 'prepaid' && appState.wallet.balance < totalCharge) {
      res.status(400).json({ error: `Insufficient Flex Wallet balance. Need ₹${totalCharge}, available ₹${appState.wallet.balance}.` });
      return;
    }

    const bookingRef = `CF-${Math.floor(4900 + Math.random() * 4999)}`;
    const fareLock = createFareLock({
      bookingRef,
      rideId: ride.id,
      currentUserId: appState.profile.id,
      currentUserName: appState.profile.name,
      coPassengers: [{ userId: `co-${Date.now()}`, name: 'Neha Kulkarni', paymentMode: 'prepaid' }],
      agreedFarePerPassenger: fareBreakdown.perPassengerFare,
      paymentMode: mode,
    });

    const booking = {
      id: `bkg-${Date.now()}`,
      bookingRef,
      rideId: ride.id,
      passengerId: appState.profile.id,
      driverName: ride.driverName,
      driverVerified: ride.driverVerified,
      vehicleLabel: `${ride.vehicleModel} · ${ride.vehiclePlate}`,
      pickup: isValidCoord(pickup) ? pickup : ride.origin,
      drop: isValidCoord(drop) ? drop : ride.destination,
      travelDate: ride.travelDate,
      departureTime: ride.departureTime,
      seats: requestedSeats,
      status: 'confirmed' as const,
      paymentMode: mode,
      paymentStatus: mode === 'prepaid' ? ('paid' as const) : ('due_after_ride' as const),
      dueDate: mode === 'postpaid' ? '2026-12-21' : undefined,
      fareBreakdown,
      fareLock,
      pickupPhotoUrl: ride.pickupPhotoUrl,
      lastSyncedAt: new Date().toISOString(),
    };

    ride.availableSeats -= requestedSeats;
    appState.bookings.unshift(booking);

    if (mode === 'prepaid') {
      appState.wallet.balance -= totalCharge;
      appState.wallet.transactions.unshift({
        id: `tx-${Date.now()}`,
        idempotencyKey: key,
        type: 'prepaid_booking',
        title: `FareLock booking · ${bookingRef}`,
        amount: -totalCharge,
        status: 'completed',
        paymentMethod: 'Flex Wallet',
        reference: bookingRef,
        createdAt: new Date().toISOString(),
      });
      store.payments.unshift({
        id: `pay-${Date.now()}`,
        bookingRef,
        userId: appState.profile.id,
        amount: totalCharge,
        currency: 'INR',
        method: 'Flex Wallet',
        status: 'verified',
        providerRef: bookingRef,
        idempotencyKey: key,
        createdAt: new Date().toISOString(),
      });
    } else {
      appState.wallet.postpaidDue += totalCharge;
      appState.wallet.postpaidNextDeadline = '2026-12-21';
    }

    appState.profile.xp += 80;
    appState.profile.completedRides += 1;
    appState.profile.co2SavedKg = Math.round((appState.profile.co2SavedKg + 1.8) * 10) / 10;
    appState.platformStats.activeFareLocks += 1;
    grantCoins(appState.profile.id, 40, `Confirmed FareLock booking ${bookingRef}`);
    appState.notifications.unshift({
      id: `nt-${Date.now()}`,
      title: `Booking confirmed · ${bookingRef}`,
      body: `₹${totalCharge} locked under FareLock (${mode === 'prepaid' ? 'paid via Flex Wallet' : 'postpaid due after ride'}).`,
      category: 'farelock',
      createdAt: new Date().toISOString(),
      read: false,
    });
    syncUserRank();
    saveBackendStore(store);
    res.status(201).json({ state: appState, booking, discountApplied: discount });
  });

  app.post('/api/bookings/:id/confirm', (req, res) => {
    const booking = appState.bookings.find((b) => b.id === req.params.id || b.bookingRef === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    booking.status = 'confirmed';
    booking.lastSyncedAt = new Date().toISOString();
    saveBackendStore(store);
    res.json({ booking });
  });

  app.post('/api/bookings/:id/cancel', (req, res) => {
    const booking = appState.bookings.find((b) => b.id === req.params.id || b.bookingRef === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.status === 'cancelled') {
      res.status(400).json({ error: 'Booking is already cancelled.' });
      return;
    }
    booking.status = 'cancelled';
    const ride = appState.rides.find((r) => r.id === booking.rideId);
    if (ride) ride.availableSeats = Math.min(ride.totalSeats, ride.availableSeats + booking.seats);

    const amount = booking.fareLock.agreedFarePerPassenger * booking.seats;
    if (booking.paymentStatus === 'paid') {
      appState.wallet.balance += amount;
      booking.paymentStatus = 'refunded';
      store.refunds.unshift({
        id: `ref-${Date.now()}`,
        bookingRef: booking.bookingRef,
        amount,
        reason: sanitizeText(req.body?.reason || 'Passenger requested cancellation', 200),
        status: 'processed',
        createdAt: new Date().toISOString(),
      });
      appState.wallet.transactions.unshift({
        id: `tx-ref-${Date.now()}`,
        idempotencyKey: `refund-${booking.bookingRef}-${Date.now()}`,
        type: 'refund',
        title: `Refund · ${booking.bookingRef}`,
        amount,
        status: 'refunded',
        paymentMethod: 'Flex Wallet',
        reference: booking.bookingRef,
        createdAt: new Date().toISOString(),
      });
    } else if (booking.paymentStatus === 'due_after_ride') {
      appState.wallet.postpaidDue = Math.max(0, appState.wallet.postpaidDue - amount);
      booking.paymentStatus = 'refunded';
    }
    saveBackendStore(store);
    res.json({ booking, state: appState });
  });

  app.post('/api/bookings/:id/simulate-cancel', (req, res) => {
    const booking = appState.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const coPassenger = booking.fareLock.participants.find((p) => p.userId !== appState.profile.id && p.status === 'confirmed');
    if (!coPassenger) {
      res.status(400).json({ error: 'No active co-passenger left to cancel in this FareLock.' });
      return;
    }
    booking.fareLock = applyCoPassengerCancellation(booking.fareLock, coPassenger.userId);
    appState.notifications.unshift({
      id: `nt-${Date.now()}`,
      title: `FareLock protecting ${booking.bookingRef}`,
      body: `${coPassenger.name} cancelled. Your locked share stays ₹${booking.fareLock.agreedFarePerPassenger} while replacement search runs.`,
      category: 'farelock',
      createdAt: new Date().toISOString(),
      read: false,
    });
    saveBackendStore(store);
    res.json({ state: appState, booking });
  });

  app.post('/api/bookings/:id/find-replacement', (req, res) => {
    const booking = appState.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const names = ['Pranav Deshmukh', 'Harika Devi', 'Rishi Verma', 'Sana Mirza'];
    const name = names[Math.floor(Math.random() * names.length)];
    booking.fareLock = applyReplacementFound(booking.fareLock, name);
    appState.notifications.unshift({
      id: `nt-${Date.now()}`,
      title: `Replacement matched · ${booking.bookingRef}`,
      body: `${name} joined the open seat. Fare stays locked at ₹${booking.fareLock.agreedFarePerPassenger}.`,
      category: 'farelock',
      createdAt: new Date().toISOString(),
      read: false,
    });
    saveBackendStore(store);
    res.json({ state: appState, booking });
  });

  app.post('/api/refunds', (req, res) => {
    const { bookingRef, amount, reason } = req.body ?? {};
    if (!bookingRef || !sanitizeText(reason, 200) || Number(amount) <= 0) {
      res.status(400).json({ error: 'bookingRef, positive amount, and reason are required.' });
      return;
    }
    const refund = {
      id: `ref-${Date.now()}`,
      bookingRef: sanitizeText(bookingRef, 24),
      amount: Math.round(Number(amount)),
      reason: sanitizeText(reason, 200),
      status: 'requested' as const,
      createdAt: new Date().toISOString(),
    };
    store.refunds.unshift(refund);
    saveBackendStore(store);
    res.status(201).json({ refund });
  });

  // --- Wallet, Payments & HMAC-Verified Webhook ---
  app.get('/api/wallet', (_req, res) => {
    res.json({ wallet: appState.wallet });
  });

  app.get('/api/payments', (_req, res) => {
    res.json({ payments: store.payments, refunds: store.refunds });
  });

  app.post('/api/wallet/topup', sensitiveLimiter, (req, res) => {
    const amount = Math.round(Number(req.body?.amount) || 0);
    const paymentMethod = sanitizeText(req.body?.paymentMethod || 'UPI (verified)', 40);
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey || `topup-${Date.now()}`, 80);
    if (amount < 50 || amount > 10000) {
      res.status(400).json({ error: 'Top-up amount must be between ₹50 and ₹10,000.' });
      return;
    }
    if (hasDuplicateIdempotencyKey(appState.wallet.transactions, idempotencyKey)) {
      res.status(409).json({ error: 'This payment was already processed (duplicate prevented).' });
      return;
    }
    const ref = `PG-${Math.floor(100000 + Math.random() * 899999)}`;
    appState.wallet.balance += amount;
    appState.wallet.transactions.unshift({
      id: `tx-${Date.now()}`,
      idempotencyKey,
      type: 'topup',
      title: 'Added to Flex Wallet',
      amount,
      status: 'completed',
      paymentMethod,
      reference: ref,
      createdAt: new Date().toISOString(),
    });
    store.payments.unshift({
      id: `pay-${Date.now()}`,
      userId: appState.profile.id,
      amount,
      currency: 'INR',
      method: paymentMethod,
      status: 'verified',
      providerRef: ref,
      idempotencyKey,
      createdAt: new Date().toISOString(),
    });
    saveBackendStore(store);
    res.json({ state: appState });
  });

  app.post('/api/wallet/settle-postpaid', sensitiveLimiter, (req, res) => {
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey || `settle-${Date.now()}`, 80);
    if (hasDuplicateIdempotencyKey(appState.wallet.transactions, idempotencyKey)) {
      res.status(409).json({ error: 'Duplicate settlement ignored.' });
      return;
    }
    const due = appState.wallet.postpaidDue;
    if (due <= 0) {
      res.status(400).json({ error: 'No postpaid balance is currently due.' });
      return;
    }
    const method = req.body?.method === 'upi' ? 'UPI (verified)' : 'Flex Wallet';
    if (method === 'Flex Wallet' && appState.wallet.balance < due) {
      res.status(400).json({ error: `Wallet balance (₹${appState.wallet.balance}) is below due amount (₹${due}). Choose UPI or add money.` });
      return;
    }
    if (method === 'Flex Wallet') appState.wallet.balance -= due;
    appState.wallet.postpaidDue = 0;
    appState.bookings = appState.bookings.map((b) =>
      b.paymentStatus === 'due_after_ride' ? { ...b, paymentStatus: 'paid' as const } : b
    );
    appState.wallet.transactions.unshift({
      id: `tx-${Date.now()}`,
      idempotencyKey,
      type: 'postpaid_settlement',
      title: 'Postpaid ride dues settled',
      amount: -due,
      status: 'completed',
      paymentMethod: method,
      reference: `PP-${Math.floor(10000 + Math.random() * 89999)}`,
      createdAt: new Date().toISOString(),
    });
    appState.profile.xp += 25;
    grantCoins(appState.profile.id, 15, 'On-time postpaid settlement');
    syncUserRank();
    saveBackendStore(store);
    res.json({ state: appState });
  });

  app.post('/api/wallet/toggle-premium', (_req, res) => {
    const next = !appState.profile.premiumActive;
    if (next) {
      if (appState.wallet.balance < 99) {
        res.status(400).json({ error: 'Add at least ₹99 to Flex Wallet to activate the monthly pass.' });
        return;
      }
      appState.wallet.balance -= 99;
      appState.wallet.transactions.unshift({
        id: `tx-${Date.now()}`,
        idempotencyKey: `prem-${Date.now()}`,
        type: 'membership',
        title: 'CommuteFlex Plus (monthly)',
        amount: -99,
        status: 'completed',
        paymentMethod: 'Flex Wallet',
        reference: `PLUS-${Math.floor(1000 + Math.random() * 8999)}`,
        createdAt: new Date().toISOString(),
      });
      if (!appState.profile.unlockedThemes.includes('cyber-city')) {
        appState.profile.unlockedThemes.push('cyber-city', 'midnight-galaxy');
      }
    }
    appState.profile.premiumActive = next;
    saveBackendStore(store);
    res.json({ state: appState });
  });

  // Payment gateway webhook (HMAC-SHA256 verified)
  app.post('/api/payments/webhook', (req: Request & { rawBody?: string }, res: Response) => {
    const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
    const signature = typeof req.headers['x-webhook-signature'] === 'string' ? req.headers['x-webhook-signature'] : undefined;
    const check = verifyWebhookSignature(rawBody, signature, process.env.PAYMENT_WEBHOOK_SECRET);
    if (!check.valid) {
      const status = process.env.PAYMENT_WEBHOOK_SECRET ? 401 : 503;
      res.status(status).json({ error: check.reason });
      return;
    }
    const eventId = sanitizeText(req.body?.eventId, 100);
    if (!eventId) {
      res.status(400).json({ error: 'Missing eventId.' });
      return;
    }
    if (store.webhookEventsSeen.includes(eventId)) {
      res.json({ received: true, duplicate: true });
      return;
    }
    store.webhookEventsSeen.push(eventId);
    saveBackendStore(store);
    res.json({ received: true, eventId });
  });

  // --- Rewards, Coins, Coupons, Referrals & Student Verifications ---
  app.get('/api/rewards', (_req, res) => {
    res.json({
      account: store.rewardAccounts[appState.profile.id] ?? null,
      transactions: store.rewardTransactions,
      coupons: store.coupons.filter((c) => c.active),
      studentVerifications: store.studentVerifications,
      leaderboard: appState.leaderboard,
    });
  });

  app.post('/api/rewards/redeem', (req, res) => {
    const coinsToSpend = Math.round(Number(req.body?.coins) || 0);
    const rewardTitle = sanitizeText(req.body?.rewardTitle || 'Commute coupon redemption', 80);
    const acct = store.rewardAccounts[appState.profile.id];
    if (!acct || coinsToSpend < 50) {
      res.status(400).json({ error: 'Minimum 50 Commute Coins required to redeem.' });
      return;
    }
    if (acct.coins < coinsToSpend) {
      res.status(400).json({ error: `Not enough Commute Coins. Available: ${acct.coins}.` });
      return;
    }
    acct.coins -= coinsToSpend;
    const credit = Math.round(coinsToSpend / 10);
    appState.wallet.balance += credit;
    store.rewardTransactions.unshift({
      id: `rtx-${Date.now()}`,
      userId: appState.profile.id,
      coins: -coinsToSpend,
      reason: `Redeemed: ${rewardTitle} (+₹${credit})`,
      createdAt: new Date().toISOString(),
    });
    appState.wallet.transactions.unshift({
      id: `tx-rw-${Date.now()}`,
      idempotencyKey: `redeem-${Date.now()}`,
      type: 'reward_bonus',
      title: `Coin redemption · ${rewardTitle}`,
      amount: credit,
      status: 'completed',
      paymentMethod: 'Commute Coins',
      reference: `COIN-${coinsToSpend}`,
      createdAt: new Date().toISOString(),
    });
    saveBackendStore(store);
    res.json({ account: acct, walletCredit: credit, state: appState });
  });

  app.post('/api/coupons/apply', (req, res) => {
    const code = sanitizeText(req.body?.code, 30).toUpperCase();
    const fare = Math.max(0, Number(req.body?.fare) || 0);
    const coupon = store.coupons.find((c) => c.code === code && c.active);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon code not found or inactive.' });
      return;
    }
    if (new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Coupon has expired.' });
      return;
    }
    if (fare < coupon.minFare) {
      res.status(400).json({ error: `Minimum fare of ₹${coupon.minFare} required for ${code}.` });
      return;
    }
    const acct = store.rewardAccounts[appState.profile.id];
    if (acct?.usedCoupons.includes(code)) {
      res.status(409).json({ error: `Coupon ${code} was already redeemed on your account.` });
      return;
    }
    res.json({ valid: true, code, discountAmount: coupon.discountAmount, finalFare: Math.max(10, fare - coupon.discountAmount) });
  });

  app.post('/api/referrals/claim', (req, res) => {
    const referralCode = sanitizeText(req.body?.referralCode, 30).toUpperCase();
    const acct = store.rewardAccounts[appState.profile.id];
    if (!acct || !referralCode) {
      res.status(400).json({ error: 'Referral code is required.' });
      return;
    }
    if (referralCode === acct.referralCode) {
      res.status(400).json({ error: 'Self-referral is blocked by anti-fraud policy.' });
      return;
    }
    if (acct.referredBy) {
      res.status(409).json({ error: 'You have already claimed a referral bonus.' });
      return;
    }
    acct.referredBy = referralCode;
    grantCoins(appState.profile.id, 100, `Referral welcome bonus (${referralCode})`);
    saveBackendStore(store);
    res.json({ account: acct, bonusCoins: 100 });
  });

  app.post('/api/student-verifications', (req, res) => {
    const institutionEmail = sanitizeText(req.body?.institutionEmail, 100);
    const institutionName = sanitizeText(req.body?.institutionName, 100);
    if (!institutionEmail.includes('@') || !institutionName) {
      res.status(400).json({ error: 'Valid institutionEmail and institutionName are required.' });
      return;
    }
    const record = {
      id: `sv-${Date.now()}`,
      userId: appState.profile.id,
      institutionEmail,
      institutionName,
      status: 'pending' as const,
      submittedAt: new Date().toISOString(),
    };
    store.studentVerifications.unshift(record);
    saveBackendStore(store);
    res.status(201).json({ verification: record });
  });

  // --- Commute Circles ---
  app.post('/api/circles/:id/toggle', (req, res) => {
    const circle = appState.circles.find((c) => c.id === req.params.id);
    if (!circle) {
      res.status(404).json({ error: 'Circle not found.' });
      return;
    }
    circle.joined = !circle.joined;
    circle.memberCount += circle.joined ? 1 : -1;
    if (circle.joined) {
      appState.profile.xp += 40;
      grantCoins(appState.profile.id, 20, `Joined circle ${circle.name}`);
      syncUserRank();
    }
    saveBackendStore(store);
    res.json({ state: appState, circle });
  });

  // --- BatterySafe & Emergency Contacts ---
  app.get('/api/safety/contacts', (_req, res) => {
    res.json({ contacts: appState.profile.emergencyContacts });
  });

  app.put('/api/safety/contacts', (req, res) => {
    if (!Array.isArray(req.body?.contacts) || req.body.contacts.length > 2) {
      res.status(400).json({ error: 'Provide an array of up to 2 trusted emergency contacts.' });
      return;
    }
    appState.profile.emergencyContacts = req.body.contacts.map((c: Record<string, unknown>, idx: number) => ({
      id: sanitizeText(c.id || `ec-${idx + 1}`, 30),
      name: sanitizeText(c.name, 60),
      relation: sanitizeText(c.relation, 40),
      phone: sanitizeText(c.phone, 24),
      verified: Boolean(c.verified),
      consentGiven: Boolean(c.consentGiven),
    }));
    saveBackendStore(store);
    res.json({ contacts: appState.profile.emergencyContacts });
  });

  app.get('/api/safety/alerts', (_req, res) => {
    res.json({ alerts: appState.safetyAlerts });
  });

  app.post('/api/safety/alert', (req, res) => {
    const batteryPct = Math.max(0, Math.min(100, Math.round(Number(req.body?.batteryPct) || 5)));
    const triggerType = req.body?.triggerType || 'low_battery_auto';
    const offline = Boolean(req.body?.simulateOffline);
    const activeBooking = appState.bookings[0];

    const alert = {
      id: `sa-${Date.now()}`,
      createdAt: new Date().toISOString(),
      batteryPct,
      triggerType,
      locationLabel: 'Last known · Gachibowli Circle, Hyderabad',
      mapLink: 'https://maps.google.com/?q=17.4401,78.3489',
      isLiveLocation: !offline,
      activeRideRef: activeBooking?.bookingRef,
      contactsNotified: appState.profile.emergencyContacts.map((c, idx) => ({
        name: c.name,
        channel: idx === 1 && appState.profile.smsFallback ? ('SMS Fallback' as const) : ('Push' as const),
        status: offline ? ('queued_offline' as const) : ('sent' as const),
      })),
    };
    appState.safetyAlerts.unshift(alert);
    appState.notifications.unshift({
      id: `nt-${Date.now()}`,
      title: offline ? 'Safety alert queued offline' : 'BatterySafe alert attempted',
      body: offline
        ? `No connectivity; queued last-known location (${batteryPct}% battery) to retry on reconnect.`
        : `Alert attempted to ${alert.contactsNotified.length} trusted contact(s) with last-known location.`,
      category: 'safety',
      createdAt: new Date().toISOString(),
      read: false,
    });
    saveBackendStore(store);
    res.status(201).json({ state: appState, alert });
  });

  // --- Notifications ---
  app.get('/api/notifications', (_req, res) => {
    res.json({ notifications: appState.notifications });
  });

  app.post('/api/notifications/mark-read', (_req, res) => {
    appState.notifications = appState.notifications.map((n) => ({ ...n, read: true }));
    saveBackendStore(store);
    res.json({ state: appState });
  });

  // --- Disputes & Admin ---
  app.get('/api/disputes', (_req, res) => {
    res.json({ disputes: appState.disputes });
  });

  app.post('/api/disputes', (req, res) => {
    const { bookingRef, category, description } = req.body ?? {};
    if (!bookingRef || !description) {
      res.status(400).json({ error: 'Booking reference and description are required.' });
      return;
    }
    const dispute = {
      id: `dsp-${Date.now()}`,
      bookingRef: sanitizeText(bookingRef, 24),
      category: category || 'FareLock recalculation',
      description: sanitizeText(description, 400),
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    appState.disputes.unshift(dispute);
    appState.platformStats.openDisputes = appState.disputes.filter((d) => d.status !== 'resolved').length;
    saveBackendStore(store);
    res.status(201).json({ state: appState, dispute });
  });

  app.get('/api/admin/analytics', requireAdminAccess, (_req, res) => {
    res.json({
      stats: appState.platformStats,
      ridesCount: appState.rides.length,
      bookingsCount: appState.bookings.length,
      driversVerified: store.drivers.filter((d) => d.verified).length,
      paymentsCount: store.payments.length,
      refundsCount: store.refunds.length,
    });
  });

  app.post('/api/admin/disputes/:id/resolve', requireAdminAccess, (req, res) => {
    const dispute = appState.disputes.find((d) => d.id === req.params.id);
    if (!dispute) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    dispute.status = 'resolved';
    dispute.resolutionNote = sanitizeText(req.body?.note || 'Reviewed by operations team under FareLock terms.', 200);
    appState.platformStats.openDisputes = appState.disputes.filter((d) => d.status !== 'resolved').length;
    saveBackendStore(store);
    res.json({ state: appState });
  });

  app.post('/api/admin/weights', requireAdminAccess, (req, res) => {
    const w = req.body as Partial<RankingWeights>;
    appState.rankingWeights = {
      routeCompatibility: Math.max(0.05, Number(w.routeCompatibility ?? appState.rankingWeights.routeCompatibility)),
      pickupDropDistance: Math.max(0.05, Number(w.pickupDropDistance ?? appState.rankingWeights.pickupDropDistance)),
      timeCompatibility: Math.max(0.05, Number(w.timeCompatibility ?? appState.rankingWeights.timeCompatibility)),
      detourEfficiency: Math.max(0.05, Number(w.detourEfficiency ?? appState.rankingWeights.detourEfficiency)),
      fareCompatibility: Math.max(0.05, Number(w.fareCompatibility ?? appState.rankingWeights.fareCompatibility)),
      reliability: Math.max(0.05, Number(w.reliability ?? appState.rankingWeights.reliability)),
    };
    saveBackendStore(store);
    res.json({ state: appState });
  });

  // --- Milo AI Backend (Gemini Interactions API) ---
  app.post('/api/milo/chat', sensitiveLimiter, async (req, res) => {
    const message = sanitizeText(req.body?.message, 600);
    const language: SupportedLanguage = ['en', 'te', 'hi', 'ur'].includes(req.body?.language) ? req.body.language : 'en';
    if (!message) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Milo AI requires GEMINI_API_KEY configured in Settings > Secrets.' });
      return;
    }

    try {
      const ridesSummary = appState.rides
        .slice(0, 5)
        .map((r) => `${r.driverName} (${r.vehicleType}, ${r.origin.name} -> ${r.destination.name} at ${r.departureTime}, ${r.availableSeats} seats)`)
        .join('; ');
      const activeBooking = appState.bookings[0];
      const bookingSummary = activeBooking
        ? `${activeBooking.bookingRef}: ${activeBooking.pickup.name} -> ${activeBooking.drop.name} at ${activeBooking.departureTime}, locked ₹${activeBooking.fareLock.agreedFarePerPassenger}, status ${activeBooking.status}`
        : 'No active bookings';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are Milo, the friendly automated anime-inspired commute assistant for CommuteFlex (NOT a human support agent).
Respond strictly in ${LANGUAGE_LABELS[language]}.
Keep replies warm, concise (2-3 short sentences), and practical.
NEVER claim to have booked, cancelled, or paid without asking the user for explicit confirmation in the app first.
NEVER claim compatibility score guarantees personal safety.
User: ${appState.profile.name}, Wallet ₹${appState.wallet.balance}, Postpaid due ₹${appState.wallet.postpaidDue}, Rank ${appState.profile.rank} (${appState.profile.xp} XP), Coins ${store.rewardAccounts[appState.profile.id]?.coins ?? 0}.
Active booking: ${bookingSummary}.
Available rides: ${ridesSummary}.`,
        input: message,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              mood: { type: 'string', enum: ['happy', 'thinking', 'confused', 'helpful', 'safety-alert'] },
              suggestedTab: { type: 'string', enum: ['none', 'home', 'explore', 'rides', 'wallet', 'profile'] },
            },
            required: ['reply', 'mood', 'suggestedTab'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
        reply?: string;
        mood?: string;
        suggestedTab?: string;
      };

      res.json({
        reply: parsed.reply || 'I can help you explore rides, review FareLock, or check BatterySafe settings.',
        mood: parsed.mood || 'helpful',
        suggestedTab: parsed.suggestedTab && parsed.suggestedTab !== 'none' ? parsed.suggestedTab : undefined,
        source: 'automated_assistant',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Milo right now.';
      console.error('Milo API error:', msg);
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/photo-to-place', sensitiveLimiter, async (req, res) => {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Please provide an image file to analyze.' });
      return;
    }
    if (!isSafeImageMime(mimeType)) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Photo-to-Place requires GEMINI_API_KEY configured in Settings > Secrets.' });
      return;
    }

    try {
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'image', mime_type: mimeType, data: cleanBase64 },
          {
            type: 'text',
            text: 'Inspect this entrance, gate, street, or landmark photo for a ride-pooling pickup point. Describe what you visually notice and suggest 3 plausible pickup landmark labels (do NOT claim an exact verified GPS coordinate).',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              visualSummary: { type: 'string' },
              suggestions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['label', 'reason'],
                },
              },
            },
            required: ['visualSummary', 'suggestions'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze this image.';
      console.error('Photo-to-Place error:', msg);
      res.status(502).json({ error: msg });
    }
  });

  // Consistent JSON 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found. Visit /api/docs for available routes.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
    console.error(JSON.stringify({ level: 'error', message: err.message }));
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = fs.existsSync(path.resolve(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(JSON.stringify({ ts: new Date().toISOString(), event: 'server_started', port, env: process.env.NODE_ENV || 'development' }));
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
