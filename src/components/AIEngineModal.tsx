import { CheckCircle2, Cpu, Languages, RotateCcw, Volume2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface AIEngineModalProps {
  open: boolean;
  onClose: () => void;
}

export function AIEngineModal({ open, onClose }: AIEngineModalProps) {
  const { settings, updateSettings, serverAIStatus, resetDemoData, showToast, setActiveTab } = useStore();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-engine-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="ai-engine-modal-title"
                className="font-display font-bold text-base text-slate-900"
              >
                AI Engine & Voice Settings
              </h2>
              <p className="text-xs text-slate-500">
                Hinglish voice parsing & Dukaandar alerts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Server AI Status Info */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Server Gemini AI ({serverAIStatus.model})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {serverAIStatus.configured
                    ? 'Connected via secure server route. Handles complex Hinglish voice baskets, stock commands, and polite WhatsApp reminders.'
                    : 'Server Gemini credentials unavailable — running seamlessly on the built-in instant Hinglish Smart Parser.'}
                </p>
              </div>
              <CheckCircle2
                className={`w-5 h-5 shrink-0 ${
                  serverAIStatus.configured ? 'text-[#0F766E]' : 'text-[#D97706]'
                }`}
              />
            </div>
          </div>

          {/* Parser Engine Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Hinglish Parsing Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  updateSettings({ aiMode: 'auto' });
                  showToast('AI Mode: Auto (Gemini + Fallback)', undefined, 'emerald');
                }}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  settings.aiMode === 'auto'
                    ? 'border-[#0F766E] bg-teal-50/70 text-[#0F766E]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Gemini AI + Fallback</div>
                <div className="text-[11px] opacity-80 mt-0.5">Smart NLP with auto fallback</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ aiMode: 'local' });
                  showToast('AI Mode: Instant Local Parser', undefined, 'slate');
                }}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  settings.aiMode === 'local'
                    ? 'border-[#0F766E] bg-teal-50/70 text-[#0F766E]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Instant Local Parser</div>
                <div className="text-[11px] opacity-80 mt-0.5">Zero-latency offline rules</div>
              </button>
            </div>
          </div>

          {/* Voice Recognition Language */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
              <Languages className="w-3.5 h-3.5 text-slate-500" />
              <span>Voice Recognition Language</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ speechLang: 'hi-IN' })}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                  settings.speechLang === 'hi-IN'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Hinglish / Hindi (hi-IN)
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ speechLang: 'en-IN' })}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                  settings.speechLang === 'en-IN'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Indian English (en-IN)
              </button>
            </div>
          </div>

          {/* Merchant Voice Alerts */}
          <div className="flex items-center justify-between py-2 border-t border-slate-100">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-[#0F766E]" />
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Dukaandar Hinglish Voice Alerts
                </div>
                <div className="text-[11px] text-slate-500">
                  Ring chime & read new orders aloud
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.voiceAlertsEnabled}
              onClick={() =>
                updateSettings({ voiceAlertsEnabled: !settings.voiceAlertsEnabled })
              }
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                settings.voiceAlertsEnabled ? 'bg-[#0F766E]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 bg-white rounded-full shadow-xs transform transition-transform ${
                  settings.voiceAlertsEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              onClose();
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                onClose();
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              All Settings
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
