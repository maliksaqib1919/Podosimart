import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import type { Color, LayersList } from '@deck.gl/core';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { Clock, Flame, MapPin, Navigation, Store as StoreIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CUSTOMER_PROFILES,
  DEFAULT_NEIGHBORHOOD_CENTER,
  KIRANA_STORES,
  NEIGHBORHOOD_ORDER_HOTSPOTS,
  offsetLatLng,
} from '../data/seed';
import type { LatLng, StoreId } from '../types';
import { useMapsApiKey } from '../utils/mapsKey';

interface HeatmapPoint {
  position: [number, number]; // [lng, lat] for deck.gl
  weight: number;
}

interface ComputedHotspot {
  id: string;
  label: string;
  landmark: string;
  position: LatLng;
  totalOrders: number;
  liveOrders: number;
  peakWindow: string;
  topItem: string;
  distanceFromStoreMeters: number;
  primaryStoreId: StoreId;
}

interface MerchantOrderHeatmapProps {
  focusedStoreId: StoreId;
}

// Warm emerald-to-saffron-to-crimson thermal gradient tuned to PadosiMart retail palette
const HEATMAP_COLOR_RANGE: Color[] = [
  [20, 184, 166, 95],   // Soft teal (low activity)
  [253, 224, 71, 160],  // Warm yellow
  [245, 158, 11, 200],  // Saffron amber
  [249, 115, 22, 225],  // Deep orange
  [239, 68, 68, 240],   // Hot red
  [185, 28, 28, 255],   // Peak crimson hotspot
];

function detectWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/**
 * Modern Deck.gl HeatmapLayer mounted via GoogleMapsOverlay (replaces the
 * deprecated google.maps.visualization.HeatmapLayer per GMP Zero-Legacy policy).
 * Reference: https://developers.google.com/maps/documentation/javascript/webgl/webgl-overlay-view?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
function DeckGlOverlay({
  layers,
  onError,
}: {
  layers: LayersList;
  onError: () => void;
}) {
  const map = useMap();
  const overlayRef = useRef<GoogleMapsOverlay | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (!map) return;

    let overlay: GoogleMapsOverlay | null = null;
    try {
      overlay = new GoogleMapsOverlay({ interleaved: false });
      overlay.setMap(map);
      overlayRef.current = overlay;
    } catch {
      onErrorRef.current();
    }

    return () => {
      if (overlay) {
        try {
          overlay.setMap(null);
          overlay.finalize();
        } catch {
          // Ignore teardown errors if WebGL context already lost
        }
      }
      overlayRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (!overlayRef.current) return;
    try {
      overlayRef.current.setProps({ layers });
    } catch {
      onErrorRef.current();
    }
  }, [layers]);

  return null;
}

function MiniHeatmapPanSync({ target }: { target: LatLng | null }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
  }, [map, target]);

  return null;
}

export function MerchantOrderHeatmap({ focusedStoreId }: MerchantOrderHeatmapProps) {
  const { orders } = useStore();
  const { apiKey, loading } = useMapsApiKey();

  const [scope, setScope] = useState<'store' | 'cluster'>('cluster');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [panTarget, setPanTarget] = useState<LatLng | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !detectWebGL2());

  const focusedStore = useMemo(
    () => KIRANA_STORES.find((s) => s.id === focusedStoreId) ?? KIRANA_STORES[0],
    [focusedStoreId],
  );

  const focusedStorePos = useMemo(
    () =>
      offsetLatLng(
        DEFAULT_NEIGHBORHOOD_CENTER,
        focusedStore.offsetMeters.north,
        focusedStore.offsetMeters.east,
      ),
    [focusedStore],
  );

  // Aggregate 7-day baseline pockets + live session orders from StoreContext
  const { hotspots, heatPoints, totalOrderVolume, liveSessionOrderCount } = useMemo(() => {
    const relevantOrders =
      scope === 'store'
        ? orders.filter((o) => o.splits.some((s) => s.storeId === focusedStoreId))
        : orders;

    const liveByProfile: Record<string, number> = {};
    for (const order of relevantOrders) {
      liveByProfile[order.customerProfileId] =
        (liveByProfile[order.customerProfileId] ?? 0) + 1;
    }

    const activeSeeds =
      scope === 'store'
        ? NEIGHBORHOOD_ORDER_HOTSPOTS.filter((h) => h.primaryStoreId === focusedStoreId)
        : NEIGHBORHOOD_ORDER_HOTSPOTS;

    const computedList: ComputedHotspot[] = [];
    const points: HeatmapPoint[] = [];

    for (const seed of activeSeeds) {
      const centerPos = offsetLatLng(
        DEFAULT_NEIGHBORHOOD_CENTER,
        seed.offsetMeters.north,
        seed.offsetMeters.east,
      );

      // Map live orders placed by Ramesh Verma -> Sector 4 Old Park, Guest -> Ganga Residency
      let liveBoost = 0;
      if (seed.id === 'hs-sector4-park') {
        liveBoost = liveByProfile['verified_ramesh'] ?? 0;
      } else if (seed.id === 'hs-ganga-residency') {
        liveBoost = liveByProfile['guest_unverified'] ?? 0;
      }

      const totalOrders = seed.baseOrders7d + liveBoost;
      computedList.push({
        id: seed.id,
        label: seed.label,
        landmark: seed.landmark,
        position: centerPos,
        totalOrders,
        liveOrders: liveBoost,
        peakWindow: seed.peakWindow,
        topItem: seed.topItem,
        distanceFromStoreMeters: haversineMeters(focusedStorePos, centerPos),
        primaryStoreId: seed.primaryStoreId,
      });

      // Push Gaussian sub-points for smooth thermal clustering
      for (const scatter of seed.clusterScatterMeters) {
        const pt = offsetLatLng(
          DEFAULT_NEIGHBORHOOD_CENTER,
          seed.offsetMeters.north + scatter.north,
          seed.offsetMeters.east + scatter.east,
        );
        points.push({
          position: [pt.lng, pt.lat],
          weight: scatter.weight + (liveBoost > 0 ? liveBoost * 2.5 : 0),
        });
      }
    }

    // Also inject exact live customer coordinates for orders whose profile pocket isn't in store filter
    for (const order of relevantOrders) {
      const profile = CUSTOMER_PROFILES.find((p) => p.id === order.customerProfileId);
      if (!profile) continue;
      const pos = offsetLatLng(
        DEFAULT_NEIGHBORHOOD_CENTER,
        profile.offsetMeters.north,
        profile.offsetMeters.east,
      );
      points.push({
        position: [pos.lng, pos.lat],
        weight: 6,
      });
    }

    computedList.sort((a, b) => b.totalOrders - a.totalOrders);

    const volume = computedList.reduce((acc, h) => acc + h.totalOrders, 0);
    return {
      hotspots: computedList,
      heatPoints: points,
      totalOrderVolume: volume,
      liveSessionOrderCount: relevantOrders.length,
    };
  }, [orders, scope, focusedStoreId, focusedStorePos]);

  const deckLayers = useMemo<LayersList>(() => {
    if (webglFailed || heatPoints.length === 0) return [];
    return [
      new HeatmapLayer<HeatmapPoint>({
        id: `padosimart-order-heatmap-${scope}-${focusedStoreId}`,
        data: heatPoints,
        getPosition: (d) => d.position,
        getWeight: (d) => d.weight,
        radiusPixels: 52,
        intensity: 1.35,
        threshold: 0.04,
        opacity: 0.82,
        colorRange: HEATMAP_COLOR_RANGE,
      }),
    ];
  }, [heatPoints, scope, focusedStoreId, webglFailed]);

  const selectedHotspot = useMemo(
    () => hotspots.find((h) => h.id === selectedHotspotId) ?? null,
    [hotspots, selectedHotspotId],
  );

  const topHotspot = hotspots[0] ?? null;

  const handleFocusHotspot = (hotspot: ComputedHotspot) => {
    setSelectedHotspotId(hotspot.id);
    setPanTarget({ ...hotspot.position });
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D97706] shrink-0" />
            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900">
              Neighborhood Order Hotspot Mini-Heatmap
            </h2>
            {liveSessionOrderCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 whitespace-nowrap">
                +{liveSessionOrderCount} live today
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            7-day + live order origin density within 500m · Click any demand pocket to inspect peak hours
          </p>
        </div>

        {/* Scope Filter Switch */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setScope('cluster');
              setSelectedHotspotId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              scope === 'cluster'
                ? 'bg-white text-[#0F766E] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All 500m Cluster
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('store');
              setSelectedHotspotId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              scope === 'store'
                ? 'bg-white text-[#0F766E] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {focusedStore.shortName} Only
          </button>
        </div>
      </div>

      {/* Main Split Content: Left Mini-Heatmap, Right Ranked Demand Pockets */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Mini-Heatmap Canvas (Explicit height per CF2) */}
        <div className="lg:col-span-7 relative h-[280px] sm:h-[310px] bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-100">
          {loading ? (
            <div className="w-full h-full flex items-center justify-center text-xs font-medium text-slate-500">
              Loading Neighborhood Heatmap...
            </div>
          ) : !apiKey ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 bg-slate-50">
              <StoreIcon className="w-7 h-7 text-slate-400" />
              <div className="text-xs font-bold text-slate-800">
                Google Maps API Key Required
              </div>
              <p className="text-[11px] text-slate-500 max-w-xs">
                Enable Google Maps in AI Studio settings to render the live neighborhood order heatmap.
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
                defaultCenter={DEFAULT_NEIGHBORHOOD_CENTER}
                defaultZoom={15.5}
                gestureHandling="cooperative"
                streetViewControl={false}
                mapTypeControl={false}
                fullscreenControl={false}
                style={{ width: '100%', height: '100%' }}
              >
                <MiniHeatmapPanSync target={panTarget} />

                {/* 500m Neighborhood Delivery Zone Ring */}
                <Circle
                  center={DEFAULT_NEIGHBORHOOD_CENTER}
                  radius={500}
                  strokeColor="#0F766E"
                  strokeOpacity={0.45}
                  strokeWeight={1.5}
                  fillColor="#0F766E"
                  fillOpacity={0.03}
                />

                {/* Modern Deck.gl HeatmapLayer when WebGL2 is available */}
                {!webglFailed && deckLayers.length > 0 && (
                  <DeckGlOverlay
                    layers={deckLayers}
                    onError={() => setWebglFailed(true)}
                  />
                )}

                {/* Graceful Concentric Circle Heat Fallback (for headless / non-WebGL2 environments per CF3) */}
                {webglFailed &&
                  hotspots.map((hotspot) => {
                    const intensityRatio = topHotspot
                      ? hotspot.totalOrders / Math.max(1, topHotspot.totalOrders)
                      : 0.5;
                    const outerColor = intensityRatio >= 0.7 ? '#EF4444' : '#F59E0B';
                    const coreColor = intensityRatio >= 0.7 ? '#B91C1C' : '#EA580C';
                    return (
                      <Fragment key={`fallback-heat-${hotspot.id}`}>
                        <Circle
                          center={hotspot.position}
                          radius={75 + Math.round(intensityRatio * 45)}
                          strokeWeight={0}
                          fillColor={outerColor}
                          fillOpacity={0.22 + intensityRatio * 0.16}
                        />
                        <Circle
                          center={hotspot.position}
                          radius={35 + Math.round(intensityRatio * 20)}
                          strokeWeight={0}
                          fillColor={coreColor}
                          fillOpacity={0.38 + intensityRatio * 0.2}
                        />
                      </Fragment>
                    );
                  })}

                {/* Focused Kirana Store Pin */}
                <AdvancedMarker
                  position={focusedStorePos}
                  title={`${focusedStore.name} (Your Store)`}
                  zIndex={40}
                >
                  <Pin
                    background="#0F766E"
                    borderColor="#115E59"
                    glyphColor="#FFFFFF"
                    scale={1.05}
                    glyphText={focusedStore.shortName[0]}
                  />
                </AdvancedMarker>

                {/* Clickable Hotspot Pocket Badges */}
                {hotspots.map((hotspot, idx) => {
                  const isTop = idx === 0;
                  const isSelected = selectedHotspotId === hotspot.id;
                  return (
                    <AdvancedMarker
                      key={hotspot.id}
                      position={hotspot.position}
                      title={`${hotspot.label}: ${hotspot.totalOrders} orders`}
                      onClick={() => handleFocusHotspot(hotspot)}
                      zIndex={isSelected ? 50 : isTop ? 35 : 25}
                    >
                      <button
                        type="button"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shadow-sm border transition-transform cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-slate-900 text-white border-[#F59E0B] scale-110'
                            : isTop
                              ? 'bg-rose-600 text-white border-white'
                              : 'bg-white/95 text-slate-900 border-amber-400'
                        }`}
                      >
                        {hotspot.totalOrders}
                      </button>
                    </AdvancedMarker>
                  );
                })}

                {/* InfoWindow for Selected Hotspot Pocket */}
                {selectedHotspot && (
                  <InfoWindow
                    position={selectedHotspot.position}
                    maxWidth={230}
                    onCloseClick={() => setSelectedHotspotId(null)}
                  >
                    <div className="p-1 text-slate-900 space-y-1">
                      <div className="font-display font-bold text-xs text-slate-900">
                        {selectedHotspot.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {selectedHotspot.landmark}
                      </div>
                      <div className="text-[11px] font-mono font-bold text-rose-700 tabular-nums">
                        {selectedHotspot.totalOrders} orders (7d)
                        {selectedHotspot.liveOrders > 0
                          ? ` · +${selectedHotspot.liveOrders} live`
                          : ''}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Peak: <span className="font-semibold text-slate-800">{selectedHotspot.peakWindow}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Top basket: <span className="font-semibold text-[#0F766E]">{selectedHotspot.topItem}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 pt-0.5 border-t border-slate-100">
                        {selectedHotspot.distanceFromStoreMeters}m from {focusedStore.shortName}
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          )}

          {/* Floating Thermal Scale Legend */}
          <div className="absolute bottom-2.5 left-2.5 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-xs flex items-center gap-2 pointer-events-none">
            <span className="text-[10px] font-semibold text-slate-600">Low</span>
            <div className="w-16 h-2 rounded-full bg-gradient-to-r from-teal-400 via-amber-400 to-red-600" />
            <span className="text-[10px] font-semibold text-rose-700">Peak</span>
          </div>
        </div>

        {/* Right Panel: Top Demand Pockets & Helper Dispatch Insight */}
        <div className="lg:col-span-5 p-4 flex flex-col justify-between gap-3 bg-slate-50/40">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-900">
                Top Demand Pockets
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                {totalOrderVolume} total orders
              </span>
            </div>

            <div className="space-y-2">
              {hotspots.slice(0, 4).map((hotspot, index) => {
                const sharePct =
                  totalOrderVolume > 0
                    ? Math.round((hotspot.totalOrders / totalOrderVolume) * 100)
                    : 0;
                const isSelected = selectedHotspotId === hotspot.id;

                return (
                  <button
                    key={hotspot.id}
                    type="button"
                    onClick={() => handleFocusHotspot(hotspot)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0F766E] bg-teal-50/60 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-4 h-4 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                              index === 0
                                ? 'bg-rose-600 text-white'
                                : index === 1
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-teal-100 text-[#0F766E]'
                            }`}
                          >
                            {index + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {hotspot.label}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{hotspot.peakWindow}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{hotspot.distanceFromStoreMeters}m</span>
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-xs text-slate-900 tabular-nums">
                          {hotspot.totalOrders} orders
                        </div>
                        <div className="text-[10px] font-semibold text-[#0F766E] tabular-nums">
                          {sharePct}% share
                        </div>
                      </div>
                    </div>

                    {/* Mini Density Bar */}
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          index === 0
                            ? 'bg-gradient-to-r from-amber-500 to-rose-600'
                            : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${Math.max(12, Math.min(100, sharePct * 2.2))}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actionable Helper Staging Tip */}
          {topHotspot && (
            <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2.5 flex items-start gap-2">
              <Navigation className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0" />
              <div className="text-[11px] text-amber-950 leading-relaxed">
                <span className="font-bold">Helper Tip ({focusedStore.helperName}):</span>{' '}
                Highest order density at <span className="font-semibold">{topHotspot.label}</span> during{' '}
                <span className="font-semibold">{topHotspot.peakWindow}</span> — pre-pack{' '}
                <span className="font-semibold">{topHotspot.topItem}</span> for 5-min batch walks.
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
