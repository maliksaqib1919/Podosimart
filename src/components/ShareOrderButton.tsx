import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order, OrderStepStatus } from '../types';

const STATUS_LABELS: Record<OrderStepStatus, string> = {
  placed: 'Order Confirmed',
  accepted: 'Packing at Kirana',
  walking: 'Out for Delivery',
  delivered: 'Delivered',
};

function getOrderStatusLabel(order: Order): string {
  if (order.isCancelled) return 'Cancelled';
  if (order.splits.length === 0) return STATUS_LABELS.placed;
  if (order.splits.every((s) => s.status === 'delivered')) return STATUS_LABELS.delivered;
  if (order.splits.some((s) => s.status === 'walking')) return STATUS_LABELS.walking;
  if (order.splits.some((s) => s.status === 'accepted')) return STATUS_LABELS.accepted;
  return STATUS_LABELS.placed;
}

export function buildOrderShareText(order: Order): string {
  const itemLines = order.splits
    .flatMap((s) =>
      s.items.map(
        (i) =>
          `• ${i.quantity}× ${i.name}${i.packSize ? ` (${i.packSize})` : ''} — ₹${i.lineTotal}`,
      ),
    )
    .join('\n');

  const shops = order.splits.map((s) => `${s.storeName} (${s.distanceMeters}m)`).join(' + ');
  const paymentLabel = order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery';
  const statusLabel = getOrderStatusLabel(order);
  const verifiedNote = order.isVerifiedOrder ? ' · Voice PIN Verified' : '';

  return [
    `PadosiMart Order Confirmation #${order.id}`,
    `Status: ${statusLabel}${verifiedNote}`,
    `Customer: ${order.customerName} (${order.customerAddress})`,
    `Kirana: ${shops}`,
    `Items:\n${itemLines}`,
    `Total: ₹${order.totalAmount} (${paymentLabel})`,
    `Free 500m Walk Delivery — Saved ₹${order.savingsVsDarkStore} vs Dark Stores!`,
  ].join('\n');
}

export function buildWhatsAppShareUrl(order: Order): string {
  return `https://wa.me/?text=${encodeURIComponent(buildOrderShareText(order))}`;
}

interface ShareOrderButtonProps {
  order: Order;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
}

export function ShareOrderButton({
  order,
  size = 'sm',
  align = 'right',
  className = '',
}: ShareOrderButtonProps) {
  const { showToast } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharedRecently, setSharedRecently] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const supportsWebShare = useMemo(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    [],
  );

  const shareText = useMemo(() => buildOrderShareText(order), [order]);
  const whatsappUrl = useMemo(() => buildWhatsAppShareUrl(order), [order]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleCopyDetails = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      showToast('Order Details Copied', `Order #${order.id} confirmation copied to clipboard.`, 'emerald');
      window.setTimeout(() => {
        setCopied(false);
        setMenuOpen(false);
      }, 900);
    } catch {
      showToast('Copy Unavailable', 'Use WhatsApp Share to send your order details.', 'amber');
    }
  };

  const handleWebShare = async () => {
    if (!supportsWebShare) return;
    try {
      await navigator.share({
        title: `PadosiMart Order #${order.id}`,
        text: shareText,
      });
      setSharedRecently(true);
      setMenuOpen(false);
      showToast('Order Shared', `Shared confirmation for Order #${order.id}.`, 'emerald');
      window.setTimeout(() => setSharedRecently(false), 2000);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      // Embedded iframes may restrict navigator.share; keep menu open for WhatsApp / Copy
      showToast(
        'Use WhatsApp or Copy',
        'System share sheet is restricted here — share directly via WhatsApp or Copy below.',
        'amber',
      );
    }
  };

  const triggerSizing =
    size === 'md'
      ? 'h-10 px-3.5 rounded-xl text-xs font-semibold gap-1.5'
      : 'px-3.5 py-2 rounded-lg text-xs font-semibold gap-1.5';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className={`${triggerSizing} bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0F766E] inline-flex items-center transition-colors whitespace-nowrap cursor-pointer`}
      >
        {sharedRecently ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-700" />
            <span>Shared</span>
          </>
        ) : (
          <>
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Order</span>
          </>
        )}
      </button>

      {menuOpen && (
        <div
          role="menu"
          className={`absolute z-40 mt-2 w-60 rounded-xl bg-white border border-slate-200 shadow-lg p-1.5 ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="px-2.5 py-1.5 border-b border-slate-100 mb-1">
            <div className="text-[11px] font-bold text-slate-900 truncate">
              Share Order #{order.id}
            </div>
            <div className="text-[10px] text-slate-500">
              ₹{order.totalAmount} · {order.splits.map((s) => s.storeName).join(' + ')}
            </div>
          </div>

          {supportsWebShare && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                void handleWebShare();
              }}
              className="w-full px-2.5 py-2 rounded-lg hover:bg-teal-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0">
                <Share2 className="w-3.5 h-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block leading-tight">Share via Device</span>
                <span className="block text-[10px] font-normal text-slate-500">
                  Web Share API sheet
                </span>
              </span>
            </button>
          )}

          <a
            role="menuitem"
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setMenuOpen(false);
              showToast('Opening WhatsApp', `Order #${order.id} details ready to send.`, 'emerald');
            }}
            className="w-full px-2.5 py-2 rounded-lg hover:bg-emerald-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 transition-colors"
          >
            <span className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-3.5 h-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block leading-tight">Share on WhatsApp</span>
              <span className="block text-[10px] font-normal text-slate-500">
                Send order receipt directly
              </span>
            </span>
          </a>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void handleCopyDetails();
            }}
            className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block leading-tight">
                {copied ? 'Copied Confirmation!' : 'Copy Order Details'}
              </span>
              <span className="block text-[10px] font-normal text-slate-500">
                Items, total &amp; shop details
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
