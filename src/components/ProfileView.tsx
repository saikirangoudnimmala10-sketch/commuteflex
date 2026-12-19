import React, { useState } from 'react';
import {
  Award,
  Palette,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { CommuteAppState, RankingWeights, SupportedLanguage } from '../types/commute';
import { getRewardRankForPoints } from '../utils/fare';

interface ProfileViewProps {
  state: CommuteAppState;
  onToggleCircle: (circleId: string) => Promise<void>;
  onUpdateProfile: (updates: Partial<CommuteAppState['profile']>) => Promise<void>;
  onResolveDispute: (disputeId: string) => Promise<void>;
  onUpdateWeights: (weights: RankingWeights) => Promise<void>;
  onOpenThemes: () => void;
  onOpenSafety: () => void;
  onOpenAuth: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  state,
  onToggleCircle,
  onUpdateProfile,
  onResolveDispute,
  onUpdateWeights,
  onOpenThemes,
  onOpenSafety,
  onOpenAuth,
}) => {
  const [subTab, setSubTab] = useState<'rewards' | 'circles' | 'settings' | 'admin'>('rewards');
  const [weightsDraft, setWeightsDraft] = useState<RankingWeights>(state.rankingWeights);
  const { profile, circles, leaderboard, disputes, platformStats } = state;
  const rankInfo = getRewardRankForPoints(profile.xp);

  const tabs = [
    { id: 'rewards' as const, label: 'Rewards & Board', icon: Trophy },
    { id: 'circles' as const, label: 'Commute Circles', icon: Users },
    { id: 'settings' as const, label: 'Preferences', icon: Settings },
    { id: 'admin' as const, label: 'Admin Console', icon: Shield },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header card */}
      <section className="cf-surface rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border cf-border"
          />
          <div>
            <p className="text-xs font-medium cf-text-muted">
              {profile.verificationLabel} · {profile.handle}
            </p>
            <h1 className="text-2xl font-bold tracking-tight mt-0.5">{profile.name}</h1>
            <p className="text-xs cf-text-muted mt-1 tabular-nums">
              {profile.rank} Rank · {profile.xp} XP · {profile.reliabilityScore}% reliability · {profile.completedRides} rides
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenThemes}
            className="cf-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[40px] cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Themes (8)</span>
          </button>
          <button
            type="button"
            onClick={onOpenSafety}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border cf-border min-h-[40px] cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 cf-accent-text" />
            <span>Safety</span>
          </button>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium border cf-border min-h-[40px] cursor-pointer"
          >
            <span>Account / Sign in</span>
          </button>
        </div>
      </section>

      {/* Segmented sub-tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl cf-surface-muted overflow-x-auto max-w-full" role="tablist">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === t.id ? 'cf-btn-primary' : 'cf-text-muted'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Rewards & Leaderboard */}
      {subTab === 'rewards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 cf-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Award className="w-4 h-4 cf-accent-text" />
                <span>Tier progress</span>
              </h2>
              <span className="text-sm font-bold cf-accent-text">{rankInfo.rank}</span>
            </div>
            <div className="w-full h-2.5 rounded-full cf-surface-muted overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${rankInfo.progressPct}%`, backgroundColor: 'var(--cf-accent)' }} />
            </div>
            <p className="text-xs cf-text-muted tabular-nums">
              {rankInfo.nextRank
                ? `${profile.xp} / ${rankInfo.nextThreshold} XP to reach ${rankInfo.nextRank}`
                : 'Diamond rank achieved!'}
            </p>
            <div className="divide-y cf-border pt-2">
              {[
                { name: 'Daily eco-pool challenge', desc: 'Complete 1 shared ride on a weekday (+80 XP)', status: 'Active' },
                { name: 'Verified circle member', desc: 'Join a college or office commute circle (+40 XP)', status: 'Completed' },
                { name: 'Zero unsafe incentives', desc: 'Rewards never grant points for speed or extra mileage', status: 'Policy' },
              ].map((item) => (
                <div key={item.name} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="cf-text-muted mt-0.5">{item.desc}</p>
                  </div>
                  <span className="font-semibold cf-accent-text shrink-0">{item.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 cf-surface rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold">Monthly leaderboard</h2>
            <p className="text-xs cf-text-muted">Reward rank is separate from route compatibility rank.</p>
            <div className="divide-y cf-border">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`py-3 flex items-center justify-between gap-3 text-sm ${entry.isCurrentUser ? 'font-semibold' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-data text-xs cf-text-muted w-6">#{idx + 1}</span>
                    <div className="min-w-0">
                      <p className="truncate">{entry.name}{entry.isCurrentUser ? ' (You)' : ''}</p>
                      <p className="text-xs cf-text-muted truncate">{entry.community} · {entry.rank}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-data text-xs">
                    <p className="font-bold">{entry.points.toLocaleString()} XP</p>
                    <p className="cf-text-muted">{entry.co2SavedKg} kg CO₂</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Commute Circles */}
      {subTab === 'circles' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {circles.map((c) => (
            <article key={c.id} className="cf-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-medium cf-text-muted tabular-nums">
                  {c.category} · {c.verified ? 'Verified' : 'Open'} · {c.memberCount} members
                </p>
                <h3 className="text-base font-bold">{c.name}</h3>
                <p className="text-xs cf-text-muted">{c.corridor}</p>
                <p className="text-xs pt-2 border-t cf-border">{c.announcement}</p>
                <p className="text-xs cf-text-muted">Challenge: {c.activeChallenge}</p>
                <div className="w-full h-1.5 rounded-full cf-surface-muted overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${c.challengeProgressPct}%`, backgroundColor: 'var(--cf-secondary)' }} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleCircle(c.id)}
                className={`w-full py-2.5 rounded-xl text-xs font-semibold min-h-[40px] cursor-pointer ${
                  c.joined ? 'border cf-border' : 'cf-btn-primary'
                }`}
              >
                {c.joined ? 'Leave circle' : 'Join circle (+40 XP)'}
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Preferences & Accessibility */}
      {subTab === 'settings' && (
        <div className="cf-surface rounded-2xl p-5 space-y-5 max-w-2xl">
          <h2 className="text-base font-bold">Language, privacy &amp; accessibility</h2>
          <div className="space-y-4">
            <div>
              <label htmlFor="pref-lang" className="block text-xs font-medium cf-text-muted mb-1">
                Milo assistant language
              </label>
              <select
                id="pref-lang"
                value={profile.language}
                onChange={(e) => onUpdateProfile({ language: e.target.value as SupportedLanguage })}
                className="w-full sm:w-64 rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ur">اردو (Urdu)</option>
              </select>
            </div>

            {[
              {
                key: 'personalizedRecs' as const,
                title: 'Personalized route recommendations',
                desc: 'Use your own saved routes and times. Never exposes private history to other users.',
                value: profile.personalizedRecs,
              },
              {
                key: 'reducedMotion' as const,
                title: 'Reduced motion',
                desc: 'Minimize animations for accessibility and calm browsing.',
                value: profile.reducedMotion,
              },
              {
                key: 'lowPowerMode' as const,
                title: 'Low-power mode (budget devices)',
                desc: 'Reduce visual effects and background sync frequency.',
                value: profile.lowPowerMode,
              },
            ].map((toggle) => (
              <div key={toggle.key} className="flex items-center justify-between gap-4 pt-3 border-t cf-border">
                <div>
                  <p className="text-sm font-semibold">{toggle.title}</p>
                  <p className="text-xs cf-text-muted mt-0.5">{toggle.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ [toggle.key]: !toggle.value })}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                    toggle.value ? 'cf-btn-primary' : 'cf-surface-muted cf-text-muted'
                  }`}
                >
                  {toggle.value ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Console */}
      {subTab === 'admin' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total commuters', value: platformStats.totalUsers.toLocaleString() },
              { label: 'Verified drivers', value: platformStats.verifiedDrivers.toLocaleString() },
              { label: 'Active FareLocks', value: platformStats.activeFareLocks.toLocaleString() },
              { label: 'Open disputes', value: platformStats.openDisputes.toString() },
            ].map((m) => (
              <div key={m.label} className="cf-surface rounded-2xl p-4">
                <p className="text-xs cf-text-muted">{m.label}</p>
                <p className="text-2xl font-bold font-data mt-1">{m.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="cf-surface rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold">Configurable ranking weights</h2>
              <div className="space-y-3">
                {(Object.keys(weightsDraft) as Array<keyof RankingWeights>).map((key) => (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="capitalize cf-text-muted">{key.replace(/([A-Z])/g, ' $1')}</span>
                      <span className="font-semibold">{Math.round(weightsDraft[key] * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.5}
                      step={0.05}
                      value={weightsDraft[key]}
                      onChange={(e) => setWeightsDraft({ ...weightsDraft, [key]: Number(e.target.value) })}
                      className="w-full"
                      style={{ accentColor: 'var(--cf-accent)' }}
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onUpdateWeights(weightsDraft)}
                className="cf-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Save ranking weights
              </button>
            </div>

            <div className="cf-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold">Dispute queue</h2>
              <div className="divide-y cf-border">
                {disputes.map((d) => (
                  <div key={d.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold">{d.bookingRef} · {d.category}</p>
                      <p className="cf-text-muted mt-0.5">{d.description}</p>
                    </div>
                    {d.status === 'resolved' ? (
                      <span className="cf-text-muted shrink-0">Resolved</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onResolveDispute(d.id)}
                        className="cf-btn-soft px-3 py-1.5 rounded-lg font-semibold shrink-0 cursor-pointer"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
