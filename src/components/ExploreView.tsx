import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  ShieldAlert,
} from 'lucide-react';
import type {
  GeoPoint,
  RankingWeights,
  RideMatchResult,
  SortOption,
} from '../types/commute';
import { HYDERABAD_LOCATIONS } from '../data/seed';
import { RouteMap } from './RouteMap';

interface ExploreViewProps {
  pickup: GeoPoint;
  drop: GeoPoint;
  departureTime: string;
  flexibleMinutes: number;
  vehiclePref: 'any' | 'car' | 'bike';
  passengers: number;
  sortBy: SortOption;
  results: RideMatchResult[];
  weights: RankingWeights;
  onChangePickup: (p: GeoPoint) => void;
  onChangeDrop: (p: GeoPoint) => void;
  onChangeTime: (t: string) => void;
  onChangeFlex: (m: number) => void;
  onChangeVehicle: (v: 'any' | 'car' | 'bike') => void;
  onChangePassengers: (n: number) => void;
  onChangeSort: (s: SortOption) => void;
  onSelectBooking: (match: RideMatchResult) => void;
  onOpenOfferRide: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  pickup,
  drop,
  departureTime,
  flexibleMinutes,
  vehiclePref,
  passengers,
  sortBy,
  results,
  weights,
  onChangePickup,
  onChangeDrop,
  onChangeTime,
  onChangeFlex,
  onChangeVehicle,
  onChangePassengers,
  onChangeSort,
  onSelectBooking,
  onOpenOfferRide,
}) => {
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(results[0]?.ride.id ?? null);
  const activeMatch = results.find((m) => m.ride.id === selectedMatchId) ?? results[0];

  const sortOptions: Array<{ id: SortOption; label: string }> = [
    { id: 'best-match', label: 'Best match' },
    { id: 'closest-pickup', label: 'Closest pickup' },
    { id: 'lowest-cost', label: 'Lowest cost' },
    { id: 'earliest-departure', label: 'Earliest' },
    { id: 'highest-reliability', label: 'Reliable' },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Find &amp; rank shared rides</h1>
          <p className="text-sm cf-text-muted mt-1">
            Matches exact corridors, partial route overlaps, and flexible departure windows.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenOfferRide}
          className="cf-btn-soft inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Offer a Ride</span>
        </button>
      </div>

      {/* Search & filter controls */}
      <section className="cf-surface rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="pickup-select" className="block text-xs font-medium cf-text-muted mb-1">
              Pickup location
            </label>
            <select
              id="pickup-select"
              value={pickup.name}
              onChange={(e) => {
                const found = HYDERABAD_LOCATIONS.find((l) => l.name === e.target.value);
                if (found) onChangePickup(found);
              }}
              className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
            >
              {HYDERABAD_LOCATIONS.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="drop-select" className="block text-xs font-medium cf-text-muted mb-1">
              Drop location
            </label>
            <select
              id="drop-select"
              value={drop.name}
              onChange={(e) => {
                const found = HYDERABAD_LOCATIONS.find((l) => l.name === e.target.value);
                if (found) onChangeDrop(found);
              }}
              className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
            >
              {HYDERABAD_LOCATIONS.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dep-time" className="block text-xs font-medium cf-text-muted mb-1">
              Departure time
            </label>
            <input
              id="dep-time"
              type="time"
              value={departureTime}
              onChange={(e) => onChangeTime(e.target.value)}
              className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="flex-range" className="block text-xs font-medium cf-text-muted mb-1">
              Flexible window (±{flexibleMinutes} min)
            </label>
            <input
              id="flex-range"
              type="range"
              min={5}
              max={60}
              step={5}
              value={flexibleMinutes}
              onChange={(e) => onChangeFlex(Number(e.target.value))}
              className="w-full mt-3 accent-current"
              style={{ accentColor: 'var(--cf-accent)' }}
            />
          </div>

          <div>
            <label htmlFor="passengers-select" className="block text-xs font-medium cf-text-muted mb-1">
              Seats needed
            </label>
            <select
              id="passengers-select"
              value={passengers}
              onChange={(e) => onChangePassengers(Number(e.target.value))}
              className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n} passenger{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t cf-border">
          <div className="flex items-center gap-1 p-1 rounded-xl cf-surface-muted" role="group" aria-label="Vehicle preference">
            {(['any', 'car', 'bike'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChangeVehicle(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  vehiclePref === v ? 'cf-btn-primary' : 'cf-text-muted'
                }`}
              >
                {v === 'any' ? 'All vehicles' : v === 'car' ? 'Car pool' : 'Bike pool'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full" role="group" aria-label="Sort results">
            <SlidersHorizontal className="w-3.5 h-3.5 cf-text-muted shrink-0 mr-1" />
            {sortOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSort(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
                  sortBy === opt.id
                    ? 'cf-btn-soft border-transparent font-semibold'
                    : 'cf-border cf-text-muted hover:opacity-80'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Results + Live Route & Ranking Breakdown */}
      {results.length === 0 ? (
        <div className="cf-surface rounded-2xl p-10 text-center space-y-2">
          <Search className="w-8 h-8 cf-text-muted mx-auto" />
          <p className="text-base font-semibold">No rides match this filter</p>
          <p className="text-sm cf-text-muted">Try switching vehicle preference to All vehicles or lowering seats needed.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ride cards */}
          <div className="lg:col-span-7 space-y-3">
            {results.map((match) => {
              const isSelected = activeMatch?.ride.id === match.ride.id;
              return (
                <article
                  key={match.ride.id}
                  className={`cf-surface rounded-2xl p-5 transition-opacity ${
                    isSelected ? 'ring-2' : ''
                  }`}
                  style={isSelected ? { ['--tw-ring-color' as string]: 'var(--cf-accent)' } : undefined}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-xs font-medium cf-text-muted tabular-nums">
                        Rank #{match.rank} · {match.compatibilityPct}% compatibility · {match.matchType}
                      </p>
                      <h2 className="text-lg font-bold">
                        {match.ride.origin.name} → {match.ride.destination.name}
                      </h2>
                      <p className="text-xs cf-text-muted">
                        {match.ride.driverName} · {match.ride.driverVerified ? 'Verified account' : 'Standard'} · {match.ride.vehicleModel} ({match.ride.vehicleType})
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-2xl font-bold font-data">₹{match.estimatedFare}</p>
                      <p className="text-xs cf-text-muted tabular-nums">
                        {match.ride.availableSeats} of {match.ride.totalSeats} seats open
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t cf-border text-xs tabular-nums">
                    <div>
                      <span className="cf-text-muted block">Pickup / Drop dist</span>
                      <span className="font-semibold">{match.pickupDistanceKm} / {match.dropDistanceKm} km</span>
                    </div>
                    <div>
                      <span className="cf-text-muted block">Route overlap</span>
                      <span className="font-semibold">{match.routeOverlapPct}%</span>
                    </div>
                    <div>
                      <span className="cf-text-muted block">Added detour</span>
                      <span className="font-semibold">{match.detourKm} km (+{match.additionalMinutes}m)</span>
                    </div>
                    <div>
                      <span className="cf-text-muted block">Departure · ETA</span>
                      <span className="font-semibold">{match.ride.departureTime} · ~{match.estimatedJourneyMinutes}m</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => setSelectedMatchId(match.ride.id)}
                      className="text-xs font-semibold cf-accent-text inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Why ranked #{match.rank}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="text-xs cf-text-muted">
                        {match.ride.allowPostpaid ? 'Prepaid or Postpaid' : 'Prepaid only'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectBooking(match)}
                        className="cf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Book with FareLock</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Sticky Route Map & Ranking Explanation */}
          {activeMatch && (
            <aside className="lg:col-span-5 lg:sticky lg:top-20 cf-surface rounded-2xl p-5 space-y-4">
              <div>
                <p className="text-xs font-medium cf-text-muted">
                  Corridor preview · Rank #{activeMatch.rank}
                </p>
                <h3 className="text-lg font-bold mt-0.5">{activeMatch.ride.driverName}&apos;s route</h3>
              </div>

              <RouteMap
                pickup={pickup}
                drop={drop}
                ride={activeMatch.ride}
                allMatches={results}
                selectedRideId={activeMatch.ride.id}
                onSelectRide={(rideId) => setSelectedMatchId(rideId)}
                onPickLocation={(loc) => onChangePickup(loc)}
                className="h-[240px]"
              />

              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Weighted compatibility breakdown</h4>
                {[
                  { label: `Route overlap (${Math.round(weights.routeCompatibility * 100)}%)`, val: activeMatch.scoreBreakdown.routeCompatibility },
                  { label: `Pickup & drop dist (${Math.round(weights.pickupDropDistance * 100)}%)`, val: activeMatch.scoreBreakdown.pickupDropDistance },
                  { label: `Time compatibility (${Math.round(weights.timeCompatibility * 100)}%)`, val: activeMatch.scoreBreakdown.timeCompatibility },
                  { label: `Detour efficiency (${Math.round(weights.detourEfficiency * 100)}%)`, val: activeMatch.scoreBreakdown.detourEfficiency },
                  { label: `Fare fit (${Math.round(weights.fareCompatibility * 100)}%)`, val: activeMatch.scoreBreakdown.fareCompatibility },
                  { label: `Reliability (${Math.round(weights.reliability * 100)}%)`, val: activeMatch.scoreBreakdown.reliability },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="cf-text-muted">{row.label}</span>
                      <span className="font-semibold">{row.val}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full cf-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${row.val}%`, backgroundColor: 'var(--cf-accent)' }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 pt-3 border-t cf-border">
                <h4 className="text-xs font-semibold">Why this ranking</h4>
                {activeMatch.explanations.map((line, i) => (
                  <p key={i} className="text-xs cf-text-muted flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 cf-accent-text" />
                    <span>{line}</span>
                  </p>
                ))}
              </div>

              <div className="rounded-xl cf-surface-muted p-3 text-xs cf-text-muted flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Compatibility scores reflect route and timing fit only and do not guarantee personal safety. Always verify vehicle plate and driver details before boarding.
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs cf-text-muted">
                <Clock className="w-3.5 h-3.5" />
                <span>Recurring: {activeMatch.ride.recurringDays.join(', ')}</span>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
