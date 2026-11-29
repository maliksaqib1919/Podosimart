import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Bike,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { DEFAULT_NEIGHBORHOOD_CENTER, offsetLatLng } from '../data/seed';
import type { Order, OrderStepStatus } from '../types';
import { sendDeliveryPartnerChatWithAI } from '../utils/aiClient';
import { buildDukandarNotification } from '../utils/dukandarNotifications';
import {
  fetchSupabaseOrderById,
  getActiveSupabaseOrderId,
  isSupabaseConfigured,
  mapSupabaseStatusToStep,
  subscribeToSupabaseOrderById,
  type SupabaseOrderRow,
} from '../utils/supabaseClient';
import { ShareOrderButton } from './ShareOrderButton';

interface LiveOrderTrackingScreenProps {
  orderId: string;
  onBack: () => void;
}

interface DeliveryChatMessage {
  id: string;
  sender: 'customer' | 'partner';
  text: string;
  timeLabel: string;
}

type LatLngTuple = [number, number];

const TRACKING_STAGES: Array<{
  key: OrderStepStatus;
  label: string;
  shortLabel: string;
  subtitle: string;
}> = [
  {
    key: 'placed',
    label: 'Order Confirmed',
    shortLabel: 'Confirmed',
    subtitle: 'Sent to neighborhood Kirana',
  },
  {
    key: 'accepted',
    label: 'Packed at Kirana',
    shortLabel: 'Packed',
    subtitle: 'Fresh items checked & bagged',
  },
  {
    key: 'walking',
    label: 'Out for Delivery',
    shortLabel: 'On the way',
    subtitle: 'Rider heading to your doorstep',
  },
  {
    key: 'delivered',
    label: 'Arrived at Doorstep',
    shortLabel: 'Arrived',
    subtitle: 'Handed over with ₹0 fee',
  },
];

const QUICK_CHAT_CHIPS = ['Leave at gate', "Don't ring bell", 'Where are you?'];

const TOTAL_SIMULATION_MS = 46000; // ~46s smooth live journey across all 4 stages

function haversineMeters(a: LatLngTuple, b: LatLngTuple): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/**
 * Realistic multi-segment neighborhood street fallback polyline when public OSRM times out.
 */
function buildFallbackStreetRoute(start: LatLngTuple, end: LatLngTuple): LatLngTuple[] {
  const dLat = end[0] - start[0];
  const dLng = end[1] - start[1];
  const corner1: LatLngTuple = [start[0] + dLat * 0.42, start[1] + dLng * 0.08];
  const corner2: LatLngTuple = [start[0] + dLat * 0.54, start[1] + dLng * 0.62];
  const corner3: LatLngTuple = [start[0] + dLat * 0.88, start[1] + dLng * 0.78];
  return [start, corner1, corner2, corner3, end];
}

function interpolateAlongPath(
  path: LatLngTuple[],
  fraction: number,
): { position: LatLngTuple; completedTrail: LatLngTuple[]; remainingTrail: LatLngTuple[]; totalMeters: number } {
  if (path.length === 0) {
    const fallback: LatLngTuple = [DEFAULT_NEIGHBORHOOD_CENTER.lat, DEFAULT_NEIGHBORHOOD_CENTER.lng];
    return { position: fallback, completedTrail: [fallback], remainingTrail: [fallback], totalMeters: 300 };
  }
  if (path.length === 1) {
    return { position: path[0], completedTrail: [path[0]], remainingTrail: [path[0]], totalMeters: 0 };
  }

  const segLengths: number[] = [];
  let totalMeters = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const len = haversineMeters(path[i], path[i + 1]);
    segLengths.push(len);
    totalMeters += len;
  }

  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped <= 0 || totalMeters <= 0) {
    return {
      position: path[0],
      completedTrail: [path[0]],
      remainingTrail: path,
      totalMeters,
    };
  }
  if (clamped >= 1) {
    return {
      position: path[path.length - 1],
      completedTrail: path,
      remainingTrail: [path[path.length - 1]],
      totalMeters,
    };
  }

  const targetDist = totalMeters * clamped;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i += 1) {
    const segLen = segLengths[i];
    if (acc + segLen >= targetDist && segLen > 0) {
      const localT = (targetDist - acc) / segLen;
      const lat = path[i][0] + (path[i + 1][0] - path[i][0]) * localT;
      const lng = path[i][1] + (path[i + 1][1] - path[i][1]) * localT;
      const pos: LatLngTuple = [lat, lng];
      return {
        position: pos,
        completedTrail: [...path.slice(0, i + 1), pos],
        remainingTrail: [pos, ...path.slice(i + 1)],
        totalMeters,
      };
    }
    acc += segLen;
  }

  const last = path[path.length - 1];
  return { position: last, completedTrail: path, remainingTrail: [last], totalMeters };
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function createStorePinIcon(label: string): L.DivIcon {
  const safeLabel = label.replace(/[<>&"]/g, '');
  return L.divIcon({
    className: 'padosi-leaflet-pin',
    iconSize: [140, 44],
    iconAnchor: [20, 42],
    html: `
      <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
        <div style="width:36px;height:36px;border-radius:12px;background:#0F766E;border:2.5px solid #FFFFFF;box-shadow:0 6px 14px rgba(15,118,110,0.35);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/>
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
            <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>
            <path d="M2 7h20"/>
          </svg>
        </div>
        <div style="background:#FFFFFF;color:#0F172A;border:1px solid rgba(15,118,110,0.22);border-radius:8px;padding:3px 8px;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(15,23,42,0.12);">
          ${safeLabel}
        </div>
      </div>
    `,
  });
}

function createCustomerPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'padosi-leaflet-pin',
    iconSize: [128, 44],
    iconAnchor: [20, 42],
    html: `
      <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
        <div style="width:36px;height:36px;border-radius:12px;background:#0F172A;border:2.5px solid #F59E0B;box-shadow:0 6px 14px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
        </div>
        <div style="background:#0F172A;color:#FFFFFF;border-radius:8px;padding:3px 8px;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(15,23,42,0.2);">
          Your Doorstep
        </div>
      </div>
    `,
  });
}

function createRiderPinIcon(partnerName: string): L.DivIcon {
  const safeName = partnerName.replace(/[<>&"]/g, '');
  return L.divIcon({
    className: 'padosi-leaflet-rider',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:2px;border-radius:999px;background:rgba(245,158,11,0.28);"></div>
        <div title="${safeName}" style="position:relative;width:36px;height:36px;border-radius:999px;background:#F59E0B;border:2.5px solid #0F766E;box-shadow:0 6px 16px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="18.5" cy="17.5" r="3.5"/>
            <circle cx="5.5" cy="17.5" r="3.5"/>
            <circle cx="15" cy="5" r="1"/>
            <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
          </svg>
        </div>
      </div>
    `,
  });
}

export function LiveOrderTrackingScreen({ orderId, onBack }: LiveOrderTrackingScreenProps) {
  const {
    orders,
    stores,
    settings,
    advanceSplitStatus,
    syncOrderFromSupabase,
    submitOrderFeedback,
    setActiveTab,
    showToast,
    showDukandarToast,
  } = useStore();
  const { language } = useLanguage();

  const order: Order | null = useMemo(
    () => orders.find((o) => o.id === orderId) ?? orders[0] ?? null,
    [orders, orderId],
  );

  const primarySplit = order?.splits[0] ?? null;
  const primaryStore = useMemo(
    () =>
      stores.find((s) => s.id === primarySplit?.storeId) ??
      stores[0] ??
      null,
    [stores, primarySplit?.storeId],
  );

  const partnerName = primarySplit?.helperName ?? primaryStore?.helperName ?? 'Raju';
  const storeName = primarySplit?.storeName ?? primaryStore?.name ?? 'Sharma Kirana Store';
  const allOrderItems = useMemo(
    () => order?.splits.flatMap((s) => s.items) ?? [],
    [order],
  );
  const itemsSummary = useMemo(
    () =>
      allOrderItems
        .map((i) => `${i.quantity}x ${i.name}`)
        .join(', ') || 'your groceries',
    [allOrderItems],
  );

  // Geographic anchors (100% free OpenStreetMap coordinates)
  const customerLatLng: LatLngTuple = useMemo(
    () => [DEFAULT_NEIGHBORHOOD_CENTER.lat, DEFAULT_NEIGHBORHOOD_CENTER.lng],
    [],
  );
  const storeLatLng: LatLngTuple = useMemo(() => {
    const offsets = primaryStore?.offsetMeters ?? { north: 185, east: 165 };
    const pos = offsetLatLng(DEFAULT_NEIGHBORHOOD_CENTER, offsets.north, offsets.east);
    return [pos.lat, pos.lng];
  }, [primaryStore?.offsetMeters]);

  const initialAlreadyDelivered = useMemo(
    () => Boolean(order && order.splits.every((s) => s.status === 'delivered')),
    // Only check on order change so live sync doesn't reset mid-run
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order?.id],
  );

  // Route & live animation state
  const [routeCoords, setRouteCoords] = useState<LatLngTuple[]>(() =>
    buildFallbackStreetRoute(storeLatLng, customerLatLng),
  );
  const [routeSource, setRouteSource] = useState<'loading' | 'osrm' | 'fallback'>('loading');
  const [routeTotalMeters, setRouteTotalMeters] = useState<number>(
    primarySplit?.distanceMeters ?? 340,
  );
  const [progress, setProgress] = useState<number>(initialAlreadyDelivered ? 1 : 0);
  const [simRunKey, setSimRunKey] = useState<number>(0);

  // Collapsible Delivery Partner Chat state (expanded by default on desktop, cleanly toggleable anywhere)
  const [chatOpen, setChatOpen] = useState<boolean>(true);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [chatInput, setChatInput] = useState<string>('');
  const [isPartnerTyping, setIsPartnerTyping] = useState<boolean>(false);
  const [messages, setMessages] = useState<DeliveryChatMessage[]>([]);

  // Post-delivery rating state
  const [draftRating, setDraftRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [draftComment, setDraftComment] = useState<string>('');

  const activeSupabaseOrderId = useMemo(() => {
    if (!isSupabaseConfigured) return null;
    return order?.supabaseOrderId ?? getActiveSupabaseOrderId();
  }, [order?.supabaseOrderId]);
  const isCloudSynced = Boolean(activeSupabaseOrderId && isSupabaseConfigured);

  const [cloudStep, setCloudStep] = useState<OrderStepStatus | null>(() =>
    order?.splits[0]?.status ?? null,
  );
  const [cloudRealtimeConnected, setCloudRealtimeConnected] = useState<boolean>(false);
  const lastCloudToastSigRef = useRef<string>('');

  // Leaflet instance refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const completedLineRef = useRef<L.Polyline | null>(null);
  const remainingLineRef = useRef<L.Polyline | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatOpenRef = useRef<boolean>(chatOpen);
  chatOpenRef.current = chatOpen;
  const lastSyncedStageRef = useRef<OrderStepStatus | null>(null);

  // Scroll to top when opening the tracking screen
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [orderId]);

  // Seed warm humanized initial greeting from the kirana dukandar / delivery partner whenever order changes
  useEffect(() => {
    if (!order) return;
    const receivedNotice = buildDukandarNotification({
      stage: 'placed',
      storeName,
      partnerName,
      items: allOrderItems,
      language,
    });
    const initialMsg = order.dukandarMessage || receivedNotice.chatMessage;
    setMessages([
      {
        id: `welcome-${order.id}`,
        sender: 'partner',
        text: initialMsg,
        timeLabel: formatTimeNow(),
      },
    ]);
    setUnreadCount(0);
    lastSyncedStageRef.current = initialAlreadyDelivered ? 'delivered' : null;
  }, [order?.id, partnerName, storeName, allOrderItems, language, initialAlreadyDelivered]);

  // Bulletproof Real-Time Supabase Sync for active order_id (initial load + Realtime UPDATE + 2.5s polling backup)
  useEffect(() => {
    if (!activeSupabaseOrderId || !isSupabaseConfigured) return;

    let active = true;
    let initialLoaded = false;
    let isDeliveredCloud = false;

    const applyCloudRow = (row: SupabaseOrderRow, isLiveUpdate: boolean) => {
      if (!active) return;
      const mappedStep = mapSupabaseStatusToStep(row.status);
      if (mappedStep === 'delivered') {
        isDeliveredCloud = true;
      }

      const cleanMessage = (row.dukandar_message || '').trim();
      const noticeFallback = buildDukandarNotification({
        stage: mappedStep,
        storeName: row.store_name || storeName,
        partnerName,
        items: allOrderItems,
        language,
        etaMinutes: primaryStore?.walkMinutes ?? 7,
      });
      const finalMsg = cleanMessage || noticeFallback.message;
      const sig = `${row.id}:${row.status}:${finalMsg}`;

      // Skip redundant state churn if 2.5s poll returned the exact same state we already applied
      if (isLiveUpdate && lastCloudToastSigRef.current === sig) {
        return;
      }

      setCloudStep(mappedStep);
      lastSyncedStageRef.current = mappedStep;
      syncOrderFromSupabase(row);

      if (isLiveUpdate && lastCloudToastSigRef.current !== sig) {
        lastCloudToastSigRef.current = sig;

        // Sleek floating Dukandar toast notification + soft chime
        showDukandarToast({
          storeName: row.store_name || storeName,
          message: finalMsg,
          stageTag: row.status,
          storeAvatarSrc: primaryStore?.imageSrc,
          tone: mappedStep === 'accepted' ? 'amber' : 'emerald',
        });

        // Push the new humanized dukandar_message cleanly inside Delivery Chat (idempotent)
        const chatMsgId = `sb-update-${row.id}-${row.status}`;
        setMessages((prev) => {
          if (prev.some((m) => m.id === chatMsgId || m.text === finalMsg)) return prev;
          return [
            ...prev,
            {
              id: chatMsgId,
              sender: 'partner',
              text: finalMsg,
              timeLabel: formatTimeNow(),
            },
          ];
        });
        if (!chatOpenRef.current) {
          setUnreadCount((c) => c + 1);
        }
      } else if (!isLiveUpdate) {
        lastCloudToastSigRef.current = sig;
        if (cleanMessage) {
          // On page refresh, ensure the latest cloud dukandar_message is visible inside Delivery Chat
          const chatMsgId = `sb-init-${row.id}-${row.status}`;
          setMessages((prev) => {
            if (prev.some((m) => m.id === chatMsgId || m.text === cleanMessage)) return prev;
            return [
              ...prev,
              {
                id: chatMsgId,
                sender: 'partner',
                text: cleanMessage,
                timeLabel: formatTimeNow(),
              },
            ];
          });
        }
      }
    };

    void fetchSupabaseOrderById(activeSupabaseOrderId).then((row) => {
      initialLoaded = true;
      if (row) applyCloudRow(row, false);
    });

    const unsubscribe = subscribeToSupabaseOrderById(
      activeSupabaseOrderId,
      (updatedRow) => {
        initialLoaded = true;
        applyCloudRow(updatedRow, true);
      },
      (status) => {
        if (active) {
          setCloudRealtimeConnected(status === 'SUBSCRIBED');
        }
      },
    );

    // 2.5-second polling backup guarantees phone updates immediately even if WebSockets sleep/drop
    const pollInterval = window.setInterval(() => {
      if (!active || isDeliveredCloud) return;
      void fetchSupabaseOrderById(activeSupabaseOrderId).then((row) => {
        if (!active || !row) return;
        const treatAsLive = initialLoaded;
        initialLoaded = true;
        applyCloudRow(row, treatAsLive);
      });
    }, 2500);

    return () => {
      active = false;
      window.clearInterval(pollInterval);
      setCloudRealtimeConnected(false);
      unsubscribe();
    };
  }, [
    activeSupabaseOrderId,
    allOrderItems,
    language,
    partnerName,
    primaryStore?.imageSrc,
    primaryStore?.walkMinutes,
    showDukandarToast,
    storeName,
    syncOrderFromSupabase,
  ]);

  // Auto-scroll chat feed
  useEffect(() => {
    if (chatOpen) {
      setUnreadCount(0);
      chatScrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isPartnerTyping, chatOpen]);

  // 1. Fetch real road route from free public OSRM API (with 4s timeout + fallback polyline)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);

    setRouteSource('loading');
    const fallbackPath = buildFallbackStreetRoute(storeLatLng, customerLatLng);

    const fetchOsrmRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${storeLatLng[1]},${storeLatLng[0]};${customerLatLng[1]},${customerLatLng[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('OSRM non-200');
        const data = (await res.json()) as {
          routes?: Array<{
            distance?: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };
        const coords = data.routes?.[0]?.geometry?.coordinates;
        if (!active) return;

        if (Array.isArray(coords) && coords.length >= 2) {
          const latLngs: LatLngTuple[] = coords.map(([lng, lat]) => [lat, lng]);
          // Ensure exact pin attachment at both ends
          latLngs[0] = storeLatLng;
          latLngs[latLngs.length - 1] = customerLatLng;
          setRouteCoords(latLngs);
          const dist = Math.round(data.routes?.[0]?.distance ?? 0);
          setRouteTotalMeters(dist > 40 ? dist : primarySplit?.distanceMeters ?? 340);
          setRouteSource('osrm');
          return;
        }
        throw new Error('Empty OSRM route');
      } catch {
        if (!active) return;
        setRouteCoords(fallbackPath);
        const approxMeters = Math.max(
          150,
          Math.round(haversineMeters(storeLatLng, customerLatLng) * 1.28),
        );
        setRouteTotalMeters(primarySplit?.distanceMeters ?? approxMeters);
        setRouteSource('fallback');
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    void fetchOsrmRoute();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [storeLatLng, customerLatLng, primarySplit?.distanceMeters]);

  // 2. Initialize Leaflet + OpenStreetMap map with custom pins & route layers
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Kirana Store pin
    L.marker(storeLatLng, { icon: createStorePinIcon(storeName) }).addTo(map);

    // Secondary Kirana store pin if this was a split-routed order
    if (order && order.splits.length > 1) {
      for (const extraSplit of order.splits.slice(1)) {
        const extraStore = stores.find((s) => s.id === extraSplit.storeId);
        if (extraStore) {
          const extraPos = offsetLatLng(
            DEFAULT_NEIGHBORHOOD_CENTER,
            extraStore.offsetMeters.north,
            extraStore.offsetMeters.east,
          );
          L.marker([extraPos.lat, extraPos.lng], {
            icon: createStorePinIcon(extraStore.shortName),
          }).addTo(map);
        }
      }
    }

    // Customer Doorstep pin
    L.marker(customerLatLng, { icon: createCustomerPinIcon() }).addTo(map);

    // Polylines: remaining road ahead (dashed emerald) + completed trail (solid teal)
    const remainingLine = L.polyline(routeCoords, {
      color: '#0F766E',
      weight: 4,
      opacity: 0.55,
      dashArray: '8 8',
      lineCap: 'round',
    }).addTo(map);
    remainingLineRef.current = remainingLine;

    const completedLine = L.polyline([storeLatLng], {
      color: '#0D9488',
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
    }).addTo(map);
    completedLineRef.current = completedLine;

    // Animated Delivery Rider marker
    const riderMarker = L.marker(storeLatLng, {
      icon: createRiderPinIcon(partnerName),
      zIndexOffset: 600,
    }).addTo(map);
    riderMarkerRef.current = riderMarker;

    const bounds = L.latLngBounds([storeLatLng, customerLatLng, ...routeCoords]);
    map.fitBounds(bounds, { padding: [54, 54], maxZoom: 17 });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      riderMarkerRef.current = null;
      completedLineRef.current = null;
      remainingLineRef.current = null;
    };
    // Re-init map only when store/customer anchor or partner identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeLatLng, customerLatLng, storeName, partnerName]);

  // Refit bounds & update polyline cleanly when OSRM road coordinates arrive
  useEffect(() => {
    const map = mapRef.current;
    if (!map || routeCoords.length < 2) return;
    const bounds = L.latLngBounds([storeLatLng, customerLatLng, ...routeCoords]);
    map.fitBounds(bounds, { padding: [54, 54], maxZoom: 17 });
  }, [routeCoords, storeLatLng, customerLatLng]);

  // 3. Smooth animation loop driving rider progress (0 -> 1)
  // When synced to Supabase cloud (`isCloudSynced`), progress & stages follow the real Dukandar status!
  useEffect(() => {
    if (!order || order.isCancelled) return;

    if (isCloudSynced && simRunKey === 0) {
      const authoritativeStep = cloudStep ?? order.splits[0]?.status ?? 'placed';
      if (authoritativeStep === 'placed') {
        setProgress(0.06);
        return;
      }
      if (authoritativeStep === 'accepted') {
        setProgress(0.22);
        return;
      }
      if (authoritativeStep === 'delivered') {
        setProgress(1);
        return;
      }
      // 'walking' (Out for Delivery): smoothly animate rider along the OSRM road (0.32 -> 0.92) until Dukandar marks Delivered
      let rafId = 0;
      const startTime = performance.now();
      const travelDurationMs = 26000;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / travelDurationMs);
        setProgress(0.32 + t * 0.6);
        if (t < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };
      rafId = window.requestAnimationFrame(step);
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }

    if (initialAlreadyDelivered && simRunKey === 0) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const next = Math.min(1, elapsed / TOTAL_SIMULATION_MS);
      setProgress(next);
      if (next < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    order?.id,
    order?.isCancelled,
    initialAlreadyDelivered,
    simRunKey,
    isCloudSynced,
    cloudStep,
    order?.splits,
  ]);

  // Derive stage index, rider path fraction, live ETA countdown, and remaining distance
  const stageIdx: number = useMemo(() => {
    if (isCloudSynced && simRunKey === 0) {
      const authoritativeStep = cloudStep ?? order?.splits[0]?.status ?? 'placed';
      if (authoritativeStep === 'delivered') return 3;
      if (authoritativeStep === 'walking') return 2;
      if (authoritativeStep === 'accepted') return 1;
      return 0;
    }
    if (progress >= 0.995) return 3; // Arrived at Doorstep
    if (progress >= 0.3) return 2; // Out for Delivery
    if (progress >= 0.14) return 1; // Packed at Kirana
    return 0; // Order Confirmed
  }, [progress, isCloudSynced, simRunKey, cloudStep, order?.splits]);

  const activeStage = TRACKING_STAGES[stageIdx];

  // Rider physically starts moving along the OSRM route once Out for Delivery begins (0.30 -> 1.00)
  const riderTravelFraction = useMemo(() => {
    if (progress <= 0.3) return 0;
    return Math.min(1, (progress - 0.3) / 0.7);
  }, [progress]);

  const remainingMeters = useMemo(() => {
    if (stageIdx === 3) return 0;
    return Math.max(0, Math.round(routeTotalMeters * (1 - riderTravelFraction)));
  }, [routeTotalMeters, riderTravelFraction, stageIdx]);

  const baseEtaMinutes = Math.max(3, Math.min(9, primaryStore?.walkMinutes ?? 6));
  const etaMinutes = useMemo(() => {
    if (stageIdx === 3) return 0;
    return Math.max(1, Math.ceil(baseEtaMinutes * (1 - progress * 0.92)));
  }, [baseEtaMinutes, progress, stageIdx]);

  // Update Leaflet rider marker & road trail polylines on every animation frame
  useEffect(() => {
    const rider = riderMarkerRef.current;
    const completedLine = completedLineRef.current;
    const remainingLine = remainingLineRef.current;
    if (!rider || !completedLine || !remainingLine) return;

    const { position, completedTrail, remainingTrail } = interpolateAlongPath(
      routeCoords,
      riderTravelFraction,
    );
    rider.setLatLng(position);
    completedLine.setLatLngs(completedTrail);
    remainingLine.setLatLngs(remainingTrail);
  }, [routeCoords, riderTravelFraction]);

  // Sync live stage transitions back into StoreContext + fire humanized Dukandar floating toast cards & partner chat updates
  // (Skipped when cloud-synced because Supabase Realtime listener already drives authoritative updates & toasts!)
  useEffect(() => {
    if (!order || order.isCancelled) return;
    if (isCloudSynced && simRunKey === 0) return;
    const targetStatus = activeStage.key;
    if (lastSyncedStageRef.current === targetStatus) return;
    lastSyncedStageRef.current = targetStatus;

    for (const split of order.splits) {
      if (split.status !== targetStatus) {
        advanceSplitStatus(order.id, split.storeId, targetStatus);
      }
    }

    const notice = buildDukandarNotification({
      stage: targetStatus,
      storeName,
      partnerName,
      items: allOrderItems,
      language,
      etaMinutes: baseEtaMinutes,
    });

    // Show sleek floating Dukandar notification toast with store avatar + gentle soft chime
    showDukandarToast({
      storeName: notice.storeName,
      message: notice.message,
      stageTag: notice.stageTag,
      storeAvatarSrc: primaryStore?.imageSrc,
      tone: notice.tone,
    });

    // Proactive localized milestone messages synced cleanly into Delivery Partner Chat
    if (targetStatus === 'accepted') {
      setMessages((prev) => {
        if (prev.some((m) => m.id === `packed-${order.id}-${simRunKey}`)) return prev;
        return [
          ...prev,
          {
            id: `packed-${order.id}-${simRunKey}`,
            sender: 'partner',
            text: notice.chatMessage,
            timeLabel: formatTimeNow(),
          },
        ];
      });
      if (!chatOpenRef.current) setUnreadCount((c) => c + 1);
    } else if (targetStatus === 'walking') {
      setMessages((prev) => {
        if (prev.some((m) => m.id === `depart-${order.id}-${simRunKey}`)) return prev;
        return [
          ...prev,
          {
            id: `depart-${order.id}-${simRunKey}`,
            sender: 'partner',
            text: notice.chatMessage,
            timeLabel: formatTimeNow(),
          },
        ];
      });
      if (!chatOpenRef.current) setUnreadCount((c) => c + 1);
    } else if (targetStatus === 'delivered') {
      setMessages((prev) => {
        if (prev.some((m) => m.id === `arrived-${order.id}-${simRunKey}`)) return prev;
        return [
          ...prev,
          {
            id: `arrived-${order.id}-${simRunKey}`,
            sender: 'partner',
            text: notice.chatMessage,
            timeLabel: formatTimeNow(),
          },
        ];
      });
      if (!chatOpenRef.current) setUnreadCount((c) => c + 1);
    }
  }, [
    activeStage.key,
    advanceSplitStatus,
    allOrderItems,
    baseEtaMinutes,
    isCloudSynced,
    language,
    order,
    partnerName,
    primaryStore?.imageSrc,
    showDukandarToast,
    simRunKey,
    storeName,
  ]);

  // Delivery Partner Chat handler powered by Gemini API
  const handleSendChat = useCallback(
    async (rawMessage: string) => {
      const trimmed = rawMessage.trim();
      if (!trimmed || !order || isPartnerTyping) return;

      const userMsg: DeliveryChatMessage = {
        id: `cust-${Date.now()}`,
        sender: 'customer',
        text: trimmed,
        timeLabel: formatTimeNow(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setChatInput('');
      setChatOpen(true);
      setIsPartnerTyping(true);

      try {
        const historyForAI = [...messages, userMsg].slice(-6).map((m) => ({
          sender: m.sender,
          text: m.text,
        }));

        const res = await sendDeliveryPartnerChatWithAI(
          {
            message: trimmed,
            history: historyForAI,
            partnerName,
            storeName,
            itemsSummary,
            stageLabel: activeStage.label,
            etaMinutes,
            remainingMeters,
            customerAddress: order.customerAddress,
            paymentMethod: order.paymentMethod,
            language,
          },
          settings.aiMode,
        );

        const partnerMsg: DeliveryChatMessage = {
          id: `partner-${Date.now()}`,
          sender: 'partner',
          text: res.reply,
          timeLabel: formatTimeNow(),
        };
        setMessages((prev) => [...prev, partnerMsg]);
        if (!chatOpenRef.current) {
          setUnreadCount((c) => c + 1);
        }
      } finally {
        setIsPartnerTyping(false);
      }
    },
    [
      activeStage.label,
      etaMinutes,
      isPartnerTyping,
      itemsSummary,
      language,
      messages,
      order,
      partnerName,
      remainingMeters,
      settings.aiMode,
      storeName,
    ],
  );

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <p className="text-sm text-slate-600">No active order found to track.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Store</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-12 space-y-5">
      {/* Top Action & Order Identity Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Store</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 truncate">
              Order #{order.id}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {storeName} · ₹{order.totalAmount} ·{' '}
              {order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {stageIdx === 3 && (
            <button
              type="button"
              onClick={() => {
                lastSyncedStageRef.current = null;
                setProgress(0);
                setSimRunKey((k) => k + 1);
              }}
              className="h-10 px-3.5 rounded-xl bg-white hover:bg-teal-50 border border-teal-200 text-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Tracking</span>
            </button>
          )}
          <ShareOrderButton order={order} size="md" align="right" />
          <button
            type="button"
            onClick={() => {
              onBack();
              setActiveTab('dukandar');
            }}
            className="h-10 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Dukandar Mode</span>
          </button>
        </div>
      </div>

      {/* Blinkit-Style Live ETA Hero Banner */}
      <section className="padosi-hero-surface rounded-2xl text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-medium text-teal-100 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{activeStage.label}</span>
              <span aria-hidden="true">·</span>
              <span>{storeName}</span>
              {order.isVerifiedOrder && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-200 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Voice PIN Verified
                  </span>
                </>
              )}
              {isCloudSynced && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-semibold">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        cloudRealtimeConnected ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'
                      }`}
                    />
                    {cloudRealtimeConnected ? 'Live Dukandar Sync' : 'Cloud Synced'}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight leading-tight">
              {stageIdx === 3
                ? 'Arrived at your doorstep'
                : stageIdx === 2 && remainingMeters <= 35
                  ? 'Arriving in moments'
                  : `Arriving in ${etaMinutes} ${etaMinutes === 1 ? 'min' : 'mins'}`}
            </h2>
            <p className="text-xs sm:text-sm text-teal-100/95">
              {stageIdx === 3
                ? `${partnerName} has reached ${order.customerAddress} with your ${allOrderItems.length} items.`
                : stageIdx === 2
                  ? `${partnerName} is on the way along the shortest neighborhood road · ${remainingMeters} m remaining`
                  : `${partnerName} at ${storeName} is preparing your items for free 500m delivery.`}
            </p>
          </div>

          {/* Tabular Live Metrics */}
          <div className="flex items-center gap-4 sm:gap-6 shrink-0 bg-white/10 backdrop-blur-[2px] border border-white/15 rounded-xl px-4 py-3">
            <div>
              <div className="text-[11px] text-teal-100">Live ETA</div>
              <div className="font-mono font-bold text-xl tabular-nums text-white">
                {stageIdx === 3 ? '0 min' : `${etaMinutes} min`}
              </div>
            </div>
            <div className="w-px h-8 bg-white/20" aria-hidden="true" />
            <div>
              <div className="text-[11px] text-teal-100">Distance Left</div>
              <div className="font-mono font-bold text-xl tabular-nums text-amber-300">
                {remainingMeters} m
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Responsive 2-Column Tracking + Chat Grid (Zero Overlap on Mobile & Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Live Leaflet Map + 4-Stage Progress Bar + Order Items */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* Live Leaflet + OpenStreetMap + OSRM Map Card */}
          <div className="padosi-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-white">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span className="font-display font-bold text-sm text-slate-900 truncate">
                  Live Neighborhood Route
                </span>
              </div>
              <div className="text-xs text-slate-500 font-medium tabular-nums">
                {routeSource === 'osrm'
                  ? `OpenStreetMap · OSRM Road Route (${routeTotalMeters}m)`
                  : routeSource === 'loading'
                    ? 'Calculating road route...'
                    : `OpenStreetMap · Local Street Route (${routeTotalMeters}m)`}
              </div>
            </div>

            {/* Isolated z-0 stacking context ensures Leaflet panes NEVER overlap Navbar or Chat */}
            <div className="relative z-0 isolate w-full h-[290px] sm:h-[360px] lg:h-[420px] bg-slate-100">
              <div
                ref={mapContainerRef}
                className="w-full h-full"
                aria-label="Live delivery tracking map showing Kirana store, rider position, and customer doorstep"
              />
            </div>

            {/* Compact Map Legend Strip */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>{storeName}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Bike className="w-3.5 h-3.5 text-amber-600" />
                  <span>Rider ({partnerName})</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Home className="w-3.5 h-3.5 text-slate-800" />
                  <span>Your Doorstep</span>
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                {Math.round(progress * 100)}% complete
              </span>
            </div>
          </div>

          {/* 4-Stage Live Order Progress Bar */}
          <div className="padosi-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-slate-900">
                Live Order Progress
              </h3>
              <span className="text-xs font-semibold text-[#0F766E]">
                Stage {stageIdx + 1} of 4 · {activeStage.label}
              </span>
            </div>

            {/* Continuous Progress Bar Track */}
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0F766E] rounded-full transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${Math.max(0.08, progress)})` }}
              />
            </div>

            {/* 4 Synced Steps */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TRACKING_STAGES.map((stage, idx) => {
                const isCompleted = idx < stageIdx || stageIdx === 3;
                const isCurrent = idx === stageIdx && stageIdx < 3;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-xl p-3 border transition-colors ${
                      isCompleted || isCurrent
                        ? 'bg-teal-50/70 border-teal-200'
                        : 'bg-slate-50 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          isCompleted
                            ? 'bg-[#0F766E] text-white'
                            : isCurrent
                              ? 'bg-[#F59E0B] text-slate-950'
                              : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-xs font-bold leading-snug ${
                          isCompleted || isCurrent ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {stage.label}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-8 text-[11px] text-slate-500 leading-snug">
                      {isCurrent ? 'In progress now' : stage.subtitle}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Post-Delivery Star Rating (Appears Once Arrived at Doorstep) */}
          {stageIdx === 3 && (
            <div className="padosi-card rounded-2xl p-5">
              {order.feedback ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Thanks for rating {storeName}!
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= order.feedback!.rating
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-xs font-mono font-semibold text-slate-700">
                        {order.feedback.rating}.0 / 5
                      </span>
                    </div>
                    {order.feedback.comment && (
                      <p className="text-xs text-slate-600 mt-1">“{order.feedback.comment}”</p>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#0F766E]">
                    Shared with Dukaandar
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draftRating < 1) return;
                    submitOrderFeedback(order.id, draftRating, draftComment);
                    showToast(
                      `Rated ${draftRating}★ for Order #${order.id}`,
                      `Your feedback was sent to ${storeName}.`,
                      'emerald',
                    );
                  }}
                  className="space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-900">
                        How was {partnerName}&apos;s delivery from {storeName}?
                      </h3>
                      <p className="text-xs text-slate-500">
                        Your rating helps nearby neighbors trust local Kirana stores.
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const filled = star <= (hoverRating || draftRating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setDraftRating(star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1.5 cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 transition-colors ${
                                filled ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={draftComment}
                      onChange={(e) => setDraftComment(e.target.value)}
                      placeholder="Optional note (e.g., Super fast delivery, fresh milk!)"
                      className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#0F766E]"
                    />
                    <button
                      type="submit"
                      disabled={draftRating < 1}
                      className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Submit Rating
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Collapsible Delivery Partner Chat + Order Summary */}
        <div className="lg:col-span-5 space-y-5 min-w-0">
          {/* Collapsible Chat with Delivery Partner Card */}
          <section className="padosi-card rounded-2xl overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              aria-expanded={chatOpen}
              className="w-full px-4 py-3.5 bg-white hover:bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] font-display font-bold text-sm flex items-center justify-center shrink-0">
                  {partnerName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-slate-900 truncate">
                      Chat with Delivery Partner
                    </span>
                    {!chatOpen && unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-slate-950 font-mono text-[10px] font-bold">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {partnerName} · {storeName} · {activeStage.shortLabel}
                  </p>
                </div>
              </div>
              <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                {chatOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {chatOpen && (
              <div className="flex flex-col bg-slate-50/60">
                {/* Quick-Action Chips */}
                <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
                  {QUICK_CHAT_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isPartnerTyping}
                      onClick={() => void handleSendChat(chip)}
                      className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200/80 text-[#0F766E] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Chat Messages Feed */}
                <div className="px-4 py-3.5 space-y-3 h-[250px] sm:h-[280px] overflow-y-auto">
                  {messages.map((msg) => {
                    const isCustomer = msg.sender === 'customer';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            isCustomer
                              ? 'bg-[#0F766E] text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-2xs'
                          }`}
                        >
                          <div
                            className={`text-[10px] font-bold mb-0.5 ${
                              isCustomer ? 'text-teal-100' : 'text-[#0F766E]'
                            }`}
                          >
                            {isCustomer ? 'You' : `${partnerName} (Delivery Partner)`}
                          </div>
                          <span>{msg.text}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">
                          {msg.timeLabel}
                        </span>
                      </div>
                    );
                  })}

                  {isPartnerTyping && (
                    <div className="flex items-start">
                      <div className="rounded-2xl rounded-bl-sm bg-white border border-slate-200 px-3.5 py-2 text-xs text-slate-500 inline-flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E]" />
                        <span>{partnerName} is typing...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatScrollRef} />
                </div>

                {/* Message Input Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendChat(chatInput);
                  }}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Message ${partnerName} (e.g., Call at gate)...`}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isPartnerTyping}
                    aria-label="Send message to delivery partner"
                    className="h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Order Items & Delivery Summary Card */}
          <section className="padosi-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#0F766E]" />
                <h3 className="font-display font-bold text-sm text-slate-900">
                  Order Summary
                </h3>
              </div>
              <span className="font-mono text-xs font-bold text-[#0F766E] tabular-nums">
                {allOrderItems.reduce((sum, item) => sum + item.quantity, 0)} items
              </span>
            </div>

            <div className="space-y-3">
              {order.splits.map((split) => (
                <div key={split.storeId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>
                      {split.storeName} · {split.distanceMeters}m
                    </span>
                    <span className="font-mono tabular-nums text-[#0F766E]">
                      ₹{split.subtotal}
                    </span>
                  </div>
                  <div className="space-y-1 pl-2 border-l border-slate-200">
                    {split.items.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between text-xs text-slate-600"
                      >
                        <span className="truncate pr-2">
                          <span className="font-mono font-semibold text-slate-800">
                            {item.quantity}×
                          </span>{' '}
                          {item.name} ({item.packSize})
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          ₹{item.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>500m Walk Delivery Fee</span>
                <span className="font-mono font-semibold text-[#0F766E]">₹0 (Free)</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Handling & Surge Fee</span>
                <span className="font-mono font-semibold text-[#0F766E]">₹0</span>
              </div>
              <div className="flex items-center justify-between font-bold text-slate-900 text-sm pt-1">
                <span>Total Payable ({order.paymentMethod})</span>
                <span className="font-mono tabular-nums text-[#0F766E]">
                  ₹{order.totalAmount}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
              <Package className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-800">Delivering to {order.customerName}</div>
                <div className="text-slate-500">{order.customerAddress}</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>Saved ₹{order.savingsVsDarkStore} vs dark-store apps</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
                {stageIdx === 3 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Delivered</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Direct Kirana Support</span>
                  </>
                )}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
