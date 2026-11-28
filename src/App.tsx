import { useEffect, useState } from 'react';
import { AudioWaveform, CheckCircle2, Info, X } from 'lucide-react';
import { AIEngineModal } from './components/AIEngineModal';
import { CustomerView } from './components/CustomerView';
import { EconomicsView } from './components/EconomicsView';
import { Footer } from './components/Footer';
import { InfoHubView } from './components/InfoHubView';
import { LiveOrderTrackingScreen } from './components/LiveOrderTrackingScreen';
import { LiveVoiceAssistant } from './components/LiveVoiceAssistant';
import { MerchantView } from './components/MerchantView';
import { Navbar } from './components/Navbar';
import { OrderHistoryView } from './components/OrderHistoryView';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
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
  const { activeTab, trackingOrderId, setTrackingOrderId } = useStore();
  const { t } = useLanguage();
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const isInfoHub = activeTab === 'settings' || activeTab === 'about' || activeTab === 'help';

  return (
    <div className="min-h-screen padosi-canvas text-slate-900 flex flex-col">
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
      <Navbar
        onOpenAISettings={() => setAiModalOpen(true)}
        onOpenLiveVoice={() => setLiveVoiceOpen(true)}
      />
      <main className="flex-1">
        {activeTab === 'customer' &&
          (trackingOrderId ? (
            <LiveOrderTrackingScreen
              orderId={trackingOrderId}
              onBack={() => setTrackingOrderId(null)}
            />
          ) : (
            <CustomerView />
          ))}
        {activeTab === 'orders' && <OrderHistoryView />}
        {activeTab === 'merchant' && <MerchantView />}
        {activeTab === 'economics' && <EconomicsView />}
        {isInfoHub && <InfoHubView />}
      </main>
      <Footer />

      {/* Floating Live Voice AI Quick Button */}
      <button
        type="button"
        onClick={() => setLiveVoiceOpen(true)}
        aria-label="Open PadosiMart Live Voice Conversation"
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 px-4 py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white shadow-lg border border-teal-500/40 flex items-center gap-2 text-xs font-bold transition-all cursor-pointer"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F59E0B] opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#F59E0B]" />
        </span>
        <AudioWaveform className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">{t.assistant.floatingCta}</span>
      </button>

      <ToastBanner />
      <AIEngineModal open={aiModalOpen} onClose={() => setAiModalOpen(false)} />
      <LiveVoiceAssistant open={liveVoiceOpen} onClose={() => setLiveVoiceOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <StoreProvider>
        <PadosiMartShell />
      </StoreProvider>
    </LanguageProvider>
  );
}
