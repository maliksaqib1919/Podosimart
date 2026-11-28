import { HelpCircle, Info, Settings, Store } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { activeTab, setActiveTab } = useStore();
  const { t } = useLanguage();

  const navigate = (tab: 'customer' | 'merchant' | 'economics' | 'settings' | 'about' | 'help') => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-white border-t border-slate-200 mt-10 pb-20 md:pb-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display font-bold text-sm text-slate-900">PadosiMart</div>
            <div className="text-[11px] text-slate-500">
              {t.footer.tagline}
            </div>
          </div>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-teal-50 text-[#0F766E]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t.nav.settings}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('about')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'about'
                ? 'bg-teal-50 text-[#0F766E]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>{t.nav.aboutUs}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('help')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'help'
                ? 'bg-teal-50 text-[#0F766E]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{t.footer.helpSupport}</span>
          </button>
        </nav>
      </div>
    </footer>
  );
}
