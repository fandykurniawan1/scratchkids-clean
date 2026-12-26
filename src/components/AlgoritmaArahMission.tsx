import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, ChevronRight, Compass, Flame, HelpCircle, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface AlgoritmaArahMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type DirArrow = "→" | "←" | "↑" | "↓";

interface GridCellItem {
  row: number;
  col: number;
  label: string;
  emoji: string;
  isStart?: boolean;
}

const VEHICLE_GRID: GridCellItem[][] = [
  [
    { row: 0, col: 0, label: "START", emoji: "🚩", isStart: true },
    { row: 0, col: 1, label: "Pemadam", emoji: "🚒" },
    { row: 0, col: 2, label: "Skuter", emoji: "🛵" },
    { row: 0, col: 3, label: "Pesawat", emoji: "✈️" },
  ],
  [
    { row: 1, col: 0, label: "Kapal", emoji: "🚢" },
    { row: 1, col: 1, label: "Mobil Polisi", emoji: "🚓" },
    { row: 1, col: 2, label: "Truk Molen", emoji: "🚚" },
    { row: 1, col: 3, label: "Truk Paket", emoji: "📦" },
  ],
  [
    { row: 2, col: 0, label: "Ambulans", emoji: "🚑" },
    { row: 2, col: 1, label: "Truk Derek", emoji: "🛻" },
    { row: 2, col: 2, label: "Helikopter", emoji: "🚁" },
    { row: 2, col: 3, label: "Kereta Api", emoji: "🚂" },
  ],
];

interface AlgoChoice {
  id: "a" | "b" | "c";
  label: string;
  emoji: string;
}

interface AlgoQuestion {
  id: string;
  arrows: DirArrow[];
  endRow: number;
  endCol: number;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: AlgoChoice[];
}

const QUESTIONS: AlgoQuestion[] = [
  {
    id: "aa-1",
    arrows: ["→", "→", "↓", "←", "↓", "→"],
    endRow: 2,
    endCol: 2,
    correctOptionId: "c",
    pythonToast: 'jalankan(langkah) == "Helikopter" ✓',
    options: [
      { id: "a", label: "Mobil Polisi", emoji: "🚓" },
      { id: "b", label: "Truk Derek", emoji: "🛻" },
      { id: "c", label: "Helikopter", emoji: "🚁" },
    ],
  },
  {
    id: "aa-2",
    arrows: ["↓", "↓", "→", "→", "→"],
    endRow: 2,
    endCol: 3,
    correctOptionId: "a",
    pythonToast: 'jalankan(langkah) == "Kereta Api" ✓',
    options: [
      { id: "a", label: "Kereta Api", emoji: "🚂" },
      { id: "b", label: "Helikopter", emoji: "🚁" },
      { id: "c", label: "Truk Paket", emoji: "📦" },
    ],
  },
  {
    id: "aa-3",
    arrows: ["→", "→", "→", "↓"],
    endRow: 1,
    endCol: 3,
    correctOptionId: "b",
    pythonToast: 'jalankan(langkah) == "Truk Paket" ✓',
    options: [
      { id: "a", label: "Pesawat", emoji: "✈️" },
      { id: "b", label: "Truk Paket", emoji: "📦" },
      { id: "c", label: "Kereta Api", emoji: "🚂" },
    ],
  },
  {
    id: "aa-4",
    arrows: ["↓", "→", "↓", "←"],
    endRow: 2,
    endCol: 0,
    correctOptionId: "c",
    pythonToast: 'jalankan(langkah) == "Ambulans" ✓',
    options: [
      { id: "a", label: "Truk Derek", emoji: "🛻" },
      { id: "b", label: "Kapal", emoji: "🚢" },
      { id: "c", label: "Ambulans", emoji: "🚑" },
    ],
  },
  {
    id: "aa-5",
    arrows: ["→", "↓", "→", "↑", "→"],
    endRow: 0,
    endCol: 3,
    correctOptionId: "b",
    pythonToast: 'jalankan(langkah) == "Pesawat" ✓',
    options: [
      { id: "a", label: "Skuter", emoji: "🛵" },
      { id: "b", label: "Pesawat", emoji: "✈️" },
      { id: "c", label: "Truk Molen", emoji: "🚚" },
    ],
  },
];

function computePathCoords(arrows: DirArrow[]): { row: number; col: number }[] {
  const path: { row: number; col: number }[] = [{ row: 0, col: 0 }];
  let r = 0;
  let c = 0;
  for (const a of arrows) {
    if (a === "→") c += 1;
    else if (a === "←") c -= 1;
    else if (a === "↓") r += 1;
    else if (a === "↑") r -= 1;
    path.push({ row: r, col: c });
  }
  return path;
}

interface AlgoStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string; emoji?: string }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

const ALGO_STAGE2_QUESTIONS: AlgoStage2Question[] = [
  {
    id: "aa-s2-1",
    tag: "Soal 1 • Cek Fakta",
    prompt: "Cek Fakta: Dari START, langkah [→, →] berhenti tepat di Skuter (🛵).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Dua langkah ke kanan dari START tiba di Skuter (🛵).",
    badFeedback: "✗ Lihat baris atas grid: START → Pemadam → Skuter (🛵).",
  },
  {
    id: "aa-s2-2",
    tag: "Soal 2 • Cek Fakta Ganda",
    prompt: "Cek Fakta Ganda: Helikopter (🚁) berada di baris paling bawah DAN tepat di bawah Truk Molen (🚚).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Helikopter ada di baris paling bawah DAN di bawah Truk Molen.",
    badFeedback: "✗ Cek kolom ke-3 pada grid: di bawah Truk Molen ada Helikopter (🚁).",
  },
  {
    id: "aa-s2-3",
    tag: "Soal 3 • Negasi Dasar (BUKAN)",
    prompt: "Pilih kendaraan yang BUKAN berada di baris paling atas!",
    choices: [
      { id: "a", label: "a. Pemadam", emoji: "🚒" },
      { id: "b", label: "b. Pesawat", emoji: "✈️" },
      { id: "c", label: "c. Kapal", emoji: "🚢" },
    ],
    correctId: "c",
    okFeedback: "✓ Tepat! Kapal (🚢) berada di baris tengah, jadi BUKAN baris atas.",
    badFeedback: "✗ Pemadam dan Pesawat berada di baris paling atas.",
  },
  {
    id: "aa-s2-4",
    tag: "Soal 4 • Negasi & Cek Fakta",
    prompt: "Pernyataan: Ambulans (🚑) TIDAK berada di kolom paling kanan.",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Ambulans berada di kolom paling kiri, bukan paling kanan.",
    badFeedback: "✗ Di pojok kiri bawah ada Ambulans (🚑), jadi pernyataan BENAR.",
  },
  {
    id: "aa-s2-5",
    tag: "Soal 5 • Tantangan Negasi",
    prompt: "Pilih kendaraan yang BUKAN di baris bawah, TETAPI berada di kolom paling kanan!",
    choices: [
      { id: "a", label: "a. Kereta Api", emoji: "🚂" },
      { id: "b", label: "b. Pesawat", emoji: "✈️" },
      { id: "c", label: "c. Mobil Polisi", emoji: "🚓" },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Pesawat (✈️) ada di baris atas (bukan bawah) DAN di kolom paling kanan.",
    badFeedback: "✗ Kereta Api ada di baris bawah, sedangkan Mobil Polisi ada di kolom tengah.",
  },
];

export function AlgoritmaArahMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: AlgoritmaArahMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [runnerStep, setRunnerStep] = useState<number>(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["algoritma-arah"] ?? 0);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 81);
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
  const pathCoords = computePathCoords(q.arrows);
  const runnerCoord = pathCoords[Math.min(runnerStep, pathCoords.length - 1)] ?? { row: 0, col: 0 };
  const finishedWalk = status === "correct" && runnerStep >= q.arrows.length;

  const startAlgoWalk = (arrowsLen: number) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (prefersReducedMotion) {
      setRunnerStep(arrowsLen);
      return;
    }
    setRunnerStep(0);
    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      setRunnerStep(step);
      if (step >= arrowsLen) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, 240);
  };

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (status === "correct") return;
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      playNodeClickSound(soundMuted);
      setStatus("correct");
      startAlgoWalk(q.arrows.length);
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLast) {
        setCelebrateKey((k) => k + 1);
        const saved = saveGameBestScore("algoritma-arah", nextScore);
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
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (isLast) {
      const saved = saveGameBestScore("algoritma-arah", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setRunnerStep(0);
    }
  };

  if (stage2Mode) {
    const q2 = ALGO_STAGE2_QUESTIONS[s2Idx];
    const isLastS2 = s2Idx === ALGO_STAGE2_QUESTIONS.length - 1;
    return (
      <div className="relative overflow-hidden rounded-3xl p-1">
        <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setStage2Mode(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-emerald-800"
            >
              <Check className="h-3.5 w-3.5" />
              Tahap 1: Algoritma Arah
            </button>
            <span className="text-slate-400">→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400 bg-purple-100 px-3 py-1 text-purple-900 ring-2 ring-purple-200">
              Tahap 2: Cek Fakta &amp; Negasi
            </span>
          </div>

          <div className="space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 text-center shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                Tahap 2 • {q2.tag}
              </span>
              <span className="text-slate-500">
                {s2Idx + 1} / {ALGO_STAGE2_QUESTIONS.length}
              </span>
            </div>

            <div className="mx-auto max-w-sm rounded-2xl border border-purple-200 bg-white p-3 shadow-xs">
              <div className="grid grid-cols-4 gap-1.5">
                {VEHICLE_GRID.flatMap((row) =>
                  row.map((cell) => (
                    <div
                      key={`s2v-${cell.row}-${cell.col}`}
                      className={`flex flex-col items-center justify-center rounded-xl border p-1.5 ${
                        cell.isStart
                          ? "border-amber-400 bg-amber-50"
                          : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <span className="text-xl leading-none">{cell.emoji}</span>
                      <span className="mt-0.5 text-[9px] font-bold text-slate-600 truncate max-w-full">
                        {cell.label}
                      </span>
                    </div>
                  )),
                )}
              </div>
            </div>

            <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
          </div>

          <div
            className={`grid gap-3 ${
              q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
            }`}
          >
            {q2.choices.map((ch) => {
              const isSelected = s2Selected === ch.id;
              const isCorrect = s2Status === "correct" && ch.id === q2.correctId;
              const isWrong = s2Status === "wrong" && isSelected;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={s2Status === "correct"}
                  onClick={() => {
                    setS2Selected(ch.id);
                    if (ch.id === q2.correctId) {
                      playNodeClickSound(soundMuted);
                      setS2Status("correct");
                      setBurstKey((k) => k + 1);
                    } else {
                      playLockedSound(soundMuted);
                      setS2Status("wrong");
                      onWrongAttempt();
                    }
                  }}
                  className={`flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all ${
                    isCorrect
                      ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {ch.emoji && <span className="text-2xl leading-none">{ch.emoji}</span>}
                  <div className="flex items-center gap-1.5">
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {s2Status === "correct" && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
              {q2.okFeedback}
            </div>
          )}
          {s2Status === "wrong" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-900 sm:text-sm">
              {q2.badFeedback}
            </div>
          )}

          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {s2Status === "correct" ? (
              <button
                type="button"
                onClick={() => {
                  if (isLastS2) {
                    const bonus = gradeLevel === "5-6" ? 150 : 0;
                    const finalScore = Math.max(score, 400) + bonus;
                    const saved = saveGameBestScore("algoritma-arah", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:algoritma-arah:stage2:${gradeLevel}`,
                        JSON.stringify({ done: true, score: finalScore }),
                      );
                    } catch {
                      // Ignore storage errors
                    }
                    onAllSolved();
                  } else {
                    setS2Idx((i) => i + 1);
                    setS2Selected(null);
                    setS2Status("idle");
                  }
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
              >
                {isLastS2 ? "Selesai & Ambil Bintang!" : "Lanjut Soal Berikutnya"}
                <ChevronRight className="size-4" />
              </button>
            ) : s2Status === "wrong" ? (
              <button
                type="button"
                onClick={() => {
                  setS2Selected(null);
                  setS2Status("idle");
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
              >
                <RotateCcw className="size-4" />
                Coba Lagi
              </button>
            ) : (
              <p className="text-center text-xs font-semibold text-slate-500">
                Pilih jawaban di atas ya!
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-3 py-1 text-amber-900 ring-2 ring-amber-200">
            Tahap 1: Algoritma Arah
          </span>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setStage2Mode(true);
              setS2Idx(0);
              setS2Selected(null);
              setS2Status("idle");
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-purple-700 hover:brightness-95"
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
        </div>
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

        {/* 3x4 Vehicle Grid + Arrow Sequence */}
        <div className="space-y-3 rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/90 via-white to-emerald-50/40 p-3 shadow-sm sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-sky-900 shadow-xs ring-1 ring-sky-200">
              <Compass className="size-3.5 text-sky-600" />
              Contoh: <span className="font-mono text-indigo-700">↓ → → ↑</span> = Skuter 🛵
            </span>
          </div>

          <div className="mx-auto grid max-w-md grid-cols-4 gap-2">
            {VEHICLE_GRID.flatMap((row) =>
              row.map((cell) => {
                const isRunnerHere = runnerCoord.row === cell.row && runnerCoord.col === cell.col;
                const isDestination =
                  finishedWalk && cell.row === q.endRow && cell.col === q.endCol;

                return (
                  <div
                    key={`${cell.row}-${cell.col}`}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-1 text-center transition-all ${
                      isDestination
                        ? "animate-pop-in border-emerald-500 bg-emerald-100 ring-4 ring-emerald-200"
                        : isRunnerHere && status === "correct"
                          ? "border-amber-500 bg-amber-100 ring-3 ring-amber-300"
                          : cell.isStart
                            ? "border-indigo-400 bg-indigo-50"
                            : "border-slate-200 bg-white"
                    }`}
                  >
                    <span className="text-xl leading-none sm:text-2xl">{cell.emoji}</span>
                    <span className="mt-1 line-clamp-1 text-[9px] font-extrabold text-slate-700 sm:text-[10px]">
                      {cell.label}
                    </span>

                    {isRunnerHere && status === "correct" && !finishedWalk && (
                      <span className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-white shadow">
                        🤖
                      </span>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          {/* Numbered Arrow Sequence */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-indigo-200 bg-white p-2.5">
            {q.arrows.map((arrow, aIdx) => {
              const isExecuting = status === "correct" && runnerStep === aIdx + 1;
              const isExecuted = status === "correct" && runnerStep > aIdx + 1;
              return (
                <span
                  key={aIdx}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono text-xs font-black transition-all sm:text-sm ${
                    isExecuting
                      ? "scale-110 border-amber-500 bg-amber-400 text-amber-950 shadow-sm"
                      : isExecuted
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  <span className="text-[10px] opacity-65">{aIdx + 1}:</span>
                  <span>{arrow}</span>
                </span>
              );
            })}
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
                  className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[5px] p-2 shadow-sm transition-all duration-150 ${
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

                  <span className="text-2xl leading-none">{opt.emoji}</span>
                  <span className="text-[11px] font-extrabold text-slate-800 sm:text-xs">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Benar! Mengikuti urutan panah dari START berakhir di tujuan yang tepat!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Ayo telusuri dari kotak START satu panah demi satu panah!</p>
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
              Ketuk kendaraan tujuan (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
