import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { BookingRecord, DisputeRecord } from '../types/commute';

interface RidesViewProps {
  bookings: BookingRecord[];
  disputes: DisputeRecord[];
  onSimulateCancel: (bookingId: string) => Promise<void>;
  onFindReplacement: (bookingId: string) => Promise<void>;
  onSubmitDispute: (bookingRef: string, category: DisputeRecord['category'], description: string) => Promise<void>;
  onOpenSafety: () => void;
  onNavigateExplore: () => void;
}

export const RidesView: React.FC<RidesViewProps> = ({
  bookings,
  disputes,
  onSimulateCancel,
  onFindReplacement,
  onSubmitDispute,
  onOpenSafety,
  onNavigateExplore,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [disputeBookingRef, setDisputeBookingRef] = useState<string | null>(null);
  const [disputeCategory, setDisputeCategory] = useState<DisputeRecord['category']>('FareLock recalculation');
  const [disputeText, setDisputeText] = useState('');
  const [offlinePreview, setOfflinePreview] = useState(false);

  const handleAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeBookingRef || !disputeText.trim()) return;
    await onSubmitDispute(disputeBookingRef, disputeCategory, disputeText.trim());
    setDisputeText('');
    setDisputeBookingRef(null);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Rides &amp; FareLock</h1>
          <p className="text-sm cf-text-muted mt-1">
            Inspect locked fares, cancellation protection, replacement matching, and cached OfflineRide passes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOfflinePreview((v) => !v)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
            offlinePreview ? 'cf-btn-primary border-transparent' : 'cf-border cf-surface'
          }`}
        >
          <WifiOff className="w-4 h-4" />
          <span>{offlinePreview ? 'Viewing OfflineRide cache' : 'Preview OfflineRide'}</span>
        </button>
      </div>

      {offlinePreview && (
        <div className="cf-surface-muted rounded-2xl p-4 text-xs flex items-start gap-2.5">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5 cf-accent-text" />
          <p>
            <strong>OfflineRide mode preview:</strong> Confirmed booking reference, route, departure time, locked fare, and vehicle details stay readable from encrypted local cache. Live tracking, new bookings, messaging, and replacement matching require connectivity.
          </p>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="cf-surface rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold">No confirmed rides yet</p>
          <p className="text-sm cf-text-muted">Find a matching corridor to lock your first shared seat.</p>
          <button
            type="button"
            onClick={onNavigateExplore}
            className="cf-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
          >
            Find a Ride
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => {
            const { fareLock } = b;
            const hasActiveCoPassenger = fareLock.participants.some(
              (p) => p.userId !== b.passengerId && p.status === 'confirmed'
            );
            const isSearching = fareLock.status === 'searching_replacement';

            return (
              <article key={b.id} className="cf-surface rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium cf-text-muted tabular-nums">
                      {b.bookingRef} · {b.travelDate} at {b.departureTime} · {b.paymentMode === 'postpaid' ? 'Postpaid' : 'Prepaid'} · {b.paymentStatus === 'paid' ? 'Paid' : 'Due after ride'}
                    </p>
                    <h2 className="text-lg font-bold">
                      {b.pickup.name} → {b.drop.name}
                    </h2>
                    <p className="text-xs cf-text-muted">
                      Driver: {b.driverName} ({b.driverVerified ? 'Verified' : 'Standard'}) · {b.vehicleLabel}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-2xl font-bold font-data">₹{fareLock.agreedFarePerPassenger}</p>
                    <p className="text-xs font-semibold cf-accent-text inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>
                        {fareLock.status === 'locked'
                          ? 'FareLock Active'
                          : fareLock.status === 'searching_replacement'
                            ? 'Finding Replacement'
                            : fareLock.status === 'replacement_found'
                              ? 'Replacement Confirmed'
                              : 'Protected'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Pickup landmark preview */}
                {b.pickupPhotoUrl && (
                  <div className="flex items-center gap-3 p-3 rounded-xl cf-surface-muted">
                    <img
                      src={b.pickupPhotoUrl}
                      alt="Confirmed pickup entrance landmark"
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="text-xs">
                      <p className="font-semibold">Shared pickup landmark photo</p>
                      <p className="cf-text-muted">Confirmed with ride participants · Synced {new Date(b.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                )}

                {/* FareLock participant & cost breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t cf-border">
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold">FareLock participants &amp; terms</h3>
                    <div className="divide-y cf-border">
                      {fareLock.participants.map((p) => (
                        <div key={p.userId} className="py-2 flex items-center justify-between text-xs tabular-nums">
                          <span>
                            {p.name} <span className="cf-text-muted">· {p.status} · {p.paymentMode}</span>
                          </span>
                          <span className="font-semibold">₹{p.agreedFare}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs cf-text-muted leading-relaxed">
                      {fareLock.replacementStatus} Funding source: {fareLock.protectionReserveFundedBy}.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold">Auditable fare calculation</h3>
                    <div className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums">
                      <span className="cf-text-muted">Distance fuel estimate</span>
                      <span className="text-right font-medium">₹{b.fareBreakdown.fuelCost}</span>
                      <span className="cf-text-muted">Toll charges</span>
                      <span className="text-right font-medium">₹{b.fareBreakdown.tollCost}</span>
                      <span className="cf-text-muted">Agreed detour cost</span>
                      <span className="text-right font-medium">₹{b.fareBreakdown.detourCost}</span>
                      <span className="cf-text-muted">Driver contribution</span>
                      <span className="text-right font-medium">−₹{b.fareBreakdown.driverShare}</span>
                      <span className="font-semibold pt-1.5 border-t cf-border">Driver settlement total</span>
                      <span className="text-right font-semibold pt-1.5 border-t cf-border">₹{fareLock.driverSettlement}</span>
                    </div>
                  </div>
                </div>

                {/* Audit log */}
                <div className="space-y-1.5 pt-3 border-t cf-border">
                  <h3 className="text-xs font-semibold cf-text-muted">FareLock activity record</h3>
                  {fareLock.auditLog.map((log, i) => (
                    <p key={i} className="text-xs cf-text-muted flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 cf-accent-text" />
                      <span>
                        <strong className="font-semibold" style={{ color: 'var(--cf-text)' }}>{log.event}:</strong> {log.detail}
                      </span>
                    </p>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t cf-border">
                  {hasActiveCoPassenger && !offlinePreview && (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleAction(b.id, () => onSimulateCancel(b.id))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cf-border hover:opacity-85 min-h-[40px] cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 cf-accent-text" />
                      <span>Test co-rider cancel</span>
                    </button>
                  )}

                  {isSearching && !offlinePreview && (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleAction(b.id, () => onFindReplacement(b.id))}
                      className="cf-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Match replacement rider</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onOpenSafety}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border cf-border hover:opacity-85 min-h-[40px] cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 cf-accent-text" />
                    <span>Share trip &amp; Safety</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDisputeBookingRef(b.bookingRef)}
                    className="text-xs font-semibold cf-text-muted hover:opacity-80 ml-auto cursor-pointer"
                  >
                    Raise dispute
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dispute form */}
      {disputeBookingRef && (
        <form onSubmit={handleSubmitDispute} className="cf-surface rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold">Submit dispute for {disputeBookingRef}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={disputeCategory}
              onChange={(e) => setDisputeCategory(e.target.value as DisputeRecord['category'])}
              className="rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
            >
              <option>FareLock recalculation</option>
              <option>Cancellation record</option>
              <option>No-show report</option>
              <option>Payment refund</option>
            </select>
            <input
              type="text"
              required
              placeholder="Explain what happened..."
              value={disputeText}
              onChange={(e) => setDisputeText(e.target.value)}
              className="rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" className="cf-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">
              Submit dispute
            </button>
            <button
              type="button"
              onClick={() => setDisputeBookingRef(null)}
              className="px-4 py-2 rounded-xl text-xs font-medium border cf-border cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Disputes history */}
      {disputes.length > 0 && (
        <section className="cf-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold">Dispute &amp; reliability reviews</h2>
          <div className="divide-y cf-border">
            {disputes.map((d) => (
              <div key={d.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold">
                    {d.bookingRef} · {d.category} <span className="cf-text-muted font-normal">· {d.status}</span>
                  </p>
                  <p className="cf-text-muted mt-0.5">{d.description}</p>
                  {d.resolutionNote && <p className="mt-1 cf-accent-text">{d.resolutionNote}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
