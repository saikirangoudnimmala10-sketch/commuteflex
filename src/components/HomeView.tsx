import React from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Camera,
  ChevronRight,
  Compass,
  Mic,
  Palette,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type { CommuteAppState, NavTab, RideMatchResult } from '../types/commute';
import { ASSETS } from '../data/seed';
import { getRewardRankForPoints } from '../utils/fare';

interface HomeViewProps {
  state: CommuteAppState;
  topRecommendations: RideMatchResult[];
  batteryPct: number;
  onNavigate: (tab: NavTab) => void;
  onOpenOfferRide: () => void;
  onOpenMilo: () => void;
  onOpenPhoto: () => void;
  onOpenSafety: () => void;
  onOpenThemes: () => void;
  onQuickSearchRoute: (from: string, to: string) => void;
  onSelectRideForBooking: (match: RideMatchResult) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  topRecommendations,
  batteryPct,
  onNavigate,
  onOpenOfferRide,
  onOpenMilo,
  onOpenPhoto,
  onOpenSafety,
  onOpenThemes,
  onQuickSearchRoute,
  onSelectRideForBooking,
}) => {
  const { profile, wallet, bookings, circles } = state;
  const rankInfo = getRewardRankForPoints(profile.xp);
  const nextRide = bookings[0];
  const joinedCircle = circles.find((c) => c.joined) ?? circles[0];
  const verifiedContacts = profile.emergencyContacts.filter((c) => c.verified).length;

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Banner with original anime city skyline + Milo welcome */}
      <section className="relative overflow-hidden rounded-3xl cf-surface">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden shrink-0 border cf-border cf-surface-muted">
                <img
                  src={ASSETS.miloHappy}
                  alt="Milo, your CommuteFlex assistant"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${profile.reducedMotion ? '' : 'milo-gentle-float'}`}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium cf-text-muted">
                  Milo · Automated assistant · {profile.language.toUpperCase()}
                </p>
                <h1
                  className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Morning, {profile.name.split(' ')[0]}! Ready to share today&apos;s commute?
                </h1>
                <p className="text-sm cf-text-muted mt-2 max-w-[52ch]">
                  {topRecommendations.length} compatible rides are heading toward HITEC Cyber Towers this morning with FareLock ready.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="cf-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>Find a Ride</span>
              </button>
              <button
                type="button"
                onClick={onOpenOfferRide}
                className="cf-btn-soft inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Offer a Ride</span>
              </button>
              <button
                type="button"
                onClick={onOpenMilo}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium border cf-border hover:opacity-85 whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                <Mic className="w-4 h-4 cf-accent-text" />
                <span>Ask Milo</span>
              </button>
              <button
                type="button"
                onClick={onOpenPhoto}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium border cf-border hover:opacity-85 whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                <Camera className="w-4 h-4 cf-accent-text" />
                <span>Photo-to-Place</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full">
            <img
              src={ASSETS.heroCity}
              alt="Sunlit futuristic commuter avenue with shared electric cars and scooters"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-5">
              <div className="text-white">
                <p className="text-xs font-medium text-white/80">Your impact so far</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">
                  {profile.co2SavedKg} kg CO₂ saved · {profile.completedRides} shared trips
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column status strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* XP & Reward Rank */}
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="cf-surface rounded-2xl p-4 text-left hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium cf-text-muted">Reward Rank</span>
            <span className="text-xs font-semibold cf-accent-text">{rankInfo.rank}</span>
          </div>
          <p className="text-2xl font-bold font-data mt-1">{profile.xp.toLocaleString()} XP</p>
          <div className="w-full h-1.5 rounded-full cf-surface-muted mt-3 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${rankInfo.progressPct}%`, backgroundColor: 'var(--cf-accent)' }}
            />
          </div>
          <p className="text-xs cf-text-muted mt-2 tabular-nums">
            {rankInfo.nextRank
              ? `${rankInfo.nextThreshold - profile.xp} XP to ${rankInfo.nextRank}`
              : 'Top tier reached'}
          </p>
        </button>

        {/* Flex Wallet */}
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="cf-surface rounded-2xl p-4 text-left hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium cf-text-muted">Flex Wallet</span>
            <Wallet className="w-4 h-4 cf-text-muted" />
          </div>
          <p className="text-2xl font-bold font-data mt-1">₹{wallet.balance}</p>
          <p className="text-xs cf-text-muted mt-3 tabular-nums">
            Prepaid ready · Postpaid due ₹{wallet.postpaidDue}
          </p>
        </button>

        {/* BatterySafe */}
        <button
          type="button"
          onClick={onOpenSafety}
          className="cf-surface rounded-2xl p-4 text-left hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium cf-text-muted">BatterySafe</span>
            <BatteryCharging className="w-4 h-4 cf-accent-text" />
          </div>
          <p className="text-2xl font-bold font-data mt-1">{batteryPct}%</p>
          <p className="text-xs cf-text-muted mt-3 tabular-nums">
            {profile.autoBatteryAlert ? `Alerts at ${profile.batteryThresholds.critical}%` : 'Auto-alert paused'} · {verifiedContacts}/2 contacts
          </p>
        </button>

        {/* Theme quick switch */}
        <button
          type="button"
          onClick={onOpenThemes}
          className="cf-surface rounded-2xl p-4 text-left hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium cf-text-muted">Active Theme</span>
            <Palette className="w-4 h-4 cf-text-muted" />
          </div>
          <p className="text-lg font-bold mt-1.5 truncate capitalize">
            {profile.activeTheme.replace('-', ' ')}
          </p>
          <p className="text-xs cf-text-muted mt-3">
            {profile.unlockedThemes.length} of 8 anime themes unlocked
          </p>
        </button>
      </section>

      {/* Main 2-column balanced workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Smart ride recommendations */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Smart ride recommendations</h2>
              <p className="text-xs cf-text-muted mt-0.5">
                Ranked by route overlap, pickup distance, timing, detour, fare, and reliability
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="text-xs font-semibold cf-accent-text inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>See all</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {topRecommendations.slice(0, 3).map((match) => (
              <div
                key={match.ride.id}
                className="cf-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <p className="text-xs font-medium cf-text-muted">
                    Rank #{match.rank} · {match.compatibilityPct}% match · {match.matchType} · {match.ride.vehicleType === 'bike' ? 'Bike pool' : 'Car pool'}
                  </p>
                  <h3 className="text-base font-semibold truncate">
                    {match.ride.origin.name} → {match.ride.destination.name}
                  </h3>
                  <p className="text-xs cf-text-muted tabular-nums">
                    {match.ride.driverName} ({match.ride.driverReliability}% reliable) · {match.ride.departureTime} · {match.routeOverlapPct}% overlap · {match.ride.availableSeats} seat(s) left
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <p className="text-xl font-bold font-data">₹{match.estimatedFare}</p>
                  <button
                    type="button"
                    onClick={() => onSelectRideForBooking(match)}
                    className="cf-btn-primary px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lock Seat
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Suggested commuting routes */}
          <div className="cf-surface rounded-2xl p-5">
            <h3 className="text-sm font-semibold">Suggested commuting routes</h3>
            <div className="divide-y cf-border mt-3">
              {profile.savedRoutes.map((route) => (
                <div key={route.id} className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {route.from} → {route.to}
                    </p>
                    <p className="text-xs cf-text-muted tabular-nums mt-0.5">
                      {route.typicalTime} · {route.days}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickSearchRoute(route.from, route.to)}
                    className="text-xs font-semibold cf-accent-text inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Match</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Upcoming ride, Commute Circle, Safety preview */}
        <div className="lg:col-span-5 space-y-4">
          {/* Upcoming FareLock ride */}
          <div className="cf-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Upcoming ride</h2>
              <button
                type="button"
                onClick={() => onNavigate('rides')}
                className="text-xs font-semibold cf-accent-text cursor-pointer"
              >
                Open FareLock
              </button>
            </div>
            {nextRide ? (
              <div className="space-y-2">
                <p className="text-xs cf-text-muted tabular-nums">
                  {nextRide.bookingRef} · {nextRide.travelDate} at {nextRide.departureTime} · {nextRide.paymentMode === 'postpaid' ? 'Postpaid' : 'Prepaid'}
                </p>
                <p className="text-sm font-semibold">
                  {nextRide.pickup.name} → {nextRide.drop.name}
                </p>
                <p className="text-xs cf-text-muted">
                  Driver: {nextRide.driverName} · {nextRide.vehicleLabel}
                </p>
                <div className="pt-2 border-t cf-border flex items-center justify-between">
                  <span className="text-xs font-medium cf-text-muted">Locked fare share</span>
                  <span className="text-base font-bold font-data">₹{nextRide.fareLock.agreedFarePerPassenger}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm cf-text-muted">No upcoming rides booked yet.</p>
            )}
          </div>

          {/* Safety & trusted contacts */}
          <div className="cf-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 cf-accent-text" />
                <h2 className="text-base font-bold">Trusted contacts &amp; OfflineRide</h2>
              </div>
              <button
                type="button"
                onClick={onOpenSafety}
                className="text-xs font-semibold cf-accent-text cursor-pointer"
              >
                Safety Centre
              </button>
            </div>
            <div className="divide-y cf-border">
              {profile.emergencyContacts.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-sm first:pt-0 last:pb-0">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs cf-text-muted">{c.relation} · {c.phone}</p>
                  </div>
                  <span className="text-xs font-medium cf-accent-text">
                    {c.verified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* My Commute Circle */}
          {joinedCircle && (
            <div className="cf-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 cf-accent-text" />
                  <h2 className="text-base font-bold">My Commute Circle</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="text-xs font-semibold cf-accent-text cursor-pointer"
                >
                  All circles
                </button>
              </div>
              <div>
                <p className="text-sm font-semibold">{joinedCircle.name}</p>
                <p className="text-xs cf-text-muted mt-0.5 tabular-nums">
                  {joinedCircle.category} · {joinedCircle.memberCount} members · {joinedCircle.corridor}
                </p>
                <p className="text-xs mt-2">{joinedCircle.activeChallenge}</p>
                <div className="w-full h-1.5 rounded-full cf-surface-muted mt-2 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${joinedCircle.challengeProgressPct}%`, backgroundColor: 'var(--cf-secondary)' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
