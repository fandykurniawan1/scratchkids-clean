import { useState } from "react";
import { CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface SandiSegitigaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type CodeNum = 1 | 2 | 3 | 4;

const LEGEND: { num: CodeNum; label: string; hex: string }[] = [
  { num: 1, label: "Biru", hex: "#4f7ec9" },
  { num: 2, label: "Kuning", hex: "#fce282" },
  { num: 3, label: "Merah", hex: "#d84343" },
  { num: 4, label: "Hijau", hex: "#98bd54" },
];

const HEX_BY_NUM: Record<CodeNum, string> = {
  1: "#4f7ec9",
  2: "#fce282",
  3: "#d84343",
  4: "#98bd54",
};

type TriTuple = [CodeNum, CodeNum, CodeNum, CodeNum]; // [top, midInverted, bottomLeft, bottomRight]

interface TriQuestion {
  id: string;
  puzzle: TriTuple;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; colors: TriTuple }[];
}

const QUESTIONS: TriQuestion[] = [
  {
    id: "ss-1",
    puzzle: [4, 2, 3, 1],
    correctOptionId: "c",
    pythonToast: 'decode([4,2,3,1]) -> ["hijau","kuning","merah","biru"] ✓',
    options: [
      { id: "a", colors: [3, 2, 1, 4] },
      { id: "b", colors: [4, 2, 1, 3] },
      { id: "c", colors: [4, 2, 3, 1] },
    ],
  },
  {
    id: "ss-2",
    puzzle: [1, 3, 4, 2],
    correctOptionId: "a",
    pythonToast: 'decode([1,3,4,2]) -> ["biru","merah","hijau","kuning"] ✓',
    options: [
      { id: "a", colors: [1, 3, 4, 2] },
      { id: "b", colors: [1, 2, 4, 3] },
      { id: "c", colors: [4, 3, 1, 2] },
    ],
  },
  {
    id: "ss-3",
    puzzle: [3, 4, 1, 2],
    correctOptionId: "b",
    pythonToast: 'decode([3,4,1,2]) -> ["merah","hijau","biru","kuning"] ✓',
    options: [
      { id: "a", colors: [3, 2, 1, 4] },
      { id: "b", colors: [3, 4, 1, 2] },
      { id: "c", colors: [2, 4, 1, 3] },
    ],
  },
  {
    id: "ss-4",
    puzzle: [2, 1, 3, 4],
    correctOptionId: "c",
    pythonToast: 'decode([2,1,3,4]) -> ["kuning","biru","merah","hijau"] ✓',
    options: [
      { id: "a", colors: [2, 1, 4, 3] },
      { id: "b", colors: [1, 2, 3, 4] },
      { id: "c", colors: [2, 1, 3, 4] },
    ],
  },
  {
    id: "ss-5",
    puzzle: [4, 3, 2, 1],
    correctOptionId: "a",
    pythonToast: 'decode([4,3,2,1]) -> ["hijau","merah","kuning","biru"] ✓',
    options: [
      { id: "a", colors: [4, 3, 2, 1] },
      { id: "b", colors: [4, 2, 3, 1] },
      { id: "c", colors: [3, 4, 2, 1] },
    ],
  },
];

function FourPartTriangleSvg({
  numbers,
  colored,
  sizeClass = "h-28 w-32",
}: {
  numbers: TriTuple;
  colored: boolean;
  sizeClass?: string;
}) {
  const fills = colored
    ? numbers.map((n) => HEX_BY_NUM[n])
    : ["#f8fafc", "#f8fafc", "#f8fafc", "#f8fafc"];

  return (
    <svg viewBox="0 0 120 104" className={`${sizeClass} shrink-0 drop-shadow-xs`} aria-label="Segitiga 4 bagian">
      {/* 0: Atas */}
      <polygon
        points="60,6 34,51 86,51"
        fill={fills[0]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 1: Tengah terbalik */}
      <polygon
        points="34,51 86,51 60,96"
        fill={fills[1]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 2: Kiri bawah */}
      <polygon
        points="34,51 8,96 60,96"
        fill={fills[2]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 3: Kanan bawah */}
      <polygon
        points="86,51 60,96 112,96"
        fill={fills[3]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />

      {!colored && (
        <>
          <text x="60" y="38" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[0]}
          </text>
          <text x="60" y="70" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[1]}
          </text>
          <text x="34" y="84" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[2]}
          </text>
          <text x="86" y="84" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[3]}
          </text>
        </>
      )}
    </svg>
  );
}

export function SandiSegitigaMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SandiSegitigaMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["sandi-segitiga"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 61);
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
        const saved = saveGameBestScore("sandi-segitiga", nextScore);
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
      const saved = saveGameBestScore("sandi-segitiga", score);
      setBestScore(saved.bestScore);
      onAllSolved();
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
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

        {/* Legend + Main Puzzle Triangle */}
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-4 text-center shadow-sm">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {LEGEND.map((item) => (
              <div
                key={item.num}
                className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-xs"
              >
                <svg viewBox="0 0 32 28" className="size-6 shrink-0" aria-label={item.label}>
                  <polygon
                    points="16,2 30,26 2,26"
                    fill={item.hex}
                    stroke="#1e293b"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="font-mono text-sm font-black text-slate-900">= {item.num}</span>
              </div>
            ))}
          </div>

          <div
            className={`rounded-2xl bg-white p-3 shadow-xs ring-1 ${
              status === "correct"
                ? "animate-pop-in ring-2 ring-emerald-400"
                : "ring-amber-200"
            }`}
          >
            <FourPartTriangleSvg
              numbers={q.puzzle}
              colored={status === "correct"}
              sizeClass="h-32 w-36"
            />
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
                  className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-[5px] p-2 shadow-sm transition-all duration-150 ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                      : isWrong
                        ? "border-amber-400 border-b-amber-600 bg-amber-50 ring-2 ring-amber-200"
                        : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md active:translate-y-1 active:border-b-2"
                  } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                >
                  <div className="flex w-full items-center justify-between px-1">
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

                  <FourPartTriangleSvg
                    numbers={opt.colors}
                    colored
                    sizeClass="h-18 w-20 sm:h-20 sm:w-24"
                  />
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Benar! Keempat bagian segitiga terwarnai sesuai kode!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Cocokkan tiap angka pada segitiga besar dengan warna di legenda atas!</p>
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
              Ketuk segitiga warna yang tepat (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
