import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Footprints,
  HeartHandshake,
  HelpCircle,
  Info,
  Languages,
  MapPin,
  MessageCircle,
  Mic,
  PhoneCall,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import {
  ASSISTANT_VOICE_PROFILES,
  CUSTOMER_PROFILES,
  KIRANA_STORES,
  PRODUCTS,
} from '../data/seed';
import {
  getAssistantGreetingSample,
  LANGUAGE_OPTIONS,
} from '../i18n/translations';
import type { ActiveTab } from '../types';
import { playHumanSpeech, playSoftNotificationBell } from '../utils/audio';

interface FAQItem {
  id: string;
  category: 'Shopper' | 'Dukaandar' | 'AI & Voice' | 'Khata & Payments';
  question: string;
  answer: string;
  actionLabel?: string;
  actionTab?: ActiveTab;
}

const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'voice-order',
    category: 'AI & Voice',
    question: 'How do I place an order using Hinglish voice or text?',
    answer:
      'Open the Customer App, tap the mic button (or type directly in the Hinglish Voice-to-Cart bar) and say something natural like "2 packet doodh, 1 bread aur 1 aata bhej do". PadosiMart maps Hinglish words such as doodh, aata, namak, tel, anda, and chai patti straight to your neighborhood catalog.',
    actionLabel: 'Try Voice-to-Cart',
    actionTab: 'customer',
  },
  {
    id: 'split-router',
    category: 'Shopper',
    question: 'Why did my basket split across two nearby Kirana stores?',
    answer:
      'When your nearest store (Sharma Kirana, 180m) is out of stock on an item like Amul Milk or Harvest Gold Bread, our AI Smart Split-Router automatically routes only that missing item to the next closest shop with stock (like Gupta General Store, 310m) — with ₹0 extra delivery or handling fee.',
    actionLabel: 'Check Router Setting',
    actionTab: 'settings',
  },
  {
    id: 'khata-locked',
    category: 'Khata & Payments',
    question: 'Why is Smart Khata (Credit) locked for Guest users?',
    answer:
      'Smart Khata digitizes trusted neighborhood credit. Only Verified Neighbors (such as Ramesh Verma) who are approved by their local Kirana store can check out on Khata. Guest / New Users can still order seamlessly via Cash on Delivery (COD) with ₹0 delivery charges.',
    actionLabel: 'Switch Default Profile',
    actionTab: 'settings',
  },
  {
    id: 'merchant-voice-stock',
    category: 'Dukaandar',
    question: 'How can a Dukaandar update shop inventory using voice?',
    answer:
      'In the Merchant App (Dukaandar), tap the Voice Stock Sync mic and speak naturally in Hinglish — for example, "Aaj doodh khatam ho gaya" marks Amul Milk out of stock immediately, while "Atta wapas aa gaya" restores stock in one second.',
    actionLabel: 'Open Dukaandar App',
    actionTab: 'merchant',
  },
  {
    id: 'restock-alerts',
    category: 'Dukaandar',
    question: 'How do High-Demand Restock suggestions work?',
    answer:
      'PadosiMart tracks items that repeatedly sell out within 24 hours across your recent order history and missed split-routed demand. Flagged staples appear in the High-Demand Restock panel with a 1-tap Restock button and a pre-filled WhatsApp distributor message.',
    actionLabel: 'View Dukaandar Dashboard',
    actionTab: 'merchant',
  },
  {
    id: 'offline-fallback',
    category: 'AI & Voice',
    question: 'What happens if Gemini AI is unavailable or switched to Local mode?',
    answer:
      'PadosiMart includes a built-in zero-latency local Hinglish rules engine. If Gemini AI is unreachable or you choose Instant Local Parser in Settings, voice baskets, stock commands, split-routing advice, and polite WhatsApp reminders continue working smoothly without interruption.',
    actionLabel: 'View AI Engine Settings',
    actionTab: 'settings',
  },
];

export function InfoHubView() {
  const {
    activeTab,
    setActiveTab,
    settings,
    updateSettings,
    serverAIStatus,
    inventory,
    orders,
    khataCustomers,
    cart,
    clearCart,
    resetDemoData,
    showToast,
  } = useStore();
  const { language, speechLang, setLanguage, t } = useLanguage();

  const currentSection: 'settings' | 'about' | 'help' =
    activeTab === 'about' || activeTab === 'help' ? activeTab : 'settings';

  // Settings local UI state
  const [confirmReset, setConfirmReset] = useState(false);

  // Help FAQ & Support Form state
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('voice-order');
  const [supportTopic, setSupportTopic] = useState('Order / Delivery Help');
  const [supportName, setSupportName] = useState('Ramesh Verma');
  const [supportMessage, setSupportMessage] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<{
    id: string;
    topic: string;
  } | null>(null);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [faqQuery]);

  const handleTestVoiceAlert = () => {
    if (settings.soundEffectsEnabled) {
      playSoftNotificationBell();
    }
    const activeProfile =
      ASSISTANT_VOICE_PROFILES.find((p) => p.voiceName === settings.assistantVoice) ??
      ASSISTANT_VOICE_PROFILES[0];
    const sample = getAssistantGreetingSample(language, activeProfile.personaName);
    void playHumanSpeech(sample, {
      voiceName: activeProfile.voiceName,
      lang: speechLang,
      appLanguage: language,
      preferBrowserFast: true,
    });
    showToast(
      'Voice Alert Tested',
      `${activeProfile.personaName} (${speechLang})`,
      'emerald',
    );
  };

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportMessage.trim()) {
      showToast('Please describe your issue', 'Add a short note before submitting.', 'amber');
      return;
    }
    const ticketId = `PM-HELP-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedTicket({ id: ticketId, topic: supportTopic });
    setSupportMessage('');
    showToast(
      `Support Ticket ${ticketId} Created`,
      'Our neighborhood Kirana desk will respond shortly.',
      'emerald',
    );
  };

  const whatsappSupportUrl = `https://wa.me/919876543210?text=${encodeURIComponent(
    'Namaste PadosiMart Support 🙏 Mujhe apne order / Kirana account ke baare mein madad chahiye.',
  )}`;

  const sectionTabs: Array<{
    id: 'settings' | 'about' | 'help';
    label: string;
    icon: typeof Settings;
  }> = [
    { id: 'settings', label: t.nav.settings, icon: Settings },
    { id: 'about', label: t.nav.aboutUs, icon: Info },
    { id: 'help', label: t.footer.helpSupport, icon: HelpCircle },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-16 space-y-6">
      {/* Top Breadcrumb + Section Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('customer')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shop</span>
          </button>
          <div>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-slate-900 tracking-tight">
              {currentSection === 'settings'
                ? 'App Settings'
                : currentSection === 'about'
                  ? 'About PadosiMart'
                  : 'Help & Support'}
            </h1>
            <p className="text-xs text-slate-500">
              {currentSection === 'settings'
                ? 'Customize AI voice parsing, delivery routing, audio alerts & demo state'
                : currentSection === 'about'
                  ? 'Zero-Inventory Quick Commerce built for India’s neighborhood Kiranas'
                  : 'FAQs, Hinglish voice guide, and instant neighborhood support'}
            </p>
          </div>
        </div>

        {/* Sub-tab switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#0F766E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================ SETTINGS TAB ============================ */}
      {currentSection === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: AI, Voice & Shopping Controls */}
          <div className="lg:col-span-8 space-y-5">
            {/* AI & Voice Card */}
            <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-sm text-slate-900">
                      AI Engine & Voice Recognition
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Choose between live Gemini AI and instant offline Hinglish rules
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    serverAIStatus.configured && settings.aiMode === 'auto'
                      ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {serverAIStatus.configured && settings.aiMode === 'auto'
                    ? `Gemini Active (${serverAIStatus.model})`
                    : 'Instant Local Mode'}
                </span>
              </div>

              <div className="p-5 space-y-5">
                {/* Engine Mode */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Hinglish NLP Engine
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ aiMode: 'auto' });
                        showToast('AI Mode: Gemini AI + Fallback', undefined, 'emerald');
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        settings.aiMode === 'auto'
                          ? 'border-[#0F766E] bg-teal-50/60 text-[#0F766E]'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Gemini AI + Auto Fallback</span>
                        {settings.aiMode === 'auto' && (
                          <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        Uses server-side Gemini for Hinglish baskets, split advice, stock sync, and Khata reminders.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ aiMode: 'local' });
                        showToast('AI Mode: Instant Local Parser', undefined, 'slate');
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        settings.aiMode === 'local'
                          ? 'border-[#0F766E] bg-teal-50/60 text-[#0F766E]'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Instant Local Parser</span>
                        {settings.aiMode === 'local' && (
                          <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        Zero-latency offline rules engine. Ideal for low-bandwidth Tier-3 shops.
                      </p>
                    </button>
                  </div>
                </div>

                {/* App & Voice Multi-Language Selector (5 Languages) */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                    <Languages className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.nav.languageLabel} (App UI + Voice AI + Speech Recognition)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {LANGUAGE_OPTIONS.map((opt) => {
                      const isActive = language === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => {
                            setLanguage(opt.code);
                            updateSettings({ speechLang: opt.speechLang });
                            showToast(
                              `${opt.nativeLabel} (${opt.englishName})`,
                              `UI & Voice AI synced (${opt.speechLang}).`,
                              'emerald',
                            );
                          }}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer text-left flex items-center justify-between gap-2 ${
                            isActive
                              ? 'border-[#0F766E] bg-[#0F766E] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{opt.nativeLabel}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              isActive ? 'text-teal-100' : 'text-slate-400'
                            }`}
                          >
                            {opt.shortCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Voice Assistant Persona Picker (Nayan, Meera, Vikram) */}
                <div className="pt-3 border-t border-slate-100">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                    <Mic className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.assistant.chooseVoice}</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {ASSISTANT_VOICE_PROFILES.map((profile) => {
                      const isSelected = settings.assistantVoice === profile.voiceName;
                      return (
                        <button
                          key={profile.voiceName}
                          type="button"
                          onClick={() => {
                            updateSettings({ assistantVoice: profile.voiceName });
                            showToast(
                              `AI Voice: ${profile.personaName}`,
                              profile.toneLabel,
                              'emerald',
                            );
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#0F766E] bg-teal-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">
                            {profile.personaName}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {profile.toneLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Audio & Voice Alerts Toggles */}
                <div className="pt-3 border-t border-slate-100 space-y-3.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <Volume2 className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Dukaandar Spoken Hinglish Order Alerts
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Announces incoming orders aloud at the shop counter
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
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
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

                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <Bell className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Counter Notification Bell Chime
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Soft chime sound before spoken order announcements
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEffectsEnabled}
                      onClick={() =>
                        updateSettings({ soundEffectsEnabled: !settings.soundEffectsEnabled })
                      }
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                        settings.soundEffectsEnabled ? 'bg-[#0F766E]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 bg-white rounded-full shadow-xs transform transition-transform ${
                          settings.soundEffectsEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleTestVoiceAlert}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-[#0F766E] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Test Hinglish Counter Alert</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Delivery, Routing & Profile Preferences */}
            <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-sm text-slate-900">
                    Shopping & Smart Routing Preferences
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Control multi-shop fallback routing and default checkout profile
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* AI Split-Router toggle */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        AI Smart Split-Router (500m Multi-Shop Fulfillment)
                      </div>
                      <div className="text-[11px] text-slate-500 leading-relaxed">
                        Automatically fulfill items out of stock at Sharma Kirana (180m) from Gupta General Store (310m) or Patel Daily Needs (440m) at ₹0 extra fee.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoSplitRouter}
                    onClick={() => {
                      const next = !settings.autoSplitRouter;
                      updateSettings({ autoSplitRouter: next });
                      showToast(
                        next ? 'AI Split-Router Enabled' : 'Primary Shop Only Mode',
                        next
                          ? 'Out-of-stock items auto-route across all 3 shops within 500m.'
                          : 'Cart will only check stock at Sharma Kirana Store (180m).',
                        next ? 'emerald' : 'amber',
                      );
                    }}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                      settings.autoSplitRouter ? 'bg-[#0F766E]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 bg-white rounded-full shadow-xs transform transition-transform ${
                        settings.autoSplitRouter ? 'translate-x-5.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Default Checkout Profile */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                    <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                    <span>Default Checkout Profile</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {CUSTOMER_PROFILES.map((profile) => {
                      const selected = settings.defaultProfileId === profile.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => {
                            updateSettings({ defaultProfileId: profile.id });
                            showToast(
                              `Default Profile: ${profile.name}`,
                              profile.verified
                                ? 'Smart Khata & COD both unlocked at checkout.'
                                : 'Guest mode active — COD only.',
                              'emerald',
                            );
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#0F766E] bg-teal-50/60'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {profile.name}
                            </span>
                            {profile.verified ? (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-100 text-[#0F766E]">
                                Verified ✓
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                COD Only
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {profile.address}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Neighborhood Info & Demo Data Management */}
          <div className="lg:col-span-4 space-y-5">
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-slate-900">
                <MapPin className="w-4 h-4 text-[#0F766E]" />
                <h2 className="font-display font-bold text-sm">Active Neighborhood</h2>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Cluster</span>
                  <span className="font-semibold text-slate-900">Shastri Nagar (500m)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Connected Kiranas</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {KIRANA_STORES.length} stores
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Catalog Items</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {PRODUCTS.length} SKUs
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Orders Placed</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {orders.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Active Khata Ledgers</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {khataCustomers.length} neighbors
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                All state is persisted locally in your browser and syncs automatically across open tabs.
              </p>
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
              <h2 className="font-display font-bold text-sm text-slate-900">
                Demo Data Controls
              </h2>

              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  clearCart();
                  showToast('Cart Cleared', 'All items removed from your basket.', 'slate');
                }}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Current Cart ({cart.length} items)</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-xs font-semibold text-rose-700 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All Demo Data</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 space-y-2.5">
                  <p className="text-[11px] font-medium text-rose-900">
                    Restore initial stock, clear orders, and reset Smart Khata balances?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setConfirmReset(false);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Yes, Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ============================ ABOUT US TAB ============================ */}
      {currentSection === 'about' && (
        <div className="space-y-6">
          {/* Mission Hero Card */}
          <section className="rounded-2xl bg-[#0F766E] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
            <div className="max-w-3xl space-y-3 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 text-amber-200 text-[11px] font-semibold">
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Built for Bharat · Tier-2 & Tier-3 Neighborhoods</span>
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight leading-tight">
                Empowering India’s Neighborhood Kiranas — Not Replacing Them.
              </h2>
              <p className="text-sm text-teal-50/90 leading-relaxed">
                Traditional quick-commerce burns lakhs every month on dark-store rent, cold storage, and motorbike fleets — passing ₹60+ in handling, surge, and delivery fees onto families. PadosiMart turns the existing Kirana stores within 500 meters of your home into a unified, AI-routed instant delivery network run by trusted local shopkeepers and helpers.
              </p>
            </div>

            {/* Key Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15">
              {[
                { value: '₹0', label: 'Handling & Surge Fees' },
                { value: '500m', label: 'Zero-Emission Walk Radius' },
                { value: '8–12 min', label: 'Doorstep Walk Delivery' },
                { value: '100%', label: 'Margin Kept by Local Kirana' },
              ].map((stat) => (
                <div key={stat.label} className="bg-white/10 rounded-xl px-3.5 py-3">
                  <div className="font-mono font-bold text-lg sm:text-xl text-[#F59E0B] tabular-nums">
                    {stat.value}
                  </div>
                  <div className="text-[11px] text-teal-50 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 3 Core Pillars */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                <Footprints className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-sm text-slate-900">
                Zero-Inventory Walk Network
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                No dark warehouses or fuel bills. Existing store helpers (Raju, Sonu, Chotu) walk orders 180m–440m straight from the neighborhood counter to your doorstep.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Mic className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-sm text-slate-900">
                Hinglish Voice-First AI
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Designed for real Indian households and busy Dukaandars. Shoppers speak in everyday Hinglish, while merchants toggle stock hands-free without navigating complex menus.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-sm text-slate-900">
                Smart Khata & Local Trust
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Brings digital clarity to India’s neighborhood credit culture — unlocking Khata for verified neighbors and sending warm, culturally polite Hinglish WhatsApp reminders.
              </p>
            </div>
          </section>

          {/* Connected Neighborhood Stores Directory */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Our Pre-Loaded 500m Kirana Partner Network
                </h3>
                <p className="text-xs text-slate-500">
                  Live inventory status across the three neighborhood shops powering this cluster
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('economics')}
                className="text-xs font-semibold text-[#0F766E] hover:underline self-start sm:self-auto cursor-pointer"
              >
                Explore Unit Economics & Impact →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {KIRANA_STORES.map((store) => {
                const inStockCount = PRODUCTS.filter((p) => inventory[store.id]?.[p.id]).length;
                return (
                  <div
                    key={store.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">{store.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {store.distanceMeters}m away · {store.walkMinutes} min walk
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-1 pt-1 border-t border-slate-200/70">
                      <div>
                        <span className="text-slate-500">Owner:</span>{' '}
                        <span className="font-semibold text-slate-800">{store.ownerName}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Delivery Helper:</span>{' '}
                        <span className="font-semibold text-slate-800">{store.helperName}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Address:</span> {store.address}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[11px] font-mono font-semibold text-[#0F766E] bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                        {inStockCount}/{PRODUCTS.length} items in stock
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('merchant')}
                        className="text-[11px] font-semibold text-slate-700 hover:text-[#0F766E] cursor-pointer"
                      >
                        Manage →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ============================ HELP & SUPPORT TAB ============================ */}
      {currentSection === 'help' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Searchable FAQ + Hinglish Cheat Sheet */}
          <div className="lg:col-span-7 space-y-5">
            {/* Searchable FAQ */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0F766E]" />
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Frequently Asked Questions
                  </h2>
                </div>
                <div className="relative sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={faqQuery}
                    onChange={(e) => setFaqQuery(e.target.value)}
                    placeholder="Search help topics..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {filteredFaqs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No matching help articles found for "{faqQuery}". Try contacting support on the right.
                  </div>
                ) : (
                  filteredFaqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} className="bg-white">
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          aria-expanded={isOpen}
                          className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] mb-0.5">
                              {faq.category}
                            </span>
                            <div className="text-xs sm:text-sm font-semibold text-slate-900">
                              {faq.question}
                            </div>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180 text-[#0F766E]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 text-xs text-slate-600 leading-relaxed space-y-2.5 bg-slate-50/60 border-t border-slate-100 pt-3">
                            <p>{faq.answer}</p>
                            {faq.actionLabel && faq.actionTab && (
                              <button
                                type="button"
                                onClick={() => setActiveTab(faq.actionTab!)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                              >
                                <span>{faq.actionLabel} →</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Hinglish Voice Commands Quick Guide */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3.5">
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#F59E0B]" />
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Hinglish Voice Command Cheat Sheet
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-teal-50/60 border border-teal-200/70 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                    For Shoppers (Customer App)
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    <li>• "2 packet Amul doodh, 1 bread aur 1 aata bhej do"</li>
                    <li>• "Chai patti, 2 Parle-G aur 1 Amul butter"</li>
                    <li>• "Ek kilo namak, sarson tel aur 6 anda"</li>
                  </ul>
                </div>

                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    For Dukaandars (Merchant App)
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    <li>• "Aaj doodh khatam ho gaya" (Marks Out of Stock)</li>
                    <li>• "Atta wapas aa gaya" (Marks In Stock)</li>
                    <li>• "Bread nahi hai aur Maggi stock mein hai"</li>
                  </ul>
                </div>
              </div>
            </section>
          </div>

          {/* Right: Direct Support Desk + WhatsApp Help */}
          <div className="lg:col-span-5 space-y-5">
            {/* Quick Contact Card */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Neighborhood Help Desk
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daily 7:00 AM – 10:30 PM IST · Hindi, Hinglish & English support
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <a
                  href={whatsappSupportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 text-emerald-900 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">WhatsApp Kirana Support</div>
                      <div className="text-[11px] text-emerald-800/80">
                        Instant Hinglish chat help
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Open →</span>
                </a>

                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800">
                  <PhoneCall className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Local Cluster Helpline</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      1800-500-PADOSI (Demo Toll-Free)
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Raise a Support Request Form */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div>
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Send a Support Message
                </h2>
                <p className="text-[11px] text-slate-500">
                  Need help with an order, Smart Khata, or onboarding your Kirana store?
                </p>
              </div>

              {submittedTicket && (
                <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
                  <div className="text-xs text-teal-900">
                    <div className="font-bold">Ticket {submittedTicket.id} received!</div>
                    <div className="text-[11px] text-teal-800 mt-0.5">
                      Topic: {submittedTicket.topic}. Our neighborhood team typically replies within 15 minutes.
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSupportSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="support-topic"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Topic
                  </label>
                  <select
                    id="support-topic"
                    value={supportTopic}
                    onChange={(e) => setSupportTopic(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  >
                    <option value="Order / Delivery Help">Order / Delivery Help</option>
                    <option value="Smart Khata Balance Query">Smart Khata Balance Query</option>
                    <option value="Register My Kirana Store">Register My Kirana Store</option>
                    <option value="Hinglish Voice / AI Issue">Hinglish Voice / AI Issue</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="support-name"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="support-name"
                    type="text"
                    value={supportName}
                    onChange={(e) => setSupportName(e.target.value)}
                    placeholder="e.g., Ramesh Verma"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-message"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Message (English or Hinglish)
                  </label>
                  <textarea
                    id="support-message"
                    rows={3}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Apni samasya ya sawaal yahan likhein..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Help Request</span>
                </button>
              </form>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
