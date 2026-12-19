import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Mail, Phone, ShieldCheck } from 'lucide-react';
import { ASSETS } from '../data/seed';

interface AuthScreenProps {
  onAuthenticated: (info: { name: string; method: string; email?: string; phone?: string }) => void;
  onCancel?: () => void;
}

type AuthMode = 'email' | 'phone' | 'register' | 'reset';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated, onCancel }) => {
  const [mode, setMode] = useState<AuthMode>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'reset') {
      setMessage(`If Firebase Auth is connected for ${email}, a password recovery link will be sent.`);
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    const derivedName = name.trim() || email.split('@')[0].replace(/[._]/g, ' ');
    onAuthenticated({ name: derivedName, method: mode === 'register' ? 'Email Registration' : 'Email Sign-In', email });
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpSent) {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10) {
        setError('Enter a valid 10-digit mobile number.');
        return;
      }
      setOtpSent(true);
      setMessage('Verification code ready (local preview code: 482910 — connect Firebase Auth for live SMS delivery).');
      return;
    }
    if (otpCode.trim().length < 4) {
      setError('Enter the verification code sent to your phone.');
      return;
    }
    onAuthenticated({ name: 'Commuter', method: 'Phone OTP', phone });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8" style={{ backgroundColor: 'var(--cf-bg)' }}>
      <div className="w-full max-w-5xl cf-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
        {/* Left: Futuristic anime city visual + Milo mascot */}
        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[600px] flex flex-col justify-between p-6 sm:p-8 text-white overflow-hidden">
          <img
            src={ASSETS.heroCity}
            alt="CommuteFlex sunlit futuristic commuting city"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/30" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight">CommuteFlex</span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-medium text-white/85 hover:text-white underline cursor-pointer"
              >
                Back to app
              </button>
            )}
          </div>

          <div className="relative z-10 space-y-4 mt-auto">
            <div className="flex items-center gap-3">
              <img
                src={ASSETS.miloHappy}
                alt="Milo mascot"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-white/30 milo-gentle-float"
              />
              <div>
                <p className="text-xs text-white/80">Meet Milo</p>
                <p className="text-base font-semibold">Your multilingual ride companion</p>
              </div>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight" style={{ textWrap: 'balance' }}>
              Share daily routes with FareLock protection.
            </h1>
            <p className="text-sm text-white/85 max-w-[44ch]">
              Smart corridor matching, verified college &amp; office circles, BatterySafe alerts, and flexible prepaid or postpaid travel.
            </p>
          </div>
        </div>

        {/* Right: Multi-mode Auth form */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {mode === 'email'
                ? 'Welcome back'
                : mode === 'phone'
                  ? 'Sign in with Phone OTP'
                  : mode === 'register'
                    ? 'Create your account'
                    : 'Reset password'}
            </h2>
            <p className="text-xs cf-text-muted mt-1">
              Firebase-ready authentication architecture (enable Firebase in Settings to activate live cloud Auth).
            </p>
          </div>

          {/* Mode tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl cf-surface-muted" role="tablist">
            {[
              { id: 'email' as const, label: 'Email', icon: Mail },
              { id: 'phone' as const, label: 'Phone OTP', icon: Phone },
              { id: 'register' as const, label: 'Register', icon: KeyRound },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === t.id}
                  onClick={() => {
                    setMode(t.id);
                    setError(null);
                    setMessage(null);
                    setOtpSent(false);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    mode === t.id ? 'cf-btn-primary' : 'cf-text-muted'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="rounded-xl p-3 text-xs font-medium bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl p-3 text-xs cf-surface-muted flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 cf-accent-text mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          {mode === 'phone' ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div>
                <label htmlFor="auth-phone" className="block text-xs font-medium cf-text-muted mb-1">
                  Mobile number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm font-data min-h-[44px]"
                  placeholder="+91 98480 00000"
                />
              </div>
              {otpSent && (
                <div>
                  <label htmlFor="auth-otp" className="block text-xs font-medium cf-text-muted mb-1">
                    6-digit OTP
                  </label>
                  <input
                    id="auth-otp"
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm font-data tracking-widest min-h-[44px]"
                    placeholder="482910"
                  />
                </div>
              )}
              <button
                type="submit"
                className="cf-btn-primary w-full py-3 rounded-xl text-sm font-semibold min-h-[44px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{otpSent ? 'Verify OTP & Continue' : 'Send OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium cf-text-muted mb-1">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm min-h-[44px]"
                    placeholder="Ananya Rao"
                  />
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium cf-text-muted mb-1">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm min-h-[44px]"
                  placeholder="you@college.edu"
                />
              </div>
              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-xs font-medium cf-text-muted">
                      Password
                    </label>
                    {mode === 'email' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError(null);
                          setMessage(null);
                        }}
                        className="text-xs font-medium cf-accent-text cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm min-h-[44px]"
                    placeholder="Minimum 6 characters"
                  />
                </div>
              )}
              <button
                type="submit"
                className="cf-btn-primary w-full py-3 rounded-xl text-sm font-semibold min-h-[44px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {mode === 'email'
                    ? 'Sign in'
                    : mode === 'register'
                      ? 'Create account'
                      : 'Send recovery link'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="relative flex items-center gap-3 text-xs cf-text-muted">
            <div className="flex-1 border-t cf-border" />
            <span>or</span>
            <div className="flex-1 border-t cf-border" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() =>
                onAuthenticated({
                  name: 'Ananya Rao',
                  method: 'Google Sign-In (ready for Firebase)',
                  email: 'ananya.rao@iiit-circle.example',
                })
              }
              className="w-full py-3 rounded-xl text-sm font-semibold border cf-border cf-surface hover:opacity-90 min-h-[44px] cursor-pointer"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => onAuthenticated({ name: 'Ananya Rao', method: 'Quick Preview' })}
              className="w-full py-2.5 rounded-xl text-xs font-medium cf-accent-text hover:underline cursor-pointer"
            >
              Explore CommuteFlex as Ananya Rao
            </button>
          </div>

          <p className="text-[11px] cf-text-muted flex items-start gap-2 pt-2 border-t cf-border">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Your emergency contacts and private ride history are never shared with community members.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
