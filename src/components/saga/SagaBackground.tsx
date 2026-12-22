import type { LevelId } from "@/data/logicData";

interface SagaBackgroundProps {
  zoneId: LevelId;
}

export function SagaBackground({ zoneId }: SagaBackgroundProps) {
  if (zoneId === 1) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Awan mengambang */}
        <svg
          className="absolute top-6 left-4 w-24 text-white/80 sm:w-28"
          viewBox="0 0 120 60"
          fill="currentColor"
        >
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>
        <svg
          className="absolute top-16 right-6 w-20 text-white/70"
          viewBox="0 0 120 60"
          fill="currentColor"
        >
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>

        {/* Papan kayu START di dekat node 01 */}
        <div className="absolute top-4 right-1/4 rotate-2 rounded-xl border-2 border-amber-700/40 bg-amber-100/90 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-900 shadow-xs">
          🚩 START
        </div>

        {/* Pohon kecil & semak */}
        <svg className="absolute top-[22%] left-3 w-14 text-emerald-500/35" viewBox="0 0 64 80">
          <rect x="27" y="52" width="10" height="22" rx="3" fill="#92400e" fillOpacity="0.45" />
          <circle cx="32" cy="34" r="22" fill="currentColor" />
          <circle cx="20" cy="40" r="14" fill="currentColor" />
          <circle cx="44" cy="40" r="14" fill="currentColor" />
        </svg>

        <svg className="absolute top-[52%] right-3 w-16 text-teal-500/30" viewBox="0 0 64 80">
          <rect x="27" y="52" width="10" height="22" rx="3" fill="#92400e" fillOpacity="0.45" />
          <circle cx="32" cy="34" r="22" fill="currentColor" />
        </svg>

        {/* Semak bawah */}
        <svg className="absolute bottom-6 left-6 w-24 text-emerald-500/25" viewBox="0 0 100 50">
          <circle cx="25" cy="35" r="18" fill="currentColor" />
          <circle cx="52" cy="28" r="22" fill="currentColor" />
          <circle cx="78" cy="36" r="16" fill="currentColor" />
        </svg>

        {/* Ikon logika samar di background */}
        <span className="absolute top-[34%] right-8 font-mono text-4xl font-black text-emerald-700/10">
          ∧
        </span>
        <span className="absolute top-[64%] left-8 font-mono text-4xl font-black text-emerald-700/10">
          ∨
        </span>
        <span className="absolute bottom-[20%] right-10 font-mono text-4xl font-black text-emerald-700/10">
          ¬
        </span>
      </div>
    );
  }

  if (zoneId === 2) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Bukit biru lembut berlapis */}
        <svg
          className="absolute bottom-0 left-0 w-full text-sky-200/55"
          viewBox="0 0 800 180"
          preserveAspectRatio="none"
        >
          <path d="M0 180 L0 100 Q200 20 420 95 T800 75 L800 180 Z" fill="currentColor" />
        </svg>
        <svg
          className="absolute top-12 left-0 w-full text-cyan-200/35"
          viewBox="0 0 800 140"
          preserveAspectRatio="none"
        >
          <path d="M0 60 Q180 10 380 65 T800 45 L800 0 L0 0 Z" fill="currentColor" />
        </svg>

        {/* Pulau awan berlapis */}
        <svg className="absolute top-8 right-5 w-28 text-white/85" viewBox="0 0 120 60" fill="currentColor">
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>
        <svg className="absolute top-[24%] left-4 w-24 text-white/75" viewBox="0 0 120 60" fill="currentColor">
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>
        <svg className="absolute top-[52%] right-6 w-28 text-white/80" viewBox="0 0 120 60" fill="currentColor">
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>
        <svg className="absolute bottom-[18%] left-5 w-24 text-white/75" viewBox="0 0 120 60" fill="currentColor">
          <path d="M25 50h70a15 15 0 0 0 2-30 22 22 0 0 0-42-6 18 18 0 0 0-30 14A13 13 0 0 0 25 50z" />
        </svg>

        {/* Kompas lucu */}
        <svg className="absolute top-[16%] left-8 w-14 text-sky-600/20" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="26" stroke="currentColor" strokeWidth="4" />
          <polygon points="32,12 38,32 32,28 26,32" fill="currentColor" />
          <polygon points="32,52 38,32 32,36 26,32" stroke="currentColor" strokeWidth="2" />
        </svg>

        {/* Simbol blok koding samar */}
        <span className="absolute top-[36%] right-8 font-mono text-2xl font-black text-sky-800/12">
          IF →
        </span>
        <span className="absolute bottom-[28%] right-8 font-mono text-3xl font-black text-sky-800/12">
          ⇔
        </span>
        <span className="absolute bottom-[14%] left-8 font-mono text-2xl font-black text-sky-800/10">
          [ ]
        </span>
      </div>
    );
  }

  // Zone 3: Kota Galaksi
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Planet kecil */}
      <svg className="absolute top-8 right-6 w-16 text-indigo-400/30" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="18" fill="currentColor" />
        <ellipse
          cx="40"
          cy="40"
          rx="34"
          ry="9"
          fill="none"
          stroke="#a78bfa"
          strokeOpacity="0.45"
          strokeWidth="4"
          transform="rotate(-18 40 40)"
        />
      </svg>

      {/* Bintang-bintang pastel */}
      <span className="absolute top-[16%] left-8 text-xl text-amber-400/50">✦</span>
      <span className="absolute top-[42%] right-10 text-2xl text-indigo-400/40">✦</span>
      <span className="absolute bottom-[26%] left-6 text-xl text-purple-400/45">✦</span>

      {/* Simbol kode Python samar */}
      <span className="absolute top-[28%] left-6 font-mono text-3xl font-black text-indigo-900/10">
        {"{ }"}
      </span>
      <span className="absolute top-[58%] right-6 font-mono text-3xl font-black text-indigo-900/10">
        if:
      </span>
      <span className="absolute bottom-[14%] left-10 font-mono text-3xl font-black text-indigo-900/10">
        ==
      </span>
    </div>
  );
}
