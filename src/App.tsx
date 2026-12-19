import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Compass,
  Home,
  Mic,
  Route,
  User,
  Wallet,
} from 'lucide-react';
import type {
  CommuteAppState,
  DisputeRecord,
  GeoPoint,
  NavTab,
  PaymentMode,
  RankingWeights,
  RideMatchResult,
  SortOption,
  SupportedLanguage,
  ThemeId,
  VehicleType,
} from './types/commute';
import { HYDERABAD_LOCATIONS, createInitialSeedState } from './data/seed';
import { getThemeSpec } from './data/themes';
import { matchAndRankRides } from './utils/matching';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { RidesView } from './components/RidesView';
import { WalletView } from './components/WalletView';
import { ProfileView } from './components/ProfileView';
import { AuthScreen } from './components/AuthScreen';
import {
  BookingModal,
  MiloDrawer,
  OfferRideModal,
  PhotoToPlaceModal,
  SafetyModal,
  ThemeGalleryModal,
} from './components/ModalsAndDrawers';

const OFFLINE_CACHE_KEY = 'commuteflex_offline_state_v1';

export default function App() {
  const [state, setState] = useState<CommuteAppState>(() => {
    try {
      const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
      if (cached) return JSON.parse(cached) as CommuteAppState;
    } catch {
      // ignore invalid cache
    }
    return createInitialSeedState();
  });

  const [showAuth, setShowAuth] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('auth') === '1';
  });

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [pickup, setPickup] = useState<GeoPoint>(HYDERABAD_LOCATIONS[0]);
  const [drop, setDrop] = useState<GeoPoint>(HYDERABAD_LOCATIONS[3]);
  const [departureTime, setDepartureTime] = useState('08:45');
  const [flexibleMinutes, setFlexibleMinutes] = useState(15);
  const [vehiclePref, setVehiclePref] = useState<'any' | 'car' | 'bike'>('any');
  const [passengers, setPassengers] = useState(1);
  const [sortBy, setSortBy] = useState<SortOption>('best-match');

  const [showOfferRide, setShowOfferRide] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<RideMatchResult | null>(null);
  const [showMilo, setShowMilo] = useState(false);
  const [showPhoto, setShowPhoto] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [batteryPct, setBatteryPct] = useState<number>(78);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  // Load persisted server state on mount & save offline cache
  useEffect(() => {
    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CommuteAppState | null) => {
        if (data) {
          setState(data);
          try {
            localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(data));
          } catch {
            // quota full
          }
        }
      })
      .catch(() => {
        // OfflineRide uses cached state gracefully
      });
  }, []);

  // Optional real Battery Status API listener
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; addEventListener: (e: string, cb: () => void) => void }> };
    if (typeof nav.getBattery !== 'function') return;
    nav.getBattery().then((battery) => {
      setBatteryPct(Math.round(battery.level * 100));
      battery.addEventListener('levelchange', () => {
        setBatteryPct(Math.round(battery.level * 100));
      });
    }).catch(() => {});
  }, []);

  // Apply active anime theme variables + Tailwind dark class
  useEffect(() => {
    const spec = getThemeSpec(state.profile.activeTheme);
    const root = document.documentElement;
    if (spec.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (state.profile.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
    Object.entries(spec.vars).forEach(([k, v]) => {
      root.style.setProperty(k, v);
    });
  }, [state.profile.activeTheme, state.profile.reducedMotion]);

  const applyServerState = (next: CommuteAppState) => {
    setState(next);
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const matchResults = useMemo(
    () =>
      matchAndRankRides(
        state.rides,
        {
          pickup,
          drop,
          departureTime,
          flexibleMinutes,
          vehiclePreference: vehiclePref,
          passengers,
          maxBudget: 150,
        },
        state.rankingWeights,
        sortBy
      ),
    [state.rides, pickup, drop, departureTime, flexibleMinutes, vehiclePref, passengers, state.rankingWeights, sortBy]
  );

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const handleOfferRide = async (payload: {
    origin: GeoPoint;
    destination: GeoPoint;
    departureTime: string;
    totalSeats: number;
    vehicleType: VehicleType;
    vehicleModel: string;
    vehiclePlate: string;
    maxDetourKm: number;
    tollCost: number;
    allowPostpaid: boolean;
    notes: string;
  }) => {
    const res = await fetch('/api/rides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not publish ride');
    applyServerState(data.state);
    showToast('Ride published! +60 XP earned.');
    setActiveTab('explore');
  };

  const handleConfirmBooking = async (paymentMode: PaymentMode, seats: number) => {
    if (!bookingTarget) return;
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rideId: bookingTarget.ride.id,
        seats,
        paymentMode,
        pickup,
        drop,
        idempotencyKey: `bkg-${bookingTarget.ride.id}-${Date.now()}`,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not confirm booking');
    applyServerState(data.state);
    showToast(`Seat locked under FareLock (${data.booking.bookingRef}) · +80 XP`);
    setActiveTab('rides');
  };

  const handleSimulateCancel = async (bookingId: string) => {
    const res = await fetch(`/api/bookings/${bookingId}/simulate-cancel`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Unable to run cancellation test.');
      return;
    }
    applyServerState(data.state);
    showToast('Co-rider cancelled. Your fare stayed locked — replacement search started.');
  };

  const handleFindReplacement = async (bookingId: string) => {
    const res = await fetch(`/api/bookings/${bookingId}/find-replacement`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast('Replacement matched! Full driver settlement restored.');
    }
  };

  const handleSubmitDispute = async (bookingRef: string, category: DisputeRecord['category'], description: string) => {
    const res = await fetch('/api/disputes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingRef, category, description }),
    });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast(`Dispute logged for ${bookingRef}.`);
    }
  };

  const handleTopUp = async (amount: number, paymentMethod: string, idempotencyKey: string) => {
    const res = await fetch('/api/wallet/topup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, paymentMethod, idempotencyKey }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Top-up failed');
    applyServerState(data.state);
  };

  const handleSettlePostpaid = async (method: 'wallet' | 'upi', idempotencyKey: string) => {
    const res = await fetch('/api/wallet/settle-postpaid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method, idempotencyKey }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Settlement failed');
    applyServerState(data.state);
  };

  const handleTogglePremium = async () => {
    const res = await fetch('/api/wallet/toggle-premium', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Membership update failed');
    applyServerState(data.state);
    showToast(data.state.profile.premiumActive ? 'CommuteFlex Plus activated!' : 'Plus renewal cancelled.');
  };

  const handleToggleCircle = async (circleId: string) => {
    const res = await fetch(`/api/circles/${circleId}/toggle`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast(data.circle.joined ? `Joined ${data.circle.name} (+40 XP)` : `Left ${data.circle.name}`);
    }
  };

  const handleUpdateProfile = async (updates: Partial<CommuteAppState['profile']>) => {
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      if (updates.activeTheme) showToast('Theme applied across CommuteFlex.');
    }
  };

  const handleTriggerAlert = async (level: number, simulateOffline: boolean) => {
    const res = await fetch('/api/safety/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batteryPct: level, triggerType: 'test_drill', simulateOffline }),
    });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast(simulateOffline ? 'Alert queued offline for reconnect.' : 'BatterySafe test alert logged.');
    }
  };

  const handleResolveDispute = async (disputeId: string) => {
    const res = await fetch(`/api/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: 'Reviewed by CommuteFlex ops team.' }),
    });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast('Dispute marked resolved.');
    }
  };

  const handleUpdateWeights = async (weights: RankingWeights) => {
    const res = await fetch('/api/admin/weights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(weights),
    });
    const data = await res.json();
    if (res.ok) {
      applyServerState(data.state);
      showToast('Smart ranking weights updated.');
    }
  };

  const handleMarkNotificationsRead = async () => {
    setShowNotifications((v) => !v);
    if (unreadCount > 0) {
      const res = await fetch('/api/notifications/mark-read', { method: 'POST' });
      const data = await res.json();
      if (res.ok) applyServerState(data.state);
    }
  };

  if (showAuth) {
    return (
      <AuthScreen
        onCancel={() => setShowAuth(false)}
        onAuthenticated={(info) => {
          setShowAuth(false);
          showToast(`Signed in via ${info.method}.`);
        }}
      />
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'rides', label: 'My Rides', icon: Route },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--cf-bg)', color: 'var(--cf-text)' }}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r cf-border cf-surface sticky top-0 h-screen p-5 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-2xl font-bold tracking-tight text-left cursor-pointer whitespace-nowrap"
          >
            CommuteFlex
          </button>

          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive ? 'cf-btn-soft font-semibold' : 'cf-text-muted hover:opacity-80'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setShowMilo(true)}
          className="cf-btn-primary w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold cursor-pointer"
        >
          <Mic className="w-4 h-4" />
          <span>Talk to Milo</span>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Bar Contract: Wordmark / concise status — Notifications & Profile */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-8 border-b cf-border cf-surface/95 backdrop-blur-md flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
              CommuteFlex
            </span>
            <span className="hidden lg:inline text-sm font-medium cf-text-muted whitespace-nowrap">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={handleMarkNotificationsRead}
              aria-label="Notifications"
              className="w-10 h-10 rounded-xl flex items-center justify-center hover:opacity-80 cf-surface-muted relative cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full cf-btn-primary">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Open Profile"
              className="w-9 h-9 rounded-xl overflow-hidden border cf-border shrink-0 cursor-pointer"
            >
              <img src={state.profile.avatarUrl} alt={state.profile.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] cf-surface rounded-2xl shadow-lg p-4 space-y-2 z-40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Notifications</span>
                  <button type="button" onClick={() => setShowNotifications(false)} className="text-xs cf-text-muted cursor-pointer">
                    Close
                  </button>
                </div>
                <div className="divide-y cf-border max-h-64 overflow-y-auto">
                  {state.notifications.slice(0, 5).map((n) => (
                    <div key={n.id} className="py-2.5 text-xs">
                      <p className="font-semibold">{n.title}</p>
                      <p className="cf-text-muted mt-0.5">{n.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8 max-w-6xl w-full mx-auto">
          {activeTab === 'home' && (
            <HomeView
              state={state}
              topRecommendations={matchResults}
              batteryPct={batteryPct}
              onNavigate={setActiveTab}
              onOpenOfferRide={() => setShowOfferRide(true)}
              onOpenMilo={() => setShowMilo(true)}
              onOpenPhoto={() => setShowPhoto(true)}
              onOpenSafety={() => setShowSafety(true)}
              onOpenThemes={() => setShowThemes(true)}
              onQuickSearchRoute={(from, to) => {
                const p = HYDERABAD_LOCATIONS.find((l) => l.name === from);
                const d = HYDERABAD_LOCATIONS.find((l) => l.name === to);
                if (p) setPickup(p);
                if (d) setDrop(d);
                setActiveTab('explore');
              }}
              onSelectRideForBooking={(match) => setBookingTarget(match)}
            />
          )}

          {activeTab === 'explore' && (
            <ExploreView
              pickup={pickup}
              drop={drop}
              departureTime={departureTime}
              flexibleMinutes={flexibleMinutes}
              vehiclePref={vehiclePref}
              passengers={passengers}
              sortBy={sortBy}
              results={matchResults}
              weights={state.rankingWeights}
              onChangePickup={setPickup}
              onChangeDrop={setDrop}
              onChangeTime={setDepartureTime}
              onChangeFlex={setFlexibleMinutes}
              onChangeVehicle={setVehiclePref}
              onChangePassengers={setPassengers}
              onChangeSort={setSortBy}
              onSelectBooking={(match) => setBookingTarget(match)}
              onOpenOfferRide={() => setShowOfferRide(true)}
            />
          )}

          {activeTab === 'rides' && (
            <RidesView
              bookings={state.bookings}
              disputes={state.disputes}
              onSimulateCancel={handleSimulateCancel}
              onFindReplacement={handleFindReplacement}
              onSubmitDispute={handleSubmitDispute}
              onOpenSafety={() => setShowSafety(true)}
              onNavigateExplore={() => setActiveTab('explore')}
            />
          )}

          {activeTab === 'wallet' && (
            <WalletView
              wallet={state.wallet}
              profile={state.profile}
              onTopUp={handleTopUp}
              onSettlePostpaid={handleSettlePostpaid}
              onTogglePremium={handleTogglePremium}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              state={state}
              onToggleCircle={handleToggleCircle}
              onUpdateProfile={handleUpdateProfile}
              onResolveDispute={handleResolveDispute}
              onUpdateWeights={handleUpdateWeights}
              onOpenThemes={() => setShowThemes(true)}
              onOpenSafety={() => setShowSafety(true)}
              onOpenAuth={() => setShowAuth(true)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (exact 5 items, <= 15% viewport height with header) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 cf-surface/95 backdrop-blur-md border-t cf-border grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] cursor-pointer ${
                isActive ? 'cf-accent-text font-semibold' : 'cf-text-muted'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] mt-1 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      {showOfferRide && <OfferRideModal onClose={() => setShowOfferRide(false)} onSubmit={handleOfferRide} />}
      {bookingTarget && (
        <BookingModal
          match={bookingTarget}
          pickup={pickup}
          drop={drop}
          walletBalance={state.wallet.balance}
          postpaidEligible={state.profile.postpaidEligible}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
      {showMilo && (
        <MiloDrawer
          language={state.profile.language}
          onChangeLanguage={(lang: SupportedLanguage) => handleUpdateProfile({ language: lang })}
          onNavigate={setActiveTab}
          onClose={() => setShowMilo(false)}
        />
      )}
      {showPhoto && (
        <PhotoToPlaceModal
          onConfirmPickup={(label) => {
            showToast(`Pickup landmark confirmed: ${label}`);
            setActiveTab('explore');
          }}
          onClose={() => setShowPhoto(false)}
        />
      )}
      {showSafety && (
        <SafetyModal
          state={state}
          batteryPct={batteryPct}
          onUpdateProfile={handleUpdateProfile}
          onTriggerAlert={handleTriggerAlert}
          onClose={() => setShowSafety(false)}
        />
      )}
      {showThemes && (
        <ThemeGalleryModal
          activeTheme={state.profile.activeTheme}
          unlockedThemes={state.profile.unlockedThemes}
          onSelectTheme={async (id: ThemeId) => {
            await handleUpdateProfile({ activeTheme: id });
          }}
          onClose={() => setShowThemes(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl cf-btn-primary text-xs font-semibold shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
