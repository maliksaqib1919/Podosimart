import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Footprints,
  HeartHandshake,
  History,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import {
  getAntiCancelStrings,
  getMerchantHubStrings,
  getSubscriptionStrings,
} from '../i18n/translations';
import {
  CUSTOMER_PROFILES,
  HISTORICAL_COMPLETED_ORDERS,
  PRODUCT_CATEGORIES,
  PRODUCTS,
} from '../data/seed';
import type {
  KhataCustomer,
  Order,
  OrderStepStatus,
  ProductCategory,
  RestockSuggestion,
  ShopSplitOrder,
  StoreId,
} from '../types';
import { generatePoliteKhataReminder, parseHinglishStockWithAI } from '../utils/aiClient';
import {
  createBrowserSpeechRecognizer,
  playSoftNotificationBell,
  speakIncomingOrderHinglish,
  speakNaturalMerchantAlert,
  type SpeechRecognitionLike,
} from '../utils/audio';
import { buildOrderDukandarNotification } from '../utils/dukandarNotifications';
import { AudioTranscribeButton } from './AudioTranscribeButton';
import { MerchantGrowthToolkit } from './MerchantGrowthToolkit';
import { MerchantOrderHeatmap } from './MerchantOrderHeatmap';
import { MerchantOrderHistory } from './MerchantOrderHistory';
import {
  AddKiranaStoreModal,
  SubscriptionCheckoutModal,
  SubscriptionReceiptModal,
} from './MerchantSubscriptionModals';
import { NeighborhoodMap } from './NeighborhoodMap';
import { SmartImage } from './SmartImage';

type MerchantTabKey = 'orders' | 'stock' | 'reviews' | 'khata';

interface ReminderPreviewState {
  customer: KhataCustomer;
  message: string;
  loading: boolean;
  engine: 'gemini' | 'local';
}

interface ReviewFeedItem {
  id: string;
  orderId: string;
  customerName: string;
  customerVerified: boolean;
  rating: number;
  comment: string;
  submittedAt: string;
  itemsSummary: string;
  isLive: boolean;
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

function formatReviewDate(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) {
      return `Today · ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
    }
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays}d ago`;
  } catch {
    return 'Recent';
  }
}

export function MerchantView() {
  const {
    stores,
    subscribedStores,
    activateStoreSubscription,
    toggleStoreSubscriptionStatus,
    registerKiranaStore,
    inventory,
    stockQuantities,
    stockOutHistory,
    reviewResponses,
    orders,
    khataCustomers,
    settings,
    serverAIStatus,
    toggleProductStock,
    setProductsStock,
    adjustProductQuantity,
    advanceSplitStatus,
    respondToReview,
    markKhataPaid,
    updateSettings,
    setActiveTab,
    showToast,
    showDukandarToast,
    latestOrderPing,
    unacknowledgedOrderIds,
    acknowledgeOrderPing,
    triggerTestOrderPing,
    getProfileTrust,
    isProfileHighCancelRisk,
  } = useStore();

  const { language, speechLang, t } = useLanguage();
  const antiCancel = useMemo(() => getAntiCancelStrings(language), [language]);
  const hub = useMemo(() => getMerchantHubStrings(language), [language]);
  const subText = useMemo(() => getSubscriptionStrings(language), [language]);

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;

  const [selectedStoreId, setSelectedStoreId] = useState<StoreId>(() => {
    const newestActive = orders.find(
      (o) => !o.isCancelled && o.splits.some((s) => s.status !== 'delivered'),
    );
    if (newestActive) {
      const hasSharma = newestActive.splits.some((s) => s.storeId === 'sharma');
      if (!hasSharma && newestActive.splits[0]) {
        return newestActive.splits[0].storeId;
      }
    }
    return 'sharma';
  });
  const [activeMerchantTab, setActiveMerchantTab] = useState<MerchantTabKey>('orders');
  const [ordersDrawer, setOrdersDrawer] = useState<'none' | 'map' | 'history'>('none');

  // Auto-focus the routed store immediately whenever a new voice/checkout order arrives
  useEffect(() => {
    const onNewOrder = (ev: Event) => {
      const custom = ev as CustomEvent<Order>;
      const incoming = custom.detail;
      if (!incoming?.splits?.length) return;
      setSelectedStoreId((current) =>
        incoming.splits.some((s) => s.storeId === current)
          ? current
          : incoming.splits[0].storeId,
      );
      setActiveMerchantTab('orders');
    };
    window.addEventListener('padosimart:new-order', onNewOrder);
    return () => window.removeEventListener('padosimart:new-order', onNewOrder);
  }, []);

  // Stock manager search & category filter
  const [stockSearch, setStockSearch] = useState('');
  const [stockCategory, setStockCategory] = useState<'All' | ProductCategory>('All');
  const [stockVoiceText, setStockVoiceText] = useState('');
  const [isListeningStock, setIsListeningStock] = useState(false);
  const [isParsingStock, setIsParsingStock] = useState(false);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);

  const [isTestingVoiceAlert, setIsTestingVoiceAlert] = useState(false);
  const [reminderModal, setReminderModal] = useState<ReminderPreviewState | null>(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [addStoreModalOpen, setAddStoreModalOpen] = useState(false);

  const selectedStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) ?? stores[0],
    [stores, selectedStoreId],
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

  // Active (non-delivered, non-cancelled) order count per store
  const storeActiveCounts = useMemo(() => {
    const counts: Record<StoreId, number> = {};
    for (const st of stores) {
      counts[st.id] = 0;
    }
    for (const order of orders) {
      if (order.isCancelled) continue;
      for (const split of order.splits) {
        if (split.status !== 'delivered') {
          counts[split.storeId] = (counts[split.storeId] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [orders, stores]);

  const storeGMV = useMemo(
    () =>
      storeOrderEntries
        .filter((e) => !e.order.isCancelled)
        .reduce((sum, entry) => sum + entry.split.subtotal, 0),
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

  // Combined Reviews Feed: Live Customer App post-delivery ratings (localStorage) + seeded historical reviews
  const storeReviews = useMemo<ReviewFeedItem[]>(() => {
    const liveItems: ReviewFeedItem[] = [];
    for (const { order, split } of storeOrderEntries) {
      if (!order.feedback) continue;
      liveItems.push({
        id: `live-${order.id}`,
        orderId: order.id,
        customerName: order.customerName,
        customerVerified: order.customerVerified,
        rating: order.feedback.rating,
        comment: order.feedback.comment,
        submittedAt: order.feedback.submittedAt,
        itemsSummary: split.items.map((i) => `${i.quantity}× ${i.name}`).join(', '),
        isLive: true,
      });
    }

    const seededItems: ReviewFeedItem[] = [];
    for (const order of HISTORICAL_COMPLETED_ORDERS) {
      if (!order.feedback) continue;
      const split = order.splits.find((s) => s.storeId === selectedStoreId);
      if (!split) continue;
      seededItems.push({
        id: `seed-${order.id}`,
        orderId: order.id,
        customerName: order.customerName,
        customerVerified: order.customerVerified,
        rating: order.feedback.rating,
        comment: order.feedback.comment,
        submittedAt: order.feedback.submittedAt,
        itemsSummary: split.items.map((i) => `${i.quantity}× ${i.name}`).join(', '),
        isLive: false,
      });
    }

    return [...liveItems, ...seededItems].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    );
  }, [storeOrderEntries, selectedStoreId]);

  const ratingStats = useMemo(() => {
    const dist: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    if (storeReviews.length === 0) {
      return { avg: selectedStore.rating, total: 0, dist };
    }
    let sum = 0;
    for (const r of storeReviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      dist[clamped] += 1;
      sum += r.rating;
    }
    return {
      avg: sum / storeReviews.length,
      total: storeReviews.length,
      dist,
    };
  }, [storeReviews, selectedStore.rating]);

  // High-Demand Restock Intelligence (24h sell-outs + rerouted demand)
  const highDemandRestockItems = useMemo<RestockSuggestion[]>(() => {
    const nowMs = Date.now();
    const last24hMs = 24 * 60 * 60 * 1000;
    const storeHistory = stockOutHistory[selectedStoreId] ?? {};
    const storeInv = inventory[selectedStoreId] ?? {};
    const isPrimaryStore = selectedStoreId === (subscribedStores[0]?.id ?? stores[0]?.id);

    const ordered24h: Record<string, number> = {};
    const missed24h: Record<string, number> = {};

    for (const order of orders) {
      if (order.isCancelled) continue;
      const orderMs = new Date(order.createdAt).getTime();
      if (!Number.isFinite(orderMs) || nowMs - orderMs > last24hMs) continue;

      for (const split of order.splits) {
        if (split.storeId === selectedStoreId) {
          for (const item of split.items) {
            ordered24h[item.productId] = (ordered24h[item.productId] ?? 0) + item.quantity;
          }
        } else if (isPrimaryStore && split.wasReroutedFromPrimary) {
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

      const sellOutCount = stats?.sellOutCountLast7d ?? 1;
      const avgHours = stats?.avgHoursToSellOut ?? 18;
      const recommendedQty = Math.max(
        6,
        Math.min(30, sellOutCount * 3 + recent24hOrderQty * 2 + missedReroutedQty24h * 3),
      );

      let reason = `Sells out in ~${avgHours}h (${sellOutCount}× in 7d)`;
      if (missedReroutedQty24h > 0) {
        reason = `${missedReroutedQty24h} unit${missedReroutedQty24h > 1 ? 's' : ''} rerouted to neighbor shop · ~${avgHours}h sell-out`;
      } else if (recent24hOrderQty > 0) {
        reason = `${recent24hOrderQty} ordered in 24h · ~${avgHours}h sell-out`;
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
      if (a.inStockNow !== b.inStockNow) return a.inStockNow ? 1 : -1;
      return a.avgHoursToSellOut - b.avgHoursToSellOut;
    });
  }, [inventory, orders, selectedStoreId, stockOutHistory]);

  const urgentOutOfStockSuggestions = useMemo(
    () => highDemandRestockItems.filter((item) => !item.inStockNow),
    [highDemandRestockItems],
  );

  const wholesalerWhatsAppLink = useMemo(() => {
    const lines = highDemandRestockItems
      .map((s) => `• ${s.product.name} (${s.product.packSize}) — Qty: ${s.recommendedQty} packs`)
      .join('\n');
    const text = `Namaste! High-Demand Restock Order from ${selectedStore.name} (${selectedStore.address}):\n${lines}\nPlease dispatch with morning beat. — ${selectedStore.ownerName} (via PadosiMart)`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [highDemandRestockItems, selectedStore]);

  const filteredStockProducts = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return PRODUCTS.filter((product) => {
      const catOk = stockCategory === 'All' || product.category === stockCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.aliases.some((a) => a.includes(q))
      );
    });
  }, [stockCategory, stockSearch]);

  async function handleStockCommand(rawText?: string) {
    const cmd = (rawText ?? stockVoiceText).trim();
    if (!cmd) {
      showToast('Speak or type a stock update', 'Example: "Amul milk khatam ho gaya"', 'amber');
      return;
    }

    setIsParsingStock(true);
    try {
      const result = await parseHinglishStockWithAI(cmd, settings.aiMode, language);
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

    const recognizer = createBrowserSpeechRecognizer(speechLang);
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
      language,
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
    const notice = buildOrderDukandarNotification(order, nextStatus, language, split);
    const storeObj = stores.find((s) => s.id === split.storeId);
    showDukandarToast({
      storeName: notice.storeName,
      message: notice.message,
      stageTag: notice.stageTag,
      storeAvatarSrc: storeObj?.imageSrc,
      tone: notice.tone,
    });
  }

  const subTabs: Array<{
    key: MerchantTabKey;
    label: string;
    icon: typeof ClipboardCheck;
    badge?: number;
  }> = [
    {
      key: 'orders',
      label: hub.tabOrders,
      icon: ClipboardCheck,
      badge: storeActiveCounts[selectedStoreId],
    },
    {
      key: 'stock',
      label: hub.tabStock,
      icon: Package,
      badge: urgentOutOfStockSuggestions.length > 0 ? urgentOutOfStockSuggestions.length : undefined,
    },
    {
      key: 'reviews',
      label: hub.tabReviews,
      icon: Star,
      badge: storeReviews.length,
    },
    {
      key: 'khata',
      label: hub.tabKhataGrowth,
      icon: BookOpen,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-28 md:pb-12 space-y-4">
      {/* 1. COMPACT STICKY TOP HEADER: Store Switcher Pills + Single-Row 4-KPI Strip */}
      <section className="padosi-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        {/* Row 1: Store Switcher Pills + Subscription Status Pill + Add Store */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {stores.map((store) => {
              const active = store.id === selectedStoreId;
              const activeCount = storeActiveCounts[store.id] ?? 0;
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setSelectedStoreId(store.id)}
                  className={`flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                      : 'bg-slate-50/90 border-slate-200 text-slate-700 hover:bg-white hover:border-teal-300'
                  }`}
                >
                  <div className="relative shrink-0">
                    <SmartImage
                      src={store.imageSrc}
                      alt={store.name}
                      className="w-8 h-8 rounded-lg ring-1 ring-black/10"
                    />
                    <span
                      title={store.isSubscribed ? 'Active ₹499 Partner' : 'Unlisted — Pay ₹499 to Go Live'}
                      className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ${
                        active ? 'ring-[#0F766E]' : 'ring-white'
                      } ${store.isSubscribed ? 'bg-emerald-400' : 'bg-amber-500'}`}
                    />
                  </div>
                  <div className="text-left leading-tight">
                    <div className="font-display font-bold text-xs flex items-center gap-1.5">
                      <span>{store.name}</span>
                      {!store.isSubscribed && (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide ${
                            active
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          Unlisted
                        </span>
                      )}
                      {activeCount > 0 && (
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                            active
                              ? 'bg-[#F59E0B] text-slate-950'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {activeCount}
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[10px] ${
                        active ? 'text-teal-100' : 'text-slate-500'
                      }`}
                    >
                      {store.distanceMeters}m · {store.ownerName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedStore.isSubscribed ? (
              <button
                type="button"
                onClick={() => setReceiptModalOpen(true)}
                className="h-9 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{subText.livePartnerBadge}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(true)}
                className="h-9 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>{subText.notListedBadge}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAddStoreModalOpen(true)}
              className="h-9 px-3 rounded-xl bg-white hover:bg-teal-50 border border-teal-200 text-[#0F766E] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>{subText.addStoreBtn}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Compact Single-Row 4-KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {hub.kpiActiveOrders}
              </div>
              <div className="font-mono font-bold text-xl text-slate-900 tabular-nums leading-tight mt-0.5">
                {storeActiveCounts[selectedStoreId]}
              </div>
            </div>
            <div className="text-right text-[10px] text-slate-500">
              <div className="font-semibold text-slate-700">{storeOrderEntries.length} total</div>
              <div>{selectedStore.helperName} ready</div>
            </div>
          </div>

          <div className="rounded-xl bg-teal-50/60 border border-teal-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-teal-800">
                {hub.kpiTodayEarnings}
              </div>
              <div className="font-mono font-bold text-xl text-[#0F766E] tabular-nums leading-tight mt-0.5">
                ₹{storeGMV}
              </div>
            </div>
            <div className="text-right text-[10px] font-semibold text-[#0F766E]">
              <div>100% Margin</div>
              <div className="text-teal-700/80">0% Commission</div>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-amber-900">
                {hub.kpiPendingKhata}
              </div>
              <div className="font-mono font-bold text-xl text-amber-800 tabular-nums leading-tight mt-0.5">
                ₹{totalPendingKhata}
              </div>
            </div>
            <div className="text-right text-[10px] text-amber-800/80">
              <div className="font-semibold">
                {khataCustomers.filter((c) => c.balance > 0).length} active
              </div>
              <div>Verified only</div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {hub.kpiStoreRating}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="font-mono font-bold text-xl text-slate-900 tabular-nums leading-tight">
                  {ratingStats.avg.toFixed(1)}
                </span>
                <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
              </div>
            </div>
            <div className="text-right text-[10px] text-slate-500">
              <div className="font-semibold text-slate-700">
                {ratingStats.total} reviews
              </div>
              <div>Live synced</div>
            </div>
          </div>
        </div>
      </section>

      {/* UNLISTED STORE ACTIVATION BANNER (Compact, Zero Extra Scrolling) */}
      {!selectedStore.isSubscribed && (
        <section className="rounded-2xl bg-gradient-to-r from-amber-50 via-white to-teal-50/70 border-2 border-amber-300 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>Unlisted Store</span>
              </span>
              <span className="text-xs font-semibold text-slate-600">
                {selectedStore.name} ({selectedStore.distanceMeters}m)
              </span>
            </div>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
                {subText.unlistedBannerTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {subText.unlistedBannerSub}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-800 pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span>{subText.benefitListApp}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span>{subText.benefitZeroCommission}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span>{subText.benefitVoiceKhata}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span>{subText.benefitWhatsappPromo}</span>
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setCheckoutModalOpen(true)}
              className="w-full lg:w-auto h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#FCD34D] shrink-0" />
              <span>{subText.payActivateCta}</span>
            </button>
          </div>
        </section>
      )}

      {/* REAL-TIME NEW ORDER VISUAL PING BANNER (Always visible above active tab when fired) */}
      {latestOrderPing && (
        <section
          role="alert"
          aria-live="assertive"
          className="rounded-2xl bg-slate-900 text-white border-2 border-[#F59E0B] p-3.5 sm:p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F59E0B] opacity-55" />
              <span className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F59E0B] text-slate-950">
                <BellRing className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#F59E0B] text-slate-950 text-[10px] font-bold uppercase tracking-wider">
                  {latestOrderPing.isTestPing ? 'Test Counter Ping' : 'New Order Ping'}
                </span>
                <span className="font-mono font-bold text-sm">#{latestOrderPing.orderId}</span>
                <span className="text-xs text-amber-200 font-semibold font-mono tabular-nums">
                  ₹{latestOrderPing.totalAmount} · {latestOrderPing.itemCount} item
                  {latestOrderPing.itemCount > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-0.5">
                From <strong className="text-white">{latestOrderPing.customerName}</strong> →{' '}
                <span className="font-semibold text-teal-300">
                  {latestOrderPing.storeNames.join(' + ')}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!latestOrderPing.storeIds.includes(selectedStoreId) &&
              latestOrderPing.storeIds[0] && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(latestOrderPing.storeIds[0]);
                    setActiveMerchantTab('orders');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Open Routed Store
                </button>
              )}
            <button
              type="button"
              onClick={() => acknowledgeOrderPing(latestOrderPing.orderId)}
              className="px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 cursor-pointer"
            >
              Acknowledge
            </button>
          </div>
        </section>
      )}

      {/* 2. 4 DEDICATED CLICKABLE SUB-TABS (Segmented Pill Navigation Bar) */}
      <nav
        role="tablist"
        aria-label="Merchant dashboard sections"
        className="p-1.5 rounded-2xl bg-white/90 border border-teal-900/10 shadow-xs grid grid-cols-2 lg:grid-cols-4 gap-1.5"
      >
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeMerchantTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveMerchantTab(tab.key)}
              className={`h-11 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#F59E0B]' : 'text-[#0F766E]'
                }`}
              />
              <span className="truncate">{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.key === 'stock'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-teal-50 text-[#0F766E]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ===================================================================== */}
      {/* TAB 1: ORDERS & CONFIRMATIONS (DEFAULT ACTIVE TAB — TOP PRIORITY)     */}
      {/* ===================================================================== */}
      {activeMerchantTab === 'orders' && (
        <div className="space-y-4">
          {/* Compact Voice Alert Indicator & Optional Map / History Drawer Toggles */}
          <div className="padosi-card rounded-2xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                {t.merchant.incomingQueueTitle}
              </h2>
              <p className="text-xs text-slate-500">{hub.ordersHeaderHint}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !settings.voiceAlertsEnabled;
                  updateSettings({ voiceAlertsEnabled: next });
                  showToast(
                    next ? 'Merchant Voice Alerts Enabled' : 'Voice Alerts Muted',
                    next ? 'New orders will announce aloud automatically.' : undefined,
                    next ? 'emerald' : 'slate',
                  );
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.voiceAlertsEnabled
                    ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {settings.voiceAlertsEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>
                  {t.merchant.voiceAlerts}: {settings.voiceAlertsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                disabled={isTestingVoiceAlert}
                onClick={async () => {
                  setIsTestingVoiceAlert(true);
                  const sampleTextByLang = {
                    'en-IN': `Namaste! A new voice-verified order has arrived for ${selectedStore.name}. 2 Amul Taaza Milk, and 1 Harvest Gold Bread — total 140 rupees. Please confirm soon.`,
                    'hi-Latn': `Namaste! Naya voice-verified order aaya hai. Do Amul doodh, aur ek bread — kul ek sau chaalis rupaye. Kripya jaldi confirm karein.`,
                    'hi-IN': `नमस्ते! नया वॉइस-वेरिफाइड ऑर्डर आया है। दो अमूल दूध, और एक ब्रेड — कुल एक सौ चालीस रुपये। कृपया जल्दी कन्फर्म करें।`,
                    'bn-IN': `নমস্কার! ${selectedStore.name}-এ নতুন ভয়েস-ভেরিফাইড অর্ডার এসেছে। দুই প্যাকেট আমূল দুধ, এবং একটি পাউরুটি — মোট ১৪০ টাকা। অনুগ্রহ করে দ্রুত কনফার্ম করুন।`,
                    'mr-IN': `नमस्कार! ${selectedStore.name} साठी नवीन व्हॉइस-व्हेरिफाइड ऑर्डर आली आहे. दोन अमूल दूध, आणि एक ब्रेड — एकूण १४० रुपये. कृपया लवकर कन्फर्म करा.`,
                  };
                  try {
                    const res = await speakNaturalMerchantAlert(
                      sampleTextByLang[language],
                      language,
                      { voiceName: 'Kore' },
                    );
                    showToast(
                      'Voice Alert Tested',
                      res.engine === 'gemini-tts'
                        ? `Played via Gemini Natural Neural Voice (Kore) for ${selectedStore.shortName}.`
                        : `Played via Natural Indian Voice for ${selectedStore.shortName}.`,
                      'emerald',
                    );
                  } finally {
                    setIsTestingVoiceAlert(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-teal-200 bg-white hover:bg-teal-50 disabled:opacity-60 text-[#0F766E] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Test Natural Human Merchant Voice Alert"
              >
                {isTestingVoiceAlert ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{isTestingVoiceAlert ? 'Playing...' : 'Test Voice Alert'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !settings.soundEffectsEnabled;
                  updateSettings({ soundEffectsEnabled: next });
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.soundEffectsEnabled
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {t.merchant.pingChime}: {settings.soundEffectsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerTestOrderPing(selectedStoreId);
                  showToast(
                    'Order Ping Triggered',
                    `Visual radar & counter bell tested for ${selectedStore.shortName}.`,
                    'amber',
                  );
                }}
                className="px-3 py-1.5 rounded-lg border border-teal-200 bg-white hover:bg-teal-50 text-[#0F766E] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{t.merchant.testPing}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrdersDrawer((prev) => (prev === 'map' ? 'none' : 'map'))
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  ordersDrawer === 'map'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{hub.toggleMapRadar}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrdersDrawer((prev) => (prev === 'history' ? 'none' : 'history'))
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  ordersDrawer === 'history'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>{hub.toggleOrderHistory}</span>
              </button>
            </div>
          </div>

          {/* Split-Order Awareness Bar if another store has active orders */}
          {stores.some(
            (s) => s.id !== selectedStoreId && (storeActiveCounts[s.id] ?? 0) > 0,
          ) && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                AI Split-Router also sent active orders to another neighborhood Kirana:
              </span>
              <div className="flex flex-wrap gap-2">
                {stores
                  .filter(
                    (s) => s.id !== selectedStoreId && (storeActiveCounts[s.id] ?? 0) > 0,
                  )
                  .map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => setSelectedStoreId(store.id)}
                      className="px-3 py-1 rounded-lg bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                    >
                      Switch to {store.shortName} ({storeActiveCounts[store.id]} active)
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Optional Expandable 500m Map / History Views (Zero forced scrolling) */}
          {ordersDrawer === 'map' && (
            <div className="space-y-4">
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
              <MerchantOrderHeatmap focusedStoreId={selectedStoreId} />
            </div>
          )}

          {ordersDrawer === 'history' && (
            <MerchantOrderHistory
              selectedStore={selectedStore}
              onBackToLive={() => setOrdersDrawer('none')}
            />
          )}

          {/* Incoming Orders Queue Immediately at Top */}
          {storeOrderEntries.length === 0 ? (
            <div className="padosi-card rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
                <Receipt className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  {t.merchant.noOrdersYet} ({selectedStore.name})
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  {t.merchant.incomingQueueSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('customer')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{t.merchant.goToCustomerApp}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {storeOrderEntries.map(({ order, split }) => {
                const statusLabel: Record<OrderStepStatus, string> = {
                  placed: 'New Incoming Order',
                  accepted: 'Confirmed & Packing',
                  walking: `${split.helperName} Walking (${order.customerDistanceMeters}m)`,
                  delivered: 'Delivered',
                };

                const isFreshPing =
                  !order.isCancelled &&
                  split.status === 'placed' &&
                  unacknowledgedOrderIds.includes(order.id);
                const customerTrust = getProfileTrust(order.customerProfileId);
                const customerHighCancelRisk = isProfileHighCancelRisk(order.customerProfileId);

                return (
                  <div
                    key={`${order.id}-${split.storeId}`}
                    className={`padosi-card rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${
                      order.isCancelled
                        ? 'border-rose-200 bg-rose-50/20 opacity-90'
                        : isFreshPing
                          ? 'ring-2 ring-[#F59E0B]/60 border-amber-400'
                          : ''
                    }`}
                  >
                    <div>
                      {/* Order Header */}
                      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            {isFreshPing && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600" />
                                </span>
                                <span>New Ping</span>
                              </span>
                            )}
                            <span className="font-mono font-bold text-sm text-slate-900">
                              #{order.id}
                            </span>
                            {order.isVerifiedOrder && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[#0F766E] text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3 shrink-0" />
                                <span>{antiCancel.voiceVerifiedBadge}</span>
                                {order.voicePinUsed && (
                                  <span className="font-mono opacity-80">
                                    #{order.voicePinUsed}
                                  </span>
                                )}
                              </span>
                            )}
                            {order.isCancelled ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold uppercase tracking-wider">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>Cancelled</span>
                              </span>
                            ) : (
                              <>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs font-semibold text-[#0F766E]">
                                  {statusLabel[split.status]}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                            <span>{order.customerName}</span>
                            {order.customerVerified && !customerHighCancelRisk && (
                              <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                            )}
                            {customerHighCancelRisk && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                                <span>{antiCancel.highCancelRiskBadge}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {order.customerDistanceMeters}m away · {order.customerAddress} ·{' '}
                            {formatOrderTime(order.createdAt)} ·{' '}
                            <span
                              className={`font-mono font-semibold ${
                                customerHighCancelRisk ? 'text-rose-600' : 'text-[#0F766E]'
                              }`}
                            >
                              AI Trust {customerTrust.score}/100
                            </span>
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
                          {!order.isCancelled && (
                            <button
                              type="button"
                              onClick={() => {
                                playSoftNotificationBell();
                                speakIncomingOrderHinglish(
                                  order,
                                  split,
                                  speechLang,
                                  settings.assistantVoice,
                                );
                              }}
                              className="text-[11px] font-semibold text-slate-600 hover:text-[#0F766E] flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>{t.merchant.replayVoiceAlert}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {order.isCancelled && (
                        <div className="px-5 py-3 bg-rose-50 border-b border-rose-200 text-xs text-rose-900">
                          <div className="font-bold">
                            {order.cancelledWithinUndoWindow
                              ? 'Customer used 15-second emergency undo (0 penalty)'
                              : 'Cancelled after lock (-15 Customer Trust Score applied)'}
                          </div>
                          {order.cancelReason && (
                            <div className="text-[11px] text-rose-700 mt-0.5">
                              Reason: {order.cancelReason}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Itemized Digital Bill */}
                      <div className="px-5 py-3.5 bg-slate-50/70">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                          <span>Itemized Digital Bill</span>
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
                          <span
                            className={`font-mono font-bold text-base tabular-nums ${
                              order.isCancelled ? 'text-slate-400 line-through' : 'text-[#0F766E]'
                            }`}
                          >
                            ₹{split.subtotal}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Prominent 1-Tap Progression Flow: Confirm Order → Pack → Out for 500m Walk Delivery → Delivered */}
                    <div className="px-5 py-3.5 border-t border-slate-100 bg-white space-y-2.5">
                      {!order.isCancelled && (
                        <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold text-center">
                          {(
                            [
                              { key: 'placed', label: '1. Confirm' },
                              { key: 'accepted', label: '2. Pack' },
                              { key: 'walking', label: '3. 500m Walk' },
                              { key: 'delivered', label: '4. Delivered' },
                            ] as const
                          ).map((st, i) => {
                            const orderStepIdx =
                              split.status === 'placed'
                                ? 0
                                : split.status === 'accepted'
                                  ? 1
                                  : split.status === 'walking'
                                    ? 2
                                    : 3;
                            const done = i <= orderStepIdx;
                            return (
                              <div
                                key={st.key}
                                className={`py-1 rounded-md ${
                                  done
                                    ? 'bg-teal-50 text-[#0F766E]'
                                    : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                {st.label}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {order.isCancelled ? (
                        <div className="w-full py-1.5 text-center text-xs font-bold text-rose-700 flex items-center justify-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Order Cancelled — Do Not Pack or Dispatch</span>
                        </div>
                      ) : (
                        <>
                          {split.status === 'placed' && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order, split, 'accepted')}
                              className="w-full h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <Receipt className="w-4 h-4" />
                              <span>{hub.btnConfirmOrder}</span>
                            </button>
                          )}

                          {split.status === 'accepted' && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order, split, 'walking')}
                              className="w-full h-11 px-4 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <Footprints className="w-4 h-4" />
                              <span>
                                {hub.btnOutForWalk} ({split.helperName})
                              </span>
                            </button>
                          )}

                          {split.status === 'walking' && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order, split, 'delivered')}
                              className="w-full h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{hub.btnDelivered}</span>
                            </button>
                          )}

                          {split.status === 'delivered' && (
                            <div className="w-full space-y-1.5">
                              <div className="py-1 text-center text-xs font-bold text-[#0F766E] flex items-center justify-center gap-1.5">
                                <Check className="w-4 h-4" />
                                <span>{t.merchant.orderCompleted}</span>
                              </div>
                              {order.feedback && (
                                <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-slate-800 truncate">
                                    {order.feedback.comment || 'Customer rated this delivery'}
                                  </span>
                                  <span className="flex items-center gap-1 shrink-0 font-mono font-bold text-amber-800 tabular-nums">
                                    <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                                    {order.feedback.rating}.0
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: UPDATE STOCK (DEDICATED INVENTORY MANAGER)                     */}
      {/* ===================================================================== */}
      {activeMerchantTab === 'stock' && (
        <div className="space-y-4">
          {/* Top Bar: Voice Stock Sync + Compact AI Smart Restock Alert Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Voice Stock Sync Card */}
            <div className="lg:col-span-7 padosi-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#0F766E]" />
                    <span>{t.merchant.voiceStockTitle}</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedStore.name}: {inStockCount} / {PRODUCTS.length} {hub.stockInLabel}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{isGeminiActive ? t.nav.aiPowered : t.nav.aiLocal}</span>
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleStockCommand();
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <div className="flex items-center gap-2 flex-1">
                  <button
                    type="button"
                    onClick={handleStockMicToggle}
                    aria-label="Voice stock update microphone"
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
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
                    placeholder={t.merchant.voiceStockPlaceholder}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <AudioTranscribeButton
                    context="merchant"
                    variant="surface"
                    onTranscribed={(transcript, model) => {
                      setStockVoiceText(transcript);
                      showToast(`Transcribed (${model})`, `“${transcript}”`, 'emerald');
                      void handleStockCommand(transcript);
                    }}
                    onError={(msg) => showToast('Audio Transcription', msg, 'amber')}
                  />
                  <button
                    type="submit"
                    disabled={isParsingStock}
                    className="h-10 px-3.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isParsingStock ? '...' : t.merchant.updateStockCta}</span>
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                {t.merchant.merchantStockChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleStockCommand(chip)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-[#0F766E] text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    “{chip}”
                  </button>
                ))}
              </div>
            </div>

            {/* Compact AI Smart Restock Alert Banner */}
            <div className="lg:col-span-5 rounded-2xl bg-amber-50/85 border border-amber-200/90 p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-[#D97706]" />
                    <span>{t.merchant.restockAlertsTitle}</span>
                  </h3>
                  <p className="text-[11px] text-amber-900/80 mt-0.5">
                    {urgentOutOfStockSuggestions.length > 0
                      ? `${urgentOutOfStockSuggestions.length} high-demand item${urgentOutOfStockSuggestions.length > 1 ? 's' : ''} out of stock at ${selectedStore.shortName}`
                      : `All fast-moving items are stocked at ${selectedStore.shortName}`}
                  </p>
                </div>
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
                        `Restocked ${urgentOutOfStockSuggestions.length} urgent items`,
                        `${selectedStore.shortName} is live in Customer App routing.`,
                        'emerald',
                      );
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t.merchant.restockAll}</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {highDemandRestockItems.slice(0, 3).map((item) => (
                  <div
                    key={item.product.id}
                    className="rounded-lg bg-white/90 border border-amber-200/70 px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 truncate block">
                        {item.product.name}
                      </span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-[#D97706] shrink-0" />
                        <span className="truncate">{item.reason}</span>
                      </span>
                    </div>
                    {item.inStockNow ? (
                      <span className="text-[10px] font-bold text-[#0F766E] shrink-0">
                        Stocked ✓
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProductsStock(selectedStoreId, [
                            { productId: item.product.id, inStock: true },
                          ]);
                          showToast(`${item.product.name} restocked`, undefined, 'emerald');
                        }}
                        className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        +{item.recommendedQty}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end">
                <a
                  href={wholesalerWhatsAppLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-[#0F766E] hover:underline flex items-center gap-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{t.merchant.orderDistributorWa}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Fast-Scanning Search + Category Pills */}
          <div className="padosi-card rounded-2xl p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder={hub.stockSearchPlaceholder}
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {PRODUCT_CATEGORIES.map((category) => {
                  const active = stockCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setStockCategory(category)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                    >
                      {t.customer.categories[category]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Product Inventory Cards Grid with Product Photos, Toggle Switch & +/- Quantity Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredStockProducts.map((product) => {
                const inStock = Boolean(inventory[selectedStoreId]?.[product.id]);
                const qty =
                  stockQuantities[selectedStoreId]?.[product.id] ?? (inStock ? 12 : 0);

                return (
                  <div
                    key={product.id}
                    className={`rounded-xl border p-3 flex items-center gap-3 transition-all ${
                      inStock
                        ? 'bg-white border-slate-200 hover:border-teal-300'
                        : 'bg-rose-50/40 border-rose-200'
                    }`}
                  >
                    <SmartImage
                      src={product.imageSrc}
                      imgClassName={product.imagePositionClass}
                      productId={product.id}
                      category={product.category}
                      alt={product.name}
                      className="w-16 h-16 rounded-xl shrink-0 border border-slate-200/70"
                    />

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs text-slate-900 truncate">
                            {product.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {product.packSize} · ₹{product.price}
                          </div>
                        </div>

                        {/* Quick In-Stock / Out-of-Stock Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={inStock}
                          aria-label={`Toggle ${product.name} stock`}
                          onClick={() => {
                            toggleProductStock(selectedStoreId, product.id);
                            showToast(
                              `${product.name}: ${!inStock ? 'IN STOCK' : 'OUT OF STOCK'}`,
                              `Updated live for ${selectedStore.shortName}.`,
                              !inStock ? 'emerald' : 'amber',
                            );
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            inStock ? 'bg-[#0F766E]' : 'bg-rose-400'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                              inStock ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold ${
                            inStock ? 'text-[#0F766E]' : 'text-rose-700'
                          }`}
                        >
                          {inStock ? hub.stockInLabel : hub.stockOutLabel}
                        </span>

                        {/* +/- Stock Quantity Controls */}
                        <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => adjustProductQuantity(selectedStoreId, product.id, -1)}
                            aria-label={`Decrease ${product.name} stock quantity`}
                            className="w-6 h-6 rounded-md bg-white hover:bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-700 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[34px] text-center font-mono text-[11px] font-bold text-slate-800 tabular-nums">
                            {hub.stockQtyLabel} {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustProductQuantity(selectedStoreId, product.id, 1)}
                            aria-label={`Increase ${product.name} stock quantity`}
                            className="w-6 h-6 rounded-md bg-white hover:bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-700 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: REVIEWS & FEEDBACK (DEDICATED CUSTOMER FEEDBACK SECTION)       */}
      {/* ===================================================================== */}
      {activeMerchantTab === 'reviews' && (
        <div className="space-y-4">
          {/* Overall Average Rating & 5-Star Breakdown Card */}
          <div className="padosi-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-5 flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center justify-center shrink-0">
                <div className="font-mono font-bold text-3xl text-slate-900 tabular-nums leading-none">
                  {ratingStats.avg.toFixed(1)}
                </div>
                <div className="flex items-center gap-0.5 mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3 h-3 ${
                        s <= Math.round(ratingStats.avg)
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900">
                  {hub.reviewsTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{hub.reviewsSubtitle}</p>
                <div className="mt-1.5 text-xs font-semibold text-[#0F766E]">
                  {selectedStore.name} · {ratingStats.total} {hub.reviewsCountSuffix}
                </div>
              </div>
            </div>

            {/* Star Rating Breakdown Bars */}
            <div className="md:col-span-7 space-y-1.5">
              {[5, 4, 3, 2, 1].map((starNum) => {
                const count = ratingStats.dist[starNum] ?? 0;
                const pct =
                  ratingStats.total > 0 ? Math.round((count / ratingStats.total) * 100) : 0;
                return (
                  <div key={starNum} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 font-mono font-bold text-slate-700 flex items-center gap-0.5 shrink-0">
                      {starNum}
                      <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-14 text-right font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reviews Feed */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {storeReviews.map((review) => {
              const response = reviewResponses[review.orderId];
              return (
                <div
                  key={review.id}
                  className="padosi-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display font-bold text-sm text-slate-900">
                            {review.customerName}
                          </span>
                          {review.customerVerified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>{hub.verifiedNeighbor}</span>
                            </span>
                          )}
                          {review.isLive && (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                              LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          #{review.orderId} · {formatReviewDate(review.submittedAt)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/80 px-2 py-1 rounded-lg shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        <span className="font-mono font-bold text-xs text-slate-900 tabular-nums">
                          {review.rating}.0
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                      {review.comment
                        ? `“${review.comment}”`
                        : 'Rated delivery experience without a written note.'}
                    </p>

                    <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 truncate">
                      Items: {review.itemsSummary}
                    </div>
                  </div>

                  {/* 1-Tap Send Thanks / Resolve Actions */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    {response ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {response.status === 'thanked'
                            ? hub.thankedLabel
                            : hub.resolvedLabel}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Quick neighbor reply
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          respondToReview(review.orderId, 'thanked');
                          showToast(
                            `Sent thanks to ${review.customerName}`,
                            `Neighbor appreciation logged for #${review.orderId}.`,
                            'emerald',
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          response?.status === 'thanked'
                            ? 'bg-teal-50 border border-teal-200 text-[#0F766E]'
                            : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                        }`}
                      >
                        <HeartHandshake className="w-3.5 h-3.5" />
                        <span>
                          {response?.status === 'thanked'
                            ? hub.thankedLabel
                            : hub.sendThanksBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          respondToReview(review.orderId, 'resolved');
                          showToast(
                            `Marked #${review.orderId} resolved`,
                            `Follow-up completed for ${review.customerName}.`,
                            'slate',
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          response?.status === 'resolved'
                            ? 'bg-slate-100 border-slate-300 text-slate-800'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {response?.status === 'resolved'
                          ? hub.resolvedLabel
                          : hub.resolveBtn}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: KHATA & AI GROWTH (CREDITS & LOCAL MARKETING)                  */}
      {/* ===================================================================== */}
      {activeMerchantTab === 'khata' && (
        <div className="space-y-4">
          {/* Smart Khata Ledger */}
          <section className="padosi-card rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#0F766E]" />
                  <span>{t.merchant.khataLedgerTitle}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{hub.khataGrowthSubtitle}</p>
              </div>
              <div className="text-xs font-mono font-bold text-amber-800 tabular-nums">
                {t.merchant.totalPending} ₹{totalPendingKhata}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {khataCustomers.map((customer) => {
                const isSettled = customer.balance <= 0;
                const isRamesh =
                  customer.id === 'khata-ramesh' ||
                  customer.name.toLowerCase().includes('ramesh');
                const liveRameshTrust = isRamesh ? getProfileTrust('verified_ramesh') : null;
                const isHighRisk = isRamesh ? isProfileHighCancelRisk('verified_ramesh') : false;

                const baseTrustProfile = isSettled
                  ? {
                      score: 98,
                      toneClass: 'bg-emerald-50 text-[#0F766E] border-emerald-200',
                      label: 'Safe Limit ₹1,000',
                    }
                  : customer.balance <= 250
                    ? {
                        score: 96,
                        toneClass: 'bg-teal-50 text-[#0F766E] border-teal-200',
                        label: 'Safe Limit ₹750',
                      }
                    : customer.balance <= 450
                      ? {
                          score: 92,
                          toneClass: 'bg-teal-50 text-[#0F766E] border-teal-200',
                          label: 'Safe Limit ₹500',
                        }
                      : {
                          score: 84,
                          toneClass: 'bg-amber-50 text-amber-900 border-amber-200',
                          label: 'Review > ₹500',
                        };

                const trustProfile = isHighRisk
                  ? {
                      score: liveRameshTrust?.score ?? 60,
                      toneClass: 'bg-rose-50 text-rose-700 border-rose-200',
                      label: 'Khata Disabled',
                    }
                  : liveRameshTrust
                    ? { ...baseTrustProfile, score: liveRameshTrust.score }
                    : baseTrustProfile;

                return (
                  <div
                    key={customer.id}
                    className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isHighRisk ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm text-slate-900">
                          {customer.name}
                        </span>
                        {isHighRisk ? (
                          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                        ) : (
                          <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tabular-nums ${trustProfile.toneClass}`}
                        >
                          AI Trust: {trustProfile.score}/100 · {trustProfile.label}
                        </span>
                        {isHighRisk && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-bold">
                            {antiCancel.highCancelRiskBadge}
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          {customer.distanceMeters}m away
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 truncate">
                        {customer.address} · Last: {customer.lastOrderNote} ({customer.updatedAt})
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                      <div className="min-w-[80px] sm:text-right">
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
                        <span>{t.merchant.sendPoliteReminder}</span>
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
                        {isSettled ? t.merchant.paidCheck : t.merchant.markPaid}
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* AI Fraud Protection Safeguard Row for Unverified / Guest Accounts */}
              <div className="p-4 sm:px-5 bg-rose-50/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-xs text-slate-900">
                        {t.merchant.unverifiedTitle}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-rose-200 bg-white text-[11px] font-bold text-rose-700">
                        {t.merchant.highRiskBadge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {t.merchant.unverifiedDesc}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-rose-700 whitespace-nowrap shrink-0">
                  Khata Limit: ₹0
                </span>
              </div>
            </div>
          </section>

          {/* AI Local WhatsApp Promo Generator & Seller Growth Toolkit */}
          <MerchantGrowthToolkit selectedStore={selectedStore} />
        </div>
      )}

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
                  {reminderModal.loading
                    ? 'Writing with Gemini AI...'
                    : reminderModal.engine === 'gemini'
                      ? 'Generated by Gemini AI'
                      : 'Smart Polite Hinglish Template'}
                </span>
                <span className="text-[#0F766E]">Culturally respectful tone</span>
              </div>

              <textarea
                rows={4}
                value={reminderModal.message}
                disabled={reminderModal.loading}
                onChange={(e) =>
                  setReminderModal((prev) => (prev ? { ...prev, message: e.target.value } : null))
                }
                className="w-full rounded-xl bg-teal-50/50 border border-teal-200 p-3 text-sm text-slate-800 leading-relaxed focus:outline-none focus:border-[#0F766E]"
              />

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReminderModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <a
                  href={`https://wa.me/91${reminderModal.customer.phone}?text=${encodeURIComponent(reminderModal.message)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setReminderModal(null)}
                  className={`px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    reminderModal.loading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open in WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ₹499 PARTNER SUBSCRIPTION CHECKOUT MODAL */}
      <SubscriptionCheckoutModal
        open={checkoutModalOpen}
        store={selectedStore}
        onClose={() => setCheckoutModalOpen(false)}
        onActivate={() => {
          const result = activateStoreSubscription(selectedStore.id);
          showToast(
            `${selectedStore.name} ${subText.toastActivatedSuffix}`,
            subText.toastActivatedSub,
            'emerald',
          );
          return result;
        }}
      />

      {/* ACTIVE PARTNER RECEIPT & DEMO PAUSE MODAL */}
      <SubscriptionReceiptModal
        open={receiptModalOpen}
        store={selectedStore}
        onClose={() => setReceiptModalOpen(false)}
        onPauseSubscription={() => {
          toggleStoreSubscriptionStatus(selectedStore.id, false);
          showToast(
            `${selectedStore.name} ${subText.toastPausedSuffix}`,
            subText.toastPausedSub,
            'amber',
          );
        }}
      />

      {/* + ADD NEW KIRANA STORE REGISTRATION MODAL */}
      <AddKiranaStoreModal
        open={addStoreModalOpen}
        onClose={() => setAddStoreModalOpen(false)}
        onRegister={(input) => {
          const created = registerKiranaStore(input);
          setSelectedStoreId(created.id);
          showToast(
            `${created.name} ${subText.toastRegisteredSuffix}`,
            subText.toastRegisteredSub,
            'amber',
          );
          setCheckoutModalOpen(true);
        }}
      />
    </div>
  );
}
