import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HISTORICAL_COMPLETED_ORDERS } from '../data/seed';
import type { KiranaStore, Order, PaymentMethod, ShopSplitOrder } from '../types';

interface MerchantOrderHistoryProps {
  selectedStore: KiranaStore;
  onBackToLive: () => void;
}

interface CompletedDeliveryEntry {
  key: string;
  order: Order;
  split: ShopSplitOrder;
  isLiveToday: boolean;
}

interface DailyChartBucket {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  codRevenue: number;
  khataRevenue: number;
  totalRevenue: number;
  deliveryCount: number;
  itemCount: number;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    const todayKey = toLocalDateKey(new Date());
    const dateKey = toLocalDateKey(d);
    const timeStr = d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (dateKey === todayKey) {
      return `Today, ${timeStr}`;
    }
    const dayStr = d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
    return `${dayStr}, ${timeStr}`;
  } catch {
    return 'Completed';
  }
}

export function MerchantOrderHistory({
  selectedStore,
  onBackToLive,
}: MerchantOrderHistoryProps) {
  const { stores, orders } = useStore();

  const [scope, setScope] = useState<'store' | 'all'>('store');
  const [chartMetric, setChartMetric] = useState<'revenue' | 'deliveries'>('revenue');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentMethod>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  // Merge newly delivered live orders with 7-day neighborhood historical completed orders
  const allCompletedEntries = useMemo<CompletedDeliveryEntry[]>(() => {
    const entries: CompletedDeliveryEntry[] = [];
    const seenOrderSplit = new Set<string>();

    const appendFromOrders = (sourceOrders: Order[], isLiveToday: boolean) => {
      for (const order of sourceOrders) {
        for (const split of order.splits) {
          if (split.status !== 'delivered') continue;
          if (scope === 'store' && split.storeId !== selectedStore.id) continue;
          const uniqueKey = `${order.id}-${split.storeId}`;
          if (seenOrderSplit.has(uniqueKey)) continue;
          seenOrderSplit.add(uniqueKey);
          entries.push({ key: uniqueKey, order, split, isLiveToday });
        }
      }
    };

    appendFromOrders(orders, true);
    appendFromOrders(HISTORICAL_COMPLETED_ORDERS, false);

    return entries.sort(
      (a, b) =>
        new Date(b.order.createdAt).getTime() - new Date(a.order.createdAt).getTime(),
    );
  }, [orders, scope, selectedStore.id]);

  // 7-day daily revenue & completed deliveries buckets
  const dailyBuckets = useMemo<DailyChartBucket[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const bucketMap = new Map<string, DailyChartBucket>();
    const orderedKeys: string[] = [];

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toLocalDateKey(d);
      orderedKeys.push(key);
      bucketMap.set(key, {
        dateKey: key,
        shortLabel:
          i === 0
            ? 'Today'
            : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        fullLabel:
          i === 0
            ? 'Today'
            : d.toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              }),
        codRevenue: 0,
        khataRevenue: 0,
        totalRevenue: 0,
        deliveryCount: 0,
        itemCount: 0,
      });
    }

    for (const entry of allCompletedEntries) {
      const d = new Date(entry.order.createdAt);
      const key = toLocalDateKey(d);
      const bucket = bucketMap.get(key);
      if (!bucket) continue;

      bucket.totalRevenue += entry.split.subtotal;
      if (entry.order.paymentMethod === 'KHATA') {
        bucket.khataRevenue += entry.split.subtotal;
      } else {
        bucket.codRevenue += entry.split.subtotal;
      }
      bucket.deliveryCount += 1;
      bucket.itemCount += entry.split.items.reduce((sum, item) => sum + item.quantity, 0);
    }

    return orderedKeys.map((k) => bucketMap.get(k)!);
  }, [allCompletedEntries]);

  // Summary metrics
  const summary = useMemo(() => {
    let totalRevenue = 0;
    let codRevenue = 0;
    let khataRevenue = 0;
    let codCount = 0;
    let khataCount = 0;
    let splitRoutedCount = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    const itemTally = new Map<
      string,
      { name: string; packSize: string; units: number; revenue: number }
    >();

    for (const entry of allCompletedEntries) {
      totalRevenue += entry.split.subtotal;
      if (entry.order.paymentMethod === 'KHATA') {
        khataRevenue += entry.split.subtotal;
        khataCount += 1;
      } else {
        codRevenue += entry.split.subtotal;
        codCount += 1;
      }
      if (entry.split.wasReroutedFromPrimary) {
        splitRoutedCount += 1;
      }
      if (entry.order.feedback) {
        ratingSum += entry.order.feedback.rating;
        ratingCount += 1;
      }
      for (const item of entry.split.items) {
        const existing = itemTally.get(item.productId);
        if (existing) {
          existing.units += item.quantity;
          existing.revenue += item.lineTotal;
        } else {
          itemTally.set(item.productId, {
            name: item.name,
            packSize: item.packSize,
            units: item.quantity,
            revenue: item.lineTotal,
          });
        }
      }
    }

    const totalDeliveries = allCompletedEntries.length;
    const avgOrderValue =
      totalDeliveries > 0 ? Math.round(totalRevenue / totalDeliveries) : 0;
    // Standard 18% aggregator commission saved by PadosiMart's 0% commission SaaS model
    const commissionSaved = Math.round(totalRevenue * 0.18);
    const avgRating = ratingCount > 0 ? ratingSum / ratingCount : null;
    const codPct =
      totalRevenue > 0 ? Math.round((codRevenue / totalRevenue) * 100) : 0;
    const khataPct = totalRevenue > 0 ? 100 - codPct : 0;

    const topItems = Array.from(itemTally.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      totalRevenue,
      codRevenue,
      khataRevenue,
      codCount,
      khataCount,
      totalDeliveries,
      avgOrderValue,
      commissionSaved,
      splitRoutedCount,
      avgRating,
      ratingCount,
      codPct,
      khataPct,
      topItems,
    };
  }, [allCompletedEntries]);

  // Filtered table rows
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCompletedEntries.filter((entry) => {
      if (paymentFilter !== 'ALL' && entry.order.paymentMethod !== paymentFilter) {
        return false;
      }
      if (selectedDayKey) {
        const key = toLocalDateKey(new Date(entry.order.createdAt));
        if (key !== selectedDayKey) return false;
      }
      if (!q) return true;
      const inItems = entry.split.items.some((i) =>
        i.name.toLowerCase().includes(q),
      );
      return (
        entry.order.id.toLowerCase().includes(q) ||
        entry.order.customerName.toLowerCase().includes(q) ||
        entry.split.storeName.toLowerCase().includes(q) ||
        entry.split.helperName.toLowerCase().includes(q) ||
        inItems
      );
    });
  }, [allCompletedEntries, paymentFilter, selectedDayKey, searchQuery]);

  // Chart scaling math
  const chartStats = useMemo(() => {
    const values = dailyBuckets.map((b) =>
      chartMetric === 'revenue' ? b.totalRevenue : b.deliveryCount,
    );
    const rawMax = Math.max(...values, chartMetric === 'revenue' ? 400 : 3);
    const niceStep =
      chartMetric === 'revenue'
        ? Math.ceil(rawMax / 4 / 50) * 50 || 100
        : Math.max(1, Math.ceil(rawMax / 4));
    const yMax = niceStep * 4;
    const avgVal =
      values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
    const peakBucket = dailyBuckets.reduce((best, curr) => {
      const bestVal = chartMetric === 'revenue' ? best.totalRevenue : best.deliveryCount;
      const currVal = chartMetric === 'revenue' ? curr.totalRevenue : curr.deliveryCount;
      return currVal > bestVal ? curr : best;
    }, dailyBuckets[0]);

    return { yMax, niceStep, avgVal, peakBucket };
  }, [dailyBuckets, chartMetric]);

  const activeDayBucket = useMemo(
    () =>
      selectedDayKey
        ? dailyBuckets.find((b) => b.dateKey === selectedDayKey) ?? null
        : null,
    [dailyBuckets, selectedDayKey],
  );

  // SVG chart dimensions
  const chartW = 680;
  const chartH = 230;
  const padLeft = 52;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const slotW = plotW / Math.max(1, dailyBuckets.length);
  const barW = Math.min(44, slotW * 0.52);

  const yTicks = [0, 1, 2, 3, 4].map((step) => step * chartStats.niceStep);
  const avgY =
    padTop + plotH - (Math.min(chartStats.avgVal, chartStats.yMax) / chartStats.yMax) * plotH;

  return (
    <div className="space-y-6">
      {/* HEADER CONTROLS: Scope & Quick Context */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">
            Completed Deliveries & Revenue Summary
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {scope === 'store'
              ? `${selectedStore.name} · 7-day completed ledger & live delivered orders`
              : `All ${stores.length} neighborhood Kirana stores · 500m cluster ledger`}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setScope('store')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'store'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {selectedStore.shortName}
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All {stores.length} Shops
          </button>
        </div>
      </section>

      {/* 4-COLUMN REVENUE SUMMARY KPI STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Completed Revenue (7d)</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-[#0F766E] tabular-nums">
            ₹{summary.totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            100% margin kept · ₹0 commission
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Completed Deliveries</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-slate-900 tabular-nums">
            {summary.totalDeliveries}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.splitRoutedCount > 0
              ? `${summary.splitRoutedCount} fulfilled via AI Split-Router`
              : 'All delivered on foot within 500m'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Average Basket Value</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-slate-900 tabular-nums">
            ₹{summary.avgOrderValue}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.avgRating !== null
              ? `${summary.avgRating.toFixed(1)}★ avg across ${summary.ratingCount} rated`
              : 'Steady daily Kirana repeat orders'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Commission Saved</div>
          <div className="mt-1.5 font-mono font-bold text-2xl text-amber-700 tabular-nums">
            ₹{summary.commissionSaved.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Saved vs 18% aggregator commission
          </div>
        </div>
      </section>

      {/* DATA VISUALIZATION CHART + BREAKDOWN GRID */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Left 2 Columns: 7-Day Interactive Revenue & Delivery Chart */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#0F766E]" />
                <span>7-Day Revenue & Fulfillment Trend</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any day bar to filter completed receipts below · Peak:{' '}
                <span className="font-semibold text-slate-700">
                  {chartStats.peakBucket?.fullLabel}
                </span>{' '}
                (
                <span className="font-mono tabular-nums font-semibold text-[#0F766E]">
                  ₹{chartStats.peakBucket?.totalRevenue ?? 0}
                </span>
                )
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chartMetric === 'revenue'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Revenue (₹)
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('deliveries')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chartMetric === 'deliveries'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deliveries
              </button>
            </div>
          </div>

          {/* Interactive Day Inspector Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            {activeDayBucket ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-slate-700">
                  <span className="font-bold text-slate-900">
                    {activeDayBucket.fullLabel}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    ₹{activeDayBucket.totalRevenue}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {activeDayBucket.deliveryCount} delivered ({activeDayBucket.itemCount} items)
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-600 font-mono tabular-nums">
                    COD ₹{activeDayBucket.codRevenue} / Khata ₹{activeDayBucket.khataRevenue}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(null)}
                  className="text-xs font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Clear day filter
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-4 text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E]" />
                    <span>Cash on Delivery</span>
                  </span>
                  {chartMetric === 'revenue' && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" />
                      <span>Smart Khata (Credit)</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t border-dashed border-slate-400" />
                    <span className="font-mono tabular-nums">
                      7d avg:{' '}
                      {chartMetric === 'revenue'
                        ? `₹${Math.round(chartStats.avgVal)}`
                        : `${chartStats.avgVal.toFixed(1)}/day`}
                    </span>
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  Click a bar to inspect that day
                </span>
              </>
            )}
          </div>

          {/* Responsive SVG Bar Chart */}
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label="7-day completed revenue and deliveries chart"
              className="w-full h-auto min-w-[460px] select-none"
            >
              {/* Horizontal gridlines + Y-axis labels */}
              {yTicks.map((tick) => {
                const y = padTop + plotH - (tick / chartStats.yMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke={tick === 0 ? '#CBD5E1' : '#E2E8F0'}
                      strokeWidth={1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {chartMetric === 'revenue' ? `₹${tick}` : tick}
                    </text>
                  </g>
                );
              })}

              {/* 7-day average dashed line */}
              {chartStats.avgVal > 0 && (
                <line
                  x1={padLeft}
                  y1={avgY}
                  x2={chartW - padRight}
                  y2={avgY}
                  stroke="#64748B"
                  strokeWidth={1.25}
                  strokeDasharray="4 4"
                />
              )}

              {/* Day Columns */}
              {dailyBuckets.map((bucket, idx) => {
                const centerX = padLeft + slotW * idx + slotW / 2;
                const barX = centerX - barW / 2;
                const isSelected = selectedDayKey === bucket.dateKey;
                const isDimmed = selectedDayKey !== null && !isSelected;

                const totalVal =
                  chartMetric === 'revenue'
                    ? bucket.totalRevenue
                    : bucket.deliveryCount;
                const totalH = (totalVal / chartStats.yMax) * plotH;
                const topY = padTop + plotH - totalH;

                const codH =
                  chartMetric === 'revenue'
                    ? (bucket.codRevenue / chartStats.yMax) * plotH
                    : totalH;
                const khataH =
                  chartMetric === 'revenue'
                    ? (bucket.khataRevenue / chartStats.yMax) * plotH
                    : 0;

                return (
                  <g
                    key={bucket.dateKey}
                    onClick={() =>
                      setSelectedDayKey((prev) =>
                        prev === bucket.dateKey ? null : bucket.dateKey,
                      )
                    }
                    className="cursor-pointer group"
                    opacity={isDimmed ? 0.42 : 1}
                  >
                    {/* Invisible wider click target */}
                    <rect
                      x={padLeft + slotW * idx + 4}
                      y={padTop}
                      width={slotW - 8}
                      height={plotH + padBottom}
                      fill={isSelected ? 'rgba(15, 118, 110, 0.06)' : 'transparent'}
                      rx={8}
                    />

                    {/* Stacked COD bar (bottom) */}
                    {codH > 0 && (
                      <rect
                        x={barX}
                        y={padTop + plotH - codH}
                        width={barW}
                        height={codH}
                        rx={khataH > 0 ? 0 : 6}
                        fill="#0F766E"
                        className="transition-opacity group-hover:opacity-90"
                      />
                    )}

                    {/* Stacked Smart Khata bar (top) */}
                    {khataH > 0 && (
                      <rect
                        x={barX}
                        y={padTop + plotH - codH - khataH}
                        width={barW}
                        height={khataH}
                        rx={6}
                        fill="#F59E0B"
                        className="transition-opacity group-hover:opacity-90"
                      />
                    )}

                    {/* Zero-value baseline indicator */}
                    {totalVal === 0 && (
                      <rect
                        x={barX}
                        y={padTop + plotH - 3}
                        width={barW}
                        height={3}
                        rx={1.5}
                        fill="#CBD5E1"
                      />
                    )}

                    {/* Value label above bar */}
                    {totalVal > 0 && (
                      <text
                        x={centerX}
                        y={Math.max(12, topY - 6)}
                        textAnchor="middle"
                        className="fill-slate-700 text-[10px] font-mono font-semibold"
                      >
                        {chartMetric === 'revenue' ? `₹${totalVal}` : totalVal}
                      </text>
                    )}

                    {/* Day X-axis label */}
                    <text
                      x={centerX}
                      y={chartH - 12}
                      textAnchor="middle"
                      className={`text-[11px] font-medium ${
                        isSelected || bucket.shortLabel === 'Today'
                          ? 'fill-slate-900 font-bold'
                          : 'fill-slate-500'
                      }`}
                    >
                      {bucket.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Column: Payment Mix & Top-Selling Completed SKUs */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-5">
          {/* Payment Mix */}
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              Payment Settlement Mix
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cash collected on doorstep vs Verified Smart Khata
            </p>

            <div className="mt-3.5 h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="h-full bg-[#0F766E] transition-all"
                style={{ width: `${summary.codPct}%` }}
                title={`Cash on Delivery: ${summary.codPct}%`}
              />
              <div
                className="h-full bg-[#F59E0B] transition-all"
                style={{ width: `${summary.khataPct}%` }}
                title={`Smart Khata: ${summary.khataPct}%`}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Cash on Delivery</div>
                <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                  ₹{summary.codRevenue.toLocaleString('en-IN')}{' '}
                  <span className="text-slate-500 font-normal">({summary.codPct}%)</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {summary.codCount} deliveries
                </div>
              </div>
              <div>
                <div className="text-slate-500">Smart Khata</div>
                <div className="font-mono font-bold text-amber-800 tabular-nums mt-0.5">
                  ₹{summary.khataRevenue.toLocaleString('en-IN')}{' '}
                  <span className="text-slate-500 font-normal">({summary.khataPct}%)</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {summary.khataCount} deliveries
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h4 className="font-display font-bold text-sm text-slate-900">
              Top-Selling Delivered Items
            </h4>
            {summary.topItems.length === 0 ? (
              <p className="text-xs text-slate-500 mt-2">
                No completed items recorded yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {summary.topItems.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">
                        <span className="font-mono text-slate-400 mr-1.5">
                          0{idx + 1}.
                        </span>
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {item.units} pack{item.units > 1 ? 's' : ''} · {item.packSize}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-[#0F766E] tabular-nums shrink-0">
                      ₹{item.revenue}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* COMPLETED DELIVERIES LEDGER TABLE */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
              <span>Completed Deliveries Ledger</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredEntries.length} of {allCompletedEntries.length} completed deliveries · Tap any row for itemized digital bill
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order, neighbor, item..."
                className="pl-8 pr-3 py-1.5 w-52 sm:w-60 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {(['ALL', 'COD', 'KHATA'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentFilter(mode)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    paymentFilter === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'ALL' ? 'All' : mode === 'COD' ? 'COD' : 'Khata'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-sm text-slate-900">
                No completed deliveries match these filters
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try clearing the day/search filter or mark an active order as Delivered in Live Operations.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              {(selectedDayKey || searchQuery || paymentFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayKey(null);
                    setSearchQuery('');
                    setPaymentFilter('ALL');
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={onBackToLive}
                className="px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Go to Live Queue</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-5 pr-3">Order & Date</th>
                  <th className="py-2.5 px-3">Neighbor</th>
                  {scope === 'all' && <th className="py-2.5 px-3">Store & Helper</th>}
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3 text-right">Rating</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEntries.map((entry) => {
                  const isExpanded = expandedKey === entry.key;
                  const itemCount = entry.split.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0,
                  );

                  return (
                    <tr
                      key={entry.key}
                      onClick={() =>
                        setExpandedKey((curr) => (curr === entry.key ? null : entry.key))
                      }
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer align-top"
                    >
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="font-mono font-bold text-slate-900">
                            #{entry.order.id}
                          </span>
                          {entry.isLiveToday && (
                            <span className="text-[10px] font-semibold text-[#0F766E]">
                              · Live
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums pl-5 mt-0.5">
                          {formatShortDate(entry.order.createdAt)}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 flex items-center gap-1">
                          <span>{entry.order.customerName}</span>
                          {entry.order.customerVerified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {entry.order.customerDistanceMeters}m · {entry.order.customerAddress}
                        </div>
                        {isExpanded && (
                          <div className="mt-2.5 pt-2 border-t border-slate-200/80 space-y-1">
                            {entry.split.items.map((item) => (
                              <div
                                key={`${entry.key}-${item.productId}`}
                                className="flex items-center justify-between gap-4 text-[11px] text-slate-700"
                              >
                                <span>
                                  <span className="font-mono text-slate-500">
                                    {item.quantity}×
                                  </span>{' '}
                                  {item.name} ({item.packSize})
                                </span>
                                <span className="font-mono tabular-nums font-semibold">
                                  ₹{item.lineTotal}
                                </span>
                              </div>
                            ))}
                            {entry.order.feedback?.comment && (
                              <div className="pt-1.5 text-[11px] text-slate-600 italic">
                                &ldquo;{entry.order.feedback.comment}&rdquo;
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {scope === 'all' && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-medium text-slate-800">
                            {entry.split.storeName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Helper: {entry.split.helperName}
                          </div>
                        </td>
                      )}

                      <td className="py-3 px-3">
                        <div className="font-mono tabular-nums text-slate-800">
                          {itemCount} unit{itemCount > 1 ? 's' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {entry.split.items.map((i) => i.name).join(', ')}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            entry.order.paymentMethod === 'KHATA'
                              ? 'text-amber-800'
                              : 'text-[#0F766E]'
                          }`}
                        >
                          {entry.order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'COD'}
                        </span>
                        {entry.split.wasReroutedFromPrimary && (
                          <div className="text-[10px] text-slate-500">Split-routed</div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap font-mono tabular-nums">
                        {entry.order.feedback ? (
                          <span className="inline-flex items-center justify-end gap-1 font-semibold text-slate-800">
                            <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                            <span>{entry.order.feedback.rating}.0</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="font-mono font-bold text-sm text-[#0F766E] tabular-nums">
                          ₹{entry.split.subtotal}
                        </div>
                        <div className="text-[10px] text-slate-500">0% fee</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
