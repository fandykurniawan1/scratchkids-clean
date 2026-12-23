import { useState } from "react";
import { CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface HitungObjekMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type CollageShapeKind =
  | "heart"
  | "circle"
  | "star"
  | "triangle"
  | "square"
  | "rect"
  | "oval"
  | "octagon";

interface CollageItem {
  id: string;
  kind: CollageShapeKind;
  cx: number;
  cy: number;
  rot: number;
}

const SHAPE_META: Record<CollageShapeKind, { label: string; fill: string }> = {
  heart: { label: "Hati toska", fill: "#00b4c6" },
  circle: { label: "Lingkaran oranye", fill: "#f4a261" },
  star: { label: "Bintang kuning", fill: "#f4c430" },
  triangle: { label: "Segitiga koral", fill: "#eb6b4e" },
  square: { label: "Persegi hijau", fill: "#7cb518" },
  rect: { label: "Persegi panjang biru", fill: "#3498db" },
  oval: { label: "Oval biru tua", fill: "#1f618d" },
  octagon: { label: "Oktagon pink", fill: "#f6b8b0" },
};

// Deterministic 7x4 non-overlapping collage:
// heart: 5, circle: 3, star: 4, triangle: 5, square: 4, oval: 3, rect: 2, octagon: 2 (total 28)
const COLLAGE_KINDS_ORDER: CollageShapeKind[] = [
  "heart", "triangle", "circle", "star", "square", "oval", "rect",
  "star", "heart", "square", "triangle", "octagon", "heart", "circle",
  "triangle", "oval", "heart", "rect", "star", "triangle", "square",
  "octagon", "circle", "square", "star", "oval", "heart", "triangle",
];

const COLLAGE_ITEMS: CollageItem[] = COLLAGE_KINDS_ORDER.map((kind, i) => {
  const col = i % 7;
  const row = Math.floor(i / 7);
  const dx = ((i * 7) % 9) - 4;
  const dy = ((i * 5) % 7) - 3;
  const rot = ((i * 19) % 24) - 12;
  return {
    id: `obj-${i}`,
    kind,
    cx: 26 + col * 44 + dx,
    cy: 28 + row * 46 + dy,
    rot,
  };
});

interface CountQuestion {
  id: string;
  targetKind: CollageShapeKind;
  correctCount: number;
  correctOptionId: "a" | "b" | "c";
  showExample?: boolean;
  pythonToast: string;
  options: { id: "a" | "b" | "c"; count: number }[];
}

const QUESTIONS: CountQuestion[] = [
  {
    id: "ho-1",
    targetKind: "heart",
    correctCount: 5,
    correctOptionId: "c",
    showExample: true,
    pythonToast: 'kolase.count("hati") == 5 ✓',
    options: [
      { id: "a", count: 3 },
      { id: "b", count: 4 },
      { id: "c", count: 5 },
    ],
  },
  {
    id: "ho-2",
    targetKind: "star",
    correctCount: 4,
    correctOptionId: "b",
    pythonToast: 'kolase.count("bintang") == 4 ✓',
    options: [
      { id: "a", count: 3 },
      { id: "b", count: 4 },
      { id: "c", count: 5 },
    ],
  },
  {
    id: "ho-3",
    targetKind: "triangle",
    correctCount: 5,
    correctOptionId: "a",
    pythonToast: 'kolase.count("segitiga") == 5 ✓',
    options: [
      { id: "a", count: 5 },
      { id: "b", count: 4 },
      { id: "c", count: 6 },
    ],
  },
  {
    id: "ho-4",
    targetKind: "square",
    correctCount: 4,
    correctOptionId: "c",
    pythonToast: 'kolase.count("persegi") == 4 ✓',
    options: [
      { id: "a", count: 3 },
      { id: "b", count: 5 },
      { id: "c", count: 4 },
    ],
  },
  {
    id: "ho-5",
    targetKind: "oval",
    correctCount: 3,
    correctOptionId: "b",
    pythonToast: 'kolase.count("oval") == 3 ✓',
    options: [
      { id: "a", count: 2 },
      { id: "b", count: 3 },
      { id: "c", count: 4 },
    ],
  },
];

function ShapeVector({ kind, fill }: { kind: CollageShapeKind; fill: string }) {
  if (kind === "heart") {
    return (
      <path
        d="M0 12 C0 12 -14 3 -14 -5 C-14 -10 -10 -13 -5 -13 C-2 -13 0 -10 0 -8 C0 -10 2 -13 5 -13 C10 -13 14 -10 14 -5 C14 3 0 12 0 12 Z"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "circle") {
    return <circle cx="0" cy="0" r="12" fill={fill} stroke="#1e293b" strokeWidth="1.6" />;
  }
  if (kind === "star") {
    return (
      <polygon
        points="0,-13 3.5,-4.5 13,-4 5.5,2 8,11 0,6 -8,11 -5.5,2 -13,-4 -3.5,-4.5"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "triangle") {
    return (
      <polygon
        points="0,-12 13,11 -13,11"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "square") {
    return (
      <rect
        x="-11"
        y="-11"
        width="22"
        height="22"
        rx="3"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
      />
    );
  }
  if (kind === "rect") {
    return (
      <rect
        x="-14"
        y="-8"
        width="28"
        height="16"
        rx="3"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
      />
    );
  }
  if (kind === "oval") {
    return <ellipse cx="0" cy="0" rx="14" ry="9" fill={fill} stroke="#1e293b" strokeWidth="1.6" />;
  }
  // octagon
  return (
    <polygon
      points="-5,-12 5,-12 12,-5 12,5 5,12 -5,12 -12,5 -12,-5"
      fill={fill}
      stroke="#1e293b"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  );
}

export function HitungObjekMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: HitungObjekMissionProps) {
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["hitung-objek"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 41);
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
  const targetMeta = SHAPE_META[q.targetKind];

  const handleToggleMark = (objId: string) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setMarkedIds((prev) =>
      prev.includes(objId) ? prev.filter((id) => id !== objId) : [...prev, objId],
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
        const saved = saveGameBestScore("hitung-objek", nextScore);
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
      const saved = saveGameBestScore("hitung-objek", score);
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

        {/* Arena Kolase + Legend */}
        <div className="grid items-center gap-3 rounded-3xl border-2 border-slate-800 bg-white p-3 shadow-sm sm:grid-cols-12 sm:p-4">
          <div className="sm:col-span-8">
            <svg
              viewBox="0 0 320 200"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/50"
              aria-label="Arena Kolase Bangun Datar"
            >
              {COLLAGE_ITEMS.map((item) => {
                const isMarked = markedIds.includes(item.id);
                const isSolvedTarget = status === "correct" && item.kind === q.targetKind;
                const meta = SHAPE_META[item.kind];

                return (
                  <g
                    key={item.id}
                    transform={`translate(${item.cx} ${item.cy}) rotate(${item.rot})`}
                    onClick={() => handleToggleMark(item.id)}
                    className="cursor-pointer"
                  >
                    <ShapeVector kind={item.kind} fill={meta.fill} />

                    {isSolvedTarget && (
                      <circle
                        cx="0"
                        cy="0"
                        r="18"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="3"
                      />
                    )}

                    {!isSolvedTarget && isMarked && (
                      <circle
                        cx="0"
                        cy="0"
                        r="18"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="2.5"
                        strokeDasharray="4 2"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col gap-2.5 sm:col-span-4">
            {q.showExample && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-bold text-amber-900">
                <div className="flex items-center gap-2">
                  <svg viewBox="-16 -16 32 32" className="size-6 shrink-0" aria-hidden="true">
                    <ShapeVector kind="circle" fill={SHAPE_META.circle.fill} />
                  </svg>
                  <span>Contoh:</span>
                </div>
                <span className="rounded-lg bg-white px-2 py-0.5 font-mono text-sm font-black text-amber-950 ring-1 ring-amber-200">
                  3
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <svg viewBox="-16 -16 32 32" className="size-8 shrink-0" aria-hidden="true">
                  <ShapeVector kind={q.targetKind} fill={targetMeta.fill} />
                </svg>
                <span className="text-xs font-extrabold text-indigo-950">{targetMeta.label}</span>
              </div>
              <span
                className={`inline-flex size-8 shrink-0 items-center justify-center rounded-xl font-mono text-base font-black ${
                  status === "correct"
                    ? "bg-emerald-500 text-white"
                    : "bg-white text-indigo-700 ring-1 ring-indigo-200"
                }`}
              >
                {status === "correct" ? q.correctCount : "?"}
              </span>
            </div>

            {markedIds.length > 0 && status !== "correct" && (
              <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800 ring-1 ring-rose-200">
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
                Benar! Ada tepat {q.correctCount} {targetMeta.label.toLowerCase()} di dalam kotak!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Coba ketuk setiap objek yang dicari satu per satu agar lebih mudah dihitung!</p>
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
              Pilih jumlah yang tepat (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
