import { useState } from 'react';
import {
  Coffee,
  Cookie,
  Milk,
  Package,
  ShoppingBag,
  Sparkles,
  Wheat,
} from 'lucide-react';
import type { ProductCategory } from '../types';

export interface SmartImageProps {
  src?: string;
  alt: string;
  productId?: string;
  category?: ProductCategory;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
}

/**
 * Bespoke studio-lit product pack illustrations for iconic Indian Kirana SKUs
 * (used cleanly for packaged FMCG items or as a zero-broken-image fallback).
 */
function ProductPackIllustration({
  productId,
  category,
  label,
}: {
  productId?: string;
  category?: ProductCategory;
  label?: string;
}) {
  switch (productId) {
    case 'tata-salt':
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#EEF6FB] via-[#F7FBFE] to-[#E1EFF9] flex items-center justify-center p-3">
          <svg viewBox="0 0 120 120" className="w-full h-full max-w-[104px] drop-shadow-sm" aria-hidden="true">
            <ellipse cx="60" cy="106" rx="34" ry="6" fill="#0F172A" opacity="0.1" />
            <rect x="28" y="18" width="64" height="84" rx="10" fill="#1D63B8" />
            <rect x="28" y="18" width="64" height="14" rx="5" fill="#154D91" />
            <rect x="33" y="36" width="54" height="46" rx="6" fill="#FFFFFF" />
            <circle cx="60" cy="52" r="10" fill="#E63946" />
            <text x="60" y="55" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800" fontFamily="sans-serif">
              TATA
            </text>
            <text x="60" y="71" textAnchor="middle" fill="#1D63B8" fontSize="11" fontWeight="900" fontFamily="sans-serif">
              SALT
            </text>
            <text x="60" y="80" textAnchor="middle" fill="#64748B" fontSize="6" fontWeight="700" fontFamily="sans-serif">
              IODISED · 1KG
            </text>
            <rect x="36" y="88" width="48" height="6" rx="3" fill="#60A5FA" opacity="0.7" />
          </svg>
        </div>
      );

    case 'maggi-4pack':
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]/70 flex items-center justify-center p-3">
          <svg viewBox="0 0 120 120" className="w-full h-full max-w-[106px] drop-shadow-sm" aria-hidden="true">
            <ellipse cx="60" cy="105" rx="38" ry="6" fill="#78350F" opacity="0.12" />
            <rect x="18" y="24" width="84" height="74" rx="10" fill="#FACC15" stroke="#EAB308" strokeWidth="2" />
            <path d="M18 32 L102 32" stroke="#DC2626" strokeWidth="4" />
            <rect x="30" y="37" width="60" height="24" rx="12" fill="#DC2626" />
            <text x="60" y="53" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="900" fontFamily="sans-serif">
              MAGGI
            </text>
            <circle cx="60" cy="79" r="14" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
            <path d="M50 79 Q55 72 60 79 T70 79" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M51 84 Q56 78 61 84 T69 84" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
            <rect x="78" y="69" width="18" height="14" rx="4" fill="#0F766E" />
            <text x="87" y="79" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="800" fontFamily="sans-serif">
              4PK
            </text>
          </svg>
        </div>
      );

    case 'parle-g':
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA]/75 flex items-center justify-center p-3">
          <svg viewBox="0 0 120 120" className="w-full h-full max-w-[106px] drop-shadow-sm" aria-hidden="true">
            <ellipse cx="60" cy="104" rx="38" ry="6" fill="#7C2D12" opacity="0.12" />
            <rect x="16" y="30" width="88" height="62" rx="9" fill="#F59E0B" stroke="#D97706" strokeWidth="2" />
            <rect x="22" y="36" width="76" height="50" rx="6" fill="#FFFBEB" />
            <rect x="28" y="42" width="44" height="18" rx="4" fill="#DC2626" />
            <text x="50" y="54" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="sans-serif">
              Parle-G
            </text>
            <text x="50" y="71" textAnchor="middle" fill="#92400E" fontSize="7" fontWeight="800" fontFamily="sans-serif">
              GLUCOSE BISCUITS
            </text>
            <rect x="75" y="44" width="17" height="24" rx="3" fill="#D97706" />
            <rect x="78" y="47" width="11" height="18" rx="2" fill="#FDE68A" />
            <circle cx="83.5" cy="56" r="2.2" fill="#B45309" />
            <text x="50" y="81" textAnchor="middle" fill="#B45309" fontSize="6" fontWeight="700" fontFamily="sans-serif">
              FAMILY PACK · 250G
            </text>
          </svg>
        </div>
      );

    case 'surf-excel':
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]/80 flex items-center justify-center p-3">
          <svg viewBox="0 0 120 120" className="w-full h-full max-w-[104px] drop-shadow-sm" aria-hidden="true">
            <ellipse cx="60" cy="106" rx="33" ry="6" fill="#1E3A8A" opacity="0.12" />
            <rect x="27" y="18" width="66" height="84" rx="11" fill="#1E40AF" />
            <path d="M27 56 Q60 44 93 56 L93 102 L27 102 Z" fill="#2563EB" />
            <circle cx="60" cy="48" r="18" fill="#F97316" />
            <circle cx="60" cy="48" r="14" fill="#FFFFFF" />
            <text x="60" y="46" textAnchor="middle" fill="#1E40AF" fontSize="8.5" fontWeight="900" fontFamily="sans-serif">
              SURF
            </text>
            <text x="60" y="55" textAnchor="middle" fill="#EA580C" fontSize="7.5" fontWeight="900" fontFamily="sans-serif">
              EXCEL
            </text>
            <circle cx="42" cy="78" r="4" fill="#93C5FD" opacity="0.85" />
            <circle cx="52" cy="84" r="2.5" fill="#FFFFFF" opacity="0.8" />
            <circle cx="77" cy="75" r="5" fill="#60A5FA" opacity="0.8" />
            <text x="60" y="92" textAnchor="middle" fill="#EFF6FF" fontSize="6.5" fontWeight="700" fontFamily="sans-serif">
              EASY WASH · 500G
            </text>
          </svg>
        </div>
      );

    case 'kurkure-masala':
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#FFF1F2] via-[#FFEDD5] to-[#FED7AA]/75 flex items-center justify-center p-3">
          <svg viewBox="0 0 120 120" className="w-full h-full max-w-[104px] drop-shadow-sm" aria-hidden="true">
            <ellipse cx="60" cy="106" rx="32" ry="6" fill="#9A3412" opacity="0.12" />
            <path d="M30 18 L90 18 L86 100 L34 100 Z" fill="#EA580C" />
            <rect x="29" y="16" width="62" height="9" rx="3" fill="#C2410C" />
            <rect x="33" y="95" width="54" height="8" rx="3" fill="#C2410C" />
            <rect x="35" y="34" width="50" height="22" rx="6" fill="#FACC15" transform="rotate(-4 60 45)" />
            <text x="60" y="48" textAnchor="middle" fill="#991B1B" fontSize="10" fontWeight="900" fontFamily="sans-serif">
              KURKURE
            </text>
            <text x="60" y="66" textAnchor="middle" fill="#FFF7ED" fontSize="7" fontWeight="800" fontFamily="sans-serif">
              MASALA MUNCH
            </text>
            <path d="M44 79 Q50 73 56 80 T68 78 T76 82" fill="none" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
            <path d="M47 87 Q54 83 62 88 T73 86" fill="none" stroke="#FDBA74" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    default: {
      const palette =
        category === 'Dairy & Bread'
          ? { bg: 'from-sky-50 via-teal-50/60 to-amber-50/70', icon: Milk, color: 'text-[#0F766E]' }
          : category === 'Staples'
            ? { bg: 'from-amber-50 via-orange-50/60 to-stone-100', icon: Wheat, color: 'text-amber-700' }
            : category === 'Snacks & Tea'
              ? { bg: 'from-orange-50 via-amber-50/70 to-teal-50/50', icon: Coffee, color: 'text-amber-800' }
              : category === 'Daily Needs'
                ? { bg: 'from-teal-50 via-emerald-50/60 to-slate-100', icon: Sparkles, color: 'text-[#0F766E]' }
                : { bg: 'from-teal-50 via-slate-50 to-amber-50/60', icon: ShoppingBag, color: 'text-[#0F766E]' };
      const Icon = palette.icon ?? (category ? Cookie : Package);
      return (
        <div
          className={`w-full h-full bg-gradient-to-br ${palette.bg} flex flex-col items-center justify-center p-3 text-center gap-1.5`}
        >
          <div className="w-11 h-11 rounded-2xl bg-white/90 shadow-xs border border-teal-900/10 flex items-center justify-center">
            <Icon className={`w-5 h-5 ${palette.color}`} />
          </div>
          {label && (
            <span className="text-[11px] font-display font-semibold text-slate-700 leading-tight line-clamp-2 max-w-[90%]">
              {label}
            </span>
          )}
        </div>
      );
    }
  }
}

export function SmartImage({
  src,
  alt,
  productId,
  category,
  className = '',
  imgClassName = '',
  fallbackLabel,
}: SmartImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const showImage = Boolean(src) && !failed;

  return (
    <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
      {showImage ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-stone-100 via-stone-50 to-stone-100 animate-pulse"
            />
          )}
          <img
            src={src}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${imgClassName}`}
          />
        </>
      ) : (
        <ProductPackIllustration
          productId={productId}
          category={category}
          label={fallbackLabel ?? alt}
        />
      )}
    </div>
  );
}
