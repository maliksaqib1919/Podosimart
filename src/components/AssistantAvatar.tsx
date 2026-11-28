import type { AssistantVoiceName } from '../types';

interface AssistantAvatarProps {
  voiceName: AssistantVoiceName;
  personaName: string;
  size?: 'sm' | 'md' | 'lg';
  isSpeaking?: boolean;
  isListening?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
};

/**
 * Warm, friendly illustrated editorial portrait avatars for Nayan, Meera, and Vikram
 * with animated concentric sound-wave rings when speaking or listening.
 */
export function AssistantAvatar({
  voiceName,
  personaName,
  size = 'md',
  isSpeaking = false,
  isListening = false,
  className = '',
}: AssistantAvatarProps) {
  const isActive = isSpeaking || isListening;
  const ringTone = isSpeaking
    ? 'border-[#F59E0B]/70'
    : isListening
      ? 'border-emerald-400/75'
      : 'border-transparent';

  const renderPortrait = () => {
    // Meera — Zephyr / Kore (warm friendly Indian woman in teal & amber kurta)
    if (voiceName === 'Zephyr' || voiceName === 'Kore') {
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" role="img" aria-label={personaName}>
          <defs>
            <linearGradient id="bg-meera" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#CCFBF1" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-meera)" />
          {/* Soft dark hair back */}
          <path d="M18 46 C18 22 62 22 62 46 L64 68 L16 68 Z" fill="#1E293B" />
          {/* Teal kurta shoulders + golden dupatta accent */}
          <path d="M12 80 C14 60 26 54 40 54 C54 54 66 60 68 80 Z" fill="#0F766E" />
          <path d="M26 56 L36 80 L22 80 Z" fill="#F59E0B" opacity="0.9" />
          {/* Neck */}
          <rect x="35" y="46" width="10" height="11" rx="4" fill="#D99B72" />
          {/* Face */}
          <ellipse cx="40" cy="36" rx="15" ry="17" fill="#E5AA82" />
          {/* Hair bangs */}
          <path d="M24 34 C25 19 55 19 56 34 C51 26 42 24 33 27 C28 29 26 32 24 34 Z" fill="#1E293B" />
          {/* Subtle bindi */}
          <circle cx="40" cy="31" r="1.4" fill="#DC2626" />
          {/* Warm eyes */}
          <circle cx="34.5" cy="36.5" r="1.8" fill="#1E293B" />
          <circle cx="45.5" cy="36.5" r="1.8" fill="#1E293B" />
          <circle cx="35.1" cy="35.9" r="0.55" fill="#FFFFFF" />
          <circle cx="46.1" cy="35.9" r="0.55" fill="#FFFFFF" />
          {/* Gentle blush & warm smile */}
          <ellipse cx="30.5" cy="40.5" rx="2.4" ry="1.3" fill="#F43F5E" opacity="0.22" />
          <ellipse cx="49.5" cy="40.5" rx="2.4" ry="1.3" fill="#F43F5E" opacity="0.22" />
          <path d="M35 43.5 Q40 47.5 45 43.5" fill="none" stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" />
          {/* Small golden jhumka earrings */}
          <circle cx="24.5" cy="42" r="2.1" fill="#F59E0B" />
          <circle cx="55.5" cy="42" r="2.1" fill="#F59E0B" />
        </svg>
      );
    }

    // Vikram — Charon (calm, trustworthy Indian advisor with glasses & neat beard)
    if (voiceName === 'Charon') {
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" role="img" aria-label={personaName}>
          <defs>
            <linearGradient id="bg-vikram" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-vikram)" />
          {/* Nehru jacket shoulders */}
          <path d="M10 80 C13 59 25 53 40 53 C55 53 67 59 70 80 Z" fill="#1E293B" />
          <path d="M33 53 L40 66 L47 53 Z" fill="#F8FAFC" />
          <path d="M36 56 L40 64 L44 56 Z" fill="#0F766E" />
          {/* Neck */}
          <rect x="35" y="46" width="10" height="10" rx="4" fill="#C98A61" />
          {/* Ears */}
          <circle cx="24.5" cy="37" r="3" fill="#C98A61" />
          <circle cx="55.5" cy="37" r="3" fill="#C98A61" />
          {/* Face */}
          <ellipse cx="40" cy="36" rx="15" ry="17" fill="#D59870" />
          {/* Neat short hair with salt-and-pepper side */}
          <path d="M24 33 C24 18 56 18 56 33 C53 25 46 23 40 23 C34 23 27 25 24 33 Z" fill="#1E293B" />
          {/* Neat short beard & mustache */}
          <path d="M26 40 C27 50 33 53 40 53 C47 53 53 50 54 40 C51 45 46 47 40 47 C34 47 29 45 26 40 Z" fill="#334155" opacity="0.88" />
          {/* Glasses */}
          <rect x="29" y="32.5" width="9" height="6.5" rx="2.5" fill="none" stroke="#0F172A" strokeWidth="1.6" />
          <rect x="42" y="32.5" width="9" height="6.5" rx="2.5" fill="none" stroke="#0F172A" strokeWidth="1.6" />
          <line x1="38" y1="35.5" x2="42" y2="35.5" stroke="#0F172A" strokeWidth="1.6" />
          <circle cx="33.5" cy="35.8" r="1.5" fill="#0F172A" />
          <circle cx="46.5" cy="35.8" r="1.5" fill="#0F172A" />
          {/* Calm warm smile */}
          <path d="M35.5 44 Q40 46.8 44.5 44" fill="none" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    }

    // Nayan — Puck (friendly, lively young Indian neighborhood assistant in emerald shirt)
    return (
      <svg viewBox="0 0 80 80" className="w-full h-full" role="img" aria-label={personaName}>
        <defs>
          <linearGradient id="bg-nayan" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CCFBF1" />
            <stop offset="100%" stopColor="#FEF3C7" />
          </linearGradient>
        </defs>
        <rect width="80" height="80" fill="url(#bg-nayan)" />
        {/* Crisp collared shirt */}
        <path d="M11 80 C14 59 26 53 40 53 C54 53 66 59 69 80 Z" fill="#0F766E" />
        <path d="M32 53 L40 65 L48 53 Z" fill="#F59E0B" />
        <path d="M35 53 L40 61 L45 53 Z" fill="#FFFFFF" />
        {/* Neck */}
        <rect x="35" y="46" width="10" height="10" rx="4" fill="#D5966E" />
        {/* Ears */}
        <circle cx="24.5" cy="37" r="3" fill="#D5966E" />
        <circle cx="55.5" cy="37" r="3" fill="#D5966E" />
        {/* Face */}
        <ellipse cx="40" cy="36" rx="15" ry="16.5" fill="#E1A57E" />
        {/* Lively tousled dark hair */}
        <path d="M24 34 C23 19 37 15 48 19 C56 22 57 28 56 34 C51 26 42 24 31 27 C27 28 25 31 24 34 Z" fill="#0F172A" />
        {/* Friendly eyes & eyebrows */}
        <path d="M31 32 Q34.5 30.2 37.5 31.8" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M42.5 31.8 Q45.5 30.2 49 32" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="34.5" cy="36.2" r="1.8" fill="#0F172A" />
        <circle cx="45.5" cy="36.2" r="1.8" fill="#0F172A" />
        <circle cx="35.1" cy="35.6" r="0.55" fill="#FFFFFF" />
        <circle cx="46.1" cy="35.6" r="0.55" fill="#FFFFFF" />
        {/* Big warm grin */}
        <path d="M34 43 Q40 48.2 46 43" fill="none" stroke="#7C2D12" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  };

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {isActive && (
        <>
          <span
            aria-hidden="true"
            className={`voice-wave-ring absolute -inset-1 rounded-full border-2 ${ringTone}`}
          />
          <span
            aria-hidden="true"
            className={`voice-wave-ring-delayed absolute -inset-2 rounded-full border ${ringTone}`}
          />
        </>
      )}
      <div
        className={`${SIZE_MAP[size]} rounded-full overflow-hidden ring-2 ${
          isSpeaking
            ? 'ring-[#F59E0B] shadow-md'
            : isListening
              ? 'ring-emerald-400 shadow-md'
              : 'ring-white/80 shadow-xs'
        } bg-white relative z-10`}
      >
        {renderPortrait()}
      </div>
    </div>
  );
}
