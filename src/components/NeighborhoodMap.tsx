import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Footprints,
  LocateFixed,
  MapPin,
  RotateCcw,
  Store as StoreIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  DEFAULT_NEIGHBORHOOD_CENTER,
  PRODUCTS,
  offsetLatLng,
} from '../data/seed';
import type { CustomerProfile, KiranaStore, LatLng, Order, StoreId } from '../types';
import { useMapsApiKey } from '../utils/mapsKey';

interface RouteSummaryMetric {
  storeId: StoreId;
  storeName: string;
  helperName: string;
  distanceMeters: number;
  durationMinutes: number;
  isSplitRoute: boolean;
  isWalkingNow: boolean;
}

interface NeighborhoodMapProps {
  mode: 'customer' | 'merchant';
  activeCustomerProfile?: CustomerProfile;
  focusedStoreId?: StoreId;
  activeOrder?: Order | null;
}


function MapCameraSync({ center }: { center: LatLng }) {
  const map = useMap();
  const prevRef = useRef<string>('');

  useEffect(() => {
    if (!map) return;
    const key = `${center.lat.toFixed(5)},${center.lng.toFixed(5)}`;
    if (prevRef.current && prevRef.current !== key) {
      map.panTo(center);
    }
    prevRef.current = key;
  }, [map, center]);

  return null;
}

interface StorePinMarkerProps {
  store: KiranaStore;
  position: LatLng;
  inStockCount: number;
  isPrimaryAssigned: boolean;
  isSplitAssigned: boolean;
  isFocusedMerchant: boolean;
  assignedItemCount: number;
  isOpen: boolean;
  onSelect: () => void;
  onClose: () => void;
}

function StorePinMarker({
  store,
  position,
  inStockCount,
  isPrimaryAssigned,
  isSplitAssigned,
  isFocusedMerchant,
  assignedItemCount,
  isOpen,
  onSelect,
  onClose,
}: StorePinMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinColors = isSplitAssigned
    ? { bg: '#F59E0B', border: '#B45309', glyph: '#0F172A' }
    : isPrimaryAssigned || isFocusedMerchant
      ? { bg: '#0F766E', border: '#115E59', glyph: '#FFFFFF' }
      : { bg: '#475569', border: '#1E293B', glyph: '#FFFFFF' };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={`${store.name} (${store.distanceMeters}m)`}
        onClick={onSelect}
        zIndex={isPrimaryAssigned || isSplitAssigned || isFocusedMerchant ? 30 : 10}
      >
        <Pin
          background={pinColors.bg}
          borderColor={pinColors.border}
          glyphColor={pinColors.glyph}
          scale={isPrimaryAssigned || isSplitAssigned || isFocusedMerchant ? 1.15 : 0.95}
          glyphText={store.shortName[0]}
        />
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-1">
            <div className="font-display font-bold text-xs text-slate-900">
              {store.name}
            </div>
            <div className="text-[11px] text-slate-600">
              {store.address}
            </div>
            <div className="text-[11px] font-mono text-slate-700 tabular-nums">
              {store.distanceMeters}m away · {store.walkMinutes} min walk
            </div>
            <div className="text-[11px] text-slate-600">
              Helper: <span className="font-semibold text-slate-900">{store.helperName}</span> ·{' '}
              <span className="font-semibold text-[#0F766E]">
                {inStockCount}/{PRODUCTS.length} in stock
              </span>
            </div>
            {assignedItemCount > 0 && (
              <div className="pt-1 border-t border-slate-100 text-[11px] font-semibold text-amber-800">
                {isSplitAssigned
                  ? `AI Split-Routed: ${assignedItemCount} item${assignedItemCount > 1 ? 's' : ''}`
                  : `Fulfilling ${assignedItemCount} item${assignedItemCount > 1 ? 's' : ''}`}
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface WalkingRouteLayerProps {
  store: KiranaStore;
  origin: LatLng;
  destination: LatLng;
  isSplitRoute: boolean;
  isWalkingNow: boolean;
  onMetricResolved: (metric: RouteSummaryMetric) => void;
}

/**
 * Computes and renders real pedestrian walking routes via the modern Routes API
 * (`useMapsLibrary('routes')` -> `Route.computeRoutes`), and animates the helper
 * marker along the route when an order is actively out for 500m foot delivery.
 * Reference: https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
function WalkingRouteLayer({
  store,
  origin,
  destination,
  isSplitRoute,
  isWalkingNow,
  onMetricResolved,
}: WalkingRouteLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const [routePath, setRoutePath] = useState<LatLng[]>([origin, destination]);
  const [helperPos, setHelperPos] = useState<LatLng>(origin);

  const onMetricRef = useRef(onMetricResolved);
  onMetricRef.current = onMetricResolved;

  useEffect(() => {
    if (!map || !routesLib) return;

    let cancelled = false;

    const cleanupPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    cleanupPolylines();

    const strokeColor = isSplitRoute ? '#D97706' : '#0F766E';

    const drawFallbackPolyline = () => {
      if (cancelled) return;
      const fallbackPath = [origin, destination];
      setRoutePath(fallbackPath);
      const poly = new google.maps.Polyline({
        path: fallbackPath,
        strokeColor,
        strokeOpacity: 0.8,
        strokeWeight: 4,
        geodesic: true,
        map,
      });
      polylinesRef.current = [poly];
      onMetricRef.current({
        storeId: store.id,
        storeName: store.shortName,
        helperName: store.helperName,
        distanceMeters: store.distanceMeters,
        durationMinutes: store.walkMinutes,
        isSplitRoute,
        isWalkingNow,
      });
    };

    const RouteClass = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: {
          origin: LatLng;
          destination: LatLng;
          travelMode: string;
          fields: string[];
        }) => Promise<{
          routes?: Array<{
            distanceMeters?: number;
            durationMillis?: number;
            path?: google.maps.LatLng[];
            createPolylines?: () => google.maps.Polyline[];
          }>;
        }>;
      };
    }).Route;

    if (!RouteClass?.computeRoutes) {
      drawFallbackPolyline();
      return cleanupPolylines;
    }

    RouteClass.computeRoutes({
      origin,
      destination,
      travelMode: 'WALKING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then((res) => {
        if (cancelled) return;
        const primaryRoute = res?.routes?.[0];
        if (!primaryRoute) {
          drawFallbackPolyline();
          return;
        }

        const createdPolylines = primaryRoute.createPolylines
          ? primaryRoute.createPolylines()
          : [];

        if (createdPolylines.length > 0) {
          createdPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor,
              strokeOpacity: 0.9,
              strokeWeight: 5,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = createdPolylines;
        } else {
          drawFallbackPolyline();
        }

        const rawPath = primaryRoute.path ?? [];
        if (rawPath.length >= 2) {
          const pts: LatLng[] = rawPath.map((pt) => ({
            lat: typeof pt.lat === 'function' ? pt.lat() : (pt as unknown as LatLng).lat,
            lng: typeof pt.lng === 'function' ? pt.lng() : (pt as unknown as LatLng).lng,
          }));
          setRoutePath(pts);
        } else {
          setRoutePath([origin, destination]);
        }

        const meters = Math.round(primaryRoute.distanceMeters ?? store.distanceMeters);
        const mins = Math.max(
          1,
          Math.round((primaryRoute.durationMillis ?? store.walkMinutes * 60000) / 60000),
        );

        onMetricRef.current({
          storeId: store.id,
          storeName: store.shortName,
          helperName: store.helperName,
          distanceMeters: meters,
          durationMinutes: mins,
          isSplitRoute,
          isWalkingNow,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('429') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        drawFallbackPolyline();
      });

    return () => {
      cancelled = true;
      cleanupPolylines();
    };
  }, [map, routesLib, origin, destination, isSplitRoute, isWalkingNow, store]);

  // Smoothly animate helper walking along the computed route when order status is 'walking'
  useEffect(() => {
    if (!isWalkingNow || routePath.length < 2) return;

    let step = 0;
    const totalSteps = 60;
    const timer = window.setInterval(() => {
      step = (step + 1) % (totalSteps + 1);
      const t = step / totalSteps;
      const scaledIdx = t * (routePath.length - 1);
      const idxA = Math.floor(scaledIdx);
      const idxB = Math.min(routePath.length - 1, idxA + 1);
      const frac = scaledIdx - idxA;

      const a = routePath[idxA];
      const b = routePath[idxB];
      setHelperPos({
        lat: a.lat + (b.lat - a.lat) * frac,
        lng: a.lng + (b.lng - a.lng) * frac,
      });
    }, 220);

    return () => window.clearInterval(timer);
  }, [isWalkingNow, routePath]);

  if (!isWalkingNow) return null;

  return (
    <AdvancedMarker
      position={helperPos}
      title={`${store.helperName} walking on foot (500m delivery)`}
      zIndex={50}
    >
      <div className="px-2.5 py-1 rounded-full bg-slate-950 text-white border-2 border-[#F59E0B] shadow-md flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap">
        <Footprints className="w-3.5 h-3.5 text-[#F59E0B]" />
        <span>{store.helperName} walking</span>
      </div>
    </AdvancedMarker>
  );
}

export function NeighborhoodMap({
  mode,
  activeCustomerProfile,
  focusedStoreId,
  activeOrder,
}: NeighborhoodMapProps) {
  const { stores, subscribedStores, inventory, shopRoutingGroups, showToast } = useStore();
  const { apiKey, loading } = useMapsApiKey();

  const [anchorCenter, setAnchorCenter] = useState<LatLng>(DEFAULT_NEIGHBORHOOD_CENTER);
  const [usingCustomGPS, setUsingCustomGPS] = useState(false);
  const [locatingGPS, setLocatingGPS] = useState(false);
  const [selectedStoreInfo, setSelectedStoreInfo] = useState<StoreId | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<Record<string, RouteSummaryMetric>>({});

  // Strict Customer visibility: Customer map ONLY displays active subscribed partner stores
  const visibleStores = useMemo(
    () => (mode === 'merchant' ? stores : subscribedStores),
    [mode, stores, subscribedStores],
  );

  // Compute coordinates relative to current neighborhood anchor
  const storePositions = useMemo<Record<StoreId, LatLng>>(() => {
    const result: Record<StoreId, LatLng> = {};
    for (const store of stores) {
      result[store.id] = offsetLatLng(
        anchorCenter,
        store.offsetMeters.north,
        store.offsetMeters.east,
      );
    }
    return result;
  }, [anchorCenter, stores]);

  const customerPosition = useMemo<LatLng>(() => {
    const offset = activeCustomerProfile?.offsetMeters ?? { north: 0, east: 0 };
    return offsetLatLng(anchorCenter, offset.north, offset.east);
  }, [anchorCenter, activeCustomerProfile]);

  // Determine which Kirana stores have active walking routes to render
  const activeRouteConfigs = useMemo(() => {
    const primaryStore = subscribedStores[0] ?? visibleStores[0] ?? null;
    const primaryStoreId = primaryStore?.id ?? '';

    if (mode === 'merchant' && focusedStoreId) {
      const store = stores.find((s) => s.id === focusedStoreId) ?? stores[0];
      if (!store) return [];
      const activeSplit = activeOrder?.splits.find((s) => s.storeId === focusedStoreId);
      return [
        {
          store,
          origin: storePositions[store.id] ?? anchorCenter,
          destination: customerPosition,
          isSplitRoute: Boolean(activeSplit?.wasReroutedFromPrimary),
          isWalkingNow: activeSplit?.status === 'walking',
        },
      ];
    }

    // Customer view: show active confirmed order splits first, otherwise live cart routing, otherwise nearest subscribed store
    if (activeOrder && activeOrder.splits.length > 0) {
      return activeOrder.splits
        .map((split) => {
          const store = stores.find((s) => s.id === split.storeId);
          if (!store) return null;
          return {
            store,
            origin: storePositions[store.id] ?? anchorCenter,
            destination: customerPosition,
            isSplitRoute: split.storeId !== primaryStoreId,
            isWalkingNow: split.status === 'walking',
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }

    if (shopRoutingGroups.length > 0) {
      return shopRoutingGroups.map((group) => ({
        store: group.store,
        origin: storePositions[group.store.id] ?? anchorCenter,
        destination: customerPosition,
        isSplitRoute: group.store.id !== primaryStoreId,
        isWalkingNow: false,
      }));
    }

    if (!primaryStore) return [];
    return [
      {
        store: primaryStore,
        origin: storePositions[primaryStore.id] ?? anchorCenter,
        destination: customerPosition,
        isSplitRoute: false,
        isWalkingNow: false,
      },
    ];
  }, [
    mode,
    focusedStoreId,
    activeOrder,
    shopRoutingGroups,
    storePositions,
    customerPosition,
    stores,
    subscribedStores,
    visibleStores,
    anchorCenter,
  ]);

  // Clear stale route metrics when active route store list changes
  const activeStoreIdsKey = activeRouteConfigs.map((r) => r.store.id).join(',');
  useEffect(() => {
    const allowed = new Set(activeStoreIdsKey.split(',').filter(Boolean));
    setRouteMetrics((prev) => {
      const next: Record<string, RouteSummaryMetric> = {};
      for (const key of Object.keys(prev)) {
        if (allowed.has(key)) next[key] = prev[key];
      }
      return next;
    });
  }, [activeStoreIdsKey]);

  const mapCenter =
    mode === 'merchant' && focusedStoreId && storePositions[focusedStoreId]
      ? storePositions[focusedStoreId]
      : customerPosition;

  const assignedCountByStore = useMemo<Record<StoreId, number>>(() => {
    const counts: Record<StoreId, number> = {};
    for (const st of stores) {
      counts[st.id] = 0;
    }
    if (activeOrder) {
      for (const split of activeOrder.splits) {
        counts[split.storeId] = split.items.reduce((sum, i) => sum + i.quantity, 0);
      }
    } else {
      for (const group of shopRoutingGroups) {
        counts[group.store.id] = group.lines.reduce((sum, l) => sum + l.quantity, 0);
      }
    }
    return counts;
  }, [activeOrder, shopRoutingGroups, stores]);

  // Opt-in browser geolocation (only runs when user clicks button)
  function handleUseCurrentLocation() {
    if (!('geolocation' in navigator)) {
      showToast('GPS unavailable in this browser', 'Showing default Tier-2 neighborhood zone.', 'amber');
      return;
    }
    setLocatingGPS(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAnchorCenter({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setUsingCustomGPS(true);
        setLocatingGPS(false);
        showToast(
          '500m Kirana zone centered on your location',
          'Showing 3 neighborhood stores & live walking routes around you.',
          'emerald',
        );
      },
      () => {
        setLocatingGPS(false);
        showToast(
          'Location permission declined',
          'Continuing with default Sector 4 neighborhood map.',
          'amber',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  function handleResetLocation() {
    setAnchorCenter(DEFAULT_NEIGHBORHOOD_CENTER);
    setUsingCustomGPS(false);
    showToast('Reset to Demo Neighborhood', 'Centered on Sector 4, Indore (500m radius).', 'slate');
  }

  const resolvedMetricsList = Object.values(routeMetrics);

  return (
    <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Map Header Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900">
              {mode === 'merchant'
                ? '500m Walk Delivery Zone & Helper Route Map'
                : 'Live 500m Neighborhood Kirana Map & AI Routing'}
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {usingCustomGPS
              ? 'Centered on your GPS location · Click any Kirana pin for live stock & helper details'
              : 'Demo Sector 4 Neighborhood (500m walk radius) · Click any Kirana pin for live stock'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={locatingGPS}
            onClick={handleUseCurrentLocation}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>{locatingGPS ? 'Locating...' : 'Center on My Location'}</span>
          </button>

          {usingCustomGPS && (
            <button
              type="button"
              onClick={handleResetLocation}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Google Map Canvas (Explicit Height per CF2) */}
      <div className="relative h-[320px] sm:h-[380px] w-full bg-slate-100">
        {loading ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-medium text-slate-500">
            Loading Google Maps Platform...
          </div>
        ) : !apiKey ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 bg-slate-50">
            <StoreIcon className="w-8 h-8 text-slate-400" />
            <div className="text-sm font-bold text-slate-800">
              Google Maps API Key Required
            </div>
            <p className="text-xs text-slate-500 max-w-sm">
              Enable Google Maps in AI Studio settings to render the live 500m Kirana neighborhood map and walking delivery routes.
            </p>
          </div>
        ) : (
          <APIProvider
            apiKey={apiKey}
            language="en"
            region="IN"
            libraries={['marker', 'routes']}
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={mapCenter}
              defaultZoom={16}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              style={{ width: '100%', height: '100%' }}
            >
              <MapCameraSync center={mapCenter} />

              {/* 500m Walk Delivery Radius Circle */}
              <Circle
                center={mapCenter}
                radius={500}
                strokeColor="#0F766E"
                strokeOpacity={0.7}
                strokeWeight={2}
                fillColor="#0F766E"
                fillOpacity={0.07}
              />

              {/* Customer Doorstep Marker */}
              <AdvancedMarker
                position={customerPosition}
                title={activeCustomerProfile?.name ?? 'Customer Doorstep'}
                zIndex={40}
              >
                <div className="px-2.5 py-1 rounded-lg bg-slate-900 text-white border-2 border-white shadow-md text-[11px] font-bold flex items-center gap-1 whitespace-nowrap">
                  <span>🏠</span>
                  <span>
                    {mode === 'merchant'
                      ? activeOrder?.customerName ?? 'Ramesh Verma (220m)'
                      : activeCustomerProfile?.name ?? 'Your Home'}
                  </span>
                </div>
              </AdvancedMarker>

              {/* Active Subscribed Neighborhood Kirana Store Pins */}
              {visibleStores.map((store) => {
                const storeInv = inventory[store.id] ?? {};
                const inStockCount = PRODUCTS.filter((p) => storeInv[p.id]).length;
                const routeCfg = activeRouteConfigs.find((r) => r.store.id === store.id);
                const isSplitAssigned = Boolean(routeCfg?.isSplitRoute);
                const isPrimaryAssigned = Boolean(routeCfg && !routeCfg.isSplitRoute);
                const isFocusedMerchant = mode === 'merchant' && focusedStoreId === store.id;

                return (
                  <StorePinMarker
                    key={store.id}
                    store={store}
                    position={storePositions[store.id] ?? anchorCenter}
                    inStockCount={inStockCount}
                    isPrimaryAssigned={isPrimaryAssigned}
                    isSplitAssigned={isSplitAssigned}
                    isFocusedMerchant={isFocusedMerchant}
                    assignedItemCount={assignedCountByStore[store.id] ?? 0}
                    isOpen={selectedStoreInfo === store.id}
                    onSelect={() => setSelectedStoreInfo(store.id)}
                    onClose={() => setSelectedStoreInfo(null)}
                  />
                );
              })}

              {/* Modern Routes API Walking Polylines & Live Walking Helper */}
              {activeRouteConfigs.map((cfg) => (
                <WalkingRouteLayer
                  key={`${cfg.store.id}-${cfg.origin.lat}-${cfg.destination.lat}`}
                  store={cfg.store}
                  origin={cfg.origin}
                  destination={cfg.destination}
                  isSplitRoute={cfg.isSplitRoute}
                  isWalkingNow={cfg.isWalkingNow}
                  onMetricResolved={(metric) => {
                    setRouteMetrics((prev) => ({
                      ...prev,
                      [metric.storeId]: metric,
                    }));
                  }}
                />
              ))}
            </GoogleMap>
          </APIProvider>
        )}
      </div>

      {/* Compact Legend & Live Walking Route Metrics Footer */}
      <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E] inline-block" />
            <span>Primary Kirana Route</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block" />
            <span>AI Split-Routed Store</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border border-[#0F766E] bg-teal-50 inline-block" />
            <span>500m Free Walk Zone</span>
          </span>
        </div>

        {resolvedMetricsList.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-semibold text-slate-800 tabular-nums">
            {resolvedMetricsList.map((m) => (
              <span
                key={m.storeId}
                className={m.isSplitRoute ? 'text-amber-800' : 'text-[#0F766E]'}
              >
                {m.storeName} ({m.helperName}): {m.distanceMeters}m · {m.durationMinutes} min walk
                {m.isWalkingNow ? ' · On Foot Now' : ''}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
