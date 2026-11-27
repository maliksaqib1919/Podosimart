import {
  BarChart3,
  Cpu,
  HelpCircle,
  Info,
  Settings,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ActiveTab } from '../types';

interface NavbarProps {
  onOpenAISettings: () => void;
}

export function Navbar({ onOpenAISettings }: NavbarProps) {
  const { activeTab, setActiveTab, orders, settings, serverAIStatus } = useStore();

  const pendingMerchantOrders = orders.reduce(
    (count, order) =>
      count + order.splits.filter((s) => s.status !== 'delivered').length,
    0,
  );

  const isGeminiActive = settings.aiMode === 'auto' && serverAIStatus.configured;
  const aiLabel = isGeminiActive
    ? 'Powered by Gemini AI'
    : 'AI Engine · Local';

  const tabs: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: typeof ShoppingBag }> = [
    { id: 'customer', label: 'Customer App', shortLabel: 'Shopper', icon: ShoppingBag },
    { id: 'merchant', label: 'Merchant App (Dukaandar)', shortLabel: 'Dukaandar', icon: Store },
    { id: 'economics', label: 'Unit Economics & Impact', shortLabel: 'Impact', icon: BarChart3 },
  ];

  const utilityTabs: Array<{ id: 'about' | 'help' | 'settings'; label: string; icon: typeof Info }> = [
    { id: 'about', label: 'About Us', icon: Info },
    { id: 'help', label: 'Help', icon: HelpCircle },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => handleNavigate('customer')}
            className="flex items-center gap-2.5 sm:gap-3 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shadow-sm shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg leading-tight tracking-tight text-slate-900 whitespace-nowrap">
                PadosiMart
              </div>
              <div className="text-[11px] font-medium text-slate-500 leading-tight truncate max-w-[140px] sm:max-w-[220px] xl:max-w-none">
                Zero-Inventory Quick Commerce · 500m Walk Delivery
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
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0F766E] shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.id === 'merchant' && pendingMerchantOrders > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[#F59E0B] text-slate-950 rounded-md tabular-nums">
                      {pendingMerchantOrders}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Actions: About, Help, Settings + AI Engine */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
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
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="hidden xl:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* AI Engine Settings Trigger */}
            <button
              type="button"
              onClick={onOpenAISettings}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
              <span className="hidden sm:inline">{aiLabel}</span>
              <span className="sm:hidden">AI</span>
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#0F766E] text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'merchant' && pendingMerchantOrders > 0 && (
                    <span className="font-mono font-bold tabular-nums">
                      ({pendingMerchantOrders})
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
        <div className="grid grid-cols-4 gap-1">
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
                <span className="whitespace-nowrap">{tab.shortLabel}</span>
                {tab.id === 'merchant' && pendingMerchantOrders > 0 && (
                  <span className="absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-md bg-[#F59E0B] text-slate-950 font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingMerchantOrders}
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
            <span className="whitespace-nowrap">Settings</span>
          </button>
        </div>
      </nav>
    </>
  );
}
