import { useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  BarChart3,
  Check,
  ChevronDown,
  Cpu,
  Globe,
  HelpCircle,
  History,
  Info,
  Settings,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { getOrderHistoryStrings, LANGUAGE_OPTIONS } from '../i18n/translations';
import type { ActiveTab } from '../types';

interface NavbarProps {
  onOpenAISettings: () => void;
  onOpenLiveVoice: () => void;
}

export function Navbar({ onOpenAISettings, onOpenLiveVoice }: NavbarProps) {
  const {
    activeTab,
    setActiveTab,
    orders,
    settings,
    updateSettings,
    serverAIStatus,
    latestOrderPing,
    unacknowledgedOrderIds,
  } = useStore();
  const { language, setLanguage, languageMeta, t } = useLanguage();

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [langMenuOpen]);

  const pendingMerchantOrders = orders.reduce(
    (count, order) =>
      count + order.splits.filter((s) => s.status !== 'delivered').length,
    0,
  );

  const hasLivePing = Boolean(latestOrderPing) || unacknowledgedOrderIds.length > 0;

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;
  const aiLabel = isGeminiActive ? t.nav.aiPowered : t.nav.aiLocal;

  const orderHistoryStrings = getOrderHistoryStrings(language);

  const tabs: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: typeof ShoppingBag }> = [
    { id: 'customer', label: t.nav.customerTab, shortLabel: t.nav.customerShort, icon: ShoppingBag },
    {
      id: 'orders',
      label: orderHistoryStrings.tabLabel,
      shortLabel: orderHistoryStrings.tabShortLabel,
      icon: History,
    },
    { id: 'merchant', label: t.nav.merchantTab, shortLabel: t.nav.merchantShort, icon: Store },
    { id: 'economics', label: t.nav.economicsTab, shortLabel: t.nav.economicsShort, icon: BarChart3 },
  ];

  const utilityTabs: Array<{ id: 'about' | 'help' | 'settings'; label: string; icon: typeof Info }> = [
    { id: 'about', label: t.nav.aboutUs, icon: Info },
    { id: 'help', label: t.nav.help, icon: HelpCircle },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => handleNavigate('customer')}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shadow-sm shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg leading-tight tracking-tight text-slate-900 whitespace-nowrap">
                PadosiMart
              </div>
              <div className="text-[11px] font-medium text-slate-500 leading-tight truncate max-w-[120px] sm:max-w-[190px] xl:max-w-[260px]">
                {t.nav.brandSubtitle}
              </div>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary sections"
            className="hidden lg:flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavigate(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0F766E] shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.id === 'merchant' && (pendingMerchantOrders > 0 || hasLivePing) && (
                    <span className="relative ml-0.5 inline-flex items-center">
                      {hasLivePing && (
                        <span className="animate-ping absolute -inset-0.5 rounded-md bg-[#F59E0B] opacity-75" />
                      )}
                      <span className="relative px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[#F59E0B] text-slate-950 rounded-md tabular-nums">
                        {pendingMerchantOrders > 0 ? pendingMerchantOrders : 'NEW'}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Actions: Dukandar Mode Toggle + Language Switcher + Utility Icons + Live Voice + AI Engine */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Clean Dukandar Mode / Customer View Toggle */}
            <button
              type="button"
              onClick={() => handleNavigate(activeTab === 'dukandar' ? 'customer' : 'dukandar')}
              title={
                activeTab === 'dukandar'
                  ? 'Switch back to Customer View'
                  : 'Open Live Realtime Dukandar Panel'
              }
              className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'dukandar'
                  ? 'bg-[#F59E0B] border-amber-500 text-slate-950 shadow-xs'
                  : 'bg-amber-50/80 hover:bg-amber-100 border-amber-200 text-amber-950'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>{activeTab === 'dukandar' ? 'Customer View' : 'Dukandar Mode'}</span>
            </button>

            {/* Global Multi-Language Switcher */}
            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={langMenuOpen}
                aria-label={t.nav.languageLabel}
                title={`${t.nav.languageLabel}: ${languageMeta.nativeLabel}`}
                className="flex items-center gap-1 px-2.5 py-2 rounded-lg border border-teal-200 bg-teal-50/80 hover:bg-teal-100 text-xs font-semibold text-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{languageMeta.nativeLabel}</span>
                <span className="sm:hidden">{languageMeta.shortCode}</span>
                <ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
              </button>

              {langMenuOpen && (
                <div
                  role="listbox"
                  aria-label={t.nav.languageLabel}
                  className="absolute right-0 mt-2 w-48 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50"
                >
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const isSelected = opt.code === language;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setLanguage(opt.code);
                          updateSettings({ speechLang: opt.speechLang });
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50 text-[#0F766E] font-bold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <div>
                          <div className="leading-tight">{opt.nativeLabel}</div>
                          <div className="text-[10px] text-slate-400 font-normal">
                            {opt.englishName}
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-0.5">
              {utilityTabs.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => handleNavigate(item.id)}
                    className={`flex items-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="hidden 2xl:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Voice Conversation Button */}
            <button
              type="button"
              onClick={onOpenLiveVoice}
              title={t.nav.liveVoice}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AudioWaveform className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.nav.liveVoice}</span>
            </button>

            {/* AI Engine Settings Trigger */}
            <button
              type="button"
              onClick={onOpenAISettings}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
              <span className="hidden xl:inline">{aiLabel}</span>
              <span className="xl:hidden">AI</span>
            </button>
          </div>
        </div>

        {/* Tablet Nav Strip */}
        <div className="hidden md:flex lg:hidden border-t border-slate-100 px-4 py-1.5 bg-slate-50/70 justify-center">
          <div className="flex items-center gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavigate(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#0F766E] text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'merchant' && (pendingMerchantOrders > 0 || hasLivePing) && (
                    <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
                      {hasLivePing && (
                        <span className="w-2 h-2 rounded-full bg-[#F59E0B] animate-ping" />
                      )}
                      <span>({pendingMerchantOrders})</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[#0F766E] bg-teal-50/70' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="whitespace-nowrap truncate max-w-full">{tab.shortLabel}</span>
                {tab.id === 'merchant' && (pendingMerchantOrders > 0 || hasLivePing) && (
                  <span className="absolute top-1 right-2 flex items-center justify-center">
                    {hasLivePing && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-md bg-[#F59E0B] opacity-75" />
                    )}
                    <span className="relative min-w-[18px] h-[18px] px-1 rounded-md bg-[#F59E0B] text-slate-950 font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {pendingMerchantOrders > 0 ? pendingMerchantOrders : '!'}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className={`relative flex flex-col items-center justify-center py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
              activeTab === 'settings' || activeTab === 'about' || activeTab === 'help'
                ? 'text-[#0F766E] bg-teal-50/70'
                : 'text-slate-500'
            }`}
          >
            <Settings className="w-4 h-4 mb-0.5" />
            <span className="whitespace-nowrap truncate max-w-full">{t.nav.settings}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
