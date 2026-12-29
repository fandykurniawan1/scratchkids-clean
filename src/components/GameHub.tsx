import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gamepad2, Lock, Play, Sparkles, Trophy } from "lucide-react";
import { loadGameBestScores, type GameBestScores, type GameId } from "@/lib/gameScores";

export interface GameCardItem {
  id: GameId;
  title: string;
  description: string;
  focusLabel: string;
  route?: string;
  available: boolean;
  gradient: string;
}

export const GAME_CARDS: GameCardItem[] = [
  {
    id: "pipa-gelembung",
    title: "Pipa Gelembung Kode",
    description: "Gabungkan dua benda lewat pipa gelembung dan pasang koin angkanya!",
    focusLabel: "Fokus: Tabel Kode Benda Air 1–9",
    route: "/game/pipa-gelembung",
    available: true,
    gradient: "from-sky-400 via-cyan-400 to-indigo-500",
  },
  {
    id: "detektif-beda",
    title: "Detektif Beda (!=)",
    description:
      "Cari perbedaan antara gambar atas & bawah di 6 stage seru: Semi, Gugur, Salju, Belanja, Halloween, & Paskah!",
    focusLabel: "Fokus: Operator != & Debugging (6 Stage)",
    route: "/game/detektif-beda",
    available: true,
    gradient: "from-emerald-400 via-teal-400 to-amber-400",
  },
  {
    id: "koding-mewarnai",
    title: "Koding Mewarnai (if/elif)",
    description: "Pilih kuas warna sesuai aturan if/elif untuk mewarnai 30 siluet hewan!",
    focusLabel: "Fokus: Percabangan if / elif & Pola",
    route: "/game/koding-mewarnai",
    available: true,
    gradient: "from-rose-400 via-purple-400 to-amber-400",
  },
  {
    id: "jalur-pola-kucing",
    title: "Jalur Pola Kucing",
    description:
      "Bantu kucing menuju rumah pohon dengan melengkapi jalur pola berulang pola[i % 4]!",
    focusLabel: "Fokus: Loop for & Modulo (%)",
    route: "/game/jalur-pola-kucing",
    available: true,
    gradient: "from-sky-400 via-emerald-400 to-amber-400",
  },
  {
    id: "kamus-warna-angka",
    title: "Kamus Warna Angka",
    description:
      "Cocokkan angka di grid 2×2 dengan warna dari kamus Python kode_warna[angka]!",
    focusLabel: "Fokus: Dictionary Python (kode_warna[angka])",
    route: "/game/kamus-warna-angka",
    available: true,
    gradient: "from-amber-400 via-emerald-400 to-sky-500",
  },
  {
    id: "sandi-warna-kata",
    title: "Sandi Warna Kata",
    description:
      "Terjemahkan deretan lingkaran warna menjadi kata menggunakan kamus sandi[warna]!",
    focusLabel: "Fokus: Decoding & String Python",
    route: "/game/sandi-warna-kata",
    available: true,
    gradient: "from-sky-400 via-purple-400 to-rose-400",
  },
  {
    id: "packing-tas",
    title: "Tebak Kode Tas Sekolah 🎒",
    description: "Ketuk benda, koin angka, dan isi tas ajaib sesuai Tabel Kode Alat Sekolah 1–9!",
    focusLabel: "Fokus: Kode Alat Sekolah 1–9 (3 Ronde)",
    route: "/game/packing-tas",
    available: true,
    gradient: "from-amber-300 via-orange-300 to-emerald-400",
  },
  {
    id: "gerbang-detektif",
    title: "Gerbang Detektif",
    description: "Buka gerbang misteri dengan menyusun saklar logika yang tepat!",
    focusLabel: "Fokus: Logika DAN, ATAU, Negasi",
    available: false,
    gradient: "from-indigo-400 via-violet-400 to-purple-500",
  },
];

export const AVAILABLE_GAMES_COUNT = GAME_CARDS.filter((g) => g.available).length;

function GameThumbnailIllustration({ id }: { id: GameId }) {
  if (id === "pipa-gelembung") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        {/* Pipe */}
        <rect
          x="35"
          y="43"
          width="110"
          height="24"
          rx="12"
          fill="rgba(255,255,255,0.35)"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="3"
        />
        {/* Left bubble */}
        <circle cx="42" cy="55" r="26" fill="white" fillOpacity="0.95" />
        <text x="42" y="63" textAnchor="middle" fontSize="24">
          🪣
        </text>
        {/* Operator pill */}
        <circle cx="90" cy="55" r="13" fill="#f59e0b" stroke="white" strokeWidth="2.5" />
        <text x="90" y="60" textAnchor="middle" fill="white" fontSize="16" fontWeight="bold">
          +
        </text>
        {/* Right bubble */}
        <circle cx="138" cy="55" r="26" fill="white" fillOpacity="0.95" />
        <text x="138" y="63" textAnchor="middle" fontSize="24">
          ☂️
        </text>
        {/* Glossy droplets */}
        <circle cx="72" cy="24" r="6" fill="white" fillOpacity="0.65" />
        <circle cx="112" cy="20" r="4" fill="white" fillOpacity="0.55" />
        <circle cx="94" cy="92" r="5" fill="white" fillOpacity="0.6" />
      </svg>
    );
  }

  if (id === "detektif-beda") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <rect
          x="18"
          y="20"
          width="62"
          height="70"
          rx="12"
          fill="white"
          fillOpacity="0.92"
          stroke="#10b981"
          strokeWidth="3"
        />
        <rect
          x="100"
          y="20"
          width="62"
          height="70"
          rx="12"
          fill="white"
          fillOpacity="0.92"
          stroke="#f59e0b"
          strokeWidth="3"
        />
        <text x="49" y="56" textAnchor="middle" fontSize="24">
          🍓
        </text>
        <text x="131" y="56" textAnchor="middle" fontSize="24">
          🍒
        </text>
        <rect x="74" y="42" width="32" height="24" rx="12" fill="#4f46e5" stroke="white" strokeWidth="2.5" />
        <text x="90" y="59" textAnchor="middle" fill="white" fontSize="13" fontWeight="bold">
          !=
        </text>
      </svg>
    );
  }

  if (id === "koding-mewarnai") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <rect x="20" y="18" width="44" height="74" rx="14" fill="#ef4444" stroke="white" strokeWidth="3" />
        <rect x="68" y="18" width="44" height="74" rx="14" fill="#4ade80" stroke="white" strokeWidth="3" />
        <rect x="116" y="18" width="44" height="74" rx="14" fill="#facc15" stroke="white" strokeWidth="3" />
        <text x="42" y="62" textAnchor="middle" fontSize="24">
          🐶
        </text>
        <text x="90" y="62" textAnchor="middle" fontSize="24">
          🐺
        </text>
        <text x="138" y="62" textAnchor="middle" fontSize="24">
          🐱
        </text>
      </svg>
    );
  }

  if (id === "jalur-pola-kucing") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <path
          d="M28 55 H152"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <circle cx="34" cy="55" r="14" fill="#7aa5c2" stroke="white" strokeWidth="2.5" />
        <circle cx="71" cy="55" r="14" fill="#cc3535" stroke="white" strokeWidth="2.5" />
        <circle cx="109" cy="55" r="14" fill="#e8be59" stroke="white" strokeWidth="2.5" />
        <circle cx="146" cy="55" r="14" fill="#88a349" stroke="white" strokeWidth="2.5" />
        <text x="34" y="34" textAnchor="middle" fontSize="20">
          🐱
        </text>
        <text x="146" y="34" textAnchor="middle" fontSize="20">
          🏡
        </text>
      </svg>
    );
  }

  if (id === "kamus-warna-angka") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <rect x="28" y="18" width="56" height="34" rx="8" fill="#7ba9c9" stroke="white" strokeWidth="2.5" />
        <rect x="96" y="18" width="56" height="34" rx="8" fill="#e08335" stroke="white" strokeWidth="2.5" />
        <rect x="28" y="58" width="56" height="34" rx="8" fill="#e5cc55" stroke="white" strokeWidth="2.5" />
        <rect x="96" y="58" width="56" height="34" rx="8" fill="#178e4d" stroke="white" strokeWidth="2.5" />
        <text x="56" y="41" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">
          1
        </text>
        <text x="124" y="41" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">
          2
        </text>
        <text x="56" y="81" textAnchor="middle" fill="#1e293b" fontSize="18" fontWeight="bold">
          3
        </text>
        <text x="124" y="81" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">
          4
        </text>
      </svg>
    );
  }

  if (id === "sandi-warna-kata") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <circle cx="38" cy="40" r="14" fill="#c96ee6" stroke="white" strokeWidth="2.5" />
        <circle cx="72" cy="40" r="14" fill="#f4d034" stroke="white" strokeWidth="2.5" />
        <circle cx="106" cy="40" r="14" fill="#7bd957" stroke="white" strokeWidth="2.5" />
        <circle cx="140" cy="40" r="14" fill="#ff8f48" stroke="white" strokeWidth="2.5" />
        <rect x="42" y="64" width="96" height="26" rx="10" fill="white" fillOpacity="0.92" />
        <text x="90" y="82" textAnchor="middle" fill="#4f46e5" fontSize="14" fontWeight="bold">
          l e c i
        </text>
      </svg>
    );
  }

  if (id === "packing-tas") {
    return (
      <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
        <circle cx="90" cy="55" r="36" fill="white" fillOpacity="0.9" />
        <text x="90" y="66" textAnchor="middle" fontSize="34">
          🎒
        </text>
        <circle cx="42" cy="36" r="16" fill="white" fillOpacity="0.85" />
        <text x="42" y="42" textAnchor="middle" fontSize="16">
          ✏️
        </text>
        <circle cx="138" cy="72" r="16" fill="white" fillOpacity="0.85" />
        <text x="138" y="78" textAnchor="middle" fontSize="16">
          📖
        </text>
      </svg>
    );
  }

  return (
    <svg className="h-28 w-44 drop-shadow-md" viewBox="0 0 180 110" fill="none">
      <rect
        x="52"
        y="18"
        width="76"
        height="76"
        rx="20"
        fill="white"
        fillOpacity="0.22"
        stroke="white"
        strokeWidth="3"
      />
      <circle cx="90" cy="56" r="24" fill="white" fillOpacity="0.92" />
      <text x="90" y="65" textAnchor="middle" fontSize="26">
        🔐
      </text>
      <circle cx="38" cy="34" r="6" fill="#fde68a" />
      <circle cx="144" cy="76" r="5" fill="#a5f3fc" />
    </svg>
  );
}

export function GameHub() {
  const navigate = useNavigate();
  const [bestScores] = useState<GameBestScores>(() => loadGameBestScores());

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200">
              <Gamepad2 className="size-3.5" />
              Arcade Logika NalarKode
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Pilih Mini-Game Seru
            </h1>
            <p className="text-sm text-slate-600">
              Latih ketangkasan membaca tabel kode dan logika lewat permainan interaktif tanpa
              mengetik!
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            <Sparkles className="size-4 text-amber-500" />
            <span>Kumpulkan Combo &amp; Pecahkan Rekor Skor!</span>
          </div>
        </div>
      </section>

      {/* Arcade Grid */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_CARDS.map((card) => {
          const best = bestScores[card.id];

          return (
            <article
              key={card.id}
              onClick={() => {
                if (card.available && card.route) {
                  navigate(card.route);
                }
              }}
              className={`group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-sm transition ${
                card.available
                  ? "cursor-pointer hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg"
                  : "opacity-90"
              }`}
            >
              <div>
                {/* Thumbnail Illustration */}
                <div
                  className={`relative flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${card.gradient} p-4 shadow-inner`}
                >
                  <GameThumbnailIllustration id={card.id} />

                  {card.available ? (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-orange-500 px-3 py-1 text-[11px] font-extrabold tracking-wide text-white shadow-md ring-2 ring-white/80">
                      <Play className="size-3 fill-white" />
                      PLAY
                    </span>
                  ) : (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-800/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      <Lock className="size-3" />
                      Segera Hadir
                    </span>
                  )}
                </div>

                {/* Title Row + Play Button */}
                <div className="mt-4 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">{card.title}</h2>

                  {card.available ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (card.route) navigate(card.route);
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-orange-600 active:scale-95"
                    >
                      <Play className="size-3 fill-white" />
                      Play
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500">
                      Segera Hadir
                    </span>
                  )}
                </div>

                {/* 1-line description */}
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {card.description}
                </p>
              </div>

              {/* Focus Pill + Best Score */}
              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
                <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                  {card.focusLabel}
                </span>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-400">Skor Terbaik</span>
                  {best !== undefined && best > 0 ? (
                    <span className="inline-flex items-center gap-1 font-extrabold text-slate-900">
                      <Trophy className="size-3.5 text-amber-500" />
                      Best {best}
                    </span>
                  ) : (
                    <span className="font-bold text-sky-600">Belum dimainkan</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
