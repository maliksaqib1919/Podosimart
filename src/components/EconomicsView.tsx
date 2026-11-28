import { useMemo, useState } from 'react';
import {
  Building2,
  Coins,
  Footprints,
  IndianRupee,
  Landmark,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { DARK_STORE_FEES } from '../data/seed';
import { getSubscriptionStrings } from '../i18n/translations';

const HERO_IMG_PATH = '/src/assets/images/kirana_impact_hero_1795810950405.jpg';

export function EconomicsView() {
  const { stores, subscribedStores } = useStore();
  const { language } = useLanguage();
  const subText = useMemo(() => getSubscriptionStrings(language), [language]);

  const [cartValue, setCartValue] = useState<number>(300);
  const [imgError, setImgError] = useState(false);

  // Transparent Unit Economics Formulas
  const darkStoreExtra = DARK_STORE_FEES.totalExtra; // ₹15 Handling + ₹25 Delivery + ₹20 Surge
  const darkStoreTotal = cartValue + darkStoreExtra;
  const padosiTotal = cartValue;
  const customerSavingsPerOrder = darkStoreExtra;
  const customerMonthlySavings = customerSavingsPerOrder * 20; // ~20 neighborhood top-up orders/mo

  // Kirana retains ~18% retail margin on MRP, 0% commission vs ~22% aggregator/dark-store loss
  const kiranaMarginRate = 0.18;
  const kiranaProfitPerOrder = Math.round(cartValue * kiranaMarginRate);
  const kiranaMonthlyOrders = 450; // 15 walk orders/day per Kirana
  const kiranaMonthlyGrossProfit = kiranaProfitPerOrder * kiranaMonthlyOrders;
  const kiranaSaasFee = 499;
  const kiranaNetMonthlyKept = kiranaMonthlyGrossProfit - kiranaSaasFee;
  const aggregatorCommissionBurn = Math.round(cartValue * 0.22 * kiranaMonthlyOrders);

  // Neighborhood 100-family monthly economy retention
  const neighborhoodMonthlyGMV = cartValue * 15 * 100;

  const padosiBarPct = Math.round((padosiTotal / darkStoreTotal) * 100);

  const pillars = [
    {
      icon: Building2,
      title: 'Zero Godowns',
      metric: '₹0 Dark-Store Capex',
      compare: 'vs ₹1.8L/mo warehouse rent & cold-chain burn',
      body: 'Existing neighborhood Kirana shelves act as our hyperlocal fulfillment nodes. Zero real estate lease, zero inventory wastage, instant launch in any Tier-2 or Tier-3 town.',
    },
    {
      icon: Footprints,
      title: 'Zero Bike Fleet',
      metric: '500m Walk Delivery',
      compare: 'vs ₹38–₹55 per-order gig rider & petrol cost',
      body: 'Orders stay inside a 500m walking radius and are delivered in 6–10 minutes on foot by the store’s existing helper (Raju, Sonu, Chotu) during idle counter hours.',
    },
    {
      icon: Coins,
      title: 'Zero Commission (Flat ₹499/mo)',
      metric: '100% Margin Retained',
      compare: 'vs 18–25% commission extracted by aggregators',
      body: 'Instead of taxing every packet of milk and atta, PadosiMart runs on transparent Kirana SaaS (₹499/month flat) — aligning incentives with India’s 1.3 Crore Dukaandars.',
    },
    {
      icon: Landmark,
      title: '100% Local Economy Retention',
      metric: `₹${(neighborhoodMonthlyGMV / 100000).toFixed(2)}L / mo`,
      compare: 'stays inside 100 neighborhood households & shops',
      body: 'Every rupee spent on daily groceries circulates inside the local town ecosystem — supporting family-run shops, local helpers, and verified community Smart Khata.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-12 space-y-6">
      {/* EDITORIAL IMPACT HERO */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <div className="text-xs font-semibold text-[#0F766E]">
            Unit Economics & Bharat Retail Impact
          </div>
          <h1 className="mt-2 font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 [text-wrap:balance]">
            Profitable Quick Commerce for Tier-2 & Tier-3 India — without burning VC capital
          </h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-2xl">
            Dark-store quick commerce loses money below ₹500 AOV and struggles outside metros.
            PadosiMart connects 3+ existing Kiranas within 500 meters using AI Hinglish voice ordering
            and automatic split-routing — unlocking ₹0 delivery fees for families and 100% retail
            margins for Dukaandars.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 pt-5 border-t border-slate-100">
            <div>
              <div className="font-mono font-bold text-xl sm:text-2xl text-[#0F766E] tabular-nums">
                ₹0
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Dark-store capex</div>
            </div>
            <div>
              <div className="font-mono font-bold text-xl sm:text-2xl text-slate-900 tabular-nums">
                0%
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Order commission</div>
            </div>
            <div>
              <div className="font-mono font-bold text-xl sm:text-2xl text-amber-600 tabular-nums">
                500m
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Foot delivery radius</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-teal-950">
          {!imgError ? (
            <img
              src={HERO_IMG_PATH}
              alt="Neighborhood Indian Kirana store shopkeeper handing groceries to a neighbor"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-teal-100 text-center bg-gradient-to-br from-[#0F766E] to-slate-900">
              <Landmark className="w-10 h-10 mb-2 text-[#F59E0B]" />
              <div className="font-display font-bold text-base">
                1.3 Crore Kiranas · 100% Local Network
              </div>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4">
            <div className="text-xs font-semibold text-white">
              Empowering neighborhood Dukaandars with AI Voice Commerce & Smart Khata
            </div>
          </div>
        </div>
      </section>

      {/* ₹499/MONTH FLAT MERCHANT SAAS SUBSCRIPTION REVENUE HIGHLIGHT */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#115E59] to-slate-900 text-white p-5 sm:p-7 shadow-md space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FCD34D]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{subText.econSaasBadge}</span>
            </div>
            <h2 className="font-display font-bold text-xl sm:text-2xl tracking-tight text-white">
              {subText.econSaasTitle}
            </h2>
            <p className="text-xs sm:text-sm text-teal-100/90 leading-relaxed">
              {subText.econSaasSub}
            </p>
          </div>

          <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs shrink-0">
            <div className="text-[11px] font-semibold text-teal-100">
              {subText.econVsDarkStoreNote}
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-xs font-bold">
              <span className="px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                PadosiMart: 0% Cut + ₹499/mo
              </span>
              <span className="text-teal-200">vs</span>
              <span className="px-2 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/30">
                Dark Stores: 25–30% Cut
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="rounded-xl bg-white/10 border border-white/15 p-4">
            <div className="text-xs font-medium text-teal-100 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-[#FCD34D]" />
              <span>{subText.econFlatFeeLabel}</span>
            </div>
            <div className="mt-1.5 font-mono font-extrabold text-2xl text-white tabular-nums">
              ₹499<span className="text-xs font-semibold text-teal-200">/month</span>
            </div>
            <div className="text-[11px] text-teal-100/80 mt-1">
              Mandatory to list live on 500m App · 0% per-order tax
            </div>
          </div>

          <div className="rounded-xl bg-[#F59E0B] text-slate-950 p-4 shadow-xs">
            <div className="text-xs font-bold text-slate-900/80 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-slate-950" />
              <span>{subText.econ100KiranasLabel}</span>
            </div>
            <div className="mt-1.5 font-mono font-extrabold text-2xl text-slate-950 tabular-nums">
              ₹49,900<span className="text-xs font-bold text-slate-900/80">/mo</span>
            </div>
            <div className="text-[11px] font-semibold text-slate-900/85 mt-1">
              ₹5.98L+ Annual Recurring Revenue per 100 Kiranas (Zero Burn)
            </div>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/15 p-4">
            <div className="text-xs font-medium text-teal-100 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-[#FCD34D]" />
              <span>{subText.econLiveActiveLabel}</span>
            </div>
            <div className="mt-1.5 font-mono font-extrabold text-2xl text-white tabular-nums">
              {subscribedStores.length} / {stores.length}{' '}
              <span className="text-xs font-semibold text-emerald-300">
                (₹{(subscribedStores.length * 499).toLocaleString('en-IN')}/mo)
              </span>
            </div>
            <div className="text-[11px] text-teal-100/80 mt-1">
              Live synced from Merchant Subscription Gating
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE CART VALUE SLIDER SIMULATOR */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-[#0F766E]" />
              <span>Interactive Unit Economics Calculator</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Slide the neighborhood basket value (₹150 – ₹1,000) to compare Blinkit/Zepto vs PadosiMart live
            </p>
          </div>

          <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl px-4 py-2.5 shrink-0">
            <span className="text-xs font-semibold text-teal-900">Cart MRP Value</span>
            <span className="font-mono font-bold text-2xl text-[#0F766E] tabular-nums">
              ₹{cartValue}
            </span>
          </div>
        </div>

        {/* Range Slider */}
        <div className="space-y-2">
          <input
            type="range"
            min={150}
            max={1000}
            step={10}
            value={cartValue}
            onChange={(e) => setCartValue(Number(e.target.value))}
            aria-label="Cart value in rupees"
            className="w-full padosi-slider"
          />
          <div className="flex justify-between text-xs font-mono text-slate-500 tabular-nums">
            <span>₹150 (Daily Milk & Bread)</span>
            <span>₹300 (Typical Tier-2 Basket)</span>
            <span>₹600 (Weekly Staples)</span>
            <span>₹1,000 (Family Top-Up)</span>
          </div>
        </div>

        {/* Side-by-Side Comparison Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Dark-Store Apps Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Dark-Store Quick Commerce
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Blinkit / Zepto Model
                </h3>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500">Customer Pays</div>
                <div className="font-mono font-bold text-2xl text-rose-600 tabular-nums">
                  ₹{darkStoreTotal}
                </div>
              </div>
            </div>

            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full bg-rose-500 rounded-full w-full" />
            </div>

            <div className="space-y-2 text-xs font-mono tabular-nums pt-1">
              <div className="flex justify-between text-slate-600">
                <span>Grocery Basket MRP</span>
                <span>₹{cartValue}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Handling + Delivery + Surge Fees</span>
                <span>+₹{darkStoreExtra}</span>
              </div>
              <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-200">
                <span>Profit Kept by Local Kirana</span>
                <span className="font-bold text-rose-600">₹0 (Displaced)</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Aggregator Commission Drain (450 orders/mo)</span>
                <span>−₹{aggregatorCommissionBurn.toLocaleString('en-IN')}/mo</span>
              </div>
            </div>
          </div>

          {/* PadosiMart Card */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F766E]">
                  Zero-Inventory 500m Network
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  PadosiMart Model
                </h3>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-teal-800">Customer Pays</div>
                <div className="font-mono font-bold text-2xl text-[#0F766E] tabular-nums">
                  ₹{padosiTotal}
                </div>
              </div>
            </div>

            <div className="w-full h-3 rounded-full bg-teal-100 overflow-hidden">
              <div
                className="h-full bg-[#0F766E] rounded-full transition-all duration-150"
                style={{ width: `${padosiBarPct}%` }}
              />
            </div>

            <div className="space-y-2 text-xs font-mono tabular-nums pt-1">
              <div className="flex justify-between text-slate-700">
                <span>Grocery Basket MRP</span>
                <span>₹{cartValue}</span>
              </div>
              <div className="flex justify-between text-[#0F766E] font-semibold">
                <span>Handling + 500m Walk Delivery + Surge</span>
                <span>₹0 (Save ₹{customerSavingsPerOrder})</span>
              </div>
              <div className="flex justify-between text-slate-900 pt-2 border-t border-teal-200/80">
                <span>Kirana Margin Kept (18% est. · 0% Cut)</span>
                <span className="font-bold text-[#0F766E]">+₹{kiranaProfitPerOrder}/order</span>
              </div>
              <div className="flex justify-between text-teal-900">
                <span>Net Monthly Kirana Profit (after ₹499 SaaS)</span>
                <span className="font-bold">
                  ₹{kiranaNetMonthlyKept.toLocaleString('en-IN')}/mo
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Highlighted Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          <div className="rounded-xl bg-slate-900 text-white p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F59E0B] text-slate-950 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-slate-300">Family Annual Savings (20 orders/mo)</div>
              <div className="font-mono font-bold text-lg text-white tabular-nums">
                ₹{(customerMonthlySavings * 12).toLocaleString('en-IN')}/year
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0F766E] text-white p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/15 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-teal-100">Kirana Margin Kept on ₹{cartValue} Cart</div>
              <div className="font-mono font-bold text-lg text-white tabular-nums">
                ₹{kiranaProfitPerOrder} (100% Kept)
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-200/80 text-amber-950 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-amber-900">SaaS Payback for Kirana</div>
              <div className="font-mono font-bold text-lg text-slate-900 tabular-nums">
                {Math.max(1, Math.ceil(kiranaSaasFee / kiranaProfitPerOrder))} orders/month
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 VISUAL IMPACT PILLAR CARDS */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-base text-[#0F766E] tabular-nums">
                      {pillar.metric}
                    </div>
                    <div className="text-[11px] text-slate-500">{pillar.compare}</div>
                  </div>
                </div>
                <h3 className="mt-4 font-display font-bold text-lg text-slate-900">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {pillar.body}
                </p>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
