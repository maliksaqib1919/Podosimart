import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  PauseCircle,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSubscriptionStrings } from '../i18n/translations';
import type { KiranaStore } from '../types';

function formatReadableDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

interface SubscriptionCheckoutModalProps {
  open: boolean;
  store: KiranaStore;
  onClose: () => void;
  onActivate: () => { receiptId: string; subscribedAt: string; validUntil: string };
}

export function SubscriptionCheckoutModal({
  open,
  store,
  onClose,
  onActivate,
}: SubscriptionCheckoutModalProps) {
  const { language } = useLanguage();
  const s = getSubscriptionStrings(language);

  const [paymentTab, setPaymentTab] = useState<'upi' | 'qr' | 'card'>('upi');
  const [selectedUpiApp, setSelectedUpiApp] = useState<'GPay' | 'PhonePe' | 'Paytm'>('GPay');
  const [upiId, setUpiId] = useState(() => `${store.id.replace(/[^a-z0-9]/gi, '')}@okaxis`);
  const [phase, setPhase] = useState<'select' | 'processing' | 'success'>('select');
  const [receipt, setReceipt] = useState<{
    receiptId: string;
    subscribedAt: string;
    validUntil: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setPhase('select');
      setReceipt(null);
      setUpiId(`${store.id.replace(/[^a-z0-9]/gi, '').slice(0, 14) || 'kirana'}@okaxis`);
    }
  }, [open, store.id]);

  if (!open) return null;

  const handlePayNow = () => {
    if (phase !== 'select') return;
    setPhase('processing');
    window.setTimeout(() => {
      const result = onActivate();
      setReceipt(result);
      setPhase('success');
    }, 1050);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={s.checkoutModalTitle}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Top Brand Bar */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-teal-100">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FCD34D]" />
              <span>Razorpay / BharatUPI Verified Checkout</span>
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg mt-0.5 truncate">
              {s.checkoutModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={phase === 'processing'}
            aria-label="Close checkout"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Plan Summary Strip */}
          <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {store.name}
              </div>
              <div className="text-[11px] font-semibold text-[#0F766E] mt-0.5">
                {s.planSummaryName}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {s.planZeroCommNote}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono font-extrabold text-xl text-[#0F766E] tabular-nums">
                ₹499
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                / month
              </div>
            </div>
          </div>

          {phase === 'processing' && (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-[#0F766E] animate-spin" />
              </div>
              <div>
                <div className="font-display font-bold text-base text-slate-900">
                  {s.processingTitle}
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  {s.processingSub}
                </p>
              </div>
            </div>
          )}

          {phase === 'success' && receipt && (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-700" />
              </div>
              <div>
                <h4 className="font-display font-bold text-lg text-emerald-800">
                  {s.successTitle}
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  <span className="font-bold text-slate-900">{store.name}</span>{' '}
                  {s.successSubPrefix}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-left space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">{s.receiptIdLabel}</span>
                  <span className="font-mono font-bold text-slate-900">{receipt.receiptId}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Plan Paid</span>
                  <span className="font-mono font-bold text-[#0F766E]">₹499 · 0% Commission</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">{s.validUntilLabel}</span>
                  <span className="font-semibold text-slate-800">
                    {formatReadableDate(receipt.validUntil)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {s.goToDashboardBtn}
              </button>
            </div>
          )}

          {phase === 'select' && (
            <>
              {/* Payment Method Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPaymentTab('upi')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    paymentTab === 'upi'
                      ? 'bg-white text-[#0F766E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">UPI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTab('qr')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    paymentTab === 'qr'
                      ? 'bg-white text-[#0F766E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{s.methodQr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTab('card')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    paymentTab === 'card'
                      ? 'bg-white text-[#0F766E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{s.methodCard}</span>
                </button>
              </div>

              {/* Payment Method Panel */}
              {paymentTab === 'upi' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {(['GPay', 'PhonePe', 'Paytm'] as const).map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setSelectedUpiApp(app)}
                        className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          selectedUpiApp === app
                            ? 'bg-teal-50 border-[#0F766E] text-[#0F766E]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Merchant UPI ID ({selectedUpiApp})
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">{s.upiAppsHint}</p>
                </div>
              )}

              {paymentTab === 'qr' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col items-center text-center space-y-2.5">
                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                    {/* Crisp deterministic BharatQR visual pattern */}
                    <svg
                      width="112"
                      height="112"
                      viewBox="0 0 28 28"
                      className="text-slate-900"
                      aria-label="PadosiMart UPI QR Code"
                    >
                      <rect width="28" height="28" fill="#FFFFFF" />
                      <rect x="2" y="2" width="7" height="7" fill="currentColor" />
                      <rect x="3" y="3" width="5" height="5" fill="#FFFFFF" />
                      <rect x="4" y="4" width="3" height="3" fill="#0F766E" />
                      <rect x="19" y="2" width="7" height="7" fill="currentColor" />
                      <rect x="20" y="3" width="5" height="5" fill="#FFFFFF" />
                      <rect x="21" y="4" width="3" height="3" fill="#0F766E" />
                      <rect x="2" y="19" width="7" height="7" fill="currentColor" />
                      <rect x="3" y="20" width="5" height="5" fill="#FFFFFF" />
                      <rect x="4" y="21" width="3" height="3" fill="#0F766E" />
                      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
                      <rect x="15" y="3" width="2" height="4" fill="currentColor" />
                      <rect x="11" y="7" width="4" height="2" fill="currentColor" />
                      <rect x="3" y="11" width="4" height="2" fill="currentColor" />
                      <rect x="9" y="11" width="3" height="3" fill="#0F766E" />
                      <rect x="14" y="11" width="3" height="2" fill="currentColor" />
                      <rect x="19" y="11" width="5" height="2" fill="currentColor" />
                      <rect x="3" y="15" width="2" height="2" fill="currentColor" />
                      <rect x="7" y="15" width="4" height="2" fill="currentColor" />
                      <rect x="13" y="15" width="4" height="4" fill="currentColor" />
                      <rect x="19" y="15" width="2" height="5" fill="currentColor" />
                      <rect x="23" y="15" width="3" height="3" fill="currentColor" />
                      <rect x="11" y="21" width="3" height="3" fill="currentColor" />
                      <rect x="16" y="21" width="2" height="5" fill="currentColor" />
                      <rect x="20" y="22" width="5" height="4" fill="#0F766E" />
                    </svg>
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-900">
                    padosimart.partner@icici · ₹499.00
                  </div>
                  <p className="text-[11px] text-slate-500 max-w-xs">{s.qrScanHint}</p>
                </div>
              )}

              {paymentTab === 'card' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      type="text"
                      readOnly
                      value="4532 •••• •••• 8842 (Demo RuPay / Visa)"
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-700"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        readOnly
                        value="09 / 29"
                        className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-700"
                      />
                      <input
                        type="text"
                        readOnly
                        value="CVV •••"
                        className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-700"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">{s.cardDemoHint}</p>
                </div>
              )}

              {/* Primary 1-Click Instant Demo Activation CTA */}
              <button
                type="button"
                onClick={handlePayNow}
                className="w-full h-12 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#FCD34D] shrink-0" />
                <span>{s.payNowDemoBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface SubscriptionReceiptModalProps {
  open: boolean;
  store: KiranaStore;
  onClose: () => void;
  onPauseSubscription: () => void;
}

export function SubscriptionReceiptModal({
  open,
  store,
  onClose,
  onPauseSubscription,
}: SubscriptionReceiptModalProps) {
  const { language } = useLanguage();
  const s = getSubscriptionStrings(language);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={s.receiptModalTitle}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                {s.receiptModalTitle}
              </h3>
              <div className="text-[11px] font-semibold text-emerald-700">
                {s.activeStatusLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="w-8 h-8 rounded-lg hover:bg-emerald-100 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Kirana Store</span>
              <span className="font-bold text-slate-900 text-right">{store.name}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Plan</span>
              <span className="font-semibold text-[#0F766E]">{store.subscriptionPlan}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">{s.receiptIdLabel}</span>
              <span className="font-mono font-bold text-slate-800">
                {store.receiptId || 'PM-SUB-ACTIVE'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">{s.validUntilLabel}</span>
              <span className="font-semibold text-slate-800">
                {formatReadableDate(store.validUntil)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <span className="text-slate-500">Commission Rate</span>
              <span className="font-mono font-bold text-emerald-700">0% Forever</span>
            </div>
          </div>

          {/* Demo Testing: Pause Subscription Toggle */}
          <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2">
              <PauseCircle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-bold text-amber-950">
                  {s.demoPauseToggleTitle}
                </div>
                <p className="text-[11px] text-amber-900/80 mt-0.5 leading-relaxed">
                  {s.demoPauseToggleSub}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onPauseSubscription();
                onClose();
              }}
              className="w-full h-9 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors cursor-pointer"
            >
              {s.demoPauseBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const STORE_CATEGORIES = [
  'Full Kirana & Staples',
  'Dairy, Bakery & Tea',
  'Daily Essentials & Snacks',
  'Organic & Spices',
  'Supermart & Provision',
] as const;

interface AddKiranaStoreModalProps {
  open: boolean;
  onClose: () => void;
  onRegister: (input: {
    name: string;
    ownerName: string;
    distanceMeters: number;
    category: string;
  }) => void;
}

export function AddKiranaStoreModal({
  open,
  onClose,
  onRegister,
}: AddKiranaStoreModalProps) {
  const { language } = useLanguage();
  const s = getSubscriptionStrings(language);

  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [distanceMeters, setDistanceMeters] = useState(260);
  const [category, setCategory] = useState<string>(STORE_CATEGORIES[0]);

  useEffect(() => {
    if (open) {
      setShopName('');
      setOwnerName('');
      setDistanceMeters(260);
      setCategory(STORE_CATEGORIES[0]);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !ownerName.trim()) return;
    onRegister({
      name: shopName.trim(),
      ownerName: ownerName.trim(),
      distanceMeters,
      category,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={s.addStoreModalTitle}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <StoreIcon className="w-4.5 h-4.5 text-[#FCD34D]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base truncate">
                {s.addStoreModalTitle}
              </h3>
              <p className="text-[11px] text-teal-100 truncate">
                {s.addStoreModalSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {s.shopNameLabel} *
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={s.shopNamePlaceholder}
              className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {s.ownerNameLabel} *
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={s.ownerNamePlaceholder}
              className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{s.distanceLabel}</span>
              </span>
              <span className="font-mono text-[#0F766E] tabular-nums">{distanceMeters}m</span>
            </div>
            <input
              type="range"
              min={50}
              max={500}
              step={10}
              value={distanceMeters}
              onChange={(e) => setDistanceMeters(Number(e.target.value))}
              className="w-full accent-[#0F766E] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-0.5">
              <span>50m</span>
              <span>250m</span>
              <span>500m max</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {s.categoryLabel}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0F766E]"
            >
              {STORE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
            {s.registerUnlistedNote}
          </div>

          <button
            type="submit"
            disabled={!shopName.trim() || !ownerName.trim()}
            className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {s.registerStoreCta}
          </button>
        </form>
      </div>
    </div>
  );
}
