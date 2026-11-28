import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GitBranch,
  Loader2,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { DARK_STORE_FEES, PRODUCTS } from '../data/seed';
import { buildBudgetBundleWithAI } from '../utils/aiClient';
import type { BudgetBundleResult } from '../utils/hinglishParser';

export function BudgetBundleMaker() {
  const {
    subscribedStores,
    settings,
    serverAIStatus,
    getNearestAvailableStore,
    addMultipleToCart,
    showToast,
  } = useStore();
  const { language, t } = useLanguage();

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;
  const primaryStore = subscribedStores[0] ?? null;

  const [collapsed, setCollapsed] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [bundle, setBundle] = useState<BudgetBundleResult | null>(null);

  // Dynamically compute strictly IN-STOCK catalog across subscribed nearby Kiranas
  const inStockCatalog = useMemo(() => {
    return PRODUCTS.map((p) => {
      const nearest = getNearestAvailableStore(p.id);
      if (!nearest) return null;
      return {
        id: p.id,
        name: p.name,
        packSize: p.packSize,
        price: p.price,
        category: p.category,
        nearestStore: `${nearest.shortName} (${nearest.distanceMeters}m)`,
      };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [getNearestAvailableStore]);

  const enrichedBundleItems = useMemo(() => {
    if (!bundle) return [];
    return bundle.items
      .map((entry) => {
        const product = PRODUCTS.find((p) => p.id === entry.productId);
        if (!product) return null;
        const assignedStore = getNearestAvailableStore(product.id);
        if (!assignedStore) return null;
        return {
          ...entry,
          product,
          assignedStore,
          isRerouted: Boolean(primaryStore && assignedStore.id !== primaryStore.id),
          lineTotal: product.price * entry.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [bundle, getNearestAvailableStore, primaryStore]);

  const liveBundleTotal = useMemo(
    () => enrichedBundleItems.reduce((sum, i) => sum + i.lineTotal, 0),
    [enrichedBundleItems],
  );

  const handleBuildBundle = async (overridePrompt?: string) => {
    const query = (overridePrompt ?? promptInput).trim();
    if (!query) {
      showToast(
        'Enter a budget or meal idea',
        'Try tapping "₹150 Shaam ki Chai & Snacks" or type your own ₹ budget.',
        'amber',
      );
      return;
    }

    if (inStockCatalog.length === 0) {
      showToast(
        'All neighborhood stores are out of stock',
        'Restock items in the Merchant Dashboard first.',
        'amber',
      );
      return;
    }

    setCollapsed(false);
    setIsBuilding(true);
    try {
      const result = await buildBudgetBundleWithAI(
        query,
        inStockCatalog,
        settings.aiMode,
        language,
      );
      setBundle(result);
    } finally {
      setIsBuilding(false);
    }
  };

  const handleAddEntireBundle = () => {
    if (enrichedBundleItems.length === 0) return;
    addMultipleToCart(
      enrichedBundleItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
    );
    showToast(
      `Added "${bundle?.bundleTitle ?? 'Budget Combo'}" to Cart`,
      `${enrichedBundleItems.length} in-stock items (₹${liveBundleTotal}) · Saves ₹${DARK_STORE_FEES.totalExtra} vs Dark-Store Apps!`,
      'emerald',
    );
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Collapsible Card Header */}
      <div className="px-5 py-4 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50/70 via-white to-teal-50/50 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5 text-[#D97706]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-base text-slate-900">
                {t.budget.title}
              </h2>
              <span className="text-[11px] font-semibold text-[#0F766E]">
                · {t.budget.tagline}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              {t.budget.subtitle} ({inStockCatalog.length})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{collapsed ? t.budget.expand : t.budget.collapse}</span>
          {collapsed ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="p-5 space-y-4">
          {/* Input + Submit */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleBuildBundle();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={t.budget.placeholder}
              className="flex-1 h-11 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
            />
            <button
              type="submit"
              disabled={isBuilding}
              className="h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isBuilding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              )}
              <span>{isBuilding ? t.budget.buildingCta : t.budget.buildCta}</span>
            </button>
          </form>

          {/* 3 One-Tap Quick Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-0.5">
              {t.budget.quickCombosLabel}
            </span>
            {t.budget.quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isBuilding}
                onClick={() => {
                  setPromptInput(chip);
                  void handleBuildBundle(chip);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-950 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Generated Bundle Result */}
          {bundle && enrichedBundleItems.length > 0 && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/35 p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-sm text-slate-900">
                      {bundle.bundleTitle}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#0F766E]">
                      ·{' '}
                      {bundle.engine === 'gemini'
                        ? t.nav.aiPowered
                        : isGeminiActive
                          ? 'Smart Local Combo'
                          : t.nav.aiLocal}
                    </span>
                  </div>
                  {bundle.hinglishPitch && (
                    <p className="text-xs text-slate-700 mt-0.5">{bundle.hinglishPitch}</p>
                  )}
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="font-mono font-bold text-lg text-[#0F766E] tabular-nums">
                    ₹{liveBundleTotal}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / ₹{bundle.budget}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700">
                    {t.budget.savesVsDark}
                  </div>
                </div>
              </div>

              {/* Bundle Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {enrichedBundleItems.map((item) => (
                  <div
                    key={item.productId}
                    className="rounded-xl bg-white border border-slate-200/90 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="text-xl leading-none mt-0.5 shrink-0"
                        role="img"
                        aria-label={item.product.name}
                      >
                        {item.product.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          <span className="font-mono text-[#0F766E]">{item.quantity}×</span>{' '}
                          {item.product.name}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">
                          {item.reason}
                        </div>
                        <div
                          className={`text-[10px] font-semibold mt-1 inline-flex items-center gap-1 ${
                            item.isRerouted ? 'text-amber-700' : 'text-[#0F766E]'
                          }`}
                        >
                          {item.isRerouted && <GitBranch className="w-2.5 h-2.5" />}
                          <span>
                            {item.assignedStore.shortName} ({item.assignedStore.distanceMeters}m)
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="font-mono font-bold text-xs text-slate-900 tabular-nums shrink-0">
                      ₹{item.lineTotal}
                    </span>
                  </div>
                ))}
              </div>

              {/* Action Bar */}
              <div className="pt-2 border-t border-teal-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs text-slate-700 font-medium">
                  {t.budget.footerNote}
                </div>
                <button
                  type="button"
                  onClick={handleAddEntireBundle}
                  className="h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <ShoppingBasket className="w-4 h-4" />
                  <span>{t.budget.addBundleCta} (₹{liveBundleTotal})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
