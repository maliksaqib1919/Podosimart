import { useEffect, useState } from 'react';
import { AudioWaveform, CheckCircle2, Info, Store, X } from 'lucide-react';
import { AIEngineModal } from './components/AIEngineModal';
import { CustomerView } from './components/CustomerView';
import { DukandarPanel } from './components/DukandarPanel';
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
import { stopAllAudio } from './utils/audio';

function ToastBanner() {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;

  if (toast.kind === 'dukandar') {
    const accentBorder =
      toast.tone === 'amber'
        ? 'border-amber-300/90 ring-amber-400/20'
        : 'border-teal-300/80 ring-teal-500/15';

    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-20 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] animate-[fadeIn_0.25s_ease-out]"
      >
        <div
          className={`rounded-2xl bg-white/95 backdrop-blur-md border ${accentBorder} ring-4 px-3.5 py-3 shadow-xl flex items-start gap-3 text-slate-900`}
        >
          {toast.storeAvatarSrc ? (
            <img
              src={toast.storeAvatarSrc}
              alt={toast.storeName || toast.title}
              className="w-10 h-10 rounded-xl object-cover border border-teal-200 shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-[#0F766E]" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-900 truncate">
                {toast.storeName || toast.title}
              </span>
              {toast.stageTag && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-[#0F766E] border border-teal-200/80 shrink-0">
                  {toast.stageTag}
                </span>
              )}
            </div>
            {toast.subtitle && (
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                {toast.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 p-0.5 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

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

  // Immediately silence any active AI voice audio when switching screens or backgrounding on mobile
  useEffect(() => {
    stopAllAudio();
  }, [activeTab]);

  useEffect(() => {
    const handleBackground = () => {
      if (document.visibilityState === 'hidden') {
        stopAllAudio();
      }
    };
    const handlePageHide = () => stopAllAudio();
    document.addEventListener('visibilitychange', handleBackground);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleBackground);
      window.removeEventListener('pagehide', handlePageHide);
    };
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
        {activeTab === 'dukandar' && <DukandarPanel />}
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
