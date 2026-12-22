import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Flame,
  Lock,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";
const KAMUS_PROGRESS_KEY = "nalarkode_kamus_warna_v1";

interface ColorEntry {
  code: number;
  name: string;
  hex: string;
  borderHex: string;
  textClass: string;
}

const BASE_DICT: ColorEntry[] = [
  { code: 1, name: "Biru", hex: "#7ba9c9", borderHex: "#4d7c9c", textClass: "text-slate-900" },
  { code: 2, name: "Oranye", hex: "#e08335", borderHex: "#b45309", textClass: "text-white" },
  { code: 3, name: "Kuning", hex: "#e5cc55", borderHex: "#a16207", textClass: "text-slate-900" },
  { code: 4, name: "Hijau", hex: "#178e4d", borderHex: "#14532d", textClass: "text-white" },
  { code: 5, name: "Ungu", hex: "#8b3f93", borderHex: "#581c87", textClass: "text-white" },
];

const LEVEL3_DICT: ColorEntry[] = [
  ...BASE_DICT,
  { code: 6, name: "Pink", hex: "#ec4899", borderHex: "#9d174d", textClass: "text-white" },
];

const LEVEL1_GRIDS: number[][][] = [
  [
    [3, 2],
    [1, 5],
  ],
  [
    [1, 3],
    [5, 4],
  ],
  [
    [2, 5],
    [2, 1],
  ],
  [
    [3, 2],
    [4, 5],
  ],
  [
    [4, 3],
    [5, 1],
  ],
  [
    [2, 4],
    [3, 1],
  ],
];

const LEVEL3_GRIDS: number[][][] = [
  [
    [6, 1],
    [3, 2],
  ],
  [
    [4, 6],
    [5, 1],
  ],
  [
    [2, 3],
    [6, 4],
  ],
  [
    [5, 6],
    [1, 2],
  ],
  [
    [3, 5],
    [6, 4],
  ],
  [
    [1, 6],
    [2, 5],
  ],
];

function shuffleGrids(grids: number[][][]): number[][][] {
  const copy = [...grids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface KamusSavedProgress {
  completedLevels: number[];
  attempts: number;
  bestScore: number;
}

function loadKamusProgress(): KamusSavedProgress {
  try {
    const raw = window.localStorage.getItem(KAMUS_PROGRESS_KEY);
    if (!raw) return { completedLevels: [], attempts: 0, bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<KamusSavedProgress>;
    return {
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      attempts: typeof parsed.attempts === "number" ? parsed.attempts : 0,
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
    };
  } catch {
    return { completedLevels: [], attempts: 0, bestScore: 0 };
  }
}

function saveKamusProgress(data: KamusSavedProgress): void {
  try {
    window.localStorage.setItem(KAMUS_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function KamusWarnaAngkaGame() {
  const navigate = useNavigate();
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();

  const [savedProgress, setSavedProgress] = useState<KamusSavedProgress>(() => loadKamusProgress());
  const [levelId, setLevelId] = useState<1 | 2 | 3>(1);
  const [grids, setGrids] = useState<number[][][]>(() => LEVEL1_GRIDS);
  const [selectedCode, setSelectedCode] = useState<number>(1);
  const [filledCells, setFilledCells] = useState<Record<string, boolean>>({});
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "wrong"; text: string } | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [attempts, setAttempts] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["kamus-warna-angka"] ?? 0);

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const dict = levelId === 3 ? LEVEL3_DICT : BASE_DICT;
  const dictByCode = new Map(dict.map((d) => [d.code, d]));

  const totalCells = 24;
  const filledCount = Object.keys(filledCells).length;
  const allFilled = filledCount === totalCells;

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

  const resetLevelState = (targetLevel: 1 | 2 | 3 = levelId) => {
    setFilledCells({});
    setSelectedCode(1);
    setShakingKey(null);
    setToast(null);
    setScore(0);
    setCombo(1);
    setWrongCount(0);
    if (targetLevel === 1) setGrids(LEVEL1_GRIDS);
    else if (targetLevel === 2) setGrids(shuffleGrids(LEVEL1_GRIDS));
    else setGrids(LEVEL3_GRIDS);
  };

  const handleSelectLevel = (target: 1 | 2 | 3) => {
    const unlocked = target === 1 || savedProgress.completedLevels.includes(target - 1);
    if (!unlocked) {
      playLockedSound(soundMuted);
      setToast({
        kind: "wrong",
        text: `Selesaikan Level ${target - 1} dulu untuk membuka Level ${target}!`,
      });
      return;
    }
    playNodeClickSound(soundMuted);
    setLevelId(target);
    resetLevelState(target);
  };

  const handleTapCell = (cellKey: string, num: number) => {
    if (filledCells[cellKey] || allFilled) return;

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const chosenColor = dictByCode.get(selectedCode);
    const expectedColor = dictByCode.get(num);
    if (!chosenColor || !expectedColor) return;

    if (selectedCode === num) {
      playNodeClickSound(soundMuted);
      const nextFilled = { ...filledCells, [cellKey]: true };
      const nextScore = score + 25 * combo;
      setFilledCells(nextFilled);
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      setToast({
        kind: "ok",
        text: `kode_warna[${num}] == "${expectedColor.name}" ✓`,
      });

      if (Object.keys(nextFilled).length === totalCells) {
        const finalScore = nextScore + Math.max(0, 200 - wrongCount * 20);
        setScore(finalScore);
        const saved = saveGameBestScore("kamus-warna-angka", finalScore);
        setBestScore(saved.bestScore);

        const nextCompleted = Array.from(new Set([...savedProgress.completedLevels, levelId]));
        const updated: KamusSavedProgress = {
          completedLevels: nextCompleted,
          attempts: savedProgress.attempts + nextAttempts,
          bestScore: Math.max(savedProgress.bestScore, finalScore),
        };
        setSavedProgress(updated);
        saveKamusProgress(updated);
        playWinSound(soundMuted);
      }
    } else {
      playLockedSound(soundMuted);
      setCombo(1);
      setWrongCount((w) => w + 1);
      setShakingKey(cellKey);
      setToast({
        kind: "wrong",
        text: `Belum tepat! Kotak angka ${num} bukan ${chosenColor.name}. Cek kamus kode_warna[${num}] di atas ya!`,
      });
      window.setTimeout(() => {
        setShakingKey((prev) => (prev === cellKey ? null : prev));
      }, 450);
    }
  };

  const earnedStars = wrongCount <= 2 ? 3 : wrongCount <= 5 ? 2 : 1;

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-12">
      {/* HEADER */}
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
                Kamus Warna Angka
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                Cocokkan angka di grid menggunakan kamus{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-indigo-700">
                  kode_warna[angka]
                </code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 ring-1 ring-emerald-200">
              <BookOpen className="size-3.5 text-emerald-600" />
              {filledCount} / {totalCells}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 ring-1 ${
                combo > 1
                  ? "bg-orange-50 text-orange-700 ring-orange-200"
                  : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              <Flame className="size-3.5" />
              x{combo}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1.5 text-indigo-700 ring-1 ring-indigo-200">
              <Sparkles className="size-3.5" />
              {score}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1.5 text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3.5 text-amber-500" />
              Best {Math.max(bestScore, score)}
            </span>
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                resetLevelState();
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="size-3.5" />
              Reset Level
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

        {/* LEVEL SELECTOR */}
        <div className="flex flex-wrap gap-2">
          {([1, 2, 3] as const).map((lvl) => {
            const unlocked = lvl === 1 || savedProgress.completedLevels.includes(lvl - 1);
            const done = savedProgress.completedLevels.includes(lvl);
            const active = levelId === lvl;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => handleSelectLevel(lvl)}
                className={`flex min-h-[44px] flex-1 basis-[120px] cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                    : unlocked
                      ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                      : "border-slate-200 bg-slate-100/70 text-slate-400"
                }`}
              >
                <span>
                  Level {lvl}
                  {lvl === 2 ? " (Acak)" : lvl === 3 ? " (+Warna)" : ""}
                </span>
                {done ? (
                  <CheckCircle2 className="size-4 text-emerald-500" />
                ) : !unlocked ? (
                  <Lock className="size-3.5 text-slate-400" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE DICTIONARY LEGEND */}
      <section className="sticky top-2 z-20 rounded-3xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-md sm:p-4">
        <p className="mb-2 text-xs font-extrabold text-slate-600">
          Kamus Warna (kode_warna[angka]):
        </p>
        <div className="flex flex-wrap gap-2">
          {dict.map((entry) => {
            const isSelected = selectedCode === entry.code;
            return (
              <button
                key={entry.code}
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setSelectedCode(entry.code);
                }}
                style={{
                  backgroundColor: entry.hex,
                  borderBottomColor: entry.borderHex,
                }}
                className={`flex min-h-[48px] flex-1 basis-[95px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-extrabold shadow-sm transition-all active:translate-y-0.5 sm:text-sm ${
                  entry.textClass
                } ${
                  isSelected
                    ? "border-slate-900 ring-4 ring-indigo-300 scale-[1.03]"
                    : "border-white/80 opacity-90 hover:opacity-100"
                }`}
              >
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-white/85 text-xs font-black text-slate-900">
                  {entry.code}
                </span>
                <span>{entry.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* FEEDBACK TOAST */}
      {toast && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold sm:text-sm ${
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 font-mono text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 6 GRIDS OF 2x2 */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 sm:gap-4">
        {grids.map((grid, gIdx) => (
          <div
            key={`${levelId}-g-${gIdx}`}
            className="rounded-3xl border-2 border-slate-200 bg-white p-2.5 shadow-sm sm:p-3.5"
          >
            <div className="grid grid-cols-2 gap-2">
              {grid.flatMap((row, rIdx) =>
                row.map((num, cIdx) => {
                  const cellKey = `${gIdx}-${rIdx}-${cIdx}`;
                  const isFilled = Boolean(filledCells[cellKey]);
                  const isShaking = shakingKey === cellKey;
                  const meta = dictByCode.get(num);

                  return (
                    <button
                      key={cellKey}
                      type="button"
                      disabled={isFilled}
                      onClick={() => handleTapCell(cellKey, num)}
                      style={{
                        backgroundColor: isFilled && meta ? meta.hex : undefined,
                        borderBottomColor: isFilled && meta ? meta.borderHex : undefined,
                      }}
                      className={`flex aspect-square min-h-[52px] items-center justify-center rounded-2xl border-2 border-b-4 text-lg font-black transition-all sm:text-xl ${
                        isFilled && meta
                          ? `${meta.textClass} border-white/80 shadow-sm scale-[1.01]`
                          : "cursor-pointer border-slate-200 border-b-slate-300 bg-slate-50 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/60 active:translate-y-0.5"
                      } ${isShaking && !prefersReducedMotion ? "animate-bounce ring-2 ring-amber-400" : ""}`}
                    >
                      {num}
                    </button>
                  );
                }),
              )}
            </div>
          </div>
        ))}
      </section>

      {/* COMPLETION BANNER */}
      {allFilled && (
        <section className="space-y-3 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 text-center shadow-md">
          {is3DEnabled && !prefersReducedMotion && (
            <div className="pointer-events-none mx-auto h-36 max-w-xs">
              <RewardStar3D active={allFilled} />
            </div>
          )}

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

          <h2 className="text-lg font-extrabold text-slate-900">
            Hebat! Semua 24 Kotak Selesai!
          </h2>
          <p className="mx-auto max-w-xl text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
            Mengambil warna berdasarkan angka seperti{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700">
              kode_warna[angka]
            </code>{" "}
            adalah cara kerja <strong>Dictionary</strong> di Python!
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {levelId < 3 && (
              <button
                type="button"
                onClick={() => {
                  const nextLvl = (levelId + 1) as 2 | 3;
                  setLevelId(nextLvl);
                  resetLevelState(nextLvl);
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                Lanjut ke Level {levelId + 1}
              </button>
            )}

            <button
              type="button"
              onClick={() => resetLevelState()}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
