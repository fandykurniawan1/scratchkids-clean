export function SagaMascot() {
  return (
    <div className="pointer-events-none flex flex-col items-center drop-shadow-md">
      {/* Cute NalarKode Robot-Cat Mascot */}
      <svg className="size-12 sm:size-14" viewBox="0 0 64 64" fill="none">
        {/* Cat ears / antenna */}
        <polygon points="14,22 20,8 28,18" fill="#6366f1" />
        <polygon points="50,22 44,8 36,18" fill="#6366f1" />
        <polygon points="17,20 21,11 26,18" fill="#a5b4fc" />
        <polygon points="47,20 43,11 38,18" fill="#a5b4fc" />

        {/* Head */}
        <rect x="12" y="16" width="40" height="32" rx="14" fill="#ffffff" stroke="#4f46e5" strokeWidth="3" />

        {/* Visor */}
        <rect x="18" y="23" width="28" height="15" rx="7" fill="#1e1b4b" />

        {/* Happy glowing eyes */}
        <circle cx="26" cy="30.5" r="3" fill="#34d399" />
        <circle cx="38" cy="30.5" r="3" fill="#34d399" />
        <circle cx="27" cy="29.5" r="1" fill="#ffffff" />
        <circle cx="39" cy="29.5" r="1" fill="#ffffff" />

        {/* Cute blush */}
        <circle cx="20" cy="40" r="2.2" fill="#fda4af" />
        <circle cx="44" cy="40" r="2.2" fill="#fda4af" />

        {/* Little smile */}
        <path d="M29 41 Q32 44 35 41" stroke="#4f46e5" strokeWidth="2.2" strokeLinecap="round" />

        {/* Body */}
        <rect x="20" y="47" width="24" height="11" rx="5.5" fill="#6366f1" />
        <circle cx="32" cy="52.5" r="2.5" fill="#fbbf24" />
      </svg>
    </div>
  );
}
