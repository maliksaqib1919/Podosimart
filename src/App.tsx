import { useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { AIEngineModal } from './components/AIEngineModal';
import { CustomerView } from './components/CustomerView';
import { EconomicsView } from './components/EconomicsView';
import { Footer } from './components/Footer';
import { InfoHubView } from './components/InfoHubView';
import { MerchantView } from './components/MerchantView';
import { Navbar } from './components/Navbar';
import { StoreProvider, useStore } from './context/StoreContext';

function ToastBanner() {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'emerald'
      ? 'bg-slate-900 text-white border-teal-500/40'
      : toast.tone === 'amber'
        ? 'bg-amber-950 text-amber-50 border-amber-400/40'
        : 'bg-slate-800 text-white border-slate-600';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 right-4 z-50 max-w-sm w-[calc(100vw-2rem)]"
    >
      <div
        className={`rounded-xl border px-4 py-3 shadow-lg flex items-start gap-3 ${toneClasses}`}
      >
        {toast.tone === 'emerald' ? (
          <CheckCircle2 className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
        ) : (
          <Info className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold leading-snug">{toast.title}</div>
          {toast.subtitle && (
            <div className="text-[11px] opacity-85 mt-0.5 leading-snug">
              {toast.subtitle}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="opacity-70 hover:opacity-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function PadosiMartShell() {
  const { activeTab } = useStore();
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const isInfoHub = activeTab === 'settings' || activeTab === 'about' || activeTab === 'help';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Navbar onOpenAISettings={() => setAiModalOpen(true)} />
      <main className="flex-1">
        {activeTab === 'customer' && <CustomerView />}
        {activeTab === 'merchant' && <MerchantView />}
        {activeTab === 'economics' && <EconomicsView />}
        {isInfoHub && <InfoHubView />}
      </main>
      <Footer />
      <ToastBanner />
      <AIEngineModal open={aiModalOpen} onClose={() => setAiModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <PadosiMartShell />
    </StoreProvider>
  );
}
