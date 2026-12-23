import { useState } from "react";
import { CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface DetektifBlokMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type BlockShapeId = "T" | "Z" | "U" | "O" | "ZZ";

const BLOCK_MATRICES: Record<BlockShapeId, { label: string; matrix: number[][] }> = {
  T: {
    label: "Blok T",
    matrix: [
      [1, 1, 1],
      [0, 1, 0],
    ],
  },
  Z: {
    label: "Z Vertikal",
    matrix: [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  U: {
    label: "Blok U",
    matrix: [
      [1, 0, 1],
      [1, 1, 1],
    ],
  },
  O: {
    label: "Kotak 2×2",
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  ZZ: {
    label: "Zigzag Panjang",
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [1, 0, 0],
    ],
  },
};

// Deterministic 13 blocks: T: 4, Z: 3, U: 2, O: 2, ZZ: 2
const ARENA_BLOCKS: { id: string; shape: BlockShapeId; offsetClass: string }[] = [
  { id: "b-0", shape: "T", offsetClass: "translate-y-0" },
  { id: "b-1", shape: "Z", offsetClass: "translate-y-1.5" },
  { id: "b-2", shape: "O", offsetClass: "-translate-y-1" },
  { id: "b-3", shape: "T", offsetClass: "translate-y-1" },
  { id: "b-4", shape: "ZZ", offsetClass: "-translate-y-0.5" },
  { id: "b-5", shape: "U", offsetClass: "translate-y-1.5" },
  { id: "b-6", shape: "Z", offsetClass: "-translate-y-1" },
  { id: "b-7", shape: "T", offsetClass: "translate-y-0.5" },
  { id: "b-8", shape: "ZZ", offsetClass: "translate-y-1" },
  { id: "b-9", shape: "O", offsetClass: "-translate-y-0.5" },
  { id: "b-10", shape: "U", offsetClass: "translate-y-1" },
  { id: "b-11", shape: "Z", offsetClass: "-translate-y-1" },
  { id: "b-12", shape: "T", offsetClass: "translate-y-0.5" },
];

interface BlockQuestion {
  id: string;
  targetShape: BlockShapeId;
  correctCount: number;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; count: number }[];
}

const QUESTIONS: BlockQuestion[] = [
  {
    id: "db-1",
    targetShape: "T",
    correctCount: 4,
    correctOptionId: "a",
    pythonToast: 'jumlah(blok == "T") == 4 ✓',
    options: [
      { id: "a", count: 4 },
      { id: "b", count: 3 },
      { id: "c", count: 5 },
    ],
  },
  {
    id: "db-2",
    targetShape: "Z",
    correctCount: 3,
    correctOptionId: "b",
    pythonToast: 'jumlah(blok == "Z_vertikal") == 3 ✓',
    options: [
      { id: "a", count: 2 },
      { id: "b", count: 3 },
      { id: "c", count: 4 },
    ],
  },
  {
    id: "db-3",
    targetShape: "O",
    correctCount: 2,
    correctOptionId: "c",
    pythonToast: 'jumlah(blok == "kotak_2x2") == 2 ✓',
    options: [
      { id: "a", count: 1 },
      { id: "b", count: 3 },
      { id: "c", count: 2 },
    ],
  },
  {
    id: "db-4",
    targetShape: "U",
    correctCount: 2,
    correctOptionId: "a",
    pythonToast: 'jumlah(blok == "U") == 2 ✓',
    options: [
      { id: "a", count: 2 },
      { id: "b", count: 3 },
      { id: "c", count: 4 },
    ],
  },
  {
    id: "db-5",
    targetShape: "ZZ",
    correctCount: 2,
    correctOptionId: "b",
    pythonToast: 'jumlah(blok == "zigzag_panjang") == 2 ✓',
    options: [
      { id: "a", count: 1 },
      { id: "b", count: 2 },
      { id: "c", count: 3 },
    ],
  },
];

function PolyominoGrid({
  shape,
  cellSizeClass = "size-3.5 sm:size-4",
}: {
  shape: BlockShapeId;
  cellSizeClass?: string;
}) {
  const { matrix } = BLOCK_MATRICES[shape];
  const cols = matrix[0]?.length ?? 2;

  return (
    <div
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      className="inline-grid gap-[2px]"
    >
      {matrix.flatMap((row, rIdx) =>
        row.map((val, cIdx) => (
          <span
            key={`${rIdx}-${cIdx}`}
            className={`${cellSizeClass} rounded-[2px] ${
              val === 1 ? "bg-[#111111]" : "bg-transparent"
            }`}
          />
        )),
      )}
    </div>
  );
}

export function DetektifBlokMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: DetektifBlokMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["detektif-blok"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 51);
          let nextCorrect = item.correctOptionId;
          const relabeled = shuffled.map((o, i) => {
            const nextId = labels[i] ?? o.id;
            if (o.id === item.correctOptionId) nextCorrect = nextId;
            return { ...o, id: nextId };
          });
          return { ...item, options: relabeled, correctOptionId: nextCorrect };
        })
      : baseQuestions;

  const q = activeQuestions[idx];
  if (!q) return null;

  const isLast = idx === activeQuestions.length - 1;
  const solvedCount = idx + (status === "correct" ? 1 : 0);
  const progressPct = Math.round((solvedCount / activeQuestions.length) * 100);
  const targetMeta = BLOCK_MATRICES[q.targetShape];

  const handleToggleBlock = (blockId: string) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setMarkedIds((prev) =>
      prev.includes(blockId) ? prev.filter((id) => id !== blockId) : [...prev, blockId],
    );
  };

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (status === "correct") return;
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      playNodeClickSound(soundMuted);
      setStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLast) {
        setCelebrateKey((k) => k + 1);
        const saved = saveGameBestScore("detektif-blok", nextScore);
        setBestScore(saved.bestScore);
      } else {
        setBurstKey((k) => k + 1);
      }
    } else {
      playLockedSound(soundMuted);
      setStatus("wrong");
      setCombo(1);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 450);
    }
  };

  const handleNextOrFinish = () => {
    if (isLast) {
      const saved = saveGameBestScore("detektif-blok", score);
      setBestScore(saved.bestScore);
      onAllSolved();
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setMarkedIds([]);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 space-y-4">
        {/* Progress & Score Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
              {idx + 1}
            </span>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
              {solvedCount} / {activeQuestions.length} Soal
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                combo > 1
                  ? "bg-orange-50 text-orange-700 ring-orange-200"
                  : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              <Flame className="size-3.5" />
              x{combo}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700 ring-1 ring-indigo-200">
              <Sparkles className="size-3.5" />
              {score}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3.5 text-amber-500" />
              Best {Math.max(bestScore, score)}
            </span>
          </div>
        </div>

        {/* Gradient Progress Bar */}
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
          />
        </div>

        {/* Block Arena */}
        <div className="rounded-3xl border-2 border-slate-800 bg-white p-3.5 shadow-sm sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
            {ARENA_BLOCKS.map((blk) => {
              const isMarked = markedIds.includes(blk.id);
              const isSolvedTarget = status === "correct" && blk.shape === q.targetShape;

              return (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => handleToggleBlock(blk.id)}
                  aria-label={`Blok ${BLOCK_MATRICES[blk.shape].label}`}
                  className={`relative flex min-h-[54px] min-w-[54px] cursor-pointer items-center justify-center rounded-2xl p-2 transition ${blk.offsetClass} ${
                    isSolvedTarget
                      ? "animate-pop-in bg-emerald-50 ring-3 ring-emerald-500"
                      : isMarked
                        ? "bg-rose-50 ring-2 ring-rose-400"
                        : "hover:bg-slate-100"
                  }`}
                >
                  <PolyominoGrid shape={blk.shape} cellSizeClass="size-3.5 sm:size-4" />
                </button>
              );
            })}
          </div>

          {/* Target Equation Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <div className="flex items-center gap-2.5 rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 px-3.5 py-2">
              <PolyominoGrid shape={q.targetShape} cellSizeClass="size-3.5" />
              <span className="text-xs font-extrabold text-indigo-950">{targetMeta.label}</span>
              <span className="text-base font-black text-slate-500">=</span>
              <span
                className={`inline-flex size-8 items-center justify-center rounded-xl font-mono text-base font-black ${
                  status === "correct"
                    ? "bg-emerald-500 text-white"
                    : "bg-white text-indigo-700 ring-1 ring-indigo-200"
                }`}
              >
                {status === "correct" ? q.correctCount : "?"}
              </span>
            </div>

            {markedIds.length > 0 && status !== "correct" && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 ring-1 ring-rose-200">
                <span>Ditandai: {markedIds.length}</span>
                <button
                  type="button"
                  onClick={() => setMarkedIds([])}
                  className="cursor-pointer underline hover:text-rose-950"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>
        </div>

        <div key={q.id} className="animate-slide-fade-in space-y-3">
          {/* 3 Squishy Choice Cards */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {q.options.map((opt) => {
              const isSelected = selectedId === opt.id;
              const isCorrect = status === "correct" && opt.id === q.correctOptionId;
              const isWrong = status === "wrong" && isSelected;
              const isShaking = shakingOpt === opt.id;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={status === "correct"}
                  onClick={() => handleChoose(opt.id)}
                  className={`flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[5px] px-2 py-2.5 shadow-sm transition-all duration-150 ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                      : isWrong
                        ? "border-amber-400 border-b-amber-600 bg-amber-50 ring-2 ring-amber-200"
                        : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md active:translate-y-1 active:border-b-2"
                  } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-extrabold uppercase ${
                        isCorrect
                          ? "bg-emerald-500 text-white"
                          : isWrong
                            ? "bg-amber-500 text-white"
                            : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {opt.id}
                    </span>
                    {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                  </div>

                  <span className="font-mono text-lg font-black text-slate-900">{opt.count}</span>
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Tepat! Ada {q.correctCount} {targetMeta.label} yang sama persis di arena!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Coba ketuk setiap blok yang bentuknya persis sama dengan target di bawah!</p>
            </div>
          )}
        </div>

        {/* Sticky Bottom CTA */}
        <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
          {status === "correct" ? (
            <button
              type="button"
              onClick={handleNextOrFinish}
              className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5 ${
                prefersReducedMotion ? "" : "animate-pulse"
              }`}
            >
              {isLast ? (
                <>
                  <Sparkles className="size-4" />
                  Selesai &amp; Ambil Bintang!
                </>
              ) : (
                <>
                  Lanjut Soal Berikutnya
                  <ChevronRight className="size-4" />
                </>
              )}
            </button>
          ) : status === "wrong" ? (
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setStatus("idle");
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Pilih Lagi
            </button>
          ) : (
            <p className="text-center text-xs font-semibold text-slate-500">
              Pilih jumlah blok yang tepat (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
