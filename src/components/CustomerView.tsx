import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Footprints,
  GitBranch,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Star,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CUSTOMER_PROFILES,
  DARK_STORE_FEES,
  KIRANA_STORES,
  PRODUCT_CATEGORIES,
  PRODUCTS,
  VOICE_DEMO_CHIPS,
} from '../data/seed';
import type {
  CustomerProfileId,
  Order,
  OrderStepStatus,
  PaymentMethod,
  ProductCategory,
} from '../types';
import { fetchSplitRouterAdvice, parseHinglishCartWithAI } from '../utils/aiClient';
import { createBrowserSpeechRecognizer, type SpeechRecognitionLike } from '../utils/audio';
import type { SplitRouterAdvice } from '../utils/hinglishParser';
import { NeighborhoodMap } from './NeighborhoodMap';

const TRACKER_STEPS: Array<{ key: OrderStepStatus; label: string; sub: string }> = [
  { key: 'placed', label: 'Order Placed', sub: 'Sent instantly' },
  { key: 'accepted', label: 'Shop Alerted', sub: 'Auto-billed' },
  { key: 'walking', label: 'Helper Walking 500m', sub: 'On foot' },
  { key: 'delivered', label: 'Delivered', sub: 'At doorstep' },
];

const STEP_RANK: Record<OrderStepStatus, number> = {
  placed: 0,
  accepted: 1,
  walking: 2,
  delivered: 3,
};

function getOrderOverallStep(order: Order): number {
  if (order.splits.length === 0) return 0;
  // Reflect the most progressed active stage if any shop started, or delivered when all delivered
  const allDelivered = order.splits.every((s) => s.status === 'delivered');
  if (allDelivered) return 3;
  return Math.max(...order.splits.map((s) => STEP_RANK[s.status]));
}

function buildWhatsAppOrderLink(order: Order): string {
  const itemLines = order.splits
    .flatMap((s) =>
      s.items.map((i) => `• ${i.quantity}× ${i.name} (${i.packSize}) — ₹${i.lineTotal}`),
    )
    .join('\n');
  const shops = order.splits.map((s) => `${s.storeName} (${s.distanceMeters}m)`).join(' + ');
  const msg = `Namaste PadosiMart! Tracking / Reorder for Order #${order.id}\nCustomer: ${order.customerName}\nShops: ${shops}\nItems:\n${itemLines}\nTotal: ₹${order.totalAmount} (${order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery'})\nFree 500m Walk Delivery — Saved ₹${order.savingsVsDarkStore}!`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function CustomerView() {
  const {
    cart,
    orders,
    settings,
    serverAIStatus,
    getNearestAvailableStore,
    routedCartLines,
    shopRoutingGroups,
    reroutedLines,
    unavailableLines,
    cartItemCount,
    cartSubtotal,
    addMultipleToCart,
    updateCartQty,
    clearCart,
    placeOrder,
    submitOrderFeedback,
    setActiveTab,
    showToast,
  } = useStore();

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;

  const [voiceInput, setVoiceInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [lastHinglishReply, setLastHinglishReply] = useState<{
    text: string;
    engine: 'gemini' | 'local';
  } | null>(null);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);

  const [splitAdvice, setSplitAdvice] = useState<SplitRouterAdvice | null>(null);
  const [loadingSplitAdvice, setLoadingSplitAdvice] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedProfileId, setSelectedProfileId] = useState<CustomerProfileId>(
    settings.defaultProfileId,
  );
  useEffect(() => {
    setSelectedProfileId(settings.defaultProfileId);
  }, [settings.defaultProfileId]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('KHATA');
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(() => {
    const latest = orders[0];
    if (!latest) return null;
    const isUnratedOrActive = !latest.feedback;
    return isUnratedOrActive ? latest.id : null;
  });
  const [draftRating, setDraftRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [draftComment, setDraftComment] = useState<string>('');

  const cartSectionRef = useRef<HTMLDivElement | null>(null);

  const activeProfile = useMemo(
    () =>
      CUSTOMER_PROFILES.find((p) => p.id === selectedProfileId) ?? CUSTOMER_PROFILES[0],
    [selectedProfileId],
  );

  // If user switches to unverified profile, enforce COD automatically
  const effectivePaymentMethod: PaymentMethod = activeProfile.verified
    ? paymentMethod
    : 'COD';

  const confirmedOrder = useMemo(
    () => orders.find((o) => o.id === confirmedOrderId) ?? null,
    [orders, confirmedOrderId],
  );

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      map[item.productId] = item.quantity;
    }
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTS.filter((product) => {
      const catOk = selectedCategory === 'All' || product.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.aliases.some((a) => a.includes(q))
      );
    });
  }, [selectedCategory, searchQuery]);

  async function handleParseHinglish(rawText?: string) {
    const textToParse = (rawText ?? voiceInput).trim();
    if (!textToParse) {
      showToast('Speak or type items first', 'Try one of the Hinglish quick chips below.', 'amber');
      return;
    }
    setIsParsing(true);
    try {
      const result = await parseHinglishCartWithAI(textToParse, settings.aiMode);
      if (result.items.length === 0) {
        showToast(
          'No matching Kirana items found',
          'Try saying "2 Amul milk, 1 bread aur 1 aata bhej do".',
          'amber',
        );
      } else {
        addMultipleToCart(result.items);
        setVoiceInput('');
        const itemSummary = result.items
          .map((i) => {
            const p = PRODUCTS.find((prod) => prod.id === i.productId);
            return p ? `${i.quantity}× ${p.name}` : '';
          })
          .filter(Boolean)
          .join(', ');
        const friendlyLine = result.summaryHinglish || `Added to cart: ${itemSummary}`;
        setLastHinglishReply({ text: friendlyLine, engine: result.engine });
        showToast(
          `Added ${result.items.length} item${result.items.length > 1 ? 's' : ''} via ${
            result.engine === 'gemini' ? 'Gemini AI' : 'Smart Hinglish Engine'
          }`,
          friendlyLine,
          'emerald',
        );
      }
    } finally {
      setIsParsing(false);
    }
  }

  // Live Gemini AI Smart Split-Router & Substitute Advisor
  const routingSignature = useMemo(() => {
    const rKey = reroutedLines
      .map((l) => `${l.product.id}:${l.assignedStore?.id ?? ''}`)
      .join(',');
    const uKey = unavailableLines.map((l) => l.product.id).join(',');
    return `${rKey}|${uKey}|${settings.aiMode}`;
  }, [reroutedLines, unavailableLines, settings.aiMode]);

  useEffect(() => {
    if (reroutedLines.length === 0 && unavailableLines.length === 0) {
      setSplitAdvice(null);
      setLoadingSplitAdvice(false);
      return;
    }

    let cancelled = false;
    setLoadingSplitAdvice(true);

    const primary = KIRANA_STORES[0];
    const availableCatalog = PRODUCTS.map((p) => {
      const store = getNearestAvailableStore(p.id);
      return store
        ? {
            id: p.id,
            name: `${p.name} ${p.packSize}`,
            category: p.category,
            price: p.price,
            nearestStore: `${store.shortName} (${store.distanceMeters}m)`,
          }
        : null;
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));

    const timer = window.setTimeout(() => {
      fetchSplitRouterAdvice(
        {
          rerouted: reroutedLines
            .filter((l) => Boolean(l.assignedStore))
            .map((l) => ({
              productName: l.product.name,
              primaryStore: primary.shortName,
              assignedStore: l.assignedStore!.name,
              distanceMeters: l.assignedStore!.distanceMeters,
            })),
          unavailable: unavailableLines.map((l) => ({
            id: l.product.id,
            name: l.product.name,
            category: l.product.category,
          })),
          availableCatalog,
        },
        settings.aiMode,
      )
        .then((advice) => {
          if (!cancelled) {
            setSplitAdvice(advice);
            setLoadingSplitAdvice(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoadingSplitAdvice(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [routingSignature, reroutedLines, unavailableLines, settings.aiMode, getNearestAvailableStore]);

  function handleMicToggle() {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognizer = createBrowserSpeechRecognizer(settings.speechLang);
    if (!recognizer) {
      showToast(
        'Voice mic not supported in this browser',
        'Type Hinglish in the box or tap a quick demo chip below.',
        'amber',
      );
      return;
    }

    recognizerRef.current = recognizer;
    let latestTranscript = '';

    recognizer.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      latestTranscript = combined.trim();
      setVoiceInput(latestTranscript);
    };

    recognizer.onerror = () => {
      setIsListening(false);
      showToast(
        'Mic permission needed or no speech heard',
        'You can also type or tap any demo chip below.',
        'amber',
      );
    };

    recognizer.onend = () => {
      setIsListening(false);
      if (latestTranscript) {
        void handleParseHinglish(latestTranscript);
      }
    };

    try {
      setIsListening(true);
      recognizer.start();
    } catch {
      setIsListening(false);
    }
  }

  function handlePlaceOrder() {
    const placed = placeOrder(activeProfile, effectivePaymentMethod);
    if (!placed) {
      showToast('Basket has no deliverable items', 'Add an in-stock item to place an order.', 'amber');
      return;
    }
    setConfirmedOrderId(placed.id);
    setDraftRating(0);
    setHoverRating(0);
    setDraftComment('');
    showToast(
      `Order #${placed.id} sent to ${placed.splits.map((s) => s.storeName).join(' & ')}`,
      'Live synced with Dukaandar Dashboard & Voice Alert triggered!',
      'emerald',
    );
  }

  const primaryStore = KIRANA_STORES[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-12 space-y-6">
      {/* HERO: AI Hinglish Voice-to-Cart Bar */}
      <section className="rounded-2xl bg-[#0F766E] text-white p-5 sm:p-7 shadow-sm">
        <div className="max-w-4xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-teal-100 mb-2">
            <span>3 Local Kiranas within 500m</span>
            <span aria-hidden="true">·</span>
            <span>₹0 Delivery & Handling Fees</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isGeminiActive
                  ? 'Powered by Gemini AI'
                  : 'Smart Local Hinglish Engine'}
              </span>
            </span>
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-white [text-wrap:balance]">
            Order groceries from your neighborhood Kirana in Hinglish
          </h1>

          {/* Mic + Hinglish Input Row */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleParseHinglish();
            }}
            className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="flex items-center gap-2.5 flex-1">
              <button
                type="button"
                onClick={handleMicToggle}
                aria-label={isListening ? 'Stop voice input' : 'Start Hinglish voice input'}
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm ${
                  isListening
                    ? 'bg-rose-500 text-white ring-4 ring-rose-300/50'
                    : 'bg-[#F59E0B] hover:bg-amber-400 text-slate-950'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <div className="relative flex-1">
                <input
                  type="text"
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder="Speak or type in Hinglish (e.g., '2 packet Amul doodh, 1 bread aur 1 aata bhej do')"
                  className="w-full h-12 px-4 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                />
                {isListening && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">
                    Listening ({settings.speechLang})...
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isParsing}
              className="h-12 px-5 rounded-xl bg-slate-950 hover:bg-slate-900 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isParsing ? 'Parsing...' : 'Add via AI'}</span>
            </button>
          </form>

          {/* 3 One-Tap Demo Chips */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-teal-100 mr-1">Try 1-tap demo:</span>
            {VOICE_DEMO_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isParsing}
                onClick={() => {
                  setVoiceInput(chip);
                  void handleParseHinglish(chip);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-medium text-white transition-colors text-left cursor-pointer"
              >
                “{chip}”
              </button>
            ))}
          </div>

          {lastHinglishReply && (
            <div className="mt-3 rounded-xl bg-teal-950/35 border border-white/15 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-50">
              <span className="font-medium">{lastHinglishReply.text}</span>
              <span className="text-[11px] font-semibold text-amber-200 shrink-0">
                {lastHinglishReply.engine === 'gemini'
                  ? 'Parsed by Gemini AI'
                  : 'Parsed by Local Hinglish Engine'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* LIVE ORDER CONFIRMATION & 4-STEP TRACKER */}
      {confirmedOrder && (
        <section className="rounded-2xl bg-white border border-teal-200 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-lg text-slate-900">
                    Order #{confirmedOrder.id} Confirmed
                  </h2>
                  <span className="text-xs font-mono font-semibold text-[#0F766E]">
                    ₹{confirmedOrder.totalAmount} ·{' '}
                    {confirmedOrder.paymentMethod === 'KHATA'
                      ? 'Smart Khata'
                      : 'Cash on Delivery'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Delivering to {confirmedOrder.customerName} ({confirmedOrder.customerAddress}) ·
                  You saved ₹{confirmedOrder.savingsVsDarkStore} vs dark-store apps
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('merchant')}
                className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Open Merchant View</span>
              </button>
              <a
                href={buildWhatsAppOrderLink(confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Track / Reorder on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setConfirmedOrderId(null)}
                className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>

          {/* Live 4-Step Tracker */}
          {(() => {
            const currentStepIdx = getOrderOverallStep(confirmedOrder);
            return (
              <div className="mt-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {TRACKER_STEPS.map((step, idx) => {
                    const done = idx <= currentStepIdx;
                    const active = idx === currentStepIdx;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-xl p-3 border transition-colors ${
                          done
                            ? 'bg-teal-50/70 border-teal-200'
                            : 'bg-slate-50 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                              done
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={`text-xs font-bold leading-tight ${
                              done ? 'text-slate-900' : 'text-slate-500'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                        <div className="mt-1.5 pl-8 text-[11px] text-slate-500">
                          {active ? 'Current stage · Synced live' : step.sub}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Split Store Summary */}
                <div className="mt-4 flex flex-wrap gap-3">
                  {confirmedOrder.splits.map((split) => (
                    <div
                      key={split.storeId}
                      className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                        <span>
                          {split.storeName} ({split.distanceMeters}m)
                        </span>
                        <span className="font-mono tabular-nums text-[#0F766E]">
                          ₹{split.subtotal}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Helper: {split.helperName} · Status:{' '}
                        <span className="font-semibold text-slate-700 capitalize">
                          {split.status === 'walking' ? 'Walking 500m' : split.status}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-600">
                        {split.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Post-Delivery Star Rating & Feedback Card */}
                {currentStepIdx === 3 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    {confirmedOrder.feedback ? (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Your Delivery Rating
                            </span>
                            <div className="flex items-center gap-0.5" aria-label={`Rated ${confirmedOrder.feedback.rating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= confirmedOrder.feedback!.rating
                                      ? 'fill-[#F59E0B] text-[#F59E0B]'
                                      : 'text-slate-300'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-800 tabular-nums">
                              {confirmedOrder.feedback.rating}.0 / 5
                            </span>
                          </div>
                          {confirmedOrder.feedback.comment && (
                            <p className="text-xs text-slate-700 mt-1">
                              “{confirmedOrder.feedback.comment}”
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-[#0F766E] shrink-0">
                          Synced to Merchant Dashboard ✓
                        </span>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (draftRating < 1) {
                            showToast(
                              'Please select a star rating',
                              'Tap 1 to 5 stars to rate your neighborhood delivery.',
                              'amber',
                            );
                            return;
                          }
                          submitOrderFeedback(confirmedOrder.id, draftRating, draftComment);
                          showToast(
                            `Thanks for rating ${draftRating}★!`,
                            'Your feedback is now live on the Merchant Dashboard.',
                            'emerald',
                          );
                        }}
                        className="rounded-xl bg-amber-50/50 border border-amber-200 p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display font-bold text-sm text-slate-900">
                              Rate your 500m Walk Delivery
                            </h3>
                            <p className="text-xs text-slate-600">
                              How was your experience with{' '}
                              {confirmedOrder.splits.map((s) => s.storeName).join(' & ')}?
                            </p>
                          </div>

                          <div
                            className="flex items-center gap-1"
                            role="radiogroup"
                            aria-label="Star rating"
                          >
                            {[1, 2, 3, 4, 5].map((star) => {
                              const active = star <= (hoverRating || draftRating);
                              return (
                                <button
                                  key={star}
                                  type="button"
                                  role="radio"
                                  aria-checked={draftRating === star}
                                  aria-label={`${star} star${star > 1 ? 's' : ''}`}
                                  onMouseEnter={() => setHoverRating(star)}
                                  onMouseLeave={() => setHoverRating(0)}
                                  onClick={() => setDraftRating(star)}
                                  className="w-9 h-9 rounded-lg hover:bg-amber-100/80 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                                >
                                  <Star
                                    className={`w-6 h-6 transition-colors ${
                                      active
                                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            value={draftComment}
                            onChange={(e) => setDraftComment(e.target.value)}
                            placeholder="Share quick feedback (e.g., 'Raju delivered fresh milk in 5 mins!')"
                            className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
                          />
                          <button
                            type="submit"
                            className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            Submit Rating
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* MAIN 2-COLUMN WORKSPACE: Map + Catalog + Smart Cart & AI Router */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Live 500m Neighborhood Map + Aggregated Catalog */}
        <section className="lg:col-span-7 xl:col-span-8 space-y-5">
          <NeighborhoodMap
            mode="customer"
            activeCustomerProfile={activeProfile}
            activeOrder={confirmedOrder}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Neighborhood Kirana Catalog
              </h2>
              <p className="text-xs text-slate-500">
                Live inventory pooled from Sharma Kirana (180m), Gupta General (310m) & Patel Daily (440m)
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doodh, atta, tea..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {/* Category Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PRODUCT_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">No items match “{searchQuery}”</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                Show all 14 items
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredProducts.map((product) => {
                const nearestStore = getNearestAvailableStore(product.id);
                const qty = cartQtyMap[product.id] ?? 0;
                const isRerouted = Boolean(nearestStore && nearestStore.id !== primaryStore.id);

                return (
                  <div
                    key={product.id}
                    className={`rounded-xl bg-white border p-4 flex flex-col justify-between transition-all ${
                      qty > 0
                        ? 'border-[#0F766E] shadow-xs'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-2xl shrink-0">
                          <span role="img" aria-label={product.name}>
                            {product.emoji}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-base text-slate-900 tabular-nums">
                            ₹{product.price}
                          </div>
                          <div className="text-[11px] text-slate-400">MRP · {product.packSize}</div>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="text-[11px] font-medium text-slate-500">
                          {product.category}
                        </div>
                        <h3 className="font-display font-semibold text-sm text-slate-900 leading-snug mt-0.5">
                          {product.name}
                        </h3>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        {nearestStore ? (
                          <div
                            className={`text-[11px] font-semibold truncate ${
                              isRerouted ? 'text-amber-700' : 'text-[#0F766E]'
                            }`}
                          >
                            {isRerouted
                              ? `Routed ${nearestStore.distanceMeters}m · ${nearestStore.shortName}`
                              : `Available ${nearestStore.distanceMeters}m · ${nearestStore.shortName}`}
                          </div>
                        ) : (
                          <div className="text-[11px] font-semibold text-rose-600">
                            Out of stock nearby
                          </div>
                        )}
                      </div>

                      {qty > 0 ? (
                        <div className="flex items-center gap-1 bg-[#0F766E] text-white rounded-lg p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, -1)}
                            aria-label={`Decrease ${product.name}`}
                            className="w-7 h-7 rounded-md hover:bg-white/15 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 1)}
                            aria-label={`Increase ${product.name}`}
                            className="w-7 h-7 rounded-md hover:bg-white/15 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!nearestStore}
                          onClick={() => updateCartQty(product.id, 1)}
                          className="h-8 px-3 rounded-lg border border-[#0F766E] text-[#0F766E] hover:bg-[#0F766E] hover:text-white disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        >
                          + Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT: Sticky Smart Cart & AI Multi-Shop Router Panel */}
        <aside
          ref={cartSectionRef}
          className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-4"
        >
          {/* Recent Active Order Banner (if user dismissed tracker but has live orders) */}
          {!confirmedOrder && orders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setConfirmedOrderId(orders[0].id);
                setDraftRating(0);
                setHoverRating(0);
                setDraftComment('');
              }}
              className="w-full rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-teal-100/70 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0F766E]">
                  {getOrderOverallStep(orders[0]) === 3 && !orders[0].feedback
                    ? `Rate Delivered Order #${orders[0].id} ★`
                    : `Track Latest Order #${orders[0].id}`}
                </div>
                <div className="text-[11px] text-teal-800 truncate">
                  ₹{orders[0].totalAmount} · {orders[0].splits.map((s) => s.storeName).join(' + ')}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0F766E] shrink-0" />
            </button>
          )}

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            {/* Cart Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShoppingBasket className="w-5 h-5 text-[#0F766E]" />
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Smart Cart & AI Router
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {cartItemCount === 0
                      ? 'Auto-routes to closest stocked Kirana'
                      : `${cartItemCount} item${cartItemCount > 1 ? 's' : ''} · ${shopRoutingGroups.length} shop${shopRoutingGroups.length === 1 ? '' : 's'} assigned`}
                  </p>
                </div>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-medium text-slate-400 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {routedCartLines.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <ShoppingBasket className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Your basket is empty</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Tap a Hinglish voice chip above or add items from the catalog. Try adding{' '}
                    <span className="font-semibold text-slate-700">Amul Milk</span> +{' '}
                    <span className="font-semibold text-slate-700">Atta</span> to see AI Split-Routing in action.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                {/* AI Smart Split-Router Card */}
                {reroutedLines.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <GitBranch className="w-4 h-4 text-[#D97706] shrink-0" />
                        <span>AI Smart Split-Router Active</span>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                        {splitAdvice?.engine === 'gemini'
                          ? 'Powered by Gemini AI'
                          : loadingSplitAdvice
                            ? 'Analyzing...'
                            : '100% basket fulfilled'}
                      </span>
                    </div>

                    {splitAdvice?.routingExplanation && (
                      <p className="text-xs text-amber-950 font-medium leading-relaxed">
                        {splitAdvice.routingExplanation}
                      </p>
                    )}

                    <ul className="space-y-1 text-[11px] text-amber-900/90 leading-snug pt-1 border-t border-amber-200/70">
                      {reroutedLines.map((line) => (
                        <li key={line.product.id}>
                          <span className="font-semibold">{line.product.name}</span> out of stock at{' '}
                          {primaryStore.shortName} → Auto-routed to{' '}
                          <span className="font-semibold">
                            {line.assignedStore?.name} ({line.assignedStore?.distanceMeters}m away)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Unavailable Everywhere + Gemini AI Smart Local Substitute Advisor */}
                {unavailableLines.length > 0 && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-2.5 text-xs text-rose-900">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        Out of stock across all 3 shops nearby
                      </span>
                      <span className="text-[11px] font-semibold text-rose-700">
                        {splitAdvice?.engine === 'gemini'
                          ? 'Gemini Substitute Advisor'
                          : 'Smart Substitute Advisor'}
                      </span>
                    </div>

                    {unavailableLines.map((uLine) => {
                      const sub = splitAdvice?.substitutes.find(
                        (s) => s.unavailableItemId === uLine.product.id,
                      );
                      const subProduct = sub
                        ? PRODUCTS.find((p) => p.id === sub.suggestedItemId)
                        : null;
                      return (
                        <div
                          key={uLine.product.id}
                          className="rounded-lg bg-white border border-rose-200/80 p-2.5 space-y-1.5"
                        >
                          <div className="font-semibold text-slate-900">
                            {uLine.product.name} is unavailable everywhere
                          </div>
                          {subProduct && sub ? (
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-[#0F766E]">
                                  Smart Swap: {subProduct.emoji} {subProduct.name} (₹{subProduct.price})
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {sub.reason}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  updateCartQty(uLine.product.id, -uLine.quantity);
                                  addMultipleToCart([
                                    { productId: subProduct.id, quantity: uLine.quantity },
                                  ]);
                                  showToast(
                                    `Swapped to ${subProduct.name}`,
                                    'In stock locally for free 500m walk delivery.',
                                    'emerald',
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                                <span>Swap</span>
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500">
                              Excluded from checkout total.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Shop-by-Shop Routed Basket */}
                <div className="space-y-3">
                  {shopRoutingGroups.map((group) => (
                    <div
                      key={group.store.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200/70">
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {group.store.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {group.store.distanceMeters}m away · Helper: {group.store.helperName} (
                            {group.store.walkMinutes} min walk)
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#0F766E] tabular-nums">
                          ₹{group.subtotal}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {group.lines.map((line) => (
                          <div
                            key={line.product.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-800 truncate">
                                {line.product.name}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                ₹{line.product.price} × {line.quantity}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-0.5">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(line.product.id, -1)}
                                  className="w-6 h-6 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                                  aria-label={`Remove one ${line.product.name}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-4 text-center font-mono text-xs font-semibold tabular-nums">
                                  {line.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(line.product.id, 1)}
                                  className="w-6 h-6 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                                  aria-label={`Add one ${line.product.name}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="w-12 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                ₹{line.lineTotal}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Savings Comparison Card */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-bold text-slate-900">
                      PadosiMart vs Dark-Store Apps
                    </span>
                    <span className="text-xs font-bold text-[#0F766E]">
                      You Save ₹{DARK_STORE_FEES.totalExtra} on this order!
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-white border border-emerald-200/80 p-2.5">
                      <div className="font-bold text-[#0F766E]">PadosiMart</div>
                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-600 font-mono tabular-nums">
                        <div className="flex justify-between">
                          <span>Items MRP</span>
                          <span>₹{cartSubtotal}</span>
                        </div>
                        <div className="flex justify-between text-[#0F766E]">
                          <span>Handling</span>
                          <span>₹0</span>
                        </div>
                        <div className="flex justify-between text-[#0F766E]">
                          <span>Delivery Fee</span>
                          <span>₹0</span>
                        </div>
                        <div className="flex justify-between text-[#0F766E]">
                          <span>Surge / Rain</span>
                          <span>₹0</span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-100">
                          <span>Total</span>
                          <span>₹{cartSubtotal}</span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg bg-white/80 border border-slate-200 p-2.5">
                      <div className="font-bold text-slate-500">Blinkit / Zepto</div>
                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-500 font-mono tabular-nums">
                        <div className="flex justify-between">
                          <span>Items MRP</span>
                          <span>₹{cartSubtotal}</span>
                        </div>
                        <div className="flex justify-between text-rose-600">
                          <span>Handling</span>
                          <span>+₹{DARK_STORE_FEES.handling}</span>
                        </div>
                        <div className="flex justify-between text-rose-600">
                          <span>Delivery Fee</span>
                          <span>+₹{DARK_STORE_FEES.delivery}</span>
                        </div>
                        <div className="flex justify-between text-rose-600">
                          <span>Surge / Rain</span>
                          <span>+₹{DARK_STORE_FEES.surge}</span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-700 pt-1 border-t border-slate-100 line-through decoration-rose-400">
                          <span>Total</span>
                          <span>₹{cartSubtotal + DARK_STORE_FEES.totalExtra}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Customer Verification Toggle */}
                <div className="space-y-2.5 pt-1">
                  <div className="text-xs font-bold text-slate-900">
                    Customer Verification Profile
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {CUSTOMER_PROFILES.map((profile) => {
                      const selected = profile.id === selectedProfileId;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => {
                            setSelectedProfileId(profile.id);
                            if (!profile.verified) {
                              setPaymentMethod('COD');
                            }
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors flex items-start gap-2.5 cursor-pointer ${
                            selected
                              ? 'border-[#0F766E] bg-teal-50/50'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          {profile.verified ? (
                            <ShieldCheck className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
                          ) : (
                            <User className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900">
                              {profile.label}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {profile.address} · {profile.distanceMeters}m from Sharma Kirana
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Method Selection */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-900">Payment Mode</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('COD')}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        effectivePaymentMethod === 'COD'
                          ? 'border-[#0F766E] bg-teal-50/60 text-[#0F766E]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">Cash on Delivery</div>
                      <div className="text-[11px] opacity-80 mt-0.5">Cash / UPI at door</div>
                    </button>

                    <button
                      type="button"
                      disabled={!activeProfile.verified}
                      onClick={() => {
                        if (activeProfile.verified) setPaymentMethod('KHATA');
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        !activeProfile.verified
                          ? 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed'
                          : effectivePaymentMethod === 'KHATA'
                            ? 'border-[#0F766E] bg-teal-50/60 text-[#0F766E] cursor-pointer'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        {!activeProfile.verified && <Lock className="w-3.5 h-3.5 shrink-0" />}
                        <span>Smart Khata (Credit)</span>
                      </div>
                      <div className="text-[11px] mt-0.5 leading-tight">
                        {activeProfile.verified
                          ? 'Monthly neighbor ledger'
                          : 'Khata only for verified neighbors'}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Place Order CTA */}
                <button
                  type="button"
                  disabled={shopRoutingGroups.length === 0}
                  onClick={handlePlaceOrder}
                  className="w-full h-12 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span>Place Order (Free 500m Walk Delivery) · ₹{cartSubtotal}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Bar when cart has items */}
      {cartItemCount > 0 && (
        <div className="lg:hidden fixed bottom-16 inset-x-0 z-30 px-4 pb-2 pointer-events-none">
          <button
            type="button"
            onClick={() => cartSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="pointer-events-auto w-full rounded-xl bg-slate-950 text-white px-4 py-3 shadow-lg flex items-center justify-between text-xs font-semibold"
          >
            <span>
              {cartItemCount} item{cartItemCount > 1 ? 's' : ''} ·{' '}
              <span className="font-mono tabular-nums">₹{cartSubtotal}</span> (Save ₹60)
            </span>
            <span className="text-[#F59E0B] flex items-center gap-1">
              View Smart Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
