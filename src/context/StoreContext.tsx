import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DARK_STORE_FEES,
  INITIAL_INVENTORY,
  INITIAL_KHATA_CUSTOMERS,
  INITIAL_STOCK_QUANTITIES,
  INITIAL_STOCKOUT_HISTORY,
  KIRANA_STORES,
  PARTNER_SUBSCRIPTION_PLAN,
  PRODUCTS,
  STORE_IMAGE_POOL,
} from '../data/seed';
import type {
  ActiveTab,
  AppSettings,
  CartItem,
  CustomerProfile,
  CustomerProfileId,
  CustomerTrustMap,
  CustomerTrustRecord,
  InventoryMap,
  KhataCustomer,
  KiranaStore,
  Order,
  OrderStepStatus,
  OrderVerificationMethod,
  PaymentMethod,
  ReviewResponseMap,
  RoutedCartLine,
  ShopRoutingGroup,
  ShopSplitOrder,
  StockOutHistoryMap,
  StockQuantityMap,
  StoreId,
} from '../types';
import { fetchServerAIStatus, type ServerAIStatus } from '../utils/aiClient';
import {
  playMerchantOrderPing,
  playSoftDukandarChime,
  speakIncomingOrderHinglish,
} from '../utils/audio';
import { buildOrderDukandarNotification } from '../utils/dukandarNotifications';
import {
  clearActiveSupabaseOrderId,
  createSupabaseOrder,
  fetchSupabaseOrderById,
  getActiveSupabaseOrderId,
  isSupabaseConfigured,
  mapLanguageToSupabaseLabel,
  mapSupabaseStatusToStep,
  supabaseConfigIssue,
  supabaseRowToLocalOrder,
  type SupabaseOrderRow,
} from '../utils/supabaseClient';
import { useLanguage } from './LanguageContext';

const STORAGE_KEYS = {
  stores: 'padosimart_v1_stores',
  inventory: 'padosimart_v1_inventory',
  stockQuantities: 'padosimart_v1_stock_quantities',
  stockOutHistory: 'padosimart_v1_stockout_history',
  orders: 'padosimart_v1_orders',
  khata: 'padosimart_v1_khata',
  cart: 'padosimart_v1_cart',
  settings: 'padosimart_v1_settings',
  trust: 'padosimart_v1_trust',
  reviewResponses: 'padosimart_v1_review_responses',
  trackingOrderId: 'padosimart_v1_tracking_order_id',
} as const;

function hydrateStores(raw: KiranaStore[] | null | undefined): KiranaStore[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return KIRANA_STORES;
  }
  const normalized = raw
    .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
    .map((s) => {
      const seedMatch = KIRANA_STORES.find((k) => k.id === s.id);
      const isSubscribed =
        typeof s.isSubscribed === 'boolean'
          ? s.isSubscribed
          : seedMatch?.isSubscribed ?? false;
      return {
        ...(seedMatch ?? {}),
        ...s,
        isSubscribed,
        subscriptionPlan: s.subscriptionPlan || PARTNER_SUBSCRIPTION_PLAN,
        subscriptionStatus:
          s.subscriptionStatus === 'ACTIVE' || s.subscriptionStatus === 'PENDING_PAYMENT'
            ? s.subscriptionStatus
            : isSubscribed
              ? 'ACTIVE'
              : 'PENDING_PAYMENT',
      } as KiranaStore;
    });
  if (normalized.length === 0) return KIRANA_STORES;
  return normalized.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

const INITIAL_CUSTOMER_TRUST: CustomerTrustMap = {
  verified_ramesh: { score: 96, cancellations: 0 },
  guest_unverified: { score: 75, cancellations: 0 },
};

const DEFAULT_SETTINGS: AppSettings = {
  aiMode: 'auto',
  speechLang: 'hi-IN',
  voiceAlertsEnabled: true,
  defaultProfileId: 'verified_ramesh',
  autoSplitRouter: true,
  soundEffectsEnabled: true,
  assistantVoice: 'Puck',
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'emerald' | 'amber' | 'slate';
  kind?: 'standard' | 'dukandar';
  storeName?: string;
  storeAvatarSrc?: string;
  stageTag?: string;
}

export interface OrderPingAlert {
  orderId: string;
  storeIds: StoreId[];
  storeNames: string[];
  customerName: string;
  totalAmount: number;
  itemCount: number;
  timestamp: number;
  isTestPing?: boolean;
}

interface StoreContextValue {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  focusedOrderId: string | null;
  setFocusedOrderId: (orderId: string | null) => void;
  trackingOrderId: string | null;
  setTrackingOrderId: (orderId: string | null) => void;
  stores: KiranaStore[];
  subscribedStores: KiranaStore[];
  activateStoreSubscription: (
    storeId: StoreId,
  ) => { receiptId: string; subscribedAt: string; validUntil: string };
  toggleStoreSubscriptionStatus: (storeId: StoreId, isSubscribed: boolean) => void;
  registerKiranaStore: (input: {
    name: string;
    ownerName: string;
    distanceMeters: number;
    category: string;
  }) => KiranaStore;
  inventory: InventoryMap;
  stockQuantities: StockQuantityMap;
  stockOutHistory: StockOutHistoryMap;
  reviewResponses: ReviewResponseMap;
  cart: CartItem[];
  orders: Order[];
  khataCustomers: KhataCustomer[];
  customerTrust: CustomerTrustMap;
  getProfileTrust: (profileId: CustomerProfileId) => CustomerTrustRecord;
  isProfileHighCancelRisk: (profileId: CustomerProfileId) => boolean;
  settings: AppSettings;
  serverAIStatus: ServerAIStatus;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, subtitle?: string, tone?: 'emerald' | 'amber' | 'slate') => void;
  showDukandarToast: (params: {
    storeName: string;
    message: string;
    stageTag?: string;
    storeAvatarSrc?: string;
    tone?: 'emerald' | 'amber' | 'slate';
    silent?: boolean;
  }) => void;
  latestOrderPing: OrderPingAlert | null;
  unacknowledgedOrderIds: string[];
  acknowledgeOrderPing: (orderId?: string) => void;
  triggerTestOrderPing: (storeId: StoreId) => void;

  // Routing & Cart selectors
  getNearestAvailableStore: (productId: string) => KiranaStore | null;
  routedCartLines: RoutedCartLine[];
  shopRoutingGroups: ShopRoutingGroup[];
  reroutedLines: RoutedCartLine[];
  unavailableLines: RoutedCartLine[];
  cartItemCount: number;
  cartSubtotal: number;

  // Actions
  addToCart: (productId: string, quantity?: number) => void;
  addMultipleToCart: (items: Array<{ productId: string; quantity: number }>) => void;
  updateCartQty: (productId: string, delta: number) => void;
  clearCart: () => void;

  toggleProductStock: (storeId: StoreId, productId: string) => void;
  setProductsStock: (storeId: StoreId, updates: Array<{ productId: string; inStock: boolean }>) => void;
  adjustProductQuantity: (storeId: StoreId, productId: string, delta: number) => void;

  placeOrder: (
    profile: CustomerProfile,
    paymentMethod: PaymentMethod,
    options?: {
      suppressVoiceAlert?: boolean;
      verificationMethod?: OrderVerificationMethod;
      isVerifiedOrder?: boolean;
      voicePinUsed?: string;
    },
  ) => Order | null;
  undoOrder: (orderId: string) => boolean;
  cancelOrderWithPenalty: (
    orderId: string,
    reason: string,
  ) => { newScore: number; cancellations: number; highRisk: boolean } | null;
  advanceSplitStatus: (orderId: string, storeId: StoreId, nextStatus: OrderStepStatus) => void;
  syncOrderFromSupabase: (row: SupabaseOrderRow) => Order;
  submitOrderFeedback: (orderId: string, rating: number, comment: string) => void;
  respondToReview: (orderId: string, status: 'thanked' | 'resolved') => void;

  markKhataPaid: (customerId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  const [activeTabState, setActiveTabState] = useState<ActiveTab>('customer');
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [trackingOrderIdState, setTrackingOrderIdState] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.trackingOrderId);
      return saved && saved.trim() ? saved.trim() : null;
    } catch {
      return null;
    }
  });

  const setTrackingOrderId = useCallback((orderId: string | null) => {
    setTrackingOrderIdState(orderId);
    try {
      if (orderId) {
        localStorage.setItem(STORAGE_KEYS.trackingOrderId, orderId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.trackingOrderId);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);
  const trackingOrderId = trackingOrderIdState;

  const setActiveTab = useCallback((tab: ActiveTab) => {
    setActiveTabState(tab);
    if (tab !== 'customer') {
      setTrackingOrderId(null);
    }
  }, [setTrackingOrderId]);
  const activeTab = activeTabState;
  const [stores, setStores] = useState<KiranaStore[]>(() =>
    hydrateStores(loadJSON<KiranaStore[] | null>(STORAGE_KEYS.stores, null)),
  );
  const [inventory, setInventory] = useState<InventoryMap>(() =>
    loadJSON<InventoryMap>(STORAGE_KEYS.inventory, INITIAL_INVENTORY),
  );
  const [stockQuantities, setStockQuantities] = useState<StockQuantityMap>(() =>
    loadJSON<StockQuantityMap>(STORAGE_KEYS.stockQuantities, INITIAL_STOCK_QUANTITIES),
  );
  const [stockOutHistory, setStockOutHistory] = useState<StockOutHistoryMap>(() =>
    loadJSON<StockOutHistoryMap>(STORAGE_KEYS.stockOutHistory, INITIAL_STOCKOUT_HISTORY),
  );
  const [reviewResponses, setReviewResponses] = useState<ReviewResponseMap>(() =>
    loadJSON<ReviewResponseMap>(STORAGE_KEYS.reviewResponses, {}),
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    loadJSON<CartItem[]>(STORAGE_KEYS.cart, []),
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    loadJSON<Order[]>(STORAGE_KEYS.orders, []),
  );
  const [khataCustomers, setKhataCustomers] = useState<KhataCustomer[]>(() =>
    loadJSON<KhataCustomer[]>(STORAGE_KEYS.khata, INITIAL_KHATA_CUSTOMERS),
  );
  const [customerTrust, setCustomerTrust] = useState<CustomerTrustMap>(() => ({
    ...INITIAL_CUSTOMER_TRUST,
    ...loadJSON<Partial<CustomerTrustMap>>(STORAGE_KEYS.trust, INITIAL_CUSTOMER_TRUST),
  }));
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJSON<Partial<AppSettings>>(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  }));
  const [serverAIStatus, setServerAIStatus] = useState<ServerAIStatus>({
    configured: false,
    model: 'gemini-4-hydrogen',
    checked: false,
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [latestOrderPing, setLatestOrderPing] = useState<OrderPingAlert | null>(null);
  const [unacknowledgedOrderIds, setUnacknowledgedOrderIds] = useState<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const lastAnnouncedOrderIdRef = useRef<string | null>(orders[0]?.id ?? null);

  const fireOrderPing = useCallback((ping: OrderPingAlert) => {
    if (pingTimerRef.current) {
      window.clearTimeout(pingTimerRef.current);
    }
    setLatestOrderPing(ping);
    if (!ping.isTestPing) {
      setUnacknowledgedOrderIds((prev) =>
        prev.includes(ping.orderId) ? prev : [ping.orderId, ...prev],
      );
    }
    pingTimerRef.current = window.setTimeout(() => {
      setLatestOrderPing((curr) => (curr?.timestamp === ping.timestamp ? null : curr));
    }, 15000);
  }, []);

  const acknowledgeOrderPing = useCallback((orderId?: string) => {
    if (orderId) {
      setUnacknowledgedOrderIds((prev) => prev.filter((id) => id !== orderId));
      setLatestOrderPing((curr) => (curr?.orderId === orderId ? null : curr));
    } else {
      setUnacknowledgedOrderIds([]);
      setLatestOrderPing(null);
    }
  }, []);

  const showToast = useCallback(
    (title: string, subtitle?: string, tone: 'emerald' | 'amber' | 'slate' = 'emerald') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), title, subtitle, tone, kind: 'standard' });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
  );

  const showDukandarToast = useCallback(
    (params: {
      storeName: string;
      message: string;
      stageTag?: string;
      storeAvatarSrc?: string;
      tone?: 'emerald' | 'amber' | 'slate';
      silent?: boolean;
    }) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (!params.silent && settings.soundEffectsEnabled) {
        playSoftDukandarChime();
      }
      setToast({
        id: Date.now(),
        title: params.storeName,
        subtitle: params.message,
        tone: params.tone ?? 'emerald',
        kind: 'dukandar',
        storeName: params.storeName,
        storeAvatarSrc: params.storeAvatarSrc,
        stageTag: params.stageTag,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 5600);
    },
    [settings.soundEffectsEnabled],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  useEffect(() => {
    fetchServerAIStatus().then(setServerAIStatus);
  }, []);

  const syncOrderFromSupabase = useCallback(
    (row: SupabaseOrderRow): Order => {
      const nextStep = mapSupabaseStatusToStep(row.status);
      let resolvedOrder: Order = supabaseRowToLocalOrder(row, stores);

      setOrders((prev) => {
        const matchIdx = prev.findIndex((o) => o.supabaseOrderId === row.id);
        let nextList: Order[];
        if (matchIdx >= 0) {
          const existing = prev[matchIdx];
          const updated: Order = {
            ...existing,
            supabaseOrderId: row.id,
            dukandarMessage: row.dukandar_message || existing.dukandarMessage,
            splits: existing.splits.map((s) => ({ ...s, status: nextStep })),
          };
          resolvedOrder = updated;
          nextList = [...prev];
          nextList[matchIdx] = updated;
        } else {
          nextList = [resolvedOrder, ...prev];
        }
        saveJSON(STORAGE_KEYS.orders, nextList);
        return nextList;
      });

      return resolvedOrder;
    },
    [stores],
  );

  // Hydrate active order from Supabase on page refresh using saved localStorage order_id
  useEffect(() => {
    const activeSupabaseId = getActiveSupabaseOrderId();
    if (!activeSupabaseId || !isSupabaseConfigured) return;

    let cancelled = false;
    void fetchSupabaseOrderById(activeSupabaseId).then((row) => {
      if (cancelled || !row) return;
      const hydrated = syncOrderFromSupabase(row);
      setFocusedOrderId((curr) => curr ?? hydrated.id);
      if (trackingOrderIdState) {
        setTrackingOrderId(hydrated.id);
      }
    });

    return () => {
      cancelled = true;
    };
    // Run once on initial boot to rehydrate active cloud order
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist to localStorage
  useEffect(() => {
    saveJSON(STORAGE_KEYS.stores, stores);
  }, [stores]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.inventory, inventory);
  }, [inventory]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.stockQuantities, stockQuantities);
  }, [stockQuantities]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.stockOutHistory, stockOutHistory);
  }, [stockOutHistory]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.reviewResponses, reviewResponses);
  }, [reviewResponses]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.cart, cart);
  }, [cart]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.orders, orders);
  }, [orders]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.khata, khataCustomers);
  }, [khataCustomers]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.trust, customerTrust);
  }, [customerTrust]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.settings, settings);
  }, [settings]);

  // Cross-tab live synchronization via storage event
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      try {
        if (e.key === STORAGE_KEYS.stores) {
          setStores(hydrateStores(JSON.parse(e.newValue) as KiranaStore[]));
        } else if (e.key === STORAGE_KEYS.inventory) {
          setInventory(JSON.parse(e.newValue) as InventoryMap);
        } else if (e.key === STORAGE_KEYS.stockOutHistory) {
          setStockOutHistory(JSON.parse(e.newValue) as StockOutHistoryMap);
        } else if (e.key === STORAGE_KEYS.orders) {
          const incomingOrders = JSON.parse(e.newValue) as Order[];
          setOrders(incomingOrders);
          const newest = incomingOrders[0];
          if (newest && newest.id !== lastAnnouncedOrderIdRef.current) {
            lastAnnouncedOrderIdRef.current = newest.id;
            const totalQty = newest.splits.reduce(
              (acc, s) => acc + s.items.reduce((iSum, i) => iSum + i.quantity, 0),
              0,
            );
            fireOrderPing({
              orderId: newest.id,
              storeIds: newest.splits.map((s) => s.storeId),
              storeNames: newest.splits.map((s) => s.storeName),
              customerName: newest.customerName,
              totalAmount: newest.totalAmount,
              itemCount: totalQty,
              timestamp: Date.now(),
            });
            if (settings.voiceAlertsEnabled && newest.splits[0]) {
              speakIncomingOrderHinglish(
                newest,
                newest.splits[0],
                settings.speechLang,
                'Kore',
              );
            } else if (settings.soundEffectsEnabled) {
              playMerchantOrderPing();
            }
          }
        } else if (e.key === STORAGE_KEYS.khata) {
          setKhataCustomers(JSON.parse(e.newValue) as KhataCustomer[]);
        } else if (e.key === STORAGE_KEYS.trust) {
          setCustomerTrust({
            ...INITIAL_CUSTOMER_TRUST,
            ...(JSON.parse(e.newValue) as Partial<CustomerTrustMap>),
          });
        } else if (e.key === STORAGE_KEYS.cart) {
          setCart(JSON.parse(e.newValue) as CartItem[]);
        } else if (e.key === STORAGE_KEYS.settings) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...(JSON.parse(e.newValue) as Partial<AppSettings>),
          });
        }
      } catch {
        // Ignore malformed external storage events
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [
    fireOrderPing,
    settings.voiceAlertsEnabled,
    settings.speechLang,
    settings.soundEffectsEnabled,
    settings.assistantVoice,
  ]);

  // Strict Customer App visibility filter: ONLY active subscribed Kirana stores
  const subscribedStores = useMemo<KiranaStore[]>(
    () =>
      stores
        .filter((s) => s.isSubscribed && s.subscriptionStatus === 'ACTIVE')
        .sort((a, b) => a.distanceMeters - b.distanceMeters),
    [stores],
  );

  const getNearestAvailableStore = useCallback(
    (productId: string): KiranaStore | null => {
      if (subscribedStores.length === 0) return null;
      const candidateStores = settings.autoSplitRouter
        ? subscribedStores
        : [subscribedStores[0]];
      for (const store of candidateStores) {
        if (inventory[store.id]?.[productId]) {
          return store;
        }
      }
      return null;
    },
    [subscribedStores, inventory, settings.autoSplitRouter],
  );

  const routedCartLines = useMemo<RoutedCartLine[]>(() => {
    const primaryStore = subscribedStores[0] ?? null;
    const lines: RoutedCartLine[] = [];

    for (const item of cart) {
      const product = PRODUCTS.find((p) => p.id === item.productId);
      if (!product || item.quantity <= 0) continue;

      const assignedStore = getNearestAvailableStore(product.id);
      const wasRerouted = Boolean(
        assignedStore && primaryStore && assignedStore.id !== primaryStore.id,
      );
      const rerouteReason =
        wasRerouted && assignedStore && primaryStore
          ? `${product.name} out of stock at ${primaryStore.shortName} → Auto-routed to ${assignedStore.name} (${assignedStore.distanceMeters}m away)`
          : undefined;

      lines.push({
        product,
        quantity: item.quantity,
        lineTotal: product.price * item.quantity,
        assignedStore,
        wasRerouted,
        rerouteReason,
      });
    }

    return lines;
  }, [cart, subscribedStores, getNearestAvailableStore]);

  const shopRoutingGroups = useMemo<ShopRoutingGroup[]>(() => {
    const groupsMap = new Map<StoreId, ShopRoutingGroup>();
    for (const line of routedCartLines) {
      if (!line.assignedStore) continue;
      const existing = groupsMap.get(line.assignedStore.id);
      if (existing) {
        existing.lines.push(line);
        existing.subtotal += line.lineTotal;
      } else {
        groupsMap.set(line.assignedStore.id, {
          store: line.assignedStore,
          lines: [line],
          subtotal: line.lineTotal,
        });
      }
    }
    return subscribedStores
      .map((store) => groupsMap.get(store.id))
      .filter((g): g is ShopRoutingGroup => Boolean(g));
  }, [routedCartLines, subscribedStores]);

  const reroutedLines = useMemo(
    () => routedCartLines.filter((l) => l.wasRerouted),
    [routedCartLines],
  );

  const unavailableLines = useMemo(
    () => routedCartLines.filter((l) => !l.assignedStore),
    [routedCartLines],
  );

  const cartItemCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  const cartSubtotal = useMemo(
    () =>
      routedCartLines.reduce(
        (acc, line) => (line.assignedStore ? acc + line.lineTotal : acc),
        0,
      ),
    [routedCartLines],
  );

  const addToCart = useCallback((productId: string, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId
            ? { ...i, quantity: Math.min(20, i.quantity + quantity) }
            : i,
        );
      }
      return [...prev, { productId, quantity: Math.min(20, quantity) }];
    });
  }, []);

  const addMultipleToCart = useCallback(
    (items: Array<{ productId: string; quantity: number }>) => {
      if (items.length === 0) return;
      setCart((prev) => {
        const next = [...prev];
        for (const incoming of items) {
          const idx = next.findIndex((i) => i.productId === incoming.productId);
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              quantity: Math.min(20, next[idx].quantity + incoming.quantity),
            };
          } else {
            next.push({
              productId: incoming.productId,
              quantity: Math.min(20, Math.max(1, incoming.quantity)),
            });
          }
        }
        return next;
      });
    },
    [],
  );

  const updateCartQty = useCallback((productId: string, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (!existing) {
        return delta > 0 ? [...prev, { productId, quantity: delta }] : prev;
      }
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      return prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(20, nextQty) } : i,
      );
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const recordSellOutEvents = useCallback(
    (storeId: StoreId, productIds: string[]) => {
      if (productIds.length === 0) return;
      const nowIso = new Date().toISOString();
      setStockOutHistory((prev) => {
        const nextStore = { ...(prev[storeId] ?? {}) };
        for (const productId of productIds) {
          const existing = nextStore[productId];
          nextStore[productId] = existing
            ? {
                sellOutCountLast7d: existing.sellOutCountLast7d + 1,
                avgHoursToSellOut: Math.max(4, Math.min(24, existing.avgHoursToSellOut - 1)),
                lastSoldOutAt: nowIso,
              }
            : {
                sellOutCountLast7d: 2,
                avgHoursToSellOut: 16,
                lastSoldOutAt: nowIso,
              };
        }
        return { ...prev, [storeId]: nextStore };
      });
    },
    [],
  );

  const toggleProductStock = useCallback(
    (storeId: StoreId, productId: string) => {
      const wasInStock = Boolean(inventory[storeId]?.[productId]);
      const nextInStock = !wasInStock;
      setInventory((prev) => ({
        ...prev,
        [storeId]: {
          ...prev[storeId],
          [productId]: nextInStock,
        },
      }));
      setStockQuantities((prev) => {
        const currentQty = prev[storeId]?.[productId] ?? (wasInStock ? 12 : 0);
        return {
          ...prev,
          [storeId]: {
            ...(prev[storeId] ?? {}),
            [productId]: nextInStock ? Math.max(12, currentQty) : 0,
          },
        };
      });
      if (wasInStock) {
        recordSellOutEvents(storeId, [productId]);
      }
    },
    [inventory, recordSellOutEvents],
  );

  const setProductsStock = useCallback(
    (storeId: StoreId, updates: Array<{ productId: string; inStock: boolean }>) => {
      if (updates.length === 0) return;
      const newlySoldOut: string[] = [];
      setInventory((prev) => {
        const nextStore = { ...prev[storeId] };
        for (const u of updates) {
          if (nextStore[u.productId] && !u.inStock) {
            newlySoldOut.push(u.productId);
          }
          nextStore[u.productId] = u.inStock;
        }
        return {
          ...prev,
          [storeId]: nextStore,
        };
      });
      setStockQuantities((prev) => {
        const nextStoreQty = { ...(prev[storeId] ?? {}) };
        for (const u of updates) {
          const curr = nextStoreQty[u.productId] ?? 0;
          nextStoreQty[u.productId] = u.inStock ? Math.max(12, curr) : 0;
        }
        return {
          ...prev,
          [storeId]: nextStoreQty,
        };
      });
      if (newlySoldOut.length > 0) {
        recordSellOutEvents(storeId, newlySoldOut);
      }
    },
    [recordSellOutEvents],
  );

  const adjustProductQuantity = useCallback(
    (storeId: StoreId, productId: string, delta: number) => {
      const currentQty =
        stockQuantities[storeId]?.[productId] ??
        (inventory[storeId]?.[productId] ? 12 : 0);
      const nextQty = Math.max(0, Math.min(99, currentQty + delta));
      const wasInStock = Boolean(inventory[storeId]?.[productId]);
      const nextInStock = nextQty > 0;

      setStockQuantities((prev) => ({
        ...prev,
        [storeId]: {
          ...(prev[storeId] ?? {}),
          [productId]: nextQty,
        },
      }));
      if (wasInStock !== nextInStock) {
        setInventory((prev) => ({
          ...prev,
          [storeId]: {
            ...prev[storeId],
            [productId]: nextInStock,
          },
        }));
        if (wasInStock && !nextInStock) {
          recordSellOutEvents(storeId, [productId]);
        }
      }
    },
    [inventory, stockQuantities, recordSellOutEvents],
  );

  const getProfileTrust = useCallback(
    (profileId: CustomerProfileId): CustomerTrustRecord => {
      return customerTrust[profileId] ?? INITIAL_CUSTOMER_TRUST[profileId];
    },
    [customerTrust],
  );

  const isProfileHighCancelRisk = useCallback(
    (profileId: CustomerProfileId): boolean => {
      const record = customerTrust[profileId] ?? INITIAL_CUSTOMER_TRUST[profileId];
      return record.score < 70 || record.cancellations >= 2;
    },
    [customerTrust],
  );

  const placeOrder = useCallback(
    (
      profile: CustomerProfile,
      paymentMethod: PaymentMethod,
      options?: {
        suppressVoiceAlert?: boolean;
        verificationMethod?: OrderVerificationMethod;
        isVerifiedOrder?: boolean;
        voicePinUsed?: string;
      },
    ): Order | null => {
      if (shopRoutingGroups.length === 0) return null;
      const highCancelRisk = isProfileHighCancelRisk(profile.id);
      const safePayment: PaymentMethod =
        profile.verified && !highCancelRisk ? paymentMethod : 'COD';

      const orderNum = Math.floor(1000 + Math.random() * 9000);
      const orderId = `PM-${orderNum}`;
      const primaryStoreId = subscribedStores[0]?.id ?? shopRoutingGroups[0].store.id;

      const splits: ShopSplitOrder[] = shopRoutingGroups.map((group) => ({
        storeId: group.store.id,
        storeName: group.store.name,
        helperName: group.store.helperName,
        distanceMeters: group.store.distanceMeters,
        items: group.lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          packSize: l.product.packSize,
          quantity: l.quantity,
          unitPrice: l.product.price,
          lineTotal: l.lineTotal,
        })),
        subtotal: group.subtotal,
        status: 'placed',
        wasReroutedFromPrimary: group.store.id !== primaryStoreId,
      }));

      const totalAmount = splits.reduce((sum, s) => sum + s.subtotal, 0);
      const routingSummary = reroutedLines
        .map((l) => l.rerouteReason)
        .filter((r): r is string => Boolean(r));

      const newOrder: Order = {
        id: orderId,
        createdAt: new Date().toISOString(),
        customerProfileId: profile.id,
        customerName: profile.name,
        customerVerified: profile.verified,
        customerAddress: profile.address,
        customerDistanceMeters: profile.distanceMeters,
        paymentMethod: safePayment,
        totalAmount,
        savingsVsDarkStore: DARK_STORE_FEES.totalExtra,
        splits,
        isSplitRouted: splits.length > 1 || splits.some((s) => s.wasReroutedFromPrimary),
        routingSummary,
        verificationMethod: options?.verificationMethod ?? 'Standard Checkout',
        isVerifiedOrder: Boolean(options?.isVerifiedOrder),
        voicePinUsed: options?.voicePinUsed,
        orderLanguage: language,
      };

      const initialNotice = buildOrderDukandarNotification(newOrder, 'placed', language);
      newOrder.dukandarMessage = initialNotice.message;

      lastAnnouncedOrderIdRef.current = newOrder.id;
      setOrders((prev) => {
        const next = [newOrder, ...prev];
        saveJSON(STORAGE_KEYS.orders, next);
        return next;
      });

      // Persist real order row into Supabase cloud database (`orders` table) & save active order_id in localStorage
      clearActiveSupabaseOrderId();
      if (isSupabaseConfigured) {
        const cloudItems = splits.flatMap((s) =>
          s.items.map((item) => ({
            productId: item.productId,
            name: item.name,
            packSize: item.packSize,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
          })),
        );
        const combinedStoreName = splits.map((s) => s.storeName).join(' + ');

        void createSupabaseOrder({
          customer_name: newOrder.customerName,
          store_name: combinedStoreName,
          items: cloudItems,
          total_amount: newOrder.totalAmount,
          language: mapLanguageToSupabaseLabel(language),
          dukandar_message: initialNotice.message,
        }).then(({ row: inserted, error }) => {
          if (error || !inserted) {
            console.error('[PadosiMart] Supabase cloud order sync error:', error);
            showToast(
              'Cloud Sync Warning',
              error || 'Order saved locally, but Supabase sync failed.',
              'amber',
            );
            return;
          }
          setOrders((prev) => {
            const next = prev.map((o) =>
              o.id === newOrder.id
                ? {
                    ...o,
                    supabaseOrderId: inserted.id,
                    dukandarMessage: inserted.dukandar_message || o.dukandarMessage,
                  }
                : o,
            );
            saveJSON(STORAGE_KEYS.orders, next);
            return next;
          });
        });
      } else if (supabaseConfigIssue) {
        const issueMessage = supabaseConfigIssue;
        console.error('[PadosiMart Supabase] Config issue:', issueMessage);
        window.setTimeout(() => {
          showToast('Supabase Sync Not Active', issueMessage, 'amber');
        }, 1200);
      }

      // Broadcast immediate in-window event so Merchant Dashboard / listeners react without delay
      try {
        window.dispatchEvent(new CustomEvent('padosimart:new-order', { detail: newOrder }));
      } catch {
        // Ignore CustomEvent issues in constrained environments
      }

      // Automatically record in Smart Khata ledger if paid via Smart Khata
      if (safePayment === 'KHATA' && profile.verified && !highCancelRisk) {
        const itemLabels = splits
          .flatMap((s) => s.items.map((i) => `${i.quantity}× ${i.name}`))
          .slice(0, 3)
          .join(', ');

        setKhataCustomers((prev) => {
          const existingIdx = prev.findIndex(
            (c) => c.name.toLowerCase() === profile.name.toLowerCase(),
          );
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = {
              ...copy[existingIdx],
              balance: copy[existingIdx].balance + totalAmount,
              lastOrderNote: `${itemLabels} (${orderId})`,
              updatedAt: 'Just now',
            };
            return copy;
          }
          return [
            {
              id: `khata-${Date.now()}`,
              name: profile.name,
              address: profile.address,
              distanceMeters: profile.distanceMeters,
              phone: profile.phone,
              balance: totalAmount,
              lastOrderNote: `${itemLabels} (${orderId})`,
              updatedAt: 'Just now',
              storeId: splits[0].storeId,
            },
            ...prev,
          ];
        });
      }

      // Trigger real-time Merchant Dashboard sound chime + visual ping + natural human voice alert
      const totalQty = splits.reduce(
        (acc, s) => acc + s.items.reduce((iSum, i) => iSum + i.quantity, 0),
        0,
      );
      fireOrderPing({
        orderId: newOrder.id,
        storeIds: splits.map((s) => s.storeId),
        storeNames: splits.map((s) => s.storeName),
        customerName: newOrder.customerName,
        totalAmount: newOrder.totalAmount,
        itemCount: totalQty,
        timestamp: Date.now(),
      });
      if (settings.voiceAlertsEnabled && !options?.suppressVoiceAlert && splits[0]) {
        speakIncomingOrderHinglish(
          newOrder,
          splits[0],
          settings.speechLang,
          'Kore',
        );
      } else if (settings.soundEffectsEnabled) {
        playMerchantOrderPing();
      }

      setCart([]);
      saveJSON(STORAGE_KEYS.cart, []);
      return newOrder;
    },
    [
      shopRoutingGroups,
      subscribedStores,
      reroutedLines,
      isProfileHighCancelRisk,
      fireOrderPing,
      settings.voiceAlertsEnabled,
      settings.speechLang,
      settings.soundEffectsEnabled,
      settings.assistantVoice,
      language,
      showToast,
    ],
  );

  const reverseOrderKhataIfNeeded = useCallback((target: Order) => {
    if (target.paymentMethod !== 'KHATA') return;
    setKhataCustomers((prev) =>
      prev.map((c) =>
        c.name.toLowerCase() === target.customerName.toLowerCase()
          ? {
              ...c,
              balance: Math.max(0, c.balance - target.totalAmount),
              lastOrderNote: `Cancelled #${target.id}`,
              updatedAt: 'Just now',
            }
          : c,
      ),
    );
  }, []);

  /**
   * 15-Second Free Emergency Undo: allowed ONLY within 15s of order placement
   * and BEFORE the Merchant accepts/packs the order. Zero Trust Score penalty.
   */
  const undoOrder = useCallback(
    (orderId: string): boolean => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.isCancelled) return false;
      const elapsedSec = (Date.now() - new Date(target.createdAt).getTime()) / 1000;
      const allStillPlaced = target.splits.every((s) => s.status === 'placed');
      if (elapsedSec > 16 || !allStillPlaced) return false;

      acknowledgeOrderPing(orderId);
      reverseOrderKhataIfNeeded(target);

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                isCancelled: true,
                cancelledWithinUndoWindow: true,
                cancelReason: '15-Second Emergency Undo',
                cancelledAt: new Date().toISOString(),
              }
            : order,
        ),
      );
      return true;
    },
    [orders, acknowledgeOrderPing, reverseOrderKhataIfNeeded],
  );

  /**
   * Post-Lock Cancellation with Anti-Fake-Order Protection:
   * Deducts 15 points from AI Neighbor Trust Score & increments cancellation count.
   * Automatically flags High Cancel Risk (< 70 or >= 2 cancels) disabling Smart Khata & Voice-Only Checkout.
   */
  const cancelOrderWithPenalty = useCallback(
    (
      orderId: string,
      reason: string,
    ): { newScore: number; cancellations: number; highRisk: boolean } | null => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.isCancelled) return null;

      const cleanReason = reason.trim() || 'Customer requested cancellation';
      const currentRecord =
        customerTrust[target.customerProfileId] ??
        INITIAL_CUSTOMER_TRUST[target.customerProfileId];
      const newScore = Math.max(0, currentRecord.score - 15);
      const cancellations = currentRecord.cancellations + 1;
      const highRisk = newScore < 70 || cancellations >= 2;
      const nowIso = new Date().toISOString();

      acknowledgeOrderPing(orderId);
      reverseOrderKhataIfNeeded(target);

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                isCancelled: true,
                cancelledWithinUndoWindow: false,
                cancelReason: cleanReason,
                cancelledAt: nowIso,
              }
            : order,
        ),
      );

      setCustomerTrust((prev) => ({
        ...prev,
        [target.customerProfileId]: {
          score: newScore,
          cancellations,
          lastCancelReason: cleanReason,
          lastCancelledAt: nowIso,
        },
      }));

      return { newScore, cancellations, highRisk };
    },
    [orders, customerTrust, acknowledgeOrderPing, reverseOrderKhataIfNeeded],
  );

  const advanceSplitStatus = useCallback(
    (orderId: string, storeId: StoreId, nextStatus: OrderStepStatus) => {
      if (nextStatus !== 'placed') {
        acknowledgeOrderPing(orderId);
      }
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            splits: order.splits.map((s) =>
              s.storeId === storeId ? { ...s, status: nextStatus } : s,
            ),
          };
        }),
      );
    },
    [acknowledgeOrderPing],
  );

  const submitOrderFeedback = useCallback(
    (orderId: string, rating: number, comment: string) => {
      const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));
      const trimmedComment = comment.trim();
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                feedback: {
                  rating: clampedRating,
                  comment: trimmedComment,
                  submittedAt: new Date().toISOString(),
                },
              }
            : order,
        ),
      );
    },
    [],
  );

  const respondToReview = useCallback(
    (orderId: string, status: 'thanked' | 'resolved') => {
      setReviewResponses((prev) => ({
        ...prev,
        [orderId]: {
          status,
          respondedAt: new Date().toISOString(),
        },
      }));
    },
    [],
  );

  const markKhataPaid = useCallback((customerId: string) => {
    setKhataCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, balance: 0, updatedAt: 'Settled just now' }
          : c,
      ),
    );
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const activateStoreSubscription = useCallback((storeId: StoreId) => {
    const now = new Date();
    const valid = new Date(now.getTime() + 30 * 86400000);
    const receiptId = `PM-SUB-${Math.floor(1000 + Math.random() * 9000)}`;
    const subscribedAt = now.toISOString();
    const validUntil = valid.toISOString();

    setStores((prev) => {
      const next = prev.map((store) =>
        store.id === storeId
          ? {
              ...store,
              isSubscribed: true,
              subscriptionPlan: PARTNER_SUBSCRIPTION_PLAN,
              subscriptionStatus: 'ACTIVE' as const,
              subscribedAt,
              validUntil,
              receiptId,
            }
          : store,
      );
      saveJSON(STORAGE_KEYS.stores, next);
      return next;
    });

    return { receiptId, subscribedAt, validUntil };
  }, []);

  const toggleStoreSubscriptionStatus = useCallback(
    (storeId: StoreId, isSubscribed: boolean) => {
      setStores((prev) => {
        const next = prev.map((store) =>
          store.id === storeId
            ? {
                ...store,
                isSubscribed,
                subscriptionStatus: isSubscribed
                  ? ('ACTIVE' as const)
                  : ('PENDING_PAYMENT' as const),
              }
            : store,
        );
        saveJSON(STORAGE_KEYS.stores, next);
        return next;
      });
    },
    [],
  );

  const registerKiranaStore = useCallback(
    (input: {
      name: string;
      ownerName: string;
      distanceMeters: number;
      category: string;
    }): KiranaStore => {
      const cleanName = input.name.trim() || 'New Neighborhood Kirana';
      const cleanOwner = input.ownerName.trim() || 'Store Owner';
      const clampedDistance = Math.min(500, Math.max(50, Math.round(input.distanceMeters || 250)));
      const cleanCategory = input.category.trim() || 'Full Kirana & Daily Needs';

      const slug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 20);
      const id = `${slug || 'kirana'}-${Date.now().toString(36).slice(-4)}`;
      const words = cleanName.split(/\s+/).filter(Boolean);
      const shortName = words.slice(0, 2).join(' ') || cleanName;
      const walkMinutes = Math.max(2, Math.round(clampedDistance / 45));

      // Place smoothly inside the 500m neighborhood ring at a distinct angle
      const angle = ((stores.length * 137.5) % 360) * (Math.PI / 180);
      const north = Math.round(Math.cos(angle) * clampedDistance);
      const east = Math.round(Math.sin(angle) * clampedDistance);
      const imageSrc = STORE_IMAGE_POOL[stores.length % STORE_IMAGE_POOL.length];

      const newStore: KiranaStore = {
        id,
        name: cleanName,
        shortName,
        distanceMeters: clampedDistance,
        walkMinutes,
        helperName: `${cleanOwner.split(/\s+/)[0] || 'Shop'} Helper`,
        ownerName: cleanOwner,
        address: `Sector 4 Neighborhood · ${clampedDistance}m from Hub`,
        offsetMeters: { north, east },
        imageSrc,
        rating: 4.8,
        reviewCount: 12,
        tagline: `${cleanCategory} · New PadosiMart Partner`,
        category: cleanCategory,
        isSubscribed: false,
        subscriptionPlan: PARTNER_SUBSCRIPTION_PLAN,
        subscriptionStatus: 'PENDING_PAYMENT',
      };

      // Initialize full default stock so once the ₹499 plan is paid, it immediately fulfills orders
      const defaultStoreInventory: Record<string, boolean> = {};
      const defaultStoreQty: Record<string, number> = {};
      for (const product of PRODUCTS) {
        defaultStoreInventory[product.id] = true;
        defaultStoreQty[product.id] = 14;
      }

      setStores((prev) => {
        const next = [...prev, newStore].sort((a, b) => a.distanceMeters - b.distanceMeters);
        saveJSON(STORAGE_KEYS.stores, next);
        return next;
      });
      setInventory((prev) => {
        const next = { ...prev, [id]: defaultStoreInventory };
        saveJSON(STORAGE_KEYS.inventory, next);
        return next;
      });
      setStockQuantities((prev) => {
        const next = { ...prev, [id]: defaultStoreQty };
        saveJSON(STORAGE_KEYS.stockQuantities, next);
        return next;
      });
      setStockOutHistory((prev) => ({
        ...prev,
        [id]: {},
      }));

      return newStore;
    },
    [stores.length],
  );

  const triggerTestOrderPing = useCallback(
    (storeId: StoreId) => {
      const store = stores.find((s) => s.id === storeId) ?? stores[0] ?? KIRANA_STORES[0];
      if (settings.soundEffectsEnabled) {
        playMerchantOrderPing();
      }
      fireOrderPing({
        orderId: `PING-${Math.floor(100 + Math.random() * 900)}`,
        storeIds: [store.id],
        storeNames: [store.name],
        customerName: 'Ramesh Verma',
        totalAmount: 185,
        itemCount: 3,
        timestamp: Date.now(),
        isTestPing: true,
      });
    },
    [stores, fireOrderPing, settings.soundEffectsEnabled],
  );

  const resetDemoData = useCallback(() => {
    setStores(KIRANA_STORES);
    setInventory(INITIAL_INVENTORY);
    setStockQuantities(INITIAL_STOCK_QUANTITIES);
    setStockOutHistory(INITIAL_STOCKOUT_HISTORY);
    setReviewResponses({});
    setCart([]);
    setOrders([]);
    setKhataCustomers(INITIAL_KHATA_CUSTOMERS);
    setCustomerTrust(INITIAL_CUSTOMER_TRUST);
    setSettings(DEFAULT_SETTINGS);
    setLatestOrderPing(null);
    setUnacknowledgedOrderIds([]);
    setTrackingOrderId(null);
    clearActiveSupabaseOrderId();
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    showToast(
      'Demo data reset',
      'Kirana stores, ₹499 partner subscriptions, stock, Trust Scores & Smart Khata restored.',
      'slate',
    );
  }, [setTrackingOrderId, showToast]);

  const value: StoreContextValue = {
    activeTab,
    setActiveTab,
    focusedOrderId,
    setFocusedOrderId,
    trackingOrderId,
    setTrackingOrderId,
    stores,
    subscribedStores,
    activateStoreSubscription,
    toggleStoreSubscriptionStatus,
    registerKiranaStore,
    inventory,
    stockQuantities,
    stockOutHistory,
    reviewResponses,
    cart,
    orders,
    khataCustomers,
    customerTrust,
    getProfileTrust,
    isProfileHighCancelRisk,
    settings,
    serverAIStatus,
    toast,
    dismissToast,
    showToast,
    showDukandarToast,
    latestOrderPing,
    unacknowledgedOrderIds,
    acknowledgeOrderPing,
    triggerTestOrderPing,
    getNearestAvailableStore,
    routedCartLines,
    shopRoutingGroups,
    reroutedLines,
    unavailableLines,
    cartItemCount,
    cartSubtotal,
    addToCart,
    addMultipleToCart,
    updateCartQty,
    clearCart,
    toggleProductStock,
    setProductsStock,
    adjustProductQuantity,
    placeOrder,
    undoOrder,
    cancelOrderWithPenalty,
    advanceSplitStatus,
    syncOrderFromSupabase,
    submitOrderFeedback,
    respondToReview,
    markKhataPaid,
    updateSettings,
    resetDemoData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
