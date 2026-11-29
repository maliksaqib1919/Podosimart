import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Package,
  Radio,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Square,
  Store,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import {
  playSoftDukandarChime,
  resumeAudioForMobileUnmute,
  speakDukandarCloudOrderAlert,
  stopAllAudio,
} from '../utils/audio';
import { buildDukandarNotification } from '../utils/dukandarNotifications';
import {
  fetchAllSupabaseOrders,
  isSupabaseConfigured,
  mapSupabaseLanguageToApp,
  mapSupabaseStatusToStep,
  subscribeToAllSupabaseOrders,
  supabaseConfigIssue,
  updateSupabaseOrderStatus,
  type SupabaseOrderRow,
  type SupabaseOrderStatus,
} from '../utils/supabaseClient';

type StatusFilter = 'ALL' | SupabaseOrderStatus;

const STATUS_BADGE_STYLES: Record<SupabaseOrderStatus, string> = {
  'Order Received': 'bg-amber-50 text-amber-900 border-amber-200',
  Packing: 'bg-sky-50 text-sky-900 border-sky-200',
  'Out for Delivery': 'bg-teal-50 text-[#0F766E] border-teal-200',
  Delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const STATUS_STAGE_RANK: Record<SupabaseOrderStatus, number> = {
  'Order Received': 0,
  Packing: 1,
  'Out for Delivery': 2,
  Delivered: 3,
};

function formatOrderTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    const now = Date.now();
    const diffMin = Math.max(0, Math.floor((now - date.getTime()) / 60000));
    const timeStr = date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (diffMin < 1) return `Just now · ${timeStr}`;
    if (diffMin < 60) return `${diffMin}m ago · ${timeStr}`;
    return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${timeStr}`;
  } catch {
    return 'Just now';
  }
}

export function DukandarPanel() {
  const {
    stores,
    settings,
    updateSettings,
    setActiveTab,
    showDukandarToast,
    showToast,
    syncOrderFromSupabase,
  } = useStore();
  const { language } = useLanguage();

  const [cloudOrders, setCloudOrders] = useState<SupabaseOrderRow[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [realtimeState, setRealtimeState] = useState<string>(
    isSupabaseConfigured ? 'CONNECTING' : 'UNCONFIGURED',
  );
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [newOrderIds, setNewOrderIds] = useState<string[]>([]);
  const [speakingOrderId, setSpeakingOrderId] = useState<string | null>(null);
  const [voiceEngineHd, setVoiceEngineHd] = useState<boolean>(false);

  const soundEnabledRef = useRef<boolean>(settings.soundEffectsEnabled);
  soundEnabledRef.current = settings.soundEffectsEnabled;
  const voiceAlertsEnabledRef = useRef<boolean>(settings.voiceAlertsEnabled);
  voiceAlertsEnabledRef.current = settings.voiceAlertsEnabled;
  const assistantVoiceRef = useRef(settings.assistantVoice);
  assistantVoiceRef.current = settings.assistantVoice;

  const stopVoiceAlertNow = useCallback(() => {
    stopAllAudio();
    setSpeakingOrderId(null);
  }, []);

  // Stop any playing Dukandar voice alert cleanly on unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, []);

  const triggerOrderVoiceAlert = useCallback(
    (order: SupabaseOrderRow) => {
      const orderLang = mapSupabaseLanguageToApp(order.language);
      setSpeakingOrderId(order.id);
      void speakDukandarCloudOrderAlert(
        {
          storeName: order.store_name,
          customerName: order.customer_name,
          items: order.items,
          totalAmount: order.total_amount,
        },
        orderLang,
        {
          voiceName: assistantVoiceRef.current === 'Zephyr' ? 'Kore' : assistantVoiceRef.current,
          onEngineStart: (engine) => {
            setVoiceEngineHd(engine === 'gemini-tts');
          },
          onComplete: () => {
            setSpeakingOrderId((curr) => (curr === order.id ? null : curr));
          },
        },
      );
    },
    [],
  );

  const handleToggleVoiceAlerts = useCallback(() => {
    const nextEnabled = !voiceAlertsEnabledRef.current;
    voiceAlertsEnabledRef.current = nextEnabled;
    updateSettings({ voiceAlertsEnabled: nextEnabled });
    if (!nextEnabled) {
      stopVoiceAlertNow();
    } else {
      resumeAudioForMobileUnmute();
    }
  }, [stopVoiceAlertNow, updateSettings]);

  const handleTestVoiceAlert = useCallback(() => {
    if (speakingOrderId === '__test__') {
      stopVoiceAlertNow();
      return;
    }
    // Unlock AudioContext + speechSynthesis synchronously inside tap so live Realtime orders speak on mobile & laptop
    resumeAudioForMobileUnmute();
    if (!voiceAlertsEnabledRef.current) {
      voiceAlertsEnabledRef.current = true;
      updateSettings({ voiceAlertsEnabled: true });
    }

    const latestOrder = cloudOrders[0];
    if (latestOrder) {
      triggerOrderVoiceAlert(latestOrder);
      return;
    }

    const primaryStoreName = stores[0]?.name ?? 'Sharma Kirana Store';
    setSpeakingOrderId('__test__');
    void speakDukandarCloudOrderAlert(
      {
        storeName: primaryStoreName,
        customerName: 'Ramesh Verma',
        items: [
          { name: 'Amul Taaza Milk', quantity: 2 },
          { name: 'Harvest Gold Bread', quantity: 1 },
        ],
        totalAmount: 145,
      },
      language,
      {
        voiceName: assistantVoiceRef.current === 'Zephyr' ? 'Kore' : assistantVoiceRef.current,
        onEngineStart: (engine) => {
          setVoiceEngineHd(engine === 'gemini-tts');
        },
        onComplete: () => {
          setSpeakingOrderId((curr) => (curr === '__test__' ? null : curr));
        },
      },
    );
  }, [
    cloudOrders,
    language,
    speakingOrderId,
    stopVoiceAlertNow,
    stores,
    triggerOrderVoiceAlert,
    updateSettings,
  ]);

  const findStoreMeta = useCallback(
    (storeName: string) =>
      stores.find(
        (s) =>
          s.name.toLowerCase() === storeName.toLowerCase() ||
          storeName.toLowerCase().includes(s.shortName.toLowerCase()),
      ) ?? stores[0],
    [stores],
  );

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef<boolean>(false);
  const updatingOrderIdRef = useRef<string | null>(null);
  updatingOrderIdRef.current = updatingKey ? updatingKey.split(':')[0] : null;

  const notifyIncomingNewOrder = useCallback(
    (incoming: SupabaseOrderRow) => {
      setNewOrderIds((prev) =>
        prev.includes(incoming.id) ? prev : [incoming.id, ...prev],
      );
      if (voiceAlertsEnabledRef.current) {
        // Speak warm humanized Dukandar Voice Alert (shop-bell ding-dong + Gemini HD human voice)
        triggerOrderVoiceAlert(incoming);
      } else if (soundEnabledRef.current) {
        playSoftDukandarChime();
      }
      const storeMeta = findStoreMeta(incoming.store_name);
      const itemCount = incoming.items.reduce((sum, i) => sum + i.quantity, 0);
      showDukandarToast({
        storeName: `${incoming.store_name} · New Order!`,
        message: `${incoming.customer_name} ordered ${itemCount || incoming.items.length} item${itemCount === 1 ? '' : 's'} (₹${incoming.total_amount}).`,
        stageTag: 'Order Received',
        storeAvatarSrc: storeMeta?.imageSrc,
        tone: 'amber',
        silent: true,
      });

      window.setTimeout(() => {
        setNewOrderIds((prev) => prev.filter((id) => id !== incoming.id));
      }, 22000);
    },
    [findStoreMeta, showDukandarToast, triggerOrderVoiceAlert],
  );

  const loadOrders = useCallback(
    async (mode: 'initial' | 'manual' | 'poll' = 'initial') => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      if (mode === 'manual') {
        setRefreshing(true);
      } else if (mode === 'initial') {
        setLoading(true);
      }
      if (mode !== 'poll') {
        setFetchError(null);
      }

      const res = await fetchAllSupabaseOrders(60);
      if (res.error) {
        if (mode !== 'poll') {
          setFetchError(res.error);
        }
      } else {
        setFetchError(null);
        const fetched = res.orders;

        if (!initialLoadDoneRef.current) {
          knownOrderIdsRef.current = new Set(fetched.map((o) => o.id));
          initialLoadDoneRef.current = true;
          setCloudOrders(fetched);
        } else {
          // Detect any brand-new cross-device orders caught by the 2.5s polling backup
          const brandNew: SupabaseOrderRow[] = [];
          for (const row of fetched) {
            if (!knownOrderIdsRef.current.has(row.id)) {
              knownOrderIdsRef.current.add(row.id);
              brandNew.push(row);
            }
          }

          setCloudOrders((prev) => {
            const activeUpdatingId = updatingOrderIdRef.current;
            if (!activeUpdatingId) return fetched;
            const localOptimistic = prev.find((o) => o.id === activeUpdatingId);
            if (!localOptimistic) return fetched;
            return fetched.map((o) => (o.id === activeUpdatingId ? localOptimistic : o));
          });

          if (brandNew.length > 0) {
            notifyIncomingNewOrder(brandNew[0]);
          }
        }
      }

      if (mode === 'initial') setLoading(false);
      if (mode === 'manual') setRefreshing(false);
    },
    [notifyIncomingNewOrder],
  );

  // Bulletproof Live Sync: Initial fetch + Supabase Realtime subscription + 2.5-second polling backup
  useEffect(() => {
    void loadOrders('initial');
    if (!isSupabaseConfigured) return;

    const unsubscribe = subscribeToAllSupabaseOrders({
      onStatusChange: (status) => {
        setRealtimeState(status);
      },
      onInsert: (incoming) => {
        const isFirstSeen = !knownOrderIdsRef.current.has(incoming.id);
        knownOrderIdsRef.current.add(incoming.id);

        setCloudOrders((prev) => {
          if (prev.some((o) => o.id === incoming.id)) return prev;
          return [incoming, ...prev];
        });

        if (isFirstSeen) {
          notifyIncomingNewOrder(incoming);
        }
      },
      onUpdate: (updated) => {
        knownOrderIdsRef.current.add(updated.id);
        setCloudOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          if (!exists) return [updated, ...prev];
          return prev.map((o) => (o.id === updated.id ? updated : o));
        });
      },
    });

    // 2.5-second polling backup guarantees cross-device orders appear even if WebSockets sleep/drop
    const pollInterval = window.setInterval(() => {
      void loadOrders('poll');
    }, 2500);

    return () => {
      window.clearInterval(pollInterval);
      unsubscribe();
    };
  }, [loadOrders, notifyIncomingNewOrder]);

  const handleStatusUpdate = useCallback(
    async (order: SupabaseOrderRow, targetStatus: SupabaseOrderStatus) => {
      const actionKey = `${order.id}:${targetStatus}`;
      if (updatingKey) return;

      const orderLang = mapSupabaseLanguageToApp(order.language);
      const storeMeta = findStoreMeta(order.store_name);
      const partnerName = storeMeta?.helperName ?? 'Raju';
      const stepStage = mapSupabaseStatusToStep(targetStatus);
      const notice = buildDukandarNotification({
        stage: stepStage,
        storeName: order.store_name,
        partnerName,
        items: order.items,
        language: orderLang,
        etaMinutes: storeMeta?.walkMinutes ?? 7,
      });

      const previousSnapshot = order;
      const optimisticRow: SupabaseOrderRow = {
        ...order,
        status: targetStatus,
        dukandar_message: notice.message,
      };

      // Optimistic UI update
      setUpdatingKey(actionKey);
      setCloudOrders((prev) =>
        prev.map((o) => (o.id === order.id ? optimisticRow : o)),
      );
      setNewOrderIds((prev) => prev.filter((id) => id !== order.id));

      const { row, error } = await updateSupabaseOrderStatus(
        order.id,
        targetStatus,
        notice.message,
      );

      setUpdatingKey(null);

      if (error || !row) {
        // Rollback optimistic update on failure
        setCloudOrders((prev) =>
          prev.map((o) => (o.id === order.id ? previousSnapshot : o)),
        );
        showToast(
          'Could not update order status',
          error || 'Please check your Supabase connection and RLS policy.',
          'amber',
        );
        return;
      }

      setCloudOrders((prev) => prev.map((o) => (o.id === row.id ? row : o)));
      syncOrderFromSupabase(row);

      showDukandarToast({
        storeName: row.store_name,
        message: row.dukandar_message,
        stageTag: row.status,
        storeAvatarSrc: storeMeta?.imageSrc,
        tone: targetStatus === 'Packing' ? 'amber' : 'emerald',
      });
    },
    [findStoreMeta, showDukandarToast, showToast, syncOrderFromSupabase, updatingKey],
  );

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: cloudOrders.length,
      'Order Received': 0,
      Packing: 0,
      'Out for Delivery': 0,
      Delivered: 0,
    };
    for (const o of cloudOrders) {
      map[o.status] = (map[o.status] ?? 0) + 1;
    }
    return map;
  }, [cloudOrders]);

  const visibleOrders = useMemo(() => {
    if (filter === 'ALL') return cloudOrders;
    return cloudOrders.filter((o) => o.status === filter);
  }, [cloudOrders, filter]);

  const filterTabs: Array<{ key: StatusFilter; label: string }> = [
    { key: 'ALL', label: 'All Orders' },
    { key: 'Order Received', label: 'Order Received' },
    { key: 'Packing', label: 'Packing' },
    { key: 'Out for Delivery', label: 'Out for Delivery' },
    { key: 'Delivered', label: 'Delivered' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-14 space-y-5">
      {/* Live Dukandar Panel Hero Header */}
      <section className="padosi-hero-surface rounded-2xl text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 border border-white/20 text-[11px] font-bold text-amber-200">
                <Store className="w-3.5 h-3.5" />
                Dukandar Mode
              </span>
              {isSupabaseConfigured ? (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-400/20 border border-emerald-300/40 text-[11px] font-bold text-emerald-100"
                  title={
                    realtimeState === 'SUBSCRIBED'
                      ? 'Supabase Realtime + 2.5s auto-sync active'
                      : '2.5s cloud auto-sync active (connecting Realtime)'
                  }
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live Sync ON
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-[11px] font-bold text-amber-100">
                  <Radio className="w-3 h-3" />
                  Sync Key Needed
                </span>
              )}
              {voiceEngineHd && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-400/20 border border-emerald-300/40 text-[10px] font-bold text-emerald-100">
                  <Sparkles className="w-3 h-3 text-emerald-200" />
                  HD Voice
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              Live Kirana Dukandar Panel
            </h1>
            <p className="text-xs sm:text-sm text-teal-100/90 max-w-2xl">
              Real-time orders from every customer device appear here instantly with automatic spoken Dukandar Voice Alerts. Tap a status button to update the customer&apos;s live tracking map &amp; send a warm neighborhood message.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleVoiceAlerts}
              className={`h-10 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                settings.voiceAlertsEnabled
                  ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-300/50 text-emerald-50'
                  : 'bg-white/10 hover:bg-white/20 border-white/20 text-teal-100'
              }`}
            >
              {settings.voiceAlertsEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-200" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-teal-200" />
              )}
              <span>{settings.voiceAlertsEnabled ? 'Voice Alert ON' : 'Voice Muted'}</span>
            </button>
            <button
              type="button"
              onClick={handleTestVoiceAlert}
              className="h-10 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {speakingOrderId === '__test__' ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <BellRing className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{speakingOrderId === '__test__' ? 'Stop Alert' : 'Test Voice Alert'}</span>
            </button>
            <button
              type="button"
              disabled={refreshing || !isSupabaseConfigured}
              onClick={() => void loadOrders('manual')}
              className="h-10 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('merchant')}
              className="h-10 px-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Stock &amp; Khata</span>
            </button>
          </div>
        </div>
      </section>

      {/* Setup guidance if Supabase key env var has not been configured yet */}
      {!isSupabaseConfigured && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex items-start gap-3 text-amber-950">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <div className="font-bold">Supabase key required to connect Live Cloud Orders</div>
            <p className="text-amber-900/90 leading-relaxed">
              {supabaseConfigIssue ? `${supabaseConfigIssue}. ` : ''}
              Set <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">VITE_SUPABASE_URL</code> and{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</code> (your <code className="font-mono text-[11px]">sb_publishable_...</code> or anon key) in your environment settings to enable cross-device sync on the <code className="font-mono text-[11px]">orders</code> table.
            </p>
          </div>
        </div>
      )}

      {fetchError && isSupabaseConfigured && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Could not load Supabase orders</div>
              <p className="mt-0.5 text-rose-800">{fetchError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadOrders('manual')}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Status Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterTabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] tabular-nums ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Orders List */}
      {loading ? (
        <div className="padosi-card rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
          <p className="text-xs font-medium">Loading live orders from Supabase...</p>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="padosi-card rounded-2xl p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center mx-auto">
            <BellRing className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-base text-slate-900">
            {filter === 'ALL' ? 'Waiting for live customer orders...' : `No "${filter}" orders yet`}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Place an order from Customer View or another phone using Voice PIN — it will pop up here immediately with a soft chime.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => {
            const storeMeta = findStoreMeta(order.store_name);
            const currentRank = STATUS_STAGE_RANK[order.status];
            const isFresh = newOrderIds.includes(order.id);
            const isPackingLoading = updatingKey === `${order.id}:Packing`;
            const isDispatchLoading = updatingKey === `${order.id}:Out for Delivery`;
            const isDeliveredLoading = updatingKey === `${order.id}:Delivered`;

            return (
              <article
                key={order.id}
                className={`padosi-card rounded-2xl p-4 sm:p-5 space-y-4 transition-all ${
                  isFresh
                    ? 'ring-2 ring-[#F59E0B] border-amber-300 bg-amber-50/30'
                    : ''
                }`}
              >
                {/* Top Row: Store + Customer + Timestamp + Status Badge */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {storeMeta?.imageSrc ? (
                      <img
                        src={storeMeta.imageSrc}
                        alt={order.store_name}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                        <Store className="w-5 h-5 text-[#0F766E]" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                          {order.store_name}
                        </h3>
                        {isFresh && (
                          <span className="px-2 py-0.5 rounded-md bg-[#F59E0B] text-slate-950 text-[10px] font-extrabold uppercase tracking-wide animate-pulse">
                            New Order
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <User className="w-3.5 h-3.5 text-[#0F766E]" />
                          {order.customer_name}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="w-3 h-3" />
                          {formatOrderTimestamp(order.created_at)}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          <Globe className="w-2.5 h-2.5" />
                          {order.language}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (speakingOrderId === order.id) {
                          stopVoiceAlertNow();
                        } else {
                          resumeAudioForMobileUnmute();
                          triggerOrderVoiceAlert(order);
                        }
                      }}
                      title={
                        speakingOrderId === order.id
                          ? 'Stop voice announcement'
                          : 'Read this order aloud'
                      }
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        speakingOrderId === order.id
                          ? 'bg-amber-500 border-amber-500 text-slate-950 animate-pulse'
                          : 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-[#0F766E]'
                      }`}
                    >
                      {speakingOrderId === order.id ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>{speakingOrderId === order.id ? 'Stop' : 'Speak'}</span>
                    </button>
                    <div className="text-right">
                      <div className="font-mono font-extrabold text-base text-[#0F766E] tabular-nums">
                        ₹{order.total_amount}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        #{order.id.slice(0, 8)}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${STATUS_BADGE_STYLES[order.status]}`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Ordered Items List */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Ordered Items ({order.items.reduce((acc, i) => acc + i.quantity, 0)})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}-${item.productId || idx}`}
                        className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200/70 px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-slate-800 font-medium truncate">
                          <span className="font-mono font-bold text-[#0F766E] mr-1">
                            {item.quantity}×
                          </span>
                          {item.name}
                          {item.packSize ? (
                            <span className="text-slate-400 ml-1">({item.packSize})</span>
                          ) : null}
                        </span>
                        <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                          ₹{item.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Current Humanized Dukandar Message */}
                {order.dukandar_message && (
                  <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 px-3.5 py-2.5 text-xs text-slate-800 leading-relaxed">
                    <span className="font-bold text-[#0F766E] mr-1.5">Customer Message:</span>
                    “{order.dukandar_message}”
                  </div>
                )}

                {/* 3 Clean One-Tap Shopkeeper Status Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || order.status === 'Packing'}
                    onClick={() => void handleStatusUpdate(order, 'Packing')}
                    className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                      currentRank >= 1
                        ? order.status === 'Packing'
                          ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                          : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'
                        : 'bg-amber-500 hover:bg-amber-600 border-amber-500 text-slate-950 shadow-xs'
                    }`}
                  >
                    {isPackingLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : currentRank >= 1 ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Package className="w-3.5 h-3.5" />
                    )}
                    <span>Pack Kar Diya (Packing)</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || order.status === 'Out for Delivery'}
                    onClick={() => void handleStatusUpdate(order, 'Out for Delivery')}
                    className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                      currentRank >= 2
                        ? order.status === 'Out for Delivery'
                          ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                          : 'bg-teal-50 border-teal-200 text-[#0F766E] hover:bg-teal-100'
                        : 'bg-[#0F766E] hover:bg-[#115E59] border-[#0F766E] text-white shadow-xs'
                    }`}
                  >
                    {isDispatchLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : currentRank >= 2 ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Bike className="w-3.5 h-3.5" />
                    )}
                    <span>Bhej Diya (Out for Delivery)</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || order.status === 'Delivered'}
                    onClick={() => void handleStatusUpdate(order, 'Delivered')}
                    className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                      order.status === 'Delivered'
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                        : 'bg-emerald-50 hover:bg-emerald-600 hover:text-white border-emerald-300 text-emerald-900'
                    }`}
                  >
                    {isDeliveredLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Delivered</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
