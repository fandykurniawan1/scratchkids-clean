import { useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore, type GameId } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";
const STAGE_STARS_KEY = "nalarkode_detektif_stage_stars_v1";
const DEBUG_SHOW_COORDS = false;

type StageId = "semi" | "gugur" | "salju" | "belanja" | "halloween" | "paskah";

interface DifferenceSpot {
  id: string;
  label: string;
  pythonToast: string;
  xPct: number;
  yPct: number;
  bottomXPct?: number;
  bottomYPct?: number;
  radiusPct: number;
}

interface StageConfig {
  id: StageId;
  gameId: GameId;
  title: string;
  shortTitle: string;
  topSrc: string;
  bottomSrc: string;
  spots: DifferenceSpot[];
}

const STAGES: Record<StageId, StageConfig> = {
  semi: {
    id: "semi",
    gameId: "detektif-beda",
    title: "Stage 1: Musim Semi (6 Beda)",
    shortTitle: "Stage 1: Musim Semi",
    topSrc: "/games/musim-semi-atas.jpeg",
    bottomSrc: "/games/musim-semi-bawah.jpeg",
    spots: [
      {
        id: "sun",
        label: "Matahari",
        pythonToast: "✓ matahari_atas != matahari_bawah (polos + awan vs tersenyum)",
        xPct: 11,
        yPct: 19,
        radiusPct: 11,
      },
      {
        id: "cloud",
        label: "Awan Tengah",
        pythonToast: "✓ awan_atas != awan_bawah (besar vs kecil)",
        xPct: 57,
        yPct: 28,
        radiusPct: 10,
      },
      {
        id: "bird",
        label: "Burung Terbang",
        pythonToast: "✓ burung_atas != burung_bawah (kuning vs cokelat-kuning)",
        xPct: 40.5,
        yPct: 21.5,
        radiusPct: 8.5,
      },
      {
        id: "butterfly",
        label: "Kupu-kupu Kiri",
        pythonToast: "✓ kupu_atas != kupu_bawah (pink vs ungu)",
        xPct: 8,
        yPct: 47,
        radiusPct: 7.5,
      },
      {
        id: "fruit-plate",
        label: "Piring Buah Kiri",
        pythonToast: "✓ buah_atas != buah_bawah (stroberi vs ceri)",
        xPct: 42,
        yPct: 85,
        radiusPct: 7.5,
      },
      {
        id: "animal-right",
        label: "Hewan Kanan Bawah",
        pythonToast: "✓ hewan_atas != hewan_bawah (landak vs tupai)",
        xPct: 93.5,
        yPct: 88,
        radiusPct: 8.5,
      },
    ],
  },
  gugur: {
    id: "gugur",
    gameId: "detektif-beda-2",
    title: "Stage 2: Musim Gugur (7 Beda)",
    shortTitle: "Stage 2: Musim Gugur",
    topSrc: "/games/musim-gugur-atas.jpeg",
    bottomSrc: "/games/musim-gugur-bawah.jpeg",
    spots: [
      {
        id: "leaf",
        label: "Daun Pohon",
        pythonToast: '✓ daun_atas != daun_bawah ("cokelat" vs "oranye")',
        xPct: 20,
        yPct: 28,
        radiusPct: 12,
      },
      {
        id: "bush",
        label: "Semak Bawah Pohon",
        pythonToast: "✓ semak_atas != semak_bawah (susunan & warna berbeda)",
        xPct: 20,
        yPct: 84,
        radiusPct: 11,
      },
      {
        id: "sun-autumn",
        label: "Matahari",
        pythonToast: "✓ matahari_atas != matahari_bawah (tertutup awan vs utuh)",
        xPct: 49,
        yPct: 15,
        radiusPct: 10,
      },
      {
        id: "cloud-bird",
        label: "Awan Bawah Burung",
        pythonToast: "✓ awan_atas != awan_bawah (kosong vs ada awan)",
        xPct: 86,
        yPct: 40,
        radiusPct: 10,
      },
      {
        id: "girl",
        label: "Anak Perempuan",
        pythonToast: "✓ anak_atas != anak_bawah (rambut, baju & sepatu berbeda)",
        xPct: 49,
        yPct: 58,
        radiusPct: 12,
      },
      {
        id: "pumpkin",
        label: "Labu di Bangku",
        pythonToast: "✓ labu_atas != labu_bawah (2 vs 1)",
        xPct: 82,
        yPct: 59,
        radiusPct: 11,
      },
      {
        id: "squirrel",
        label: "Tupai",
        pythonToast: "✓ tupai_atas != tupai_bawah (arah menghadap berbeda)",
        xPct: 84,
        yPct: 86,
        radiusPct: 10,
      },
    ],
  },
  salju: {
    id: "salju",
    gameId: "detektif-beda-3",
    title: "Stage 3: Musim Salju (7 Beda)",
    shortTitle: "Stage 3: Musim Salju",
    topSrc: "/games/musim-salju-atas.jpeg",
    bottomSrc: "/games/musim-salju-bawah.jpeg",
    spots: [
      {
        id: "moon",
        label: "Bulan",
        pythonToast: "✓ bulan_atas != bulan_bawah (posisi kanan vs kiri)",
        xPct: 92,
        yPct: 15,
        bottomXPct: 21,
        bottomYPct: 15,
        radiusPct: 10,
      },
      {
        id: "small-cloud",
        label: "Awan Kecil Kanan Atas",
        pythonToast: "✓ awan_kecil_atas != awan_kecil_bawah (ada vs hilang)",
        xPct: 57,
        yPct: 16,
        radiusPct: 7,
      },
      {
        id: "snowman-scarf",
        label: "Topi & Syal Manusia Salju",
        pythonToast: '✓ syal_atas != syal_bawah ("biru/hitam" vs "pink/ungu")',
        xPct: 20,
        yPct: 58,
        radiusPct: 10,
      },
      {
        id: "pine-tree",
        label: "Pohon Cemara Tengah",
        pythonToast: "✓ cemara_atas != cemara_bawah (sebagian salju vs penuh salju)",
        xPct: 30,
        yPct: 46,
        radiusPct: 9,
      },
      {
        id: "snow-girl",
        label: "Anak Perempuan",
        pythonToast: "✓ anak_atas != anak_bawah (pakaian, topi & rambut berbeda)",
        xPct: 39,
        yPct: 74,
        radiusPct: 12,
      },
      {
        id: "attic-window",
        label: "Jendela Loteng",
        pythonToast: '✓ jendela_atas != jendela_bawah ("lingkaran" vs "setengah lingkaran")',
        xPct: 72,
        yPct: 49,
        radiusPct: 7,
      },
      {
        id: "sled",
        label: "Kereta Luncur",
        pythonToast: '✓ kereta_atas != kereta_bawah ("cokelat" vs "merah")',
        xPct: 86,
        yPct: 89,
        radiusPct: 11,
      },
    ],
  },
  belanja: {
    id: "belanja",
    gameId: "detektif-beda-4",
    title: "Stage 4: Belanja (7 Beda)",
    shortTitle: "Stage 4: Belanja",
    topSrc: "/games/belanja-atas.jpeg",
    bottomSrc: "/games/belanja-bawah.jpeg",
    spots: [
      {
        id: "window",
        label: "Jendela",
        pythonToast: '✓ jendela_atas != jendela_bawah ("biru langit" vs "gelap")',
        xPct: 14,
        yPct: 19,
        radiusPct: 10,
      },
      {
        id: "wall-clock",
        label: "Jam Dinding",
        pythonToast: '✓ jam_atas != jam_bawah ("bingkai biru" vs "bingkai merah")',
        xPct: 50,
        yPct: 14,
        radiusPct: 9,
      },
      {
        id: "discount-tag",
        label: "Label Diskon",
        pythonToast: '✓ diskon_atas != diskon_bawah ("20%" vs "30%")',
        xPct: 42,
        yPct: 33,
        radiusPct: 8,
      },
      {
        id: "cashier-buyer",
        label: "Pembeli Kasir",
        pythonToast: "✓ pembeli_atas != pembeli_bawah (kosong vs ada pembeli)",
        xPct: 53,
        yPct: 48,
        radiusPct: 12,
      },
      {
        id: "yellow-bag",
        label: "Tas Kuning",
        pythonToast: "✓ tas_kuning_atas != tas_kuning_bawah (ada vs hilang)",
        xPct: 29,
        yPct: 88,
        radiusPct: 7,
      },
      {
        id: "shopping-cart",
        label: "Troli Belanja",
        pythonToast: "✓ troli_atas != troli_bawah (posisi & arah bergeser)",
        xPct: 55,
        yPct: 78,
        bottomXPct: 45,
        bottomYPct: 78,
        radiusPct: 11,
      },
      {
        id: "basket-stack",
        label: "Tumpukan Keranjang",
        pythonToast: '✓ keranjang_atas != keranjang_bawah ("putih/abu" vs "biru toska")',
        xPct: 89,
        yPct: 84,
        radiusPct: 10,
      },
    ],
  },
  halloween: {
    id: "halloween",
    gameId: "detektif-beda-5",
    title: "Stage 5: Halloween (7 Beda)",
    shortTitle: "Stage 5: Halloween",
    topSrc: "/games/halloween-atas.jpeg",
    bottomSrc: "/games/halloween-bawah.jpeg",
    spots: [
      {
        id: "witch-moon",
        label: "Penyihir di Bulan",
        pythonToast: "✓ penyihir_atas != penyihir_bawah (arah terbang berbeda)",
        xPct: 48,
        yPct: 21,
        radiusPct: 7,
      },
      {
        id: "small-ghost",
        label: "Hantu Kecil",
        pythonToast: '✓ hantu_kecil_atas != hantu_kecil_bawah ("putih" vs "toska")',
        xPct: 39,
        yPct: 34,
        radiusPct: 9,
      },
      {
        id: "bat-right",
        label: "Kelelawar Kanan Atas",
        pythonToast: "✓ kelelawar_atas != kelelawar_bawah (ada kelelawar tambahan)",
        xPct: 66,
        yPct: 23,
        radiusPct: 8,
      },
      {
        id: "haunted-lamp",
        label: "Lampu Rumah Hantu",
        pythonToast: '✓ lampu_rumah_atas != lampu_rumah_bawah ("kuning" vs "toska")',
        xPct: 51,
        yPct: 42,
        radiusPct: 8,
      },
      {
        id: "pumpkin-bucket",
        label: "Ember Labu Kostum Hantu",
        pythonToast: "✓ ember_labu_atas != ember_labu_bawah (posisi kiri vs kanan)",
        xPct: 32,
        yPct: 84,
        bottomXPct: 49,
        bottomYPct: 86,
        radiusPct: 9,
      },
      {
        id: "costume-eyes",
        label: "Mata Kostum Hantu",
        pythonToast: "✓ mata_kostum_atas != mata_kostum_bawah (arah lirikan berbeda)",
        xPct: 41,
        yPct: 63,
        radiusPct: 6,
      },
      {
        id: "fence-grass",
        label: "Rumput Kiri Bawah Pagar",
        pythonToast: "✓ rumput_atas != rumput_bawah (ada rumput tambahan)",
        xPct: 17,
        yPct: 58,
        radiusPct: 6,
      },
    ],
  },
  paskah: {
    id: "paskah",
    gameId: "detektif-beda-6",
    title: "Stage 6: Hari Paskah (8 Beda)",
    shortTitle: "Stage 6: Hari Paskah",
    topSrc: "/games/paskah-atas.jpeg",
    bottomSrc: "/games/paskah-bawah.jpeg",
    spots: [
      {
        id: "sky-sun",
        label: "Matahari Tersenyum / Awan",
        pythonToast: '✓ langit_atas != langit_bawah ("awan putih" vs "matahari tersenyum")',
        xPct: 90,
        yPct: 25,
        radiusPct: 9,
      },
      {
        id: "bunting-flag",
        label: "Bendera Hias",
        pythonToast: '✓ bendera_atas != bendera_bawah ("kuning" vs "biru")',
        xPct: 62,
        yPct: 9,
        radiusPct: 6,
      },
      {
        id: "left-tulip",
        label: "Bunga Tulip Kiri",
        pythonToast: '✓ tulip_atas != tulip_bawah ("biru" vs "kuning-oranye")',
        xPct: 4,
        yPct: 61,
        radiusPct: 7,
      },
      {
        id: "shirt-bunny",
        label: "Kelinci Merah di Baju",
        pythonToast: '✓ baju_atas != baju_bawah ("kelinci merah" vs "polos")',
        xPct: 58,
        yPct: 50,
        radiusPct: 7,
      },
      {
        id: "second-egg",
        label: "Telur Kedua dari Kiri",
        pythonToast: '✓ telur_atas != telur_bawah ("kuning" vs "pink-oranye")',
        xPct: 52,
        yPct: 70,
        radiusPct: 6,
      },
      {
        id: "striped-egg",
        label: "Telur Belang Belakang Keranjang",
        pythonToast: "✓ belakang_keranjang_atas != belakang_keranjang_bawah (kosong vs telur belang)",
        xPct: 61,
        yPct: 63,
        radiusPct: 6,
      },
      {
        id: "bottom-basket-item",
        label: "Benda Kiri Bawah Keranjang",
        pythonToast: '✓ benda_atas != benda_bawah ("telur ungu" vs "wortel oranye")',
        xPct: 45,
        yPct: 89,
        radiusPct: 7,
      },
      {
        id: "bunny-hand-egg",
        label: "Telur di Tangan Kelinci",
        pythonToast: '✓ tangan_kelinci_atas != tangan_kelinci_bawah ("kosong" vs "telur belang")',
        xPct: 79,
        yPct: 83,
        radiusPct: 7,
      },
    ],
  },
};

interface WrongMarker {
  id: number;
  board: "atas" | "bawah";
  xPct: number;
  yPct: number;
}

function loadStageStars(): Partial<Record<StageId, number>> {
  try {
    const raw = window.localStorage.getItem(STAGE_STARS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<StageId, number>>;
  } catch {
    return {};
  }
}

function saveStageStars(stageId: StageId, stars: number): Partial<Record<StageId, number>> {
  const prev = loadStageStars();
  const next = { ...prev, [stageId]: Math.max(prev[stageId] ?? 0, stars) };
  try {
    window.localStorage.setItem(STAGE_STARS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DetektifBedaGame() {
  const navigate = useNavigate();
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();

  const [stageId, setStageId] = useState<StageId>("semi");
  const stage = STAGES[stageId];

  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [hintSpotId, setHintSpotId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [wrongClicks, setWrongClicks] = useState(0);

  const [bestScores, setBestScores] = useState(() => loadGameBestScores());
  const [stageStars, setStageStars] = useState(() => loadStageStars());
  const [isNewBest, setIsNewBest] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [toast, setToast] = useState<{ kind: "found" | "same"; text: string } | null>(null);
  const [wrongMarkers, setWrongMarkers] = useState<WrongMarker[]>([]);
  const [debugCoord, setDebugCoord] = useState<{ x: number; y: number } | null>(null);

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const allSolved = foundIds.length === stage.spots.length;
  const currentBest = bestScores[stage.gameId] ?? 0;

  useEffect(() => {
    if (allSolved) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [allSolved, stageId]);

  const toggleMute = () => {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetRoundState = () => {
    setFoundIds([]);
    setHintsLeft(2);
    setHintSpotId(null);
    setScore(0);
    setWrongClicks(0);
    setElapsedSec(0);
    setIsNewBest(false);
    setToast(null);
    setWrongMarkers([]);
  };

  const handleSelectStage = (nextStage: StageId) => {
    if (nextStage === stageId) return;
    playNodeClickSound(soundMuted);
    setStageId(nextStage);
    resetRoundState();
  };

  const handleSpotClick = (spot: DifferenceSpot) => {
    if (allSolved || foundIds.includes(spot.id)) return;

    playNodeClickSound(soundMuted);
    const nextFound = [...foundIds, spot.id];
    const nextScore = score + 150;
    setFoundIds(nextFound);
    setScore(nextScore);
    if (hintSpotId === spot.id) setHintSpotId(null);

    setToast({
      kind: "found",
      text: spot.pythonToast,
    });

    if (nextFound.length === stage.spots.length) {
      const timeBonus = Math.max(0, 300 - elapsedSec * 3);
      const hintBonus = hintsLeft * 50;
      const finalScore = nextScore + timeBonus + hintBonus;
      const earnedStars = wrongClicks <= 2 ? 3 : wrongClicks <= 5 ? 2 : 1;

      setScore(finalScore);
      const saved = saveGameBestScore(stage.gameId, finalScore);
      setBestScores(loadGameBestScores());
      setStageStars(saveStageStars(stageId, earnedStars));
      setIsNewBest(saved.isNewBest);
      playWinSound(soundMuted);
    }
  };

  const handleBoardMissClick = (board: "atas" | "bawah", e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const xPct = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const yPct = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));

    if (DEBUG_SHOW_COORDS) {
      setDebugCoord({ x: xPct, y: yPct });
    }

    if (allSolved) return;

    playLockedSound(soundMuted);
    setWrongClicks((w) => w + 1);
    const markerId = Date.now() + Math.random();
    setWrongMarkers((prev) => [...prev, { id: markerId, board, xPct, yPct }]);
    setToast({
      kind: "same",
      text: "Bagian ini sama persis (==). Coba cek area lain ya!",
    });

    window.setTimeout(() => {
      setWrongMarkers((prev) => prev.filter((m) => m.id !== markerId));
    }, 900);
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0 || allSolved) return;
    const remaining = stage.spots.filter((s) => !foundIds.includes(s.id));
    if (remaining.length === 0) return;

    playNodeClickSound(soundMuted);
    setHintsLeft((h) => h - 1);
    setHintSpotId(remaining[0].id);
    setToast({
      kind: "found",
      text: `Petunjuk Kaca Pembesar: Cek area ${remaining[0].label} yang berkilau!`,
    });
  };

  const handlePlayAgain = () => {
    playNodeClickSound(soundMuted);
    resetRoundState();
  };

  const earnedStars = wrongClicks <= 2 ? 3 : wrongClicks <= 5 ? 2 : 1;

  const renderBoard = (board: "atas" | "bawah", src: string, label: string, badgeColor: string) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${badgeColor}`}
        >
          {label}
        </span>
        <span className="text-[11px] font-bold text-slate-500">
          {board === "atas" ? "variabel: atas" : "variabel: bawah"}
        </span>
      </div>

      <div
        onClick={(e) => handleBoardMissClick(board, e)}
        className="relative w-full cursor-crosshair overflow-hidden rounded-2xl border-2 border-slate-200 bg-sky-100 shadow-sm select-none"
      >
        <img
          src={src}
          alt={label}
          draggable={false}
          className="pointer-events-none block h-auto w-full select-none"
        />

        {/* Hotspot Circles (percentage relative to image container) */}
        {stage.spots.map((spot) => {
          const isFound = foundIds.includes(spot.id);
          const isHinted = hintSpotId === spot.id && !isFound;
          const posX = board === "bawah" ? (spot.bottomXPct ?? spot.xPct) : spot.xPct;
          const posY = board === "bawah" ? (spot.bottomYPct ?? spot.yPct) : spot.yPct;

          return (
            <button
              key={`${stageId}-${board}-${spot.id}`}
              type="button"
              aria-label={`${spot.label} pada ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                handleSpotClick(spot);
              }}
              style={{
                left: `${posX}%`,
                top: `${posY}%`,
                width: `${spot.radiusPct * 2}%`,
                transform: "translate(-50%, -50%)",
              }}
              className={`absolute aspect-square cursor-pointer rounded-full transition-all focus:outline-none ${
                isFound
                  ? "border-[3px] border-emerald-400 bg-emerald-400/20 shadow-[0_0_0_3px_rgba(251,191,36,0.75)]"
                  : isHinted
                    ? `border-[3px] border-amber-400 bg-amber-300/25 shadow-[0_0_16px_rgba(245,158,11,0.9)] ${
                        prefersReducedMotion ? "" : "animate-pulse"
                      }`
                    : "border-2 border-transparent bg-transparent hover:border-white/40"
              }`}
            >
              {isFound && (
                <span className="pointer-events-none absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                  <CheckCircle2 className="size-3.5" />
                </span>
              )}
            </button>
          );
        })}

        {/* Fading X markers on wrong clicks */}
        {wrongMarkers
          .filter((m) => m.board === board)
          .map((m) => (
            <span
              key={m.id}
              style={{
                left: `${m.xPct}%`,
                top: `${m.yPct}%`,
                transform: "translate(-50%, -50%)",
              }}
              className="pointer-events-none absolute inline-flex size-8 items-center justify-center rounded-full bg-rose-500/90 text-white shadow-md animate-ping"
            >
              <X className="size-5 stroke-[3]" />
            </span>
          ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-12">
      {/* TOP HEADER + STAGE SWITCHER */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/game")}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="size-4" />
              Kembali
            </button>

            <div>
              <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                Detektif Beda (!=)
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-emerald-700">
                  atas == bawah → True
                </code>{" "}
                •{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-amber-700">
                  atas != bawah → Ketemu Bug!
                </code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 ring-1 ring-emerald-200">
              <Bug className="size-3.5 text-emerald-600" />
              {foundIds.length} / {stage.spots.length} Perbedaan Ditemukan
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1.5 text-slate-700 ring-1 ring-slate-200">
              <Clock className="size-3.5" />
              {formatTimer(elapsedSec)}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1.5 text-indigo-700 ring-1 ring-indigo-200">
              <Sparkles className="size-3.5" />
              {score}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1.5 text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3.5 text-amber-500" />
              Best {Math.max(currentBest, score)}
            </span>

            <button
              type="button"
              disabled={hintsLeft <= 0 || allSolved}
              onClick={handleUseHint}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-1 text-xs font-extrabold text-white shadow-xs transition hover:brightness-105 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500"
            >
              <Search className="size-3.5" />
              Hint ({hintsLeft})
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={soundMuted ? "Aktifkan suara" : "Matikan suara"}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            >
              {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </div>

        {/* STAGE SELECTOR */}
        <div className="flex flex-wrap gap-2">
          {(["semi", "gugur", "salju", "belanja", "halloween", "paskah"] as StageId[]).map(
            (sid) => {
            const cfg = STAGES[sid];
            const isActive = stageId === sid;
            const stars = stageStars[sid] ?? 0;

            return (
              <button
                key={sid}
                type="button"
                onClick={() => handleSelectStage(sid)}
                className={`flex min-h-[48px] flex-1 basis-[170px] cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-left text-xs font-extrabold transition-all sm:text-sm ${
                  isActive
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 shadow-xs ring-2 ring-indigo-200"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <span>{cfg.title}</span>
                {stars > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`size-3.5 ${
                          idx <= stars
                            ? "fill-amber-400 text-amber-500"
                            : "fill-slate-200 text-slate-300"
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* FEEDBACK TOAST */}
      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold shadow-xs sm:text-sm ${
            toast.kind === "found"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {DEBUG_SHOW_COORDS && debugCoord && (
        <div className="rounded-xl bg-slate-900 px-3 py-2 font-mono text-xs text-amber-300">
          DEBUG COORD: xPct: {debugCoord.x}, yPct: {debugCoord.y}
        </div>
      )}

      {/* SIDE-BY-SIDE (DESKTOP) / STACKED (MOBILE) IMAGES */}
      <section className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {renderBoard(
            "atas",
            stage.topSrc,
            "Gambar Atas",
            "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
          )}
          {renderBoard(
            "bawah",
            stage.bottomSrc,
            "Gambar Bawah",
            "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
          )}
        </div>
      </section>

      {/* COMPLETION BANNER + 3D REWARD STAR */}
      {allSolved && (
        <section className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 shadow-md sm:p-6">
          {is3DEnabled && !prefersReducedMotion && (
            <div className="pointer-events-none mx-auto mb-3 h-36 max-w-xs">
              <RewardStar3D active={allSolved} />
            </div>
          )}

          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <div className="flex items-center justify-center gap-1">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`size-6 ${
                    idx <= earnedStars
                      ? "fill-amber-400 text-amber-500"
                      : "fill-slate-200 text-slate-300"
                  }`}
                />
              ))}
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1 text-xs font-extrabold text-emerald-800">
              <Sparkles className="size-4 text-emerald-600" />
              <span>
                Semua {stage.spots.length} Perbedaan Ditemukan! {isNewBest ? "🎉 Rekor Baru!" : ""}
              </span>
            </div>

            <p className="text-sm font-bold leading-relaxed text-slate-800 sm:text-base">
              Hebat! Menemukan perbedaan antara dua gambar sama persis seperti Debugging (
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700 ring-1 ring-indigo-200">
                !=
              </code>
              ) di Python!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {stageId === "semi" && (
                <button
                  type="button"
                  onClick={() => handleSelectStage("gugur")}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  Lanjut ke Stage 2: Musim Gugur
                </button>
              )}

              {stageId === "gugur" && (
                <button
                  type="button"
                  onClick={() => handleSelectStage("salju")}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  Lanjut ke Stage 3: Musim Salju
                </button>
              )}

              {stageId === "salju" && (
                <button
                  type="button"
                  onClick={() => handleSelectStage("belanja")}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  Lanjut ke Stage 4: Belanja
                </button>
              )}

              {stageId === "belanja" && (
                <button
                  type="button"
                  onClick={() => handleSelectStage("halloween")}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  Lanjut ke Stage 5: Halloween
                </button>
              )}

              {stageId === "halloween" && (
                <button
                  type="button"
                  onClick={() => handleSelectStage("paskah")}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  Lanjut ke Stage 6: Hari Paskah
                </button>
              )}

              <button
                type="button"
                onClick={handlePlayAgain}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                <RotateCcw className="size-4" />
                Main Lagi
              </button>

              <button
                type="button"
                onClick={() => navigate("/game")}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-xs transition hover:bg-slate-50"
              >
                Kembali ke Daftar Game
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
