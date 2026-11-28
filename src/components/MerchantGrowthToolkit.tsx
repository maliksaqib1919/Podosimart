import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Megaphone,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { PRODUCTS } from '../data/seed';
import type { KiranaStore } from '../types';
import {
  fetchRestockAdviceWithAI,
  generateMerchantPromoWithAI,
} from '../utils/aiClient';
import {
  buildLocalMerchantPromo,
  buildLocalRestockAdvice,
  type MerchantPromoResult,
  type RestockInsightResult,
} from '../utils/hinglishParser';

interface MerchantGrowthToolkitProps {
  selectedStore: KiranaStore;
}

export function MerchantGrowthToolkit({ selectedStore }: MerchantGrowthToolkitProps) {
  const {
    inventory,
    settings,
    serverAIStatus,
    setProductsStock,
    showToast,
  } = useStore();
  const { language, t } = useLanguage();

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;

  // Dynamic out-of-stock & in-stock items for the currently selected Kirana store
  const { outOfStockProducts, inStockNames } = useMemo(() => {
    const storeInv = inventory[selectedStore.id] ?? {};
    const out = PRODUCTS.filter((p) => !storeInv[p.id]);
    const inStock = PRODUCTS.filter((p) => Boolean(storeInv[p.id])).map((p) => p.name);
    return { outOfStockProducts: out, inStockNames: inStock };
  }, [inventory, selectedStore.id]);

  // Tool A: AI Local WhatsApp Promo Generator state
  const [customDeal, setCustomDeal] = useState('');
  const [activeTrigger, setActiveTrigger] = useState<string>(t.merchant.promoTriggers[0]);
  const [isGeneratingPromo, setIsGeneratingPromo] = useState(false);
  const [promo, setPromo] = useState<MerchantPromoResult>(() =>
    buildLocalMerchantPromo(selectedStore.name, t.merchant.promoTriggers[0]),
  );

  // Sync default local promo cleanly when merchant switches stores or language
  useEffect(() => {
    const defaultTrigger = t.merchant.promoTriggers[0];
    setActiveTrigger(defaultTrigger);
    setPromo(buildLocalMerchantPromo(selectedStore.name, defaultTrigger));
  }, [selectedStore.name, language]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tool B: AI Smart Restock Alert state
  const outOfStockSignature = useMemo(
    () => `${selectedStore.id}:${outOfStockProducts.map((p) => p.id).join(',')}:${settings.aiMode}`,
    [selectedStore.id, outOfStockProducts, settings.aiMode],
  );

  const [restockInsight, setRestockInsight] = useState<RestockInsightResult>(() =>
    buildLocalRestockAdvice(
      selectedStore.name,
      outOfStockProducts.map((p) => ({ name: p.name, price: p.price })),
    ),
  );
  const [loadingRestock, setLoadingRestock] = useState(false);

  useEffect(() => {
    const items = outOfStockProducts.map((p) => ({ name: p.name, price: p.price }));
    setRestockInsight(buildLocalRestockAdvice(selectedStore.name, items));
  }, [outOfStockSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGeneratePromo = async (triggerText?: string) => {
    const chosen = (triggerText ?? customDeal).trim() || activeTrigger;
    setActiveTrigger(chosen);
    setIsGeneratingPromo(true);
    try {
      const result = await generateMerchantPromoWithAI(
        {
          storeName: selectedStore.name,
          ownerName: selectedStore.ownerName,
          trigger: chosen,
          inStockHighlights: inStockNames.slice(0, 8),
          language,
        },
        settings.aiMode,
      );
      setPromo(result);
    } finally {
      setIsGeneratingPromo(false);
    }
  };

  const handleRefreshRestockAI = async () => {
    setLoadingRestock(true);
    try {
      const result = await fetchRestockAdviceWithAI(
        selectedStore.name,
        outOfStockProducts.map((p) => ({ name: p.name, price: p.price })),
        settings.aiMode,
        language,
      );
      setRestockInsight(result);
    } finally {
      setLoadingRestock(false);
    }
  };

  const handleMarkAllRestocked = () => {
    if (outOfStockProducts.length === 0) return;
    setProductsStock(
      selectedStore.id,
      outOfStockProducts.map((p) => ({ productId: p.id, inStock: true })),
    );
    showToast(
      `Marked ${outOfStockProducts.length} item${outOfStockProducts.length > 1 ? 's' : ''} Restocked`,
      `${selectedStore.name} is now 100% in stock — Customer App routing updated live!`,
      'emerald',
    );
  };

  const whatsappOfferHref = `https://wa.me/?text=${encodeURIComponent(promo.message)}`;

  return (
    <section className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#D97706]" />
            <span>{t.merchant.growthTitle}</span>
          </h2>
          <p className="text-xs text-slate-500">
            {t.merchant.growthSub} ({selectedStore.name})
          </p>
        </div>
        <span className="text-xs font-semibold text-[#0F766E]">
          {isGeminiActive ? t.nav.aiPowered : t.nav.aiLocal}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* TOOL A: AI LOCAL WHATSAPP PROMO GENERATOR */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900">
                    {t.merchant.promoTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {t.merchant.promoSub}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#0F766E] shrink-0">
                {promo.engine === 'gemini' ? 'Gemini AI' : 'Smart Draft'}
              </span>
            </div>

            {/* 3 Quick Trigger Chips */}
            <div className="flex flex-wrap gap-1.5">
              {t.merchant.promoTriggers.map((trigger) => (
                <button
                  key={trigger}
                  type="button"
                  disabled={isGeneratingPromo}
                  onClick={() => {
                    setCustomDeal('');
                    void handleGeneratePromo(trigger);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    activeTrigger === trigger
                      ? 'bg-teal-50 border-[#0F766E] text-[#0F766E]'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {trigger}
                </button>
              ))}
            </div>

            {/* Custom Deal Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customDeal.trim()) return;
                void handleGeneratePromo(customDeal);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customDeal}
                onChange={(e) => setCustomDeal(e.target.value)}
                placeholder={t.merchant.promoCustomPlaceholder}
                className="flex-1 h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
              />
              <button
                type="submit"
                disabled={isGeneratingPromo}
                className="h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGeneratingPromo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                )}
                <span>{t.merchant.promoGenerate}</span>
              </button>
            </form>

            {/* Generated Editable WhatsApp Offer Preview */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>WhatsApp Neighborhood Broadcast Preview</span>
                <span className="text-[#0F766E]">Brand-funded &amp; Local Promos</span>
              </div>
              <textarea
                rows={4}
                value={promo.message}
                onChange={(e) =>
                  setPromo((prev) => ({ ...prev, message: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 leading-relaxed focus:outline-none focus:bg-white focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              Includes 500m free walk delivery &amp; ₹0 fee pitch
            </span>
            <a
              href={whatsappOfferHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t.merchant.promoShareWa}</span>
            </a>
          </div>
        </div>

        {/* TOOL B: AI SMART RESTOCK ALERT CARD */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    outOfStockProducts.length > 0
                      ? 'bg-amber-100 text-[#D97706]'
                      : 'bg-teal-50 text-[#0F766E]'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900">
                    {t.merchant.smartRestockTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {t.merchant.smartRestockSub} · {selectedStore.shortName}
                  </p>
                </div>
              </div>

              {outOfStockProducts.length > 0 && (
                <button
                  type="button"
                  disabled={loadingRestock}
                  onClick={() => void handleRefreshRestockAI()}
                  className="text-[11px] font-semibold text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${loadingRestock ? 'animate-spin' : ''}`}
                  />
                  <span>{loadingRestock ? 'Analyzing...' : 'AI Advice'}</span>
                </button>
              )}
            </div>

            {/* Dynamic Recommendation Banner */}
            <div
              className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                outOfStockProducts.length > 0
                  ? 'bg-amber-50/75 border-amber-200 text-amber-950'
                  : 'bg-teal-50/70 border-teal-200 text-teal-950'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5 mb-1">
                {outOfStockProducts.length > 0 ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span>
                      {outOfStockProducts.length} Out-of-Stock Item
                      {outOfStockProducts.length > 1 ? 's' : ''} Flagged at{' '}
                      {selectedStore.shortName}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                    <span>100% Catalog Stocked at {selectedStore.shortName}</span>
                  </>
                )}
              </div>
              <p>{restockInsight.recommendation}</p>
            </div>

            {/* Out-of-stock SKU Breakdown */}
            {outOfStockProducts.length > 0 ? (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">
                  Currently Out of Stock (Auto-routing orders to rival stores):
                </div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {outOfStockProducts.map((product) => (
                    <div
                      key={product.id}
                      className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span role="img" aria-label={product.name} className="text-base">
                          {product.emoji}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {product.name}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {product.packSize}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-rose-600 tabular-nums shrink-0">
                        ₹{product.price} · Out
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
                Every item in your 14-SKU catalog is currently live for 500m walk delivery. If an item runs low, toggle it off below and AI Smart Restock will flag your distributor buffer automatically.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              {outOfStockProducts.length > 0
                ? '1-tap syncs instantly to Customer App'
                : 'Ready for morning & evening peak hours'}
            </span>
            <button
              type="button"
              disabled={outOfStockProducts.length === 0}
              onClick={handleMarkAllRestocked}
              className="px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-400 disabled:bg-slate-100 disabled:text-slate-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <PackageCheck className="w-4 h-4" />
              <span>
                {outOfStockProducts.length > 0
                  ? `${t.merchant.markAllRestocked} (${outOfStockProducts.length})`
                  : t.merchant.allStocked}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
