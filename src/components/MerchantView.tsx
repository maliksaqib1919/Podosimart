import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Flame,
  Footprints,
  MessageCircle,
  Mic,
  MicOff,
  Package,
  Receipt,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CUSTOMER_PROFILES,
  KIRANA_STORES,
  MERCHANT_VOICE_STOCK_CHIPS,
  PRODUCTS,
} from '../data/seed';
import type {
  KhataCustomer,
  Order,
  OrderStepStatus,
  RestockSuggestion,
  ShopSplitOrder,
  StoreId,
} from '../types';
import { generatePoliteKhataReminder, parseHinglishStockWithAI } from '../utils/aiClient';
import {
  createBrowserSpeechRecognizer,
  playSoftNotificationBell,
  speakIncomingOrderHinglish,
  type SpeechRecognitionLike,
} from '../utils/audio';
import { MerchantOrderHeatmap } from './MerchantOrderHeatmap';
import { NeighborhoodMap } from './NeighborhoodMap';

interface ReminderPreviewState {
  customer: KhataCustomer;
  message: string;
  loading: boolean;
  engine: 'gemini' | 'local';
}

function formatOrderTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function MerchantView() {
  const {
    inventory,
    stockOutHistory,
    orders,
    khataCustomers,
    settings,
    serverAIStatus,
    toggleProductStock,
    setProductsStock,
    advanceSplitStatus,
    markKhataPaid,
    updateSettings,
    setActiveTab,
    showToast,
  } = useStore();

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;

  const [selectedStoreId, setSelectedStoreId] = useState<StoreId>('sharma');
  const [stockVoiceText, setStockVoiceText] = useState('');
  const [isListeningStock, setIsListeningStock] = useState(false);
  const [isParsingStock, setIsParsingStock] = useState(false);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);

  const [reminderModal, setReminderModal] = useState<ReminderPreviewState | null>(null);

  const selectedStore = useMemo(
    () => KIRANA_STORES.find((s) => s.id === selectedStoreId) ?? KIRANA_STORES[0],
    [selectedStoreId],
  );

  // Incoming orders specifically routed to the currently selected Kirana store
  const storeOrderEntries = useMemo(() => {
    const list: Array<{ order: Order; split: ShopSplitOrder }> = [];
    for (const order of orders) {
      const split = order.splits.find((s) => s.storeId === selectedStoreId);
      if (split) {
        list.push({ order, split });
      }
    }
    return list;
  }, [orders, selectedStoreId]);

  // Count active orders across other stores so judges see split-routed tickets clearly
  const otherStoreActiveCounts = useMemo(() => {
    const counts: Record<StoreId, number> = { sharma: 0, gupta: 0, patel: 0 };
    for (const order of orders) {
      for (const split of order.splits) {
        if (split.status !== 'delivered') {
          counts[split.storeId] += 1;
        }
      }
    }
    return counts;
  }, [orders]);

  const storeGMV = useMemo(
    () => storeOrderEntries.reduce((sum, entry) => sum + entry.split.subtotal, 0),
    [storeOrderEntries],
  );

  const totalPendingKhata = useMemo(
    () => khataCustomers.reduce((sum, c) => sum + c.balance, 0),
    [khataCustomers],
  );

  const inStockCount = useMemo(() => {
    const storeInv = inventory[selectedStoreId] ?? {};
    return PRODUCTS.filter((p) => storeInv[p.id]).length;
  }, [inventory, selectedStoreId]);

  const ratedStoreOrders = useMemo(
    () => storeOrderEntries.filter((entry) => Boolean(entry.order.feedback)),
    [storeOrderEntries],
  );

  const storeAverageRating = useMemo(() => {
    if (ratedStoreOrders.length === 0) return null;
    const sum = ratedStoreOrders.reduce(
      (acc, entry) => acc + (entry.order.feedback?.rating ?? 0),
      0,
    );
    return sum / ratedStoreOrders.length;
  }, [ratedStoreOrders]);

  const neighborhoodAverageRating = useMemo(() => {
    const allRated = orders.filter((o) => Boolean(o.feedback));
    if (allRated.length === 0) return null;
    const sum = allRated.reduce((acc, o) => acc + (o.feedback?.rating ?? 0), 0);
    return { avg: sum / allRated.length, count: allRated.length };
  }, [orders]);

  // High-Demand Restock logic: flag items that consistently sell out within 24 hours
  // or experience high 24h order / missed split-routed demand.
  const highDemandRestockItems = useMemo<RestockSuggestion[]>(() => {
    const nowMs = Date.now();
    const last24hMs = 24 * 60 * 60 * 1000;
    const storeHistory = stockOutHistory[selectedStoreId] ?? {};
    const storeInv = inventory[selectedStoreId] ?? {};
    const isPrimaryStore = selectedStoreId === KIRANA_STORES[0].id;

    // Aggregate last-24h order demand and missed rerouted demand
    const ordered24h: Record<string, number> = {};
    const missed24h: Record<string, number> = {};

    for (const order of orders) {
      const orderMs = new Date(order.createdAt).getTime();
      if (!Number.isFinite(orderMs) || nowMs - orderMs > last24hMs) continue;

      for (const split of order.splits) {
        if (split.storeId === selectedStoreId) {
          for (const item of split.items) {
            ordered24h[item.productId] = (ordered24h[item.productId] ?? 0) + item.quantity;
          }
        } else if (isPrimaryStore && split.wasReroutedFromPrimary) {
          // Missed sales that had to be rerouted away from Sharma Kirana because of stock-out
          for (const item of split.items) {
            missed24h[item.productId] = (missed24h[item.productId] ?? 0) + item.quantity;
          }
        }
      }
    }

    const suggestions: RestockSuggestion[] = [];

    for (const product of PRODUCTS) {
      const stats = storeHistory[product.id];
      const inStockNow = Boolean(storeInv[product.id]);
      const recent24hOrderQty = ordered24h[product.id] ?? 0;
      const missedReroutedQty24h = missed24h[product.id] ?? 0;

      const sellsOutWithin24h =
        Boolean(stats) && stats.avgHoursToSellOut <= 24 && stats.sellOutCountLast7d >= 2;
      const highVelocity24h = recent24hOrderQty + missedReroutedQty24h >= 3;

      if (!sellsOutWithin24h && !highVelocity24h) continue;

      // Prioritize out-of-stock repeat 24h sell-outs and high-velocity items
      const sellOutCount = stats?.sellOutCountLast7d ?? 1;
      const avgHours = stats?.avgHoursToSellOut ?? 18;
      const recommendedQty = Math.max(
        6,
        Math.min(30, sellOutCount * 3 + recent24hOrderQty * 2 + missedReroutedQty24h * 3),
      );

      let reason = `Sells out in ~${avgHours}h (${sellOutCount}× in last 7 days)`;
      if (missedReroutedQty24h > 0) {
        reason = `${missedReroutedQty24h} unit${missedReroutedQty24h > 1 ? 's' : ''} rerouted to nearby shop in 24h · Sells out in ~${avgHours}h`;
      } else if (recent24hOrderQty > 0) {
        reason = `${recent24hOrderQty} unit${recent24hOrderQty > 1 ? 's' : ''} ordered in 24h · Typically sells out in ~${avgHours}h`;
      }

      suggestions.push({
        product,
        inStockNow,
        sellOutCountLast7d: sellOutCount,
        avgHoursToSellOut: avgHours,
        recent24hOrderQty,
        missedReroutedQty24h,
        recommendedQty,
        reason,
      });
    }

    return suggestions.sort((a, b) => {
      // Out-of-stock urgent items first, then fastest sell-out time
      if (a.inStockNow !== b.inStockNow) return a.inStockNow ? 1 : -1;
      if (a.missedReroutedQty24h !== b.missedReroutedQty24h) {
        return b.missedReroutedQty24h - a.missedReroutedQty24h;
      }
      return a.avgHoursToSellOut - b.avgHoursToSellOut;
    });
  }, [inventory, orders, selectedStoreId, stockOutHistory]);

  const urgentOutOfStockSuggestions = useMemo(
    () => highDemandRestockItems.filter((item) => !item.inStockNow),
    [highDemandRestockItems],
  );

  const wholesalerWhatsAppLink = useMemo(() => {
    const lines = highDemandRestockItems
      .map(
        (s) =>
          `• ${s.product.name} (${s.product.packSize}) — Qty: ${s.recommendedQty} packs`,
      )
      .join('\n');
    const text = `Namaste! High-Demand Restock Order from ${selectedStore.name} (${selectedStore.address}):\n${lines}\nPlease dispatch with morning beat. — ${selectedStore.ownerName} (via PadosiMart)`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [highDemandRestockItems, selectedStore]);

  async function handleStockCommand(rawText?: string) {
    const cmd = (rawText ?? stockVoiceText).trim();
    if (!cmd) {
      showToast('Speak or type a stock update', 'Example: "Amul milk khatam ho gaya"', 'amber');
      return;
    }

    setIsParsingStock(true);
    try {
      const result = await parseHinglishStockWithAI(cmd, settings.aiMode);
      if (result.updates.length === 0) {
        showToast(
          'Could not match item in stock command',
          'Try "Amul milk khatam ho gaya" or "Bread stock mein aa gaya".',
          'amber',
        );
      } else {
        setProductsStock(selectedStoreId, result.updates);
        setStockVoiceText('');
        const summary = result.updates
          .map((u) => {
            const name = PRODUCTS.find((p) => p.id === u.productId)?.name ?? u.productId;
            return `${name} → ${u.inStock ? 'IN STOCK' : 'OUT OF STOCK'}`;
          })
          .join(', ');
        showToast(
          `${selectedStore.shortName} stock updated (${
            result.engine === 'gemini' ? 'Powered by Gemini AI' : 'Smart Parser'
          })`,
          result.confirmationText || `${summary} · Customer App routing updated live!`,
          'emerald',
        );
      }
    } finally {
      setIsParsingStock(false);
    }
  }

  function handleStockMicToggle() {
    if (isListeningStock) {
      recognizerRef.current?.stop();
      setIsListeningStock(false);
      return;
    }

    const recognizer = createBrowserSpeechRecognizer(settings.speechLang);
    if (!recognizer) {
      showToast(
        'Voice mic not supported in this browser',
        'Type Hinglish stock commands or tap the demo buttons below.',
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
      setStockVoiceText(latestTranscript);
    };

    recognizer.onerror = () => {
      setIsListeningStock(false);
    };

    recognizer.onend = () => {
      setIsListeningStock(false);
      if (latestTranscript) {
        void handleStockCommand(latestTranscript);
      }
    };

    try {
      setIsListeningStock(true);
      recognizer.start();
    } catch {
      setIsListeningStock(false);
    }
  }

  async function handleOpenReminder(customer: KhataCustomer) {
    setReminderModal({
      customer,
      message: 'Crafting polite Hinglish reminder...',
      loading: true,
      engine: 'local',
    });

    const result = await generatePoliteKhataReminder(
      customer.name,
      customer.balance,
      selectedStore.name,
      settings.aiMode,
      customer.lastOrderNote,
    );

    setReminderModal({
      customer,
      message: result.message,
      loading: false,
      engine: result.engine,
    });
  }

  function handleAdvanceStatus(order: Order, split: ShopSplitOrder, nextStatus: OrderStepStatus) {
    advanceSplitStatus(order.id, split.storeId, nextStatus);
    const labelMap: Record<OrderStepStatus, string> = {
      placed: 'Order Placed',
      accepted: 'Accepted & Auto-Billed',
      walking: `${split.helperName} dispatched on foot (500m)`,
      delivered: 'Marked Delivered',
    };
    showToast(`Order #${order.id} updated`, labelMap[nextStatus], 'emerald');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-12 space-y-6">
      {/* TOP BAR: Store Switcher & Voice Alert Control */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">
              Dukaandar Operating Console · Owner: {selectedStore.ownerName}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <label htmlFor="store-switcher" className="sr-only">
                Select Kirana Store
              </label>
              <select
                id="store-switcher"
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value as StoreId)}
                className="font-display font-bold text-base sm:text-lg text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#0F766E] cursor-pointer"
              >
                {KIRANA_STORES.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name} ({store.distanceMeters}m · Helper: {store.helperName})
                    {otherStoreActiveCounts[store.id] > 0
                      ? ` — ${otherStoreActiveCounts[store.id]} active`
                      : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Voice Alert Toggle */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const next = !settings.voiceAlertsEnabled;
              updateSettings({ voiceAlertsEnabled: next });
              showToast(
                next ? 'Hinglish Voice Alerts Enabled' : 'Voice Alerts Muted',
                next ? 'New orders will ring & speak aloud automatically.' : undefined,
                next ? 'emerald' : 'slate',
              );
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              settings.voiceAlertsEnabled
                ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {settings.voiceAlertsEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span>Voice Alerts: {settings.voiceAlertsEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </section>

      {/* TOP KPI STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Today&apos;s Orders</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-slate-900 tabular-nums">
            {storeOrderEntries.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {orders.length} neighborhood total · Helper {selectedStore.helperName}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">100% Margin Kept</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-[#0F766E] tabular-nums">
            ₹{storeGMV}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#0F766E]">
            0% Commission · Direct Kirana payout
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">SaaS Plan</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-slate-900 tabular-nums">
            ₹499<span className="text-sm font-sans font-medium text-slate-500">/mo</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Flat subscription · Unlimited walk orders
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Pending Verified Khata</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-amber-700 tabular-nums">
            ₹{totalPendingKhata}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {khataCustomers.filter((c) => c.balance > 0).length} verified neighbors active
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Customer Rating</div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="font-mono font-bold text-2xl text-slate-900 tabular-nums">
              {storeAverageRating !== null ? storeAverageRating.toFixed(1) : '—'}
            </span>
            <Star
              className={`w-5 h-5 ${
                storeAverageRating !== null
                  ? 'fill-[#F59E0B] text-[#F59E0B]'
                  : 'text-slate-300'
              }`}
            />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {ratedStoreOrders.length > 0
              ? `${ratedStoreOrders.length} rated order${ratedStoreOrders.length > 1 ? 's' : ''} at ${selectedStore.shortName}`
              : neighborhoodAverageRating
                ? `Neighborhood avg: ${neighborhoodAverageRating.avg.toFixed(1)}★ (${neighborhoodAverageRating.count})`
                : 'Awaiting first delivered rating'}
          </div>
        </div>
      </section>

      {/* SPLIT-ORDER AWARENESS BAR (if another shop has active orders) */}
      {KIRANA_STORES.some(
        (s) => s.id !== selectedStoreId && otherStoreActiveCounts[s.id] > 0,
      ) && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            AI Split-Router also sent active orders to another neighborhood store. Switch store to fulfill them:
          </span>
          <div className="flex flex-wrap gap-2">
            {KIRANA_STORES.filter(
              (s) => s.id !== selectedStoreId && otherStoreActiveCounts[s.id] > 0,
            ).map((store) => (
              <button
                key={store.id}
                type="button"
                onClick={() => setSelectedStoreId(store.id)}
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
              >
                Switch to {store.shortName} ({otherStoreActiveCounts[store.id]} active)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: LIVE INCOMING ORDERS & AUTO-BILLING QUEUE */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              Live Incoming Orders & Auto-Billing Queue
            </h2>
            <p className="text-xs text-slate-500">
              Synced instantaneously from Customer App · Auto-calculated itemized bills with zero math errors
            </p>
          </div>
        </div>

        {storeOrderEntries.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                No orders routed to {selectedStore.name} yet
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                Place an order from the Customer App (try tapping a Hinglish voice chip!) — it will appear here instantaneously with a chime, Hinglish voice alert, and itemized bill.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Go to Customer App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {storeOrderEntries.map(({ order, split }) => {
              const statusLabel: Record<OrderStepStatus, string> = {
                placed: 'New Incoming Order',
                accepted: 'Accepted & Auto-Billed',
                walking: `${split.helperName} Walking (${order.customerDistanceMeters}m)`,
                delivered: 'Delivered',
              };

              return (
                <div
                  key={`${order.id}-${split.storeId}`}
                  className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Order Header */}
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            #{order.id}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-semibold text-[#0F766E]">
                            {statusLabel[split.status]}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{order.customerName}</span>
                          {order.customerVerified && (
                            <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {order.customerDistanceMeters}m away · {order.customerAddress} ·{' '}
                          {formatOrderTime(order.createdAt)}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                            order.paymentMethod === 'KHATA'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-teal-50 text-[#0F766E] border border-teal-200'
                          }`}
                        >
                          {order.paymentMethod === 'KHATA'
                            ? 'Smart Khata (Credit)'
                            : 'Cash on Delivery (COD)'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSoftNotificationBell();
                            speakIncomingOrderHinglish(order, split, settings.speechLang);
                          }}
                          className="text-[11px] font-semibold text-slate-600 hover:text-[#0F766E] flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Replay Voice Alert</span>
                        </button>
                      </div>
                    </div>

                    {/* Auto-Generated Itemized Digital Bill */}
                    <div className="px-5 py-4 bg-slate-50/70">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                        <span>Auto-Generated Digital Bill</span>
                        <span>0% Commission</span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        {split.items.map((item) => (
                          <div
                            key={item.productId}
                            className="flex items-center justify-between gap-2 text-slate-800"
                          >
                            <span>
                              <span className="font-mono font-semibold text-slate-500">
                                {item.quantity}×
                              </span>{' '}
                              {item.name}{' '}
                              <span className="text-slate-400">({item.packSize})</span>
                            </span>
                            <span className="font-mono font-semibold tabular-nums">
                              ₹{item.lineTotal}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">
                          Net Shop Payout (100% Kept)
                        </span>
                        <span className="font-mono font-bold text-base text-[#0F766E] tabular-nums">
                          ₹{split.subtotal}
                        </span>
                      </div>
                      {split.wasReroutedFromPrimary && (
                        <div className="mt-2 text-[11px] font-medium text-amber-800">
                          Auto-routed via PadosiMart AI Split-Router (out of stock at nearest store)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progressive Action Flow Buttons */}
                  <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex flex-wrap items-center gap-2">
                    {split.status === 'placed' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(order, split, 'accepted')}
                        className="flex-1 h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Receipt className="w-4 h-4" />
                        <span>Accept & Auto-Bill</span>
                      </button>
                    )}

                    {split.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(order, split, 'walking')}
                        className="flex-1 h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Footprints className="w-4 h-4" />
                        <span>Dispatch {split.helperName} on Foot (500m)</span>
                      </button>
                    )}

                    {split.status === 'walking' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(order, split, 'delivered')}
                        className="flex-1 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Delivered</span>
                      </button>
                    )}

                    {split.status === 'delivered' && (
                      <div className="w-full space-y-1.5">
                        <div className="py-1 text-center text-xs font-bold text-[#0F766E] flex items-center justify-center gap-1.5">
                          <Check className="w-4 h-4" />
                          <span>Order Completed · Customer Tracker Updated</span>
                        </div>
                        {order.feedback && (
                          <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800">
                                {order.feedback.comment || 'Customer rated this delivery'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 font-mono font-bold text-amber-800 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                              <span>{order.feedback.rating}.0</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: 500M DELIVERY RADIUS & HELPER WALK ROUTE MAP */}
      <NeighborhoodMap
        mode="merchant"
        focusedStoreId={selectedStoreId}
        activeCustomerProfile={
          CUSTOMER_PROFILES.find(
            (p) => p.id === storeOrderEntries[0]?.order.customerProfileId,
          ) ?? CUSTOMER_PROFILES[0]
        }
        activeOrder={storeOrderEntries[0]?.order ?? null}
      />

      {/* SECTION 2B: NEIGHBORHOOD ORDER HOTSPOT MINI-HEATMAP */}
      <MerchantOrderHeatmap focusedStoreId={selectedStoreId} />

      {/* SECTION 2A: HIGH-DEMAND RESTOCK SUGGESTIONS (24h Sell-Out Intelligence) */}
      <section className="rounded-2xl bg-white border border-amber-200 overflow-hidden">
        <div className="p-5 border-b border-amber-100 bg-amber-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#D97706]" />
              <span>High-Demand Restock Alerts</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Auto-flagged items at {selectedStore.shortName} that consistently sell out within 24 hours based on order & stock-out history
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {urgentOutOfStockSuggestions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setProductsStock(
                    selectedStoreId,
                    urgentOutOfStockSuggestions.map((s) => ({
                      productId: s.product.id,
                      inStock: true,
                    })),
                  );
                  showToast(
                    `Restocked ${urgentOutOfStockSuggestions.length} high-demand item${
                      urgentOutOfStockSuggestions.length > 1 ? 's' : ''
                    }`,
                    `${selectedStore.shortName} is now live in Customer App routing!`,
                    'emerald',
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restock All ({urgentOutOfStockSuggestions.length})</span>
              </button>
            )}

            {highDemandRestockItems.length > 0 && (
              <a
                href={wholesalerWhatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-amber-950 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>Order via Distributor WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        {highDemandRestockItems.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            All items at {selectedStore.name} have healthy 24-hour stock coverage right now.
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {highDemandRestockItems.map((item) => {
              const estRevenue = item.recommendedQty * item.product.price;
              return (
                <div
                  key={`restock-${item.product.id}`}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    item.inStockNow
                      ? 'border-slate-200 bg-slate-50/60'
                      : 'border-amber-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-xl shrink-0"
                          role="img"
                          aria-label={item.product.name}
                        >
                          {item.product.emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-slate-900 truncate">
                            {item.product.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {item.product.packSize} · ₹{item.product.price}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          item.inStockNow ? 'text-[#0F766E]' : 'text-rose-600'
                        }`}
                      >
                        {item.inStockNow ? 'Stocked · Watch' : 'Sold Out'}
                      </span>
                    </div>

                    <div className="mt-3 flex items-start gap-1.5 text-xs text-slate-700 leading-snug">
                      <TrendingUp className="w-3.5 h-3.5 text-[#D97706] mt-0.5 shrink-0" />
                      <span>{item.reason}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                      Suggested: <span className="font-bold text-slate-900">+{item.recommendedQty}</span>{' '}
                      <span className="text-slate-400">(₹{estRevenue})</span>
                    </div>

                    {item.inStockNow ? (
                      <span className="text-[11px] font-semibold text-[#0F766E]">
                        In Stock ✓
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProductsStock(selectedStoreId, [
                            { productId: item.product.id, inStock: true },
                          ]);
                          showToast(
                            `${item.product.name} restocked (+${item.recommendedQty} packs)`,
                            `${selectedStore.shortName} is now fulfilling local orders again!`,
                            'emerald',
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Restock Now
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: AI VOICE STOCK SYNC & 1-TAP INVENTORY */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-[#0F766E]" />
                <span>AI Voice Stock Sync & 1-Tap Inventory</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedStore.name}: {inStockCount} of {PRODUCTS.length} items in stock · Changes update Customer App AI routing immediately
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
              <span>
                {isGeminiActive ? 'Powered by Gemini AI' : 'Smart Hinglish Engine'}
              </span>
            </div>
          </div>

          {/* Hands-Free Voice Stock Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleStockCommand();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="flex items-center gap-2 flex-1">
              <button
                type="button"
                onClick={handleStockMicToggle}
                aria-label="Voice stock update microphone"
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isListeningStock
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#F59E0B] hover:bg-amber-400 text-slate-950'
                }`}
              >
                {isListeningStock ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                type="text"
                value={stockVoiceText}
                onChange={(e) => setStockVoiceText(e.target.value)}
                placeholder='Voice Stock Update: e.g., "Amul milk khatam ho gaya" or "Bread stock mein aa gaya"'
                className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
              />
            </div>

            <button
              type="submit"
              disabled={isParsingStock}
              className="h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isParsingStock ? 'Syncing...' : 'Update Stock'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Quick voice commands:</span>
            {MERCHANT_VOICE_STOCK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isParsingStock}
                onClick={() => {
                  setStockVoiceText(chip);
                  void handleStockCommand(chip);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                “{chip}”
              </button>
            ))}
          </div>
        </div>

        {/* 1-Tap Inventory Grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PRODUCTS.map((product) => {
            const inStock = Boolean(inventory[selectedStoreId]?.[product.id]);
            return (
              <div
                key={product.id}
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                  inStock
                    ? 'border-slate-200 bg-white'
                    : 'border-rose-200 bg-rose-50/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl shrink-0" role="img" aria-label={product.name}>
                    {product.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {product.packSize} · ₹{product.price}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={inStock}
                  onClick={() => {
                    toggleProductStock(selectedStoreId, product.id);
                    showToast(
                      `${product.name} → ${inStock ? 'OUT OF STOCK' : 'IN STOCK'}`,
                      `${selectedStore.shortName} inventory synced to Customer App router.`,
                      inStock ? 'amber' : 'emerald',
                    );
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inStock
                      ? 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  {inStock ? 'In Stock' : 'Out of Stock'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: SMART KHATA LEDGER (Verified Customers Only) */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#0F766E]" />
              <span>Smart Khata Ledger (Verified Neighbors Only)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero default risk: only verified neighborhood residents unlock Smart Khata · Auto-updated on Tab 1 Khata orders
            </p>
          </div>
          <div className="text-xs font-mono font-bold text-amber-800 tabular-nums">
            Total Pending: ₹{totalPendingKhata}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {khataCustomers.map((customer) => {
            const isSettled = customer.balance <= 0;
            return (
              <div
                key={customer.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-slate-900">
                      {customer.name}
                    </span>
                    <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span className="text-xs text-slate-500">
                      {customer.distanceMeters}m away
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {customer.address} · Last: {customer.lastOrderNote} ({customer.updatedAt})
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                  <div className="min-w-[82px] sm:text-right">
                    <div
                      className={`font-mono font-bold text-base tabular-nums ${
                        isSettled ? 'text-[#0F766E]' : 'text-slate-900'
                      }`}
                    >
                      ₹{customer.balance}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isSettled ? 'Settled' : 'Pending'}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSettled}
                    onClick={() => void handleOpenReminder(customer)}
                    className="px-3 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 disabled:opacity-40 text-xs font-semibold text-[#0F766E] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send Polite AI WhatsApp Reminder</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSettled}
                    onClick={() => {
                      markKhataPaid(customer.id);
                      showToast(
                        `${customer.name}'s Khata marked Paid`,
                        `₹${customer.balance} settled cleanly.`,
                        'emerald',
                      );
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isSettled ? 'Paid ✓' : 'Mark Paid'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: CUSTOMER RATINGS & FEEDBACK */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Star className="w-5 h-5 fill-[#F59E0B] text-[#F59E0B]" />
              <span>Customer Ratings & Feedback</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified post-delivery reviews from {selectedStore.name} neighbors
            </p>
          </div>

          <div className="flex items-center gap-3">
            {storeAverageRating !== null ? (
              <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= Math.round(storeAverageRating)
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  {storeAverageRating.toFixed(1)} / 5
                </span>
                <span className="text-xs text-slate-500">
                  ({ratedStoreOrders.length})
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-500">
                No ratings yet for {selectedStore.shortName}
              </span>
            )}
          </div>
        </div>

        {ratedStoreOrders.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Once an order is marked <span className="font-semibold text-slate-700">Delivered</span> and rated by the customer in Tab 1, the store&apos;s average rating and customer feedback appear here live.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {ratedStoreOrders.map(({ order }) => {
              const fb = order.feedback!;
              return (
                <div
                  key={`fb-${order.id}`}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-sm text-slate-900">
                        {order.customerName}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="font-mono text-xs text-slate-500">
                        #{order.id}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500">
                        {formatOrderTime(fb.submittedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">
                      {fb.comment ? `“${fb.comment}”` : 'Rated delivery experience without a written note.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= fb.rating
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono font-bold text-xs text-slate-900 tabular-nums ml-1">
                      {fb.rating}.0
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* WHATSAPP POLITE REMINDER PREVIEW MODAL */}
      {reminderModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="khata-reminder-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3
                  id="khata-reminder-title"
                  className="font-display font-bold text-base text-slate-900"
                >
                  Polite Hinglish WhatsApp Reminder
                </h3>
                <p className="text-xs text-slate-500">
                  To {reminderModal.customer.name} · Pending ₹{reminderModal.customer.balance}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReminderModal(null)}
                aria-label="Close reminder preview"
                className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span>
                  {reminderModal.engine === 'gemini'
                    ? 'Powered by Gemini AI'
                    : 'Smart Hinglish Template'}
                </span>
                <button
                  type="button"
                  disabled={reminderModal.loading}
                  onClick={() => void handleOpenReminder(reminderModal.customer)}
                  className="text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Regenerate</span>
                </button>
              </div>
              <textarea
                rows={4}
                value={reminderModal.message}
                disabled={reminderModal.loading}
                onChange={(e) =>
                  setReminderModal((prev) =>
                    prev ? { ...prev, message: e.target.value } : null,
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 leading-relaxed focus:outline-none focus:bg-white focus:border-[#0F766E]"
              />
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReminderModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={`https://wa.me/${reminderModal.customer.phone}?text=${encodeURIComponent(
                  reminderModal.message,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setReminderModal(null)}
                className="px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Open in WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
