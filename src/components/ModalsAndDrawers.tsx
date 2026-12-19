import React, { useRef, useState } from 'react';
import {
  BatteryCharging,
  Camera,
  CheckCircle2,
  Lock,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import type {
  CommuteAppState,
  EmergencyContact,
  GeoPoint,
  MiloMessage,
  MiloMood,
  NavTab,
  PaymentMode,
  RideMatchResult,
  SupportedLanguage,
  ThemeId,
  VehicleType,
} from '../types/commute';
import { ASSETS, HYDERABAD_LOCATIONS } from '../data/seed';
import { ANIME_THEMES } from '../data/themes';
import { calculateFairFare } from '../utils/fare';

/* 1. Offer a Ride Modal */
export const OfferRideModal: React.FC<{
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}> = ({ onClose, onSubmit }) => {
  const [originName, setOriginName] = useState(HYDERABAD_LOCATIONS[0].name);
  const [destName, setDestName] = useState(HYDERABAD_LOCATIONS[3].name);
  const [departureTime, setDepartureTime] = useState('09:00');
  const [vehicleType, setVehicleType] = useState<VehicleType>('car');
  const [vehicleModel, setVehicleModel] = useState('Tata Punch EV');
  const [vehiclePlate, setVehiclePlate] = useState('TS 09 CF 2210');
  const [totalSeats, setTotalSeats] = useState(3);
  const [maxDetourKm, setMaxDetourKm] = useState(2);
  const [tollCost, setTollCost] = useState(0);
  const [allowPostpaid, setAllowPostpaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const origin = HYDERABAD_LOCATIONS.find((l) => l.name === originName) ?? HYDERABAD_LOCATIONS[0];
    const destination = HYDERABAD_LOCATIONS.find((l) => l.name === destName) ?? HYDERABAD_LOCATIONS[3];
    setBusy(true);
    try {
      await onSubmit({
        origin,
        destination,
        departureTime,
        totalSeats,
        vehicleType,
        vehicleModel,
        vehiclePlate,
        maxDetourKm,
        tollCost,
        allowPostpaid,
        notes,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="cf-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Offer a Ride</h2>
          <button type="button" onClick={onClose} aria-label="Close Offer a Ride modal" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs cf-text-muted mb-1">Starting location</label>
              <select value={originName} onChange={(e) => setOriginName(e.target.value)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]">
                {HYDERABAD_LOCATIONS.map((l) => <option key={l.name}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs cf-text-muted mb-1">Destination</label>
              <select value={destName} onChange={(e) => setDestName(e.target.value)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]">
                {HYDERABAD_LOCATIONS.map((l) => <option key={l.name}>{l.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs cf-text-muted mb-1">Departure</label>
              <input type="time" required value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]" />
            </div>
            <div>
              <label className="block text-xs cf-text-muted mb-1">Vehicle</label>
              <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]">
                <option value="car">Car</option>
                <option value="bike">Bike</option>
              </select>
            </div>
            <div>
              <label className="block text-xs cf-text-muted mb-1">Open seats</label>
              <input type="number" min={1} max={vehicleType === 'bike' ? 1 : 6} value={totalSeats} onChange={(e) => setTotalSeats(Number(e.target.value))} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs cf-text-muted mb-1">Vehicle model</label>
              <input type="text" required value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]" />
            </div>
            <div>
              <label className="block text-xs cf-text-muted mb-1">Plate number</label>
              <input type="text" required value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs cf-text-muted mb-1">Max detour (km)</label>
              <input type="number" min={0.5} max={8} step={0.5} value={maxDetourKm} onChange={(e) => setMaxDetourKm(Number(e.target.value))} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]" />
            </div>
            <div>
              <label className="block text-xs cf-text-muted mb-1">Toll estimate (₹)</label>
              <input type="number" min={0} max={200} value={tollCost} onChange={(e) => setTollCost(Number(e.target.value))} className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm font-data min-h-[44px]" />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs cf-text-muted cursor-pointer pt-1">
            <input type="checkbox" checked={allowPostpaid} onChange={(e) => setAllowPostpaid(e.target.checked)} />
            <span>Allow eligible riders to pay postpaid after completing the ride</span>
          </label>

          <input
            type="text"
            placeholder="Pickup notes (e.g., shaded canopy gate, helmet provided)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border cf-border cf-surface px-3 py-2.5 text-sm min-h-[44px]"
          />

          <button type="submit" disabled={busy} className="cf-btn-primary w-full py-3 rounded-xl text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-50">
            {busy ? 'Publishing...' : 'Publish ride (+60 XP)'}
          </button>
        </form>
      </div>
    </div>
  );
};

/* 2. FareLock Booking Confirmation Modal */
export const BookingModal: React.FC<{
  match: RideMatchResult;
  pickup: GeoPoint;
  drop: GeoPoint;
  walletBalance: number;
  postpaidEligible: boolean;
  onClose: () => void;
  onConfirm: (paymentMode: PaymentMode, seats: number) => Promise<void>;
}> = ({ match, pickup, drop, walletBalance, postpaidEligible, onClose, onConfirm }) => {
  const [seats, setSeats] = useState(1);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(match.ride.allowPostpaid && postpaidEligible ? 'postpaid' : 'prepaid');
  const [agreed, setAgreed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const participants = Math.max(2, match.ride.totalSeats - match.ride.availableSeats + seats);
  const breakdown = calculateFairFare({
    distanceKm: match.ride.baseDistanceKm,
    vehicleType: match.ride.vehicleType,
    tollCost: match.ride.tollCost,
    detourKm: match.detourKm,
    driverContributionPct: match.ride.driverContributionPct,
    participantCount: participants,
  });
  const total = breakdown.perPassengerFare * seats;

  const handleConfirm = async () => {
    if (!agreed) {
      setError('Please confirm the FareLock terms first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(paymentMode, seats);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="cf-surface rounded-3xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 cf-accent-text" />
            <span>Confirm FareLock</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="Close booking modal" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1 text-sm">
          <p className="font-semibold">{pickup.name} → {drop.name}</p>
          <p className="text-xs cf-text-muted">
            {match.ride.driverName} · {match.ride.vehicleModel} · Departs {match.ride.departureTime}
          </p>
        </div>

        <div className="rounded-2xl cf-surface-muted p-4 space-y-1.5 text-xs tabular-nums">
          <div className="flex justify-between"><span className="cf-text-muted">Fuel cost ({breakdown.distanceKm} km)</span><span>₹{breakdown.fuelCost}</span></div>
          <div className="flex justify-between"><span className="cf-text-muted">Toll charges</span><span>₹{breakdown.tollCost}</span></div>
          <div className="flex justify-between"><span className="cf-text-muted">Detour cost</span><span>₹{breakdown.detourCost}</span></div>
          <div className="flex justify-between"><span className="cf-text-muted">Driver contribution</span><span>−₹{breakdown.driverShare}</span></div>
          <div className="flex justify-between font-bold text-sm pt-2 border-t cf-border">
            <span>Locked share ({seats} seat)</span>
            <span className="font-data">₹{total}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label htmlFor="bk-seats" className="cf-text-muted">Seats</label>
          <select id="bk-seats" value={seats} onChange={(e) => setSeats(Number(e.target.value))} className="rounded-lg border cf-border cf-surface px-2.5 py-1.5 font-data">
            {Array.from({ length: Math.min(3, match.ride.availableSeats) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Payment timing">
          <button
            type="button"
            onClick={() => setPaymentMode('prepaid')}
            className={`py-2.5 rounded-xl text-xs font-semibold border cursor-pointer ${paymentMode === 'prepaid' ? 'cf-btn-primary border-transparent' : 'cf-border'}`}
          >
            Prepaid (₹{walletBalance})
          </button>
          <button
            type="button"
            disabled={!match.ride.allowPostpaid || !postpaidEligible}
            onClick={() => setPaymentMode('postpaid')}
            className={`py-2.5 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-40 ${paymentMode === 'postpaid' ? 'cf-btn-primary border-transparent' : 'cf-border'}`}
          >
            Postpaid (after ride)
          </button>
        </div>

        <label className="flex items-start gap-2 text-xs cf-text-muted cursor-pointer">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
          <span>I agree to lock ₹{total}. If a co-rider cancels, my share will not increase silently.</span>
        </label>

        {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

        <button type="button" disabled={busy} onClick={handleConfirm} className="cf-btn-primary w-full py-3 rounded-xl text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-50">
          {busy ? 'Locking seat...' : `Confirm & Lock ₹${total} (+80 XP)`}
        </button>
      </div>
    </div>
  );
};

/* 3. Milo Multilingual Voice & Chat Drawer */
export const MiloDrawer: React.FC<{
  language: SupportedLanguage;
  onChangeLanguage: (l: SupportedLanguage) => void;
  onNavigate: (tab: NavTab) => void;
  onClose: () => void;
}> = ({ language, onChangeLanguage, onNavigate, onClose }) => {
  const [messages, setMessages] = useState<MiloMessage[]>([
    {
      id: 'm0',
      role: 'assistant',
      text: 'Hi! I am Milo, your automated CommuteFlex guide. Ask me about matching rides, FareLock protection, Flex Wallet, or BatterySafe in English, Telugu, Hindi, or Urdu.',
      language,
      mood: 'happy',
      createdAt: new Date().toISOString(),
      source: 'automated_assistant',
    },
  ]);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [mood, setMood] = useState<MiloMood>('happy');

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean, language, createdAt: new Date().toISOString(), source: 'automated_assistant' },
    ]);
    setInput('');
    setSending(true);
    setMood('thinking');

    try {
      const res = await fetch('/api/milo/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean, language }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMood('confused');
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'I could not reach Milo right now.',
            language,
            mood: 'confused',
            createdAt: new Date().toISOString(),
            source: 'automated_assistant',
          },
        ]);
      } else {
        setMood((data.mood as MiloMood) || 'helpful');
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply,
            language,
            mood: data.mood,
            createdAt: new Date().toISOString(),
            source: 'automated_assistant',
            pendingAction: data.suggestedTab
              ? { type: 'navigate', label: `Open ${data.suggestedTab}`, targetTab: data.suggestedTab as NavTab }
              : undefined,
          },
        ]);
      }
    } catch {
      setMood('confused');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Network connection interrupted. Try again in a moment.',
          language,
          mood: 'confused',
          createdAt: new Date().toISOString(),
          source: 'automated_assistant',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleVoice = () => {
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) {
      setInput('Find me a ride from Gachibowli to HITEC around 8:45');
      return;
    }
    try {
      const recog = new SR() as {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      const langMap: Record<SupportedLanguage, string> = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN', ur: 'ur-IN' };
      recog.lang = langMap[language];
      setListening(true);
      recog.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        setInput(transcript); // Always let user review & edit before sending/booking
      };
      recog.onerror = () => setListening(false);
      recog.onend = () => setListening(false);
      recog.start();
    } catch {
      setListening(false);
    }
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : language === 'ur' ? 'ur-PK' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end">
      <div className="cf-surface w-full max-w-md h-full flex flex-col">
        <div className="p-4 border-b cf-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={mood === 'safety-alert' ? ASSETS.miloSafety : ASSETS.miloHappy}
              alt="Milo assistant expression"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border cf-border"
            />
            <div>
              <h2 className="text-base font-bold leading-tight">Milo Voice Assistant</h2>
              <p className="text-[11px] cf-text-muted">Automated assistant · {mood}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Milo drawer" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b cf-border flex items-center gap-1.5 overflow-x-auto">
          {([
            { id: 'en', label: 'English' },
            { id: 'te', label: 'తెలుగు' },
            { id: 'hi', label: 'हिन्दी' },
            { id: 'ur', label: 'اردو' },
          ] as const).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onChangeLanguage(l.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                language === l.id ? 'cf-btn-primary' : 'cf-surface-muted cf-text-muted'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === 'user' ? 'cf-btn-primary' : 'cf-surface-muted'}`}>
                <p>{m.text}</p>
                {m.role === 'assistant' && (
                  <div className="flex items-center gap-3 mt-2 pt-2 border-t cf-border">
                    <button type="button" onClick={() => speak(m.text)} className="inline-flex items-center gap-1 text-[11px] font-medium cf-text-muted hover:opacity-80 cursor-pointer">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Listen</span>
                    </button>
                    {m.pendingAction?.targetTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(m.pendingAction!.targetTab!);
                          onClose();
                        }}
                        className="text-[11px] font-semibold cf-accent-text cursor-pointer"
                      >
                        {m.pendingAction.label}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && <p className="text-xs cf-text-muted">Milo is thinking...</p>}
        </div>

        <div className="p-4 border-t cf-border space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVoice}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${listening ? 'cf-btn-primary' : 'cf-btn-soft'}`}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') sendMessage(input);
              }}
              placeholder="Speak or type your commute request..."
              className="flex-1 rounded-xl border cf-border cf-surface px-3.5 py-3 text-sm min-h-[48px]"
            />
            <button
              type="button"
              disabled={sending || !input.trim()}
              onClick={() => sendMessage(input)}
              aria-label="Send message to Milo"
              className="cf-btn-primary w-12 h-12 rounded-xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] cf-text-muted">
            Always review speech transcripts before sending. Milo requires explicit confirmation in the app before booking or paying.
          </p>
        </div>
      </div>
    </div>
  );
};

/* 4. Photo-to-Place Camera Modal */
export const PhotoToPlaceModal: React.FC<{
  onConfirmPickup: (label: string) => void;
  onClose: () => void;
}> = ({ onConfirmPickup, onClose }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(ASSETS.landmarkCampus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    visualSummary: string;
    suggestions: Array<{ label: string; reason: string }>;
  } | null>(null);

  const analyzeDataUrl = async (dataUrl: string, mimeType: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/photo-to-place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not analyze image.');
      } else {
        setResult(data);
      }
    } catch {
      setError('Unable to reach the Photo-to-Place service.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setPreviewUrl(url);
      analyzeDataUrl(url, file.type);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="cf-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Camera className="w-5 h-5 cf-accent-text" />
            <span>Photo-to-Place</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="Close Photo-to-Place" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden border cf-border aspect-[4/3] cf-surface-muted">
          <img src={previewUrl} alt="Pickup landmark photo preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="cf-btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] cursor-pointer">
            Upload landmark photo
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              try {
                const resp = await fetch(ASSETS.landmarkCampus);
                const blob = await resp.blob();
                const reader = new FileReader();
                reader.onload = () => analyzeDataUrl(String(reader.result), blob.type || 'image/jpeg');
                reader.readAsDataURL(blob);
              } catch {
                setError('Could not load sample landmark photo.');
              }
            }}
            className="cf-btn-soft px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Analyzing...' : 'Analyze sample gate'}
          </button>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {result && (
          <div className="space-y-3 pt-2 border-t cf-border">
            <p className="text-xs cf-text-muted">{result.visualSummary}</p>
            <div className="space-y-2">
              {result.suggestions.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    onConfirmPickup(s.label);
                    onClose();
                  }}
                  className="w-full text-left p-3 rounded-xl cf-surface-muted hover:opacity-90 cursor-pointer"
                >
                  <p className="text-sm font-semibold">{s.label}</p>
                  <p className="text-xs cf-text-muted mt-0.5">{s.reason}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-[11px] cf-text-muted">
          Photo recognition suggests candidate landmarks only — always confirm your exact pickup gate before booking.
        </p>
      </div>
    </div>
  );
};

/* 5. Safety Centre & BatterySafe Modal */
export const SafetyModal: React.FC<{
  state: CommuteAppState;
  batteryPct: number;
  onUpdateProfile: (updates: Partial<CommuteAppState['profile']>) => Promise<void>;
  onTriggerAlert: (batteryPct: number, simulateOffline: boolean) => Promise<void>;
  onClose: () => void;
}> = ({ state, batteryPct, onUpdateProfile, onTriggerAlert, onClose }) => {
  const { profile, safetyAlerts } = state;
  const [contacts, setContacts] = useState<EmergencyContact[]>(profile.emergencyContacts);
  const [saving, setSaving] = useState(false);

  const handleSaveContacts = async () => {
    setSaving(true);
    try {
      await onUpdateProfile({ emergencyContacts: contacts });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="cf-surface rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={ASSETS.miloSafety} alt="Milo safety guardian" referrerPolicy="no-referrer" className="w-12 h-12 rounded-xl object-cover border cf-border" />
            <div>
              <h2 className="text-xl font-bold">Safety Centre &amp; BatterySafe</h2>
              <p className="text-xs cf-text-muted">Current battery: {batteryPct}% · Does not replace emergency services</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Safety Centre" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="cf-surface-muted rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold flex items-center gap-2">
              <BatteryCharging className="w-4 h-4 cf-accent-text" />
              <span>Low-battery alert thresholds</span>
            </span>
            <button
              type="button"
              onClick={() => onUpdateProfile({ autoBatteryAlert: !profile.autoBatteryAlert })}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${profile.autoBatteryAlert ? 'cf-btn-primary' : 'cf-surface border cf-border'}`}
            >
              {profile.autoBatteryAlert ? 'Enabled' : 'Paused'}
            </button>
          </div>
          <p className="text-xs cf-text-muted tabular-nums">
            Reminder: {profile.batteryThresholds.reminder}% · Strong warning: {profile.batteryThresholds.strong}% · Critical attempt: {profile.batteryThresholds.critical}%
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onTriggerAlert(5, false)} className="cf-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer">
              Test alert (online)
            </button>
            <button type="button" onClick={() => onTriggerAlert(5, true)} className="px-3.5 py-2 rounded-xl text-xs font-semibold border cf-border cf-surface cursor-pointer">
              Test offline queue
            </button>
          </div>
          <p className="text-[11px] cf-text-muted flex items-start gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>Last-known location is sent only while power and connectivity remain (or queued offline for retry). Once a phone powers off completely, live tracking cannot continue.</span>
          </p>
        </div>

        {/* Two trusted contacts */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold">Two trusted emergency contacts</h3>
          {contacts.map((c, idx) => (
            <div key={c.id} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={c.name}
                onChange={(e) => setContacts(contacts.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))}
                className="rounded-xl border cf-border cf-surface px-3 py-2 text-xs min-h-[40px]"
                aria-label={`Contact ${idx + 1} name`}
              />
              <input
                type="text"
                value={c.relation}
                onChange={(e) => setContacts(contacts.map((item, i) => (i === idx ? { ...item, relation: e.target.value } : item)))}
                className="rounded-xl border cf-border cf-surface px-3 py-2 text-xs min-h-[40px]"
                aria-label={`Contact ${idx + 1} relation`}
              />
              <input
                type="tel"
                value={c.phone}
                onChange={(e) => setContacts(contacts.map((item, i) => (i === idx ? { ...item, phone: e.target.value } : item)))}
                className="rounded-xl border cf-border cf-surface px-3 py-2 text-xs font-data min-h-[40px]"
                aria-label={`Contact ${idx + 1} phone`}
              />
            </div>
          ))}
          <button type="button" disabled={saving} onClick={handleSaveContacts} className="cf-btn-soft px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">
            {saving ? 'Saving...' : 'Save contacts'}
          </button>
        </div>

        {/* Recent alert logs */}
        <div className="space-y-2 pt-3 border-t cf-border">
          <h3 className="text-xs font-semibold cf-text-muted">Alert delivery log</h3>
          {safetyAlerts.slice(0, 3).map((a) => (
            <div key={a.id} className="text-xs cf-surface-muted rounded-xl p-3 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 cf-accent-text" />
                <span>{a.locationLabel} · {a.batteryPct}%</span>
              </p>
              <p className="cf-text-muted">
                {a.isLiveLocation ? 'Attempted while connected' : 'Last-known (queued offline)'} · {a.contactsNotified.map((c) => `${c.name}: ${c.status}`).join(', ')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* 6. Anime Theme Gallery Modal */
export const ThemeGalleryModal: React.FC<{
  activeTheme: ThemeId;
  unlockedThemes: ThemeId[];
  onSelectTheme: (id: ThemeId) => Promise<void>;
  onClose: () => void;
}> = ({ activeTheme, unlockedThemes, onSelectTheme, onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
    <div className="cf-surface rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Anime Theme Gallery</h2>
          <p className="text-xs cf-text-muted">8 accessible light &amp; dark palettes tuned for contrast</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close Theme Gallery" className="w-9 h-9 rounded-xl cf-surface-muted flex items-center justify-center cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ANIME_THEMES.map((theme) => {
          const isUnlocked = unlockedThemes.includes(theme.id);
          const isActive = activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => onSelectTheme(theme.id)}
              className={`text-left rounded-2xl p-4 border transition-opacity cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                isActive ? 'ring-2' : 'cf-border'
              }`}
              style={{
                backgroundColor: theme.vars['--cf-surface'],
                color: theme.vars['--cf-text'],
                borderColor: theme.vars['--cf-border'],
                ...(isActive ? { ['--tw-ring-color' as string]: theme.vars['--cf-accent'] } : {}),
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{theme.name}</span>
                <div className="flex items-center gap-1">
                  {theme.swatches.map((hex, i) => (
                    <span key={i} className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                  ))}
                </div>
              </div>
              <p className="text-xs mt-1 opacity-75">{theme.tagline}</p>
              <p className="text-[11px] font-semibold mt-2" style={{ color: theme.vars['--cf-accent'] }}>
                {isActive ? 'Active theme' : isUnlocked ? 'Apply theme' : theme.unlockRequirement}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);
