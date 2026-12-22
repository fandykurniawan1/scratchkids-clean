import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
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
const CAT_PROGRESS_KEY = "nalarkode_jalur_kucing_v1";

type PolaColorId = "biru" | "merah" | "kuning" | "hijau";

interface PolaColorMeta {
  id: PolaColorId;
  label: string;
  hex: string;
  borderHex: string;
  textClass: string;
}

const COLORS: Record<PolaColorId, PolaColorMeta> = {
  biru: {
    id: "biru",
    label: "Biru",
    hex: "#7aa5c2",
    borderHex: "#4d7c9c",
    textClass: "text-slate-900",
  },
  merah: {
    id: "merah",
    label: "Merah",
    hex: "#cc3535",
    borderHex: "#991b1b",
    textClass: "text-white",
  },
  kuning: {
    id: "kuning",
    label: "Kuning",
    hex: "#e8be59",
    borderHex: "#b4861e",
    textClass: "text-slate-900",
  },
  hijau: {
    id: "hijau",
    label: "Hijau",
    hex: "#88a349",
    borderHex: "#5d7429",
    textClass: "text-white",
  },
};

const COLOR_LIST: PolaColorMeta[] = [COLORS.biru, COLORS.merah, COLORS.kuning, COLORS.hijau];

interface PathNode {
  num: number;
  idx: number; // 0..16
  row: number;
  col: number;
}

const PATH_NODES: PathNode[] = [
  { num: 1, idx: 0, row: 0, col: 0 },
  { num: 2, idx: 1, row: 0, col: 1 },
  { num: 3, idx: 2, row: 0, col: 2 },
  { num: 4, idx: 3, row: 0, col: 3 },
  { num: 5, idx: 4, row: 0, col: 4 },
  { num: 6, idx: 5, row: 1, col: 4 },
  { num: 7, idx: 6, row: 2, col: 4 },
  { num: 8, idx: 7, row: 2, col: 3 },
  { num: 9, idx: 8, row: 2, col: 2 },
  { num: 10, idx: 9, row: 2, col: 1 },
  { num: 11, idx: 10, row: 2, col: 0 },
  { num: 12, idx: 11, row: 3, col: 0 },
  { num: 13, idx: 12, row: 4, col: 0 },
  { num: 14, idx: 13, row: 5, col: 0 },
  { num: 15, idx: 14, row: 6, col: 0 },
  { num: 16, idx: 15, row: 6, col: 1 },
  { num: 17, idx: 16, row: 6, col: 2 },
];

const NODE_BY_CELL = new Map<string, PathNode>(
  PATH_NODES.map((n) => [`${n.row}-${n.col}`, n]),
);

interface LevelDef {
  id: 1 | 2 | 3;
  title: string;
  pola: [PolaColorId, PolaColorId, PolaColorId, PolaColorId];
}

const LEVELS: LevelDef[] = [
  { id: 1, title: "Level 1", pola: ["biru", "merah", "kuning", "hijau"] },
  { id: 2, title: "Level 2", pola: ["merah", "hijau", "biru", "kuning"] },
  { id: 3, title: "Level 3", pola: ["kuning", "biru", "hijau", "merah"] },
];

interface CatSavedProgress {
  completedLevels: number[];
  attempts: number;
  bestScore: number;
}

function loadCatProgress(): CatSavedProgress {
  try {
    const raw = window.localStorage.getItem(CAT_PROGRESS_KEY);
    if (!raw) return { completedLevels: [], attempts: 0, bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<CatSavedProgress>;
    return {
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      attempts: typeof parsed.attempts === "number" ? parsed.attempts : 0,
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
    };
  } catch {
    return { completedLevels: [], attempts: 0, bestScore: 0 };
  }
}

function saveCatProgress(data: CatSavedProgress): void {
  try {
    window.localStorage.setItem(CAT_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function JalurPolaKucingGame() {
  const navigate = useNavigate();
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();

  const [savedProgress, setSavedProgress] = useState<CatSavedProgress>(() => loadCatProgress());
  const [levelId, setLevelId] = useState<1 | 2 | 3>(1);
  const currentLevel = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];

  const [selectedColor, setSelectedColor] = useState<PolaColorId>(currentLevel.pola[0]);
  const [filledMap, setFilledMap] = useState<Record<number, PolaColorId>>({});
  const [shakingIdx, setShakingIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "wrong"; text: string; python?: string } | null>(
    null,
  );

  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["jalur-pola-kucing"] ?? 0);

  const [catStepIdx, setCatStepIdx] = useState<number>(0);
  const [isWalking, setIsWalking] = useState(false);
  const walkTimerRef = useRef<number | null>(null);

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    return () => {
      if (walkTimerRef.current) window.clearInterval(walkTimerRef.current);
    };
  }, []);

  const filledCount = Object.keys(filledMap).length;
  const totalToFill = 13; // #5..#17
  const allFilled = filledCount === totalToFill;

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

  const startCatWalk = () => {
    if (walkTimerRef.current) window.clearInterval(walkTimerRef.current);
    if (prefersReducedMotion) {
      setCatStepIdx(16);
      setIsWalking(false);
      return;
    }
    setIsWalking(true);
    setCatStepIdx(0);
    let step = 0;
    walkTimerRef.current = window.setInterval(() => {
      step += 1;
      setCatStepIdx(step);
      if (step >= 16) {
        if (walkTimerRef.current) window.clearInterval(walkTimerRef.current);
        walkTimerRef.current = null;
        setIsWalking(false);
      }
    }, 140);
  };

  const resetPath = (nextLevelId: 1 | 2 | 3 = levelId) => {
    if (walkTimerRef.current) window.clearInterval(walkTimerRef.current);
    const lvl = LEVELS.find((l) => l.id === nextLevelId) ?? LEVELS[0];
    setFilledMap({});
    setSelectedColor(lvl.pola[0]);
    setShakingIdx(null);
    setToast(null);
    setScore(0);
    setWrongCount(0);
    setCatStepIdx(0);
    setIsWalking(false);
  };

  const handleSelectLevel = (lvl: LevelDef) => {
    const unlocked = lvl.id === 1 || savedProgress.completedLevels.includes(lvl.id - 1);
    if (!unlocked) {
      playLockedSound(soundMuted);
      setToast({
        kind: "wrong",
        text: `Selesaikan Level ${lvl.id - 1} dulu untuk membuka ${lvl.title}!`,
      });
      return;
    }
    playNodeClickSound(soundMuted);
    setLevelId(lvl.id);
    resetPath(lvl.id);
  };

  const handleNodeTap = (node: PathNode) => {
    // Nodes #1-#4 are automatic hints, and already-filled nodes cannot be re-scored
    if (node.idx < 4 || filledMap[node.idx] || allFilled) return;

    const expectedColor = currentLevel.pola[node.idx % 4];
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (selectedColor === expectedColor) {
      playNodeClickSound(soundMuted);
      const nextFilled = { ...filledMap, [node.idx]: selectedColor };
      const nextScore = score + 50;
      setFilledMap(nextFilled);
      setScore(nextScore);

      const modVal = node.idx % 4;
      setToast({
        kind: "ok",
        text: `Benar! #${node.num} = ${COLORS[expectedColor].label}`,
        python: `langkah[${node.idx}] = pola[${node.idx} % 4]  # pola[${modVal}] -> "${expectedColor}"`,
      });

      if (Object.keys(nextFilled).length === totalToFill) {
        const finalScore = nextScore + Math.max(0, 200 - wrongCount * 25);
        setScore(finalScore);
        const saved = saveGameBestScore("jalur-pola-kucing", finalScore);
        setBestScore(saved.bestScore);

        const nextCompleted = Array.from(
          new Set([...savedProgress.completedLevels, currentLevel.id]),
        );
        const updatedCat: CatSavedProgress = {
          completedLevels: nextCompleted,
          attempts: savedProgress.attempts + nextAttempts,
          bestScore: Math.max(savedProgress.bestScore, finalScore),
        };
        setSavedProgress(updatedCat);
        saveCatProgress(updatedCat);

        playWinSound(soundMuted);
        startCatWalk();
      }
    } else {
      playLockedSound(soundMuted);
      setWrongCount((w) => w + 1);
      setShakingIdx(node.idx);
      setToast({
        kind: "wrong",
        text: `Belum tepat untuk #${node.num}! Cek urutan pola ke-${(node.idx % 4) + 1} di baris atas ya.`,
        python: `pola[${node.idx} % 4]  # cek warna urutan ke-${(node.idx % 4) + 1}`,
      });
      window.setTimeout(() => {
        setShakingIdx((prev) => (prev === node.idx ? null : prev));
      }, 450);
    }
  };

  const earnedStars = wrongCount <= 1 ? 3 : wrongCount <= 4 ? 2 : 1;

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
                Jalur Pola Kucing
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                Lengkapi jalur dengan pola berulang{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-indigo-700">
                  pola[i % 4]
                </code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 ring-1 ring-emerald-200">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              {filledCount} / {totalToFill}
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
                resetPath();
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="size-3.5" />
              Reset Jalur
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
          {LEVELS.map((lvl) => {
            const unlocked = lvl.id === 1 || savedProgress.completedLevels.includes(lvl.id - 1);
            const done = savedProgress.completedLevels.includes(lvl.id);
            const active = levelId === lvl.id;

            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectLevel(lvl)}
                className={`flex min-h-[44px] flex-1 basis-[130px] cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                    : unlocked
                      ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                      : "border-slate-200 bg-slate-100/70 text-slate-400"
                }`}
              >
                <span>{lvl.title}</span>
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

      {/* COLOR PALETTE */}
      <section className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <p className="mb-2 text-xs font-extrabold text-slate-600">
          Pilih warna lalu ketuk node kosong:
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {COLOR_LIST.map((c) => {
            const isSelected = selectedColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setSelectedColor(c.id);
                }}
                style={{
                  backgroundColor: c.hex,
                  borderBottomColor: c.borderHex,
                }}
                className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-2 text-sm font-extrabold shadow-sm transition-all active:translate-y-0.5 ${
                  c.textClass
                } ${
                  isSelected
                    ? "border-slate-900 ring-4 ring-indigo-300 scale-[1.02]"
                    : "border-white/70 opacity-90 hover:opacity-100"
                }`}
              >
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* FEEDBACK TOAST */}
      {toast && (
        <div
          className={`space-y-1 rounded-2xl border px-4 py-3 text-xs font-bold sm:text-sm ${
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <p>{toast.text}</p>
          {toast.python && (
            <p className="rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
              {toast.python}
            </p>
          )}
        </div>
      )}

      {/* 7x5 SNAKE GRID */}
      <section className="rounded-3xl border border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-sky-50/60 p-3 shadow-sm sm:p-5">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-2 sm:gap-3">
          {Array.from({ length: 7 }, (_, r) =>
            Array.from({ length: 5 }, (_, c) => {
              const node = NODE_BY_CELL.get(`${r}-${c}`);
              if (!node) {
                return <div key={`${r}-${c}`} className="aspect-square" aria-hidden="true" />;
              }

              const isHint = node.idx < 4;
              const filledColorId = isHint
                ? currentLevel.pola[node.idx]
                : filledMap[node.idx];
              const colorMeta = filledColorId ? COLORS[filledColorId] : null;
              const isStart = node.idx === 0;
              const isFinish = node.idx === 16;
              const showCatHere = (allFilled ? catStepIdx === node.idx : isStart);
              const isShaking = shakingIdx === node.idx;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={isHint || Boolean(filledColorId)}
                  onClick={() => handleNodeTap(node)}
                  aria-label={`Node #${node.num}${colorMeta ? ` ${colorMeta.label}` : " kosong"}`}
                  style={{
                    backgroundColor: colorMeta ? colorMeta.hex : undefined,
                    borderBottomColor: colorMeta ? colorMeta.borderHex : undefined,
                  }}
                  className={`relative flex aspect-square min-h-[48px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 p-1 transition-all ${
                    colorMeta
                      ? `${colorMeta.textClass} border-white/80 shadow-md`
                      : "cursor-pointer border-slate-300 border-b-slate-400 bg-white text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/50 active:translate-y-0.5"
                  } ${isShaking && !prefersReducedMotion ? "animate-bounce ring-2 ring-amber-400" : ""}`}
                >
                  <span className="text-[10px] font-extrabold opacity-80">#{node.num}</span>

                  {showCatHere ? (
                    <span
                      className={`text-lg leading-none sm:text-xl ${
                        isWalking && !prefersReducedMotion ? "animate-bounce" : ""
                      }`}
                    >
                      🐱
                    </span>
                  ) : isFinish ? (
                    <span className="text-lg leading-none sm:text-xl" title="Rumah Pohon Kucing">
                      🏡
                    </span>
                  ) : !colorMeta ? (
                    <span className="text-sm font-extrabold text-slate-400">?</span>
                  ) : null}

                  {isStart && (
                    <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[8px] font-extrabold text-white shadow">
                      START
                    </span>
                  )}
                  {isFinish && (
                    <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[8px] font-extrabold text-white shadow">
                      FINIS
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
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
            Yeay! Kucing Sampai di Rumah Pohon!
          </h2>
          <p className="mx-auto max-w-xl text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
            Kamu baru saja memakai perulangan <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700">for</code> dan modulo{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700">pola[i % 4]</code> untuk mengulang warna dengan rapi!
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {levelId < 3 && (
              <button
                type="button"
                onClick={() => {
                  const nextId = (levelId + 1) as 2 | 3;
                  setLevelId(nextId);
                  resetPath(nextId);
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                Lanjut ke Level {levelId + 1}
              </button>
            )}

            <button
              type="button"
              onClick={() => resetPath()}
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
