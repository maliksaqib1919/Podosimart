import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  GitBranch,
  Loader2,
  Minus,
  Plus,
  ScanLine,
  ShoppingBasket,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { PRODUCTS } from '../data/seed';
import { scanParchiWithAI } from '../utils/aiClient';
import { SmartImage } from './SmartImage';

interface ParchiScannerModalProps {
  open: boolean;
  onClose: () => void;
}

interface ExtractedParchiItem {
  productId: string;
  quantity: number;
  rawLine?: string;
}

const DEMO_PARCHI_LINES = [
  '2 Amul Doodh',
  '1 Bread',
  '1 Tata Namak',
  '2 Maggi',
];

/** Renders a realistic handwritten Indian grocery parchi onto a PNG data URL for real multimodal scanning. */
function renderDemoParchiToBase64(): { dataUrl: string; base64: string } {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', base64: '' };

  // Warm paper background
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal notebook rules
  ctx.strokeStyle = '#DCE7F3';
  ctx.lineWidth = 1.5;
  for (let y = 74; y < canvas.height - 20; y += 52) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Red notebook margin line
  ctx.strokeStyle = '#F2B8B5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 0);
  ctx.lineTo(86, canvas.height);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#64748B';
  ctx.font = 'italic 600 22px Georgia, serif';
  ctx.fillText('Ghar ka Rashan Parchi — Sector 4', 108, 52);

  // Handwritten items in dark blue ballpoint ink
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'italic 700 32px Georgia, serif';
  DEMO_PARCHI_LINES.forEach((line, idx) => {
    ctx.fillText(`${idx + 1}.  ${line}`, 110, 118 + idx * 52);
  });

  // Little footer note
  ctx.fillStyle = '#475569';
  ctx.font = 'italic 500 20px Georgia, serif';
  ctx.fillText('Jaldi bhej dena — Ramesh ji', 110, 368);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] ?? '';
  return { dataUrl, base64 };
}

export function ParchiScannerModal({ open, onClose }: ParchiScannerModalProps) {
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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'empty' | 'demo' | 'upload'>('empty');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [extractedItems, setExtractedItems] = useState<ExtractedParchiItem[]>([]);
  const [detectedNote, setDetectedNote] = useState<string>('');
  const [scanEngine, setScanEngine] = useState<'gemini' | 'local' | null>(null);
  const [scanModel, setScanModel] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) {
      setIsScanning(false);
    }
  }, [open]);

  const enrichedItems = useMemo(() => {
    return extractedItems
      .map((entry) => {
        const product = PRODUCTS.find((p) => p.id === entry.productId);
        if (!product) return null;
        const assignedStore = getNearestAvailableStore(product.id);
        const isRerouted = Boolean(
          assignedStore && primaryStore && assignedStore.id !== primaryStore.id,
        );
        return {
          ...entry,
          product,
          assignedStore,
          isRerouted,
          lineTotal: product.price * entry.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [extractedItems, getNearestAvailableStore, primaryStore]);

  const scannedTotal = useMemo(
    () => enrichedItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [enrichedItems],
  );

  const runScan = async (
    base64: string,
    mimeType: string,
    fallbackHint?: string,
  ) => {
    setIsScanning(true);
    setExtractedItems([]);
    setDetectedNote('');
    setScanEngine(null);

    const startedAt = Date.now();
    try {
      const result = await scanParchiWithAI(
        base64,
        mimeType,
        settings.aiMode,
        fallbackHint,
        language,
      );
      // Keep scanning sweep visible for at least 900ms so feedback feels tactile
      const elapsed = Date.now() - startedAt;
      if (elapsed < 900) {
        await new Promise((r) => window.setTimeout(r, 900 - elapsed));
      }
      setExtractedItems(result.items);
      setDetectedNote(result.detectedNote);
      setScanEngine(result.engine);
      setScanModel(result.model);
    } finally {
      setIsScanning(false);
    }
  };

  const handleTryDemoParchi = () => {
    setMode('demo');
    const { dataUrl, base64 } = renderDemoParchiToBase64();
    setPreviewDataUrl(dataUrl);
    void runScan(base64, 'image/png', DEMO_PARCHI_LINES.join(', '));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file', 'JPG, PNG, or phone camera photos work best.', 'amber');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.split(',')[1] ?? '';
      if (!base64) return;
      setMode('upload');
      setPreviewDataUrl(dataUrl);
      void runScan(base64, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
    // Reset input so same photo can be re-uploaded
    e.target.value = '';
  };

  const updateItemQty = (productId: string, delta: number) => {
    setExtractedItems((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(20, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleAddAllToCart = () => {
    const deliverable = enrichedItems.filter((item) => Boolean(item.assignedStore));
    if (deliverable.length === 0) {
      showToast('No in-stock items to add', 'All scanned items are currently out of stock nearby.', 'amber');
      return;
    }

    addMultipleToCart(
      deliverable.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    );

    const reroutedCount = deliverable.filter((d) => d.isRerouted).length;
    showToast(
      `Added ${deliverable.length} scanned parchi items to Cart`,
      reroutedCount > 0
        ? `AI Split-Router auto-routed ${reroutedCount} item${reroutedCount > 1 ? 's' : ''} to nearby stocked Kiranas!`
        : 'All items assigned to your nearest Kirana store.',
      'emerald',
    );
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parchi-scanner-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#0F766E] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5 text-[#F59E0B]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="parchi-scanner-title" className="font-display font-bold text-base truncate">
                  {t.parchi.title}
                </h2>
              </div>
              <p className="text-[11px] text-teal-100 truncate">
                {isGeminiActive
                  ? t.parchi.subtitleGemini
                  : t.parchi.subtitleLocal}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Parchi Scanner"
            className="w-8 h-8 rounded-lg text-teal-100 hover:text-white hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Two Primary Action Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0F766E] bg-slate-50 hover:bg-teal-50/40 text-left flex items-center gap-3 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#0F766E] flex items-center justify-center shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-900">
                  {t.parchi.uploadTitle}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {t.parchi.uploadSub}
                </div>
              </div>
              <Upload className="w-4 h-4 text-slate-400 ml-auto shrink-0" />
            </button>

            <button
              type="button"
              disabled={isScanning}
              onClick={handleTryDemoParchi}
              className="p-4 rounded-xl border-2 border-amber-300 bg-amber-50/80 hover:bg-amber-100/80 text-left flex items-center gap-3 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F59E0B] text-slate-950 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-900">
                  {t.parchi.demoTitle}
                </div>
                <div className="text-[11px] text-amber-900/80 mt-0.5">
                  {t.parchi.demoSub}
                </div>
              </div>
              <Sparkles className="w-4 h-4 text-[#D97706] ml-auto shrink-0" />
            </button>
          </div>

          {/* Paper Slip / Uploaded Image Preview + Scanning Sweep */}
          {mode !== 'empty' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* Left: Parchi Preview */}
              <div className="md:col-span-5">
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  {mode === 'demo' ? t.parchi.demoPreviewHeader : t.parchi.uploadPreviewHeader}
                </div>

                <div className="relative rounded-xl border border-amber-200/90 padosi-notebook-paper overflow-hidden shadow-md">
                  {mode === 'demo' ? (
                    <div className="p-4 pl-11 pt-7 relative min-h-[224px] flex flex-col justify-between">
                      {/* Authentic Indian notebook spiral punch holes along top */}
                      <div
                        aria-hidden="true"
                        className="absolute top-2 inset-x-4 flex items-center justify-between pointer-events-none"
                      >
                        {[1, 2, 3, 4, 5, 6].map((hole) => (
                          <span
                            key={hole}
                            className="w-2.5 h-2.5 rounded-full bg-slate-200/90 border border-amber-300/70 shadow-inner"
                          />
                        ))}
                      </div>
                      {/* Classic double red margin line */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-7 w-[1.5px] bg-rose-400/75"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-8 w-[1px] bg-rose-300/55"
                      />
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-serif italic text-slate-500 mb-2.5 pb-1 border-b border-rose-200/70">
                          <span>Ghar ka Rashan Parchi — Sector 4</span>
                          <span className="text-[10px] font-mono not-italic text-slate-400">
                            Date: Today
                          </span>
                        </div>
                        <ul className="space-y-2.5 font-serif italic font-bold text-base text-[#1E3A8A] tracking-wide -rotate-[0.4deg]">
                          {DEMO_PARCHI_LINES.map((line, idx) => (
                            <li key={line} className="leading-[24px]">
                              {idx + 1}. {line}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="text-[11px] font-serif italic text-slate-600 pt-3 flex items-center justify-between">
                        <span>— Jaldi bhej dena, Ramesh ji</span>
                        <span className="text-[10px] font-semibold text-[#0F766E] not-italic">
                          500m Walk
                        </span>
                      </div>
                    </div>
                  ) : (
                    previewDataUrl && (
                      <img
                        src={previewDataUrl}
                        alt="Uploaded handwritten grocery parchi"
                        className="w-full max-h-[230px] object-contain bg-slate-900/5"
                      />
                    )
                  )}

                  {/* Scanning Laser Overlay */}
                  {isScanning && (
                    <div className="absolute inset-0 bg-[#0F766E]/15 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2">
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 bg-[#F59E0B] shadow-[0_0_16px_#F59E0B] animate-pulse" />
                      <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 text-white text-xs font-bold flex items-center gap-2 shadow-lg">
                        <Loader2 className="w-4 h-4 animate-spin text-[#F59E0B]" />
                        <span>{t.parchi.scanningText}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Extracted Items & Live Kirana Auto-Routing */}
              <div className="md:col-span-7 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {t.parchi.extractedHeader}
                  </span>
                  {scanEngine && (
                    <span className="text-[11px] font-semibold text-[#0F766E]">
                      {scanEngine === 'gemini'
                        ? `Powered by Gemini AI${scanModel ? ` (${scanModel})` : ''}`
                        : 'Smart Local Vision Fallback'}
                    </span>
                  )}
                </div>

                {isScanning ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-14 rounded-xl bg-slate-100 animate-pulse border border-slate-200/70"
                      />
                    ))}
                  </div>
                ) : enrichedItems.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-600">
                    No matching catalog items found. Try uploading a clearer photo or tap{' '}
                    <span className="font-bold text-slate-900">Try Demo Handwritten Parchi</span>.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detectedNote && (
                      <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-[#0F766E] font-medium flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{detectedNote}</span>
                      </div>
                    )}

                    {enrichedItems.map((item) => (
                      <div
                        key={item.productId}
                        className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SmartImage
                            src={item.product.imageSrc}
                            imgClassName={item.product.imagePositionClass}
                            productId={item.product.id}
                            category={item.product.category}
                            alt={item.product.name}
                            className="w-10 h-10 rounded-lg border border-slate-200/70 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {item.product.name}{' '}
                              <span className="font-normal text-slate-500">
                                ({item.product.packSize})
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              {item.assignedStore ? (
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    item.isRerouted ? 'text-amber-700' : 'text-[#0F766E]'
                                  }`}
                                >
                                  {item.isRerouted && <GitBranch className="w-3 h-3 shrink-0" />}
                                  <span>
                                    {item.isRerouted
                                      ? `Routed → ${item.assignedStore.name} (${item.assignedStore.distanceMeters}m)`
                                      : `${item.assignedStore.shortName} (${item.assignedStore.distanceMeters}m)`}
                                  </span>
                                </span>
                              ) : (
                                <span className="font-semibold text-rose-600">
                                  Out of stock nearby
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.productId, -1)}
                              aria-label={`Decrease ${item.product.name}`}
                              className="w-6 h-6 rounded hover:bg-white flex items-center justify-center text-slate-700 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.productId, 1)}
                              aria-label={`Increase ${item.product.name}`}
                              className="w-6 h-6 rounded hover:bg-white flex items-center justify-center text-slate-700 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono font-bold text-xs text-slate-900 tabular-nums w-11 text-right">
                            ₹{item.lineTotal}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'empty' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-5 text-center space-y-1.5">
              <div className="text-xs font-bold text-slate-800">
                {t.parchi.emptyTitle}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                {t.parchi.emptyDesc}
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer CTA */}
        {enrichedItems.length > 0 && !isScanning && (
          <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <div>
                <div className="text-slate-500">{t.parchi.totalLabel}</div>
                <div className="font-mono font-bold text-base text-slate-900 tabular-nums">
                  ₹{scannedTotal}{' '}
                  <span className="text-[11px] font-sans font-semibold text-[#0F766E]">
                    · {t.parchi.savesVsDark}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddAllToCart}
              className="h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ShoppingBasket className="w-4 h-4" />
              <span>{t.parchi.addAllCta}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
