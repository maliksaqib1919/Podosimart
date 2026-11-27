import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DARK_STORE_FEES,
  INITIAL_INVENTORY,
  INITIAL_KHATA_CUSTOMERS,
  INITIAL_STOCKOUT_HISTORY,
  KIRANA_STORES,
  PRODUCTS,
} from '../data/seed';
import type {
  ActiveTab,
  AppSettings,
  CartItem,
  CustomerProfile,
  InventoryMap,
  KhataCustomer,
  KiranaStore,
  Order,
  OrderStepStatus,
  PaymentMethod,
  RoutedCartLine,
  ShopRoutingGroup,
  ShopSplitOrder,
  StockOutHistoryMap,
  StoreId,
} from '../types';
import { fetchServerAIStatus, type ServerAIStatus } from '../utils/aiClient';
import { playSoftNotificationBell, speakIncomingOrderHinglish } from '../utils/audio';

const STORAGE_KEYS = {
  inventory: 'padosimart_v1_inventory',
  stockOutHistory: 'padosimart_v1_stockout_history',
  orders: 'padosimart_v1_orders',
  khata: 'padosimart_v1_khata',
  cart: 'padosimart_v1_cart',
  settings: 'padosimart_v1_settings',
} as const;

const DEFAULT_SETTINGS: AppSettings = {
  aiMode: 'auto',
  speechLang: 'hi-IN',
  voiceAlertsEnabled: true,
  defaultProfileId: 'verified_ramesh',
  autoSplitRouter: true,
  soundEffectsEnabled: true,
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
}

interface StoreContextValue {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  inventory: InventoryMap;
  stockOutHistory: StockOutHistoryMap;
  cart: CartItem[];
  orders: Order[];
  khataCustomers: KhataCustomer[];
  settings: AppSettings;
  serverAIStatus: ServerAIStatus;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, subtitle?: string, tone?: 'emerald' | 'amber' | 'slate') => void;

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

  placeOrder: (profile: CustomerProfile, paymentMethod: PaymentMethod) => Order | null;
  advanceSplitStatus: (orderId: string, storeId: StoreId, nextStatus: OrderStepStatus) => void;
  submitOrderFeedback: (orderId: string, rating: number, comment: string) => void;

  markKhataPaid: (customerId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('customer');
  const [inventory, setInventory] = useState<InventoryMap>(() =>
    loadJSON<InventoryMap>(STORAGE_KEYS.inventory, INITIAL_INVENTORY),
  );
  const [stockOutHistory, setStockOutHistory] = useState<StockOutHistoryMap>(() =>
    loadJSON<StockOutHistoryMap>(STORAGE_KEYS.stockOutHistory, INITIAL_STOCKOUT_HISTORY),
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
  const toastTimerRef = useRef<number | null>(null);
  const lastAnnouncedOrderIdRef = useRef<string | null>(orders[0]?.id ?? null);

  const showToast = useCallback(
    (title: string, subtitle?: string, tone: 'emerald' | 'amber' | 'slate' = 'emerald') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), title, subtitle, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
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

  // Persist to localStorage
  useEffect(() => {
    saveJSON(STORAGE_KEYS.inventory, inventory);
  }, [inventory]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.stockOutHistory, stockOutHistory);
  }, [stockOutHistory]);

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
    saveJSON(STORAGE_KEYS.settings, settings);
  }, [settings]);

  // Cross-tab live synchronization via storage event
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      try {
        if (e.key === STORAGE_KEYS.inventory) {
          setInventory(JSON.parse(e.newValue) as InventoryMap);
        } else if (e.key === STORAGE_KEYS.stockOutHistory) {
          setStockOutHistory(JSON.parse(e.newValue) as StockOutHistoryMap);
        } else if (e.key === STORAGE_KEYS.orders) {
          const incomingOrders = JSON.parse(e.newValue) as Order[];
          setOrders(incomingOrders);
          const newest = incomingOrders[0];
          if (newest && newest.id !== lastAnnouncedOrderIdRef.current) {
            lastAnnouncedOrderIdRef.current = newest.id;
            if (settings.voiceAlertsEnabled && newest.splits[0]) {
              if (settings.soundEffectsEnabled) {
                playSoftNotificationBell();
              }
              speakIncomingOrderHinglish(newest, newest.splits[0], settings.speechLang);
            }
          }
        } else if (e.key === STORAGE_KEYS.khata) {
          setKhataCustomers(JSON.parse(e.newValue) as KhataCustomer[]);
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
  }, [settings.voiceAlertsEnabled, settings.speechLang, settings.soundEffectsEnabled]);

  const getNearestAvailableStore = useCallback(
    (productId: string): KiranaStore | null => {
      const candidateStores = settings.autoSplitRouter ? KIRANA_STORES : [KIRANA_STORES[0]];
      for (const store of candidateStores) {
        if (inventory[store.id]?.[productId]) {
          return store;
        }
      }
      return null;
    },
    [inventory, settings.autoSplitRouter],
  );

  const routedCartLines = useMemo<RoutedCartLine[]>(() => {
    const primaryStore = KIRANA_STORES[0]; // Sharma Kirana (180m)
    const lines: RoutedCartLine[] = [];

    for (const item of cart) {
      const product = PRODUCTS.find((p) => p.id === item.productId);
      if (!product || item.quantity <= 0) continue;

      const assignedStore = getNearestAvailableStore(product.id);
      const wasRerouted = Boolean(assignedStore && assignedStore.id !== primaryStore.id);
      const rerouteReason = wasRerouted && assignedStore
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
  }, [cart, getNearestAvailableStore]);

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
    return KIRANA_STORES.map((store) => groupsMap.get(store.id)).filter(
      (g): g is ShopRoutingGroup => Boolean(g),
    );
  }, [routedCartLines]);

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
      setInventory((prev) => ({
        ...prev,
        [storeId]: {
          ...prev[storeId],
          [productId]: !prev[storeId]?.[productId],
        },
      }));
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
      if (newlySoldOut.length > 0) {
        recordSellOutEvents(storeId, newlySoldOut);
      }
    },
    [recordSellOutEvents],
  );

  const placeOrder = useCallback(
    (profile: CustomerProfile, paymentMethod: PaymentMethod): Order | null => {
      if (shopRoutingGroups.length === 0) return null;
      const safePayment: PaymentMethod = profile.verified ? paymentMethod : 'COD';

      const orderNum = Math.floor(1000 + Math.random() * 9000);
      const orderId = `PM-${orderNum}`;
      const primaryStoreId = KIRANA_STORES[0].id;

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
      };

      lastAnnouncedOrderIdRef.current = newOrder.id;
      setOrders((prev) => [newOrder, ...prev]);

      // Automatically record in Smart Khata ledger if paid via Smart Khata
      if (safePayment === 'KHATA' && profile.verified) {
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

      // Play subtle notification bell & Hinglish voice alert for the merchant counter
      if (settings.voiceAlertsEnabled && splits[0]) {
        if (settings.soundEffectsEnabled) {
          playSoftNotificationBell();
        }
        speakIncomingOrderHinglish(newOrder, splits[0], settings.speechLang);
      }

      setCart([]);
      return newOrder;
    },
    [
      shopRoutingGroups,
      reroutedLines,
      settings.voiceAlertsEnabled,
      settings.speechLang,
      settings.soundEffectsEnabled,
    ],
  );

  const advanceSplitStatus = useCallback(
    (orderId: string, storeId: StoreId, nextStatus: OrderStepStatus) => {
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
    [],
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

  const resetDemoData = useCallback(() => {
    setInventory(INITIAL_INVENTORY);
    setStockOutHistory(INITIAL_STOCKOUT_HISTORY);
    setCart([]);
    setOrders([]);
    setKhataCustomers(INITIAL_KHATA_CUSTOMERS);
    setSettings(DEFAULT_SETTINGS);
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    showToast('Demo data reset', 'All 3 Kirana stores, stock & Smart Khata restored.', 'slate');
  }, [showToast]);

  const value: StoreContextValue = {
    activeTab,
    setActiveTab,
    inventory,
    stockOutHistory,
    cart,
    orders,
    khataCustomers,
    settings,
    serverAIStatus,
    toast,
    dismissToast,
    showToast,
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
    placeOrder,
    advanceSplitStatus,
    submitOrderFeedback,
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
