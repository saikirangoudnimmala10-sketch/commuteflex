import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, CreditCard, ShieldCheck, Wallet } from 'lucide-react';
import type { UserProfile, WalletAccount } from '../types/commute';

interface WalletViewProps {
  wallet: WalletAccount;
  profile: UserProfile;
  onTopUp: (amount: number, method: string, idempotencyKey: string) => Promise<void>;
  onSettlePostpaid: (method: 'wallet' | 'upi', idempotencyKey: string) => Promise<void>;
  onTogglePremium: () => Promise<void>;
}

export const WalletView: React.FC<WalletViewProps> = ({
  wallet,
  profile,
  onTopUp,
  onSettlePostpaid,
  onTogglePremium,
}) => {
  const [amount, setAmount] = useState(300);
  const [method, setMethod] = useState('UPI (verified)');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await onTopUp(amount, method, `topup-${amount}-${Date.now()}`);
      setFeedback(`Added ₹${amount} via ${method}. Duplicate-payment protection active.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to add funds.');
    } finally {
      setBusy(false);
    }
  };

  const handleSettle = async (payMethod: 'wallet' | 'upi') => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSettlePostpaid(payMethod, `settle-${Date.now()}`);
      setFeedback(`Postpaid dues settled via ${payMethod === 'upi' ? 'UPI' : 'Flex Wallet'} (+25 XP).`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to settle dues.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Flex Wallet</h1>
        <p className="text-sm cf-text-muted mt-1">
          Prepaid balance, eligible pay-after-ride postpaid dues, auditable receipts, and optional Plus benefits.
        </p>
      </div>

      {feedback && (
        <div className="cf-surface-muted rounded-xl p-3.5 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 cf-accent-text shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="cf-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs cf-text-muted">
            <span>Prepaid balance</span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold font-data">₹{wallet.balance}</p>
          <p className="text-xs cf-text-muted">Ready for instant FareLock booking</p>
        </div>

        <div className="cf-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs cf-text-muted">
            <span>Postpaid due after ride</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold font-data">₹{wallet.postpaidDue}</p>
          <p className="text-xs cf-text-muted tabular-nums">
            {wallet.postpaidDue > 0
              ? `Due by ${wallet.postpaidNextDeadline ?? '2026-12-21'} · Limit ₹${profile.postpaidLimit}`
              : `No dues · Eligible up to ₹${profile.postpaidLimit}`}
          </p>
        </div>

        <div className="cf-surface rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-medium cf-text-muted">CommuteFlex Plus (Optional)</p>
            <p className="text-lg font-bold mt-1">₹99 / month</p>
            <p className="text-xs cf-text-muted mt-1">
              Unlocks Cyber City &amp; Midnight Galaxy themes, bonus loyalty perks, and commute stats. Cancel anytime. Never bypasses safety verification.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onTogglePremium();
              } catch (err) {
                setFeedback(err instanceof Error ? err.message : 'Unable to update membership.');
              } finally {
                setBusy(false);
              }
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              profile.premiumActive ? 'border cf-border' : 'cf-btn-primary'
            }`}
          >
            {profile.premiumActive ? 'Active · Cancel renewal' : 'Activate Plus (₹99)'}
          </button>
        </div>
      </div>

      {/* Add money + Postpaid settle */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleTopUp} className="cf-surface rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold">Add money (Prepaid)</h2>
          <div className="flex flex-wrap gap-2">
            {[100, 300, 500, 1000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(val)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-data cursor-pointer ${
                  amount === val ? 'cf-btn-primary' : 'cf-surface-muted'
                }`}
              >
                ₹{val}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="topup-amount" className="block text-xs cf-text-muted mb-1">Custom amount (₹)</label>
              <input
                id="topup-amount"
                type="number"
                min={50}
                max={10000}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]"
              />
            </div>
            <div>
              <label htmlFor="topup-method" className="block text-xs cf-text-muted mb-1">Payment method</label>
              <select
                id="topup-method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
              >
                <option>UPI (verified)</option>
                <option>Debit Card</option>
                <option>NetBanking</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="cf-btn-primary w-full py-3 rounded-xl text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-50"
          >
            Add ₹{amount} securely
          </button>
          <p className="text-xs cf-text-muted flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Never stores UPI PINs or card security codes. Live India stored-value wallet launches require approved payment-provider and regulatory compliance.
            </span>
          </p>
        </form>

        <div className="cf-surface rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold">Postpaid settlement</h2>
          <p className="text-sm cf-text-muted leading-relaxed">
            Postpaid means pay after a completed ride—never an unlimited loan or automatic credit line. Requires driver and passenger agreement before booking.
          </p>
          {wallet.postpaidDue > 0 ? (
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSettle('upi')}
                className="cf-btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] cursor-pointer"
              >
                Pay ₹{wallet.postpaidDue} via UPI
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSettle('wallet')}
                className="cf-btn-soft px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] cursor-pointer"
              >
                Settle from Flex Wallet
              </button>
            </div>
          ) : (
            <div className="rounded-xl cf-surface-muted p-4 text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 cf-accent-text" />
              <span>All postpaid rides are settled.</span>
            </div>
          )}
        </div>
      </div>

      {/* Transaction ledger */}
      <section className="cf-surface rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-bold">Auditable transaction ledger</h2>
        <div className="divide-y cf-border">
          {wallet.transactions.map((tx) => {
            const isCredit = tx.amount >= 0;
            return (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center shrink-0">
                    {isCredit ? (
                      <ArrowDownLeft className="w-4 h-4 cf-accent-text" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 cf-text-muted" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{tx.title}</p>
                    <p className="text-xs cf-text-muted truncate tabular-nums">
                      {tx.paymentMethod} · {tx.reference} · {tx.status}
                    </p>
                  </div>
                </div>
                <span className={`text-sm font-bold font-data shrink-0 ${isCredit ? 'cf-accent-text' : ''}`}>
                  {isCredit ? '+' : ''}₹{tx.amount}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
