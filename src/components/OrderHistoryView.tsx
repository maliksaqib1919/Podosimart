import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Star,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { CUSTOMER_PROFILES, HISTORICAL_COMPLETED_ORDERS, PRODUCTS } from '../data/seed';
import { getOrderHistoryStrings } from '../i18n/translations';
import type { Order, OrderItemLine, Product } from '../types';
import { ShareOrderButton } from './ShareOrderButton';
import { SmartImage } from './SmartImage';

type HistoryFilter = 'all' | 'completed' | 'active' | 'cancelled';

type OrderLifecycleState = 'completed' | 'active' | 'cancelled';

const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries(
  PRODUCTS.map((product) => [product.id, product]),
);

function getDaysAgoTimestamp(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

/**
 * Additional personal completed breakfast order for Ramesh Verma at Gupta General Store
 * so the user's Order History displays a rich, realistic cross-store history on first visit.
 */
const EXTRA_USER_COMPLETED_ORDER: Order = {
  id: 'PM-4856',
  createdAt: getDaysAgoTimestamp(2, 8, 10),
  customerProfileId: 'verified_ramesh',
  customerName: 'Ramesh Verma',
  customerVerified: true,
  customerAddress: 'House 14-B, Sector 4, Near Old Park',
  customerDistanceMeters: 220,
  paymentMethod: 'COD',
  totalAmount: 197,
  savingsVsDarkStore: 60,
  isSplitRouted: false,
  routingSummary: [],
  verificationMethod: 'Voice PIN Verified',
  isVerifiedOrder: true,
  voicePinUsed: '47',
  splits: [
    {
      storeId: 'gupta',
      storeName: 'Gupta General Store',
      helperName: 'Sonu',
      distanceMeters: 310,
      subtotal: 197,
      status: 'delivered',
      wasReroutedFromPrimary: false,
      items: [
        {
          productId: 'amul-milk',
          name: 'Amul Taaza Milk',
          packSize: '500ml',
          quantity: 2,
          unitPrice: 28,
          lineTotal: 56,
        },
        {
          productId: 'harvest-bread',
          name: 'Harvest Gold Bread',
          packSize: '400g',
          quantity: 1,
          unitPrice: 45,
          lineTotal: 45,
        },
        {
          productId: 'farm-eggs',
          name: 'Farm Fresh Eggs',
          packSize: '6pc',
          quantity: 2,
          unitPrice: 48,
          lineTotal: 96,
        },
      ],
    },
  ],
  feedback: {
    rating: 5,
    comment: 'Sonu dropped fresh morning milk and eggs at the gate in 6 minutes.',
    submittedAt: getDaysAgoTimestamp(2, 8, 28),
  },
};

function getOrderLifecycle(order: Order): OrderLifecycleState {
  if (order.isCancelled) return 'cancelled';
  if (order.splits.length > 0 && order.splits.every((s) => s.status === 'delivered')) {
    return 'completed';
  }
  return 'active';
}

function getOrderAllItems(order: Order): OrderItemLine[] {
  const merged = new Map<string, OrderItemLine>();
  for (const split of order.splits) {
    for (const item of split.items) {
      const existing = merged.get(item.productId);
      if (existing) {
        merged.set(item.productId, {
          ...existing,
          quantity: existing.quantity + item.quantity,
          lineTotal: existing.lineTotal + item.lineTotal,
        });
      } else {
        merged.set(item.productId, { ...item });
      }
    }
  }
  return Array.from(merged.values());
}

function formatOrderTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfOrder = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfOrder.getTime()) / (24 * 60 * 60 * 1000),
  );

  const timeStr = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (diffDays === 0) return `Today · ${timeStr}`;
  if (diffDays === 1) return `Yesterday · ${timeStr}`;

  const dateStr = date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr} · ${timeStr}`;
}

export function OrderHistoryView() {
  const {
    orders,
    settings,
    cartItemCount,
    cartSubtotal,
    addToCart,
    addMultipleToCart,
    getNearestAvailableStore,
    setActiveTab,
    setTrackingOrderId,
    showToast,
  } = useStore();
  const { language } = useLanguage();
  const strings = useMemo(() => getOrderHistoryStrings(language), [language]);

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [reorderedIds, setReorderedIds] = useState<Record<string, boolean>>({});
  const [recentSingleAddKey, setRecentSingleAddKey] = useState<string | null>(null);

  const activeProfile = useMemo(
    () =>
      CUSTOMER_PROFILES.find((p) => p.id === settings.defaultProfileId) ?? CUSTOMER_PROFILES[0],
    [settings.defaultProfileId],
  );

  /**
   * Combine live session orders placed by the user with Ramesh Verma's realistic
   * historical completed deliveries so the Order History view is immediately actionable.
   */
  const allUserOrders = useMemo(() => {
    const byId = new Map<string, Order>();

    const seededPersonalOrders = [
      ...HISTORICAL_COMPLETED_ORDERS.filter((o) => o.customerName === 'Ramesh Verma'),
      EXTRA_USER_COMPLETED_ORDER,
    ];

    for (const historical of seededPersonalOrders) {
      byId.set(historical.id, historical);
    }

    // Live session orders always take precedence over seeded history
    for (const liveOrder of orders) {
      byId.set(liveOrder.id, liveOrder);
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [orders]);

  const counts = useMemo(() => {
    let completed = 0;
    let active = 0;
    let cancelled = 0;
    let totalSaved = 0;
    let totalSpent = 0;

    for (const order of allUserOrders) {
      const state = getOrderLifecycle(order);
      if (state === 'completed') {
        completed += 1;
        totalSaved += order.savingsVsDarkStore;
        totalSpent += order.totalAmount;
      } else if (state === 'active') {
        active += 1;
        totalSaved += order.savingsVsDarkStore;
        totalSpent += order.totalAmount;
      } else {
        cancelled += 1;
      }
    }

    return {
      all: allUserOrders.length,
      completed,
      active,
      cancelled,
      totalSaved,
      totalSpent,
    };
  }, [allUserOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allUserOrders.filter((order) => {
      const state = getOrderLifecycle(order);
      if (filter !== 'all' && state !== filter) return false;
      if (!q) return true;

      if (order.id.toLowerCase().includes(q)) return true;
      if (order.splits.some((s) => s.storeName.toLowerCase().includes(q))) return true;
      if (
        order.splits.some((s) =>
          s.items.some((item) => item.name.toLowerCase().includes(q)),
        )
      ) {
        return true;
      }
      return false;
    });
  }, [allUserOrders, filter, searchQuery]);

  const navigateToCart = () => {
    try {
      sessionStorage.setItem('padosi_scroll_to_cart', '1');
    } catch {
      // Ignore storage restrictions
    }
    setTrackingOrderId(null);
    setActiveTab('customer');
  };

  const navigateToCatalog = () => {
    setTrackingOrderId(null);
    setActiveTab('customer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReorder = (order: Order) => {
    const allItems = getOrderAllItems(order);
    const availablePayload: Array<{ productId: string; quantity: number }> = [];
    const unavailableNames: string[] = [];

    for (const item of allItems) {
      if (!PRODUCT_BY_ID[item.productId]) continue;
      const store = getNearestAvailableStore(item.productId);
      if (store) {
        availablePayload.push({ productId: item.productId, quantity: item.quantity });
      } else {
        unavailableNames.push(item.name);
      }
    }

    if (availablePayload.length === 0) {
      showToast(
        'Items currently out of stock nearby',
        'No subscribed Kirana store has these items in stock right now.',
        'amber',
      );
      return;
    }

    addMultipleToCart(availablePayload);
    setReorderedIds((prev) => ({ ...prev, [order.id]: true }));

    const totalUnits = availablePayload.reduce((sum, item) => sum + item.quantity, 0);
    const subtitle =
      unavailableNames.length > 0
        ? `Skipped out-of-stock: ${unavailableNames.join(', ')}. Ready in Smart Cart.`
        : `${totalUnits} ${strings.itemsCountSuffix} added to your Smart Cart · Auto-routed to nearest 500m Kirana.`;

    showToast(`Reordered #${order.id}`, subtitle, 'emerald');
  };

  const handleAddSingleItem = (orderId: string, item: OrderItemLine) => {
    const store = getNearestAvailableStore(item.productId);
    if (!store) {
      showToast(
        `${item.name} is out of stock nearby`,
        'Currently unavailable across active 500m Kirana partners.',
        'amber',
      );
      return;
    }

    addToCart(item.productId, item.quantity);
    const key = `${orderId}:${item.productId}`;
    setRecentSingleAddKey(key);
    window.setTimeout(() => {
      setRecentSingleAddKey((current) => (current === key ? null : current));
    }, 1500);

    showToast(
      `Added ${item.quantity}× ${item.name}`,
      `Routed to ${store.shortName} (${store.distanceMeters}m).`,
      'emerald',
    );
  };

  const toggleDetails = (orderId: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const filterTabs: Array<{ id: HistoryFilter; label: string; count: number }> = [
    { id: 'all', label: strings.filterAll, count: counts.all },
    { id: 'completed', label: strings.filterCompleted, count: counts.completed },
    { id: 'active', label: strings.filterActive, count: counts.active },
    { id: 'cancelled', label: strings.filterCancelled, count: counts.cancelled },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-14 space-y-6">
      {/* Page Header + Direct Smart Cart Action */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate-500">
            <span>{activeProfile.name}</span>
            <span aria-hidden="true">·</span>
            <span>{activeProfile.address}</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 text-balance">
            {strings.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            {strings.pageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {cartItemCount > 0 ? (
            <button
              type="button"
              onClick={navigateToCart}
              className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold shadow-sm flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBasket className="w-4 h-4 shrink-0" />
              <span>{strings.viewCartCta}</span>
              <span className="font-mono tabular-nums text-xs bg-white/15 px-2 py-0.5 rounded-md">
                {cartItemCount} · ₹{cartSubtotal}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={navigateToCatalog}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>{strings.browseCatalogCta}</span>
            </button>
          )}
        </div>
      </section>

      {/* Clean Hairline Summary Strip */}
      <section
        aria-label="Order summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-6 py-4 px-5 rounded-2xl bg-white border border-slate-200/80"
      >
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-slate-500">{strings.metricOrders}</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
            {counts.all}
          </div>
        </div>
        <div className="space-y-0.5 lg:border-l lg:border-slate-100 lg:pl-6">
          <div className="text-xs font-medium text-slate-500">{strings.metricCompleted}</div>
          <div className="font-mono text-xl font-bold text-[#0F766E] tabular-nums">
            {counts.completed}
          </div>
        </div>
        <div className="space-y-0.5 lg:border-l lg:border-slate-100 lg:pl-6">
          <div className="text-xs font-medium text-slate-500">{strings.metricSaved}</div>
          <div className="font-mono text-xl font-bold text-[#0F766E] tabular-nums">
            ₹{counts.totalSaved.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="space-y-0.5 lg:border-l lg:border-slate-100 lg:pl-6">
          <div className="text-xs font-medium text-slate-500">{strings.metricSpent}</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
            ₹{counts.totalSpent.toLocaleString('en-IN')}
          </div>
        </div>
      </section>

      {/* Interactive Filter Tabs + Search Toolbar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter orders by status"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full"
        >
          {filterTabs.map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  isSelected
                    ? 'bg-white text-[#0F766E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={strings.searchPlaceholder}
            aria-label={strings.searchPlaceholder}
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Order History Feed */}
      {filteredOrders.length === 0 ? (
        <section className="padosi-card rounded-2xl p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <ShoppingBasket className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display font-bold text-lg text-slate-900">
              {allUserOrders.length === 0 ? strings.emptyTitle : strings.emptyFilteredTitle}
            </h2>
            <p className="text-sm text-slate-500">
              {allUserOrders.length === 0
                ? strings.emptySubtitle
                : strings.emptyFilteredSubtitle}
            </p>
          </div>
          <div>
            {allUserOrders.length === 0 ? (
              <button
                type="button"
                onClick={navigateToCatalog}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {strings.browseCatalogCta}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                {strings.resetFiltersBtn}
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-4" aria-label="Past orders list">
          {filteredOrders.map((order) => {
            const lifecycle = getOrderLifecycle(order);
            const allItems = getOrderAllItems(order);
            const totalUnits = allItems.reduce((sum, item) => sum + item.quantity, 0);
            const isExpanded = Boolean(expandedOrderIds[order.id]);
            const wasJustReordered = Boolean(reorderedIds[order.id]);
            const storeNamesLabel = order.splits.map((s) => s.storeName).join(' & ');
            const visibleItems = isExpanded ? allItems : allItems.slice(0, 4);
            const hiddenCount = Math.max(0, allItems.length - visibleItems.length);

            const statusColorClass =
              lifecycle === 'completed'
                ? 'text-[#0F766E]'
                : lifecycle === 'active'
                  ? 'text-amber-700'
                  : 'text-rose-600';

            const StatusIcon =
              lifecycle === 'completed'
                ? CheckCircle2
                : lifecycle === 'active'
                  ? Clock
                  : XCircle;

            const statusLabel =
              lifecycle === 'completed'
                ? strings.statusDelivered
                : lifecycle === 'active'
                  ? strings.statusInProgress
                  : strings.statusCancelled;

            return (
              <article
                key={order.id}
                className="padosi-card rounded-2xl overflow-hidden transition-shadow hover:shadow-md"
              >
                {/* Card Top Row: Store, Order ID, Timestamp, Status */}
                <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 truncate">
                        {storeNamesLabel}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${statusColorClass}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{statusLabel}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        #{order.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatOrderTimestamp(order.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {totalUnits} {strings.itemsCountSuffix}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery'}
                      </span>
                      {order.isVerifiedOrder && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#0F766E] font-medium">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Voice PIN Verified</span>
                          </span>
                        </>
                      )}
                      {order.isSplitRouted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">{strings.splitNote}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Total Display (Desktop Alignment) */}
                  <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
                    <div className="font-mono text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                      ₹{order.totalAmount}
                    </div>
                    {!order.isCancelled && (
                      <div className="text-xs font-medium text-[#0F766E] tabular-nums">
                        {strings.savedPrefix} ₹{order.savingsVsDarkStore} vs dark stores
                      </div>
                    )}
                  </div>
                </div>

                {/* Ordered Items List */}
                <div className="px-5 sm:px-6 py-4">
                  <ul className="divide-y divide-slate-100">
                    {visibleItems.map((item) => {
                      const product = PRODUCT_BY_ID[item.productId];
                      const availableStore = getNearestAvailableStore(item.productId);
                      const singleAddKey = `${order.id}:${item.productId}`;
                      const justAddedSingle = recentSingleAddKey === singleAddKey;

                      return (
                        <li
                          key={item.productId}
                          className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0">
                              <SmartImage
                                src={product?.imageSrc}
                                alt={item.name}
                                productId={item.productId}
                                category={product?.category}
                                className="w-full h-full"
                                imgClassName={product?.imagePositionClass ?? ''}
                              />
                            </div>

                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {item.name}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                                <span>{item.packSize}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {item.quantity} × ₹{item.unitPrice}
                                </span>
                                {!availableStore && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-rose-600 font-medium">
                                      {strings.outOfStockTag}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
                              ₹{item.lineTotal}
                            </span>

                            {lifecycle === 'completed' && product && (
                              <button
                                type="button"
                                disabled={!availableStore}
                                onClick={() => handleAddSingleItem(order.id, item)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  justAddedSingle
                                    ? 'bg-emerald-50 text-[#0F766E] border border-emerald-200'
                                    : 'text-slate-600 hover:text-[#0F766E] hover:bg-teal-50/80 border border-slate-200'
                                }`}
                              >
                                {justAddedSingle ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Added</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {hiddenCount > 0 && !isExpanded && (
                    <button
                      type="button"
                      onClick={() => toggleDetails(order.id)}
                      className="mt-3 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                    >
                      + {hiddenCount} more item{hiddenCount > 1 ? 's' : ''}
                    </button>
                  )}

                  {/* Expanded Order Details: Store Splits, Helper & Customer Review */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600">
                      <div className="space-y-1.5">
                        <div className="font-semibold text-slate-800">Delivery &amp; Fulfillment</div>
                        {order.splits.map((split) => (
                          <div
                            key={split.storeId}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="flex items-center gap-1.5 min-w-0 truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                              <span className="truncate">
                                {split.storeName} ({split.distanceMeters}m) · Rider {split.helperName}
                              </span>
                            </span>
                            <span className="font-mono tabular-nums font-medium text-slate-800 shrink-0">
                              ₹{split.subtotal}
                            </span>
                          </div>
                        ))}
                        <div className="text-slate-500 pt-1">
                          Delivered to: {order.customerAddress} · Delivery Fee ₹0
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="font-semibold text-slate-800">
                          {order.isCancelled ? 'Cancellation Note' : 'Order Feedback'}
                        </div>
                        {order.isCancelled ? (
                          <p className="text-rose-700">
                            {order.cancelReason || 'Order was cancelled before dispatch.'}
                          </p>
                        ) : order.feedback ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 text-[#F59E0B]">
                              {Array.from({ length: 5 }).map((_, idx) => (
                                <Star
                                  key={idx}
                                  className={`w-3.5 h-3.5 ${
                                    idx < order.feedback!.rating
                                      ? 'fill-[#F59E0B] text-[#F59E0B]'
                                      : 'text-slate-200'
                                  }`}
                                />
                              ))}
                              <span className="ml-1 font-mono text-slate-700 font-semibold tabular-nums">
                                {order.feedback.rating}.0
                              </span>
                            </div>
                            {order.feedback.comment && (
                              <p className="text-slate-600 leading-relaxed">
                                “{order.feedback.comment}”
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-slate-500">
                            Zero handling or surge fees charged on this 500m neighborhood order.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Action Bar */}
                <div className="px-5 sm:px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleDetails(order.id)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>{strings.hideDetails}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>{strings.showDetails}</span>
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {lifecycle !== 'cancelled' && (
                      <ShareOrderButton order={order} size="sm" align="right" />
                    )}
                    {lifecycle === 'completed' && (
                      <>
                        {wasJustReordered ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReorder(order)}
                              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Add Again</span>
                            </button>
                            <button
                              type="button"
                              onClick={navigateToCart}
                              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              <span>{strings.addedViewCartBtn}</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReorder(order)}
                            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>{strings.reorderBtn}</span>
                          </button>
                        )}
                      </>
                    )}

                    {lifecycle === 'active' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTrackingOrderId(order.id);
                          setActiveTab('customer');
                        }}
                        className="px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-slate-950 text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>{strings.trackLiveBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
