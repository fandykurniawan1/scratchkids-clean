import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface PolaBertumbuhMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type PatternSpec =
  | { kind: "inv-circles"; rows: number[] }
  | { kind: "inv-v" }
  | { kind: "stairs"; heights: number[] }
  | { kind: "stars"; count: number }
  | { kind: "tower"; floors: number }
  | { kind: "dot-grid"; rows: number; cols: number };

interface PatternQuestion {
  id: string;
  title: string;
  steps: [PatternSpec, PatternSpec, PatternSpec];
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; spec: PatternSpec }[];
}

const QUESTIONS: PatternQuestion[] = [
  {
    id: "pb-1",
    title: "Segitiga Lingkaran Terbalik",
    steps: [
      { kind: "inv-circles", rows: [1] },
      { kind: "inv-circles", rows: [2, 1] },
      { kind: "inv-circles", rows: [3, 2, 1] },
    ],
    correctOptionId: "a",
    pythonToast: "pola_4 = [4, 3, 2, 1]  # total 10 ✓",
    options: [
      { id: "a", spec: { kind: "inv-circles", rows: [4, 3, 2, 1] } },
      { id: "b", spec: { kind: "inv-circles", rows: [3, 2, 1] } },
      { id: "c", spec: { kind: "inv-v" } },
    ],
  },
  {
    id: "pb-2",
    title: "Tangga Kotak (+1 Kolom)",
    steps: [
      { kind: "stairs", heights: [1] },
      { kind: "stairs", heights: [1, 2] },
      { kind: "stairs", heights: [1, 2, 3] },
    ],
    correctOptionId: "b",
    pythonToast: "tangga = [1, 2, 3, 4]  # +1 kolom ✓",
    options: [
      { id: "a", spec: { kind: "stairs", heights: [1, 2, 3] } },
      { id: "b", spec: { kind: "stairs", heights: [1, 2, 3, 4] } },
      { id: "c", spec: { kind: "stairs", heights: [1, 2, 4] } },
    ],
  },
  {
    id: "pb-3",
    title: "Baris Bintang (+2 Setiap Langkah)",
    steps: [
      { kind: "stars", count: 2 },
      { kind: "stars", count: 4 },
      { kind: "stars", count: 6 },
    ],
    correctOptionId: "c",
    pythonToast: "bintang = [2, 4, 6, 8]  # +2 tiap langkah ✓",
    options: [
      { id: "a", spec: { kind: "stars", count: 7 } },
      { id: "b", spec: { kind: "stars", count: 9 } },
      { id: "c", spec: { kind: "stars", count: 8 } },
    ],
  },
  {
    id: "pb-4",
    title: "Menara Blok Berwarna (+1 Lantai)",
    steps: [
      { kind: "tower", floors: 1 },
      { kind: "tower", floors: 2 },
      { kind: "tower", floors: 3 },
    ],
    correctOptionId: "a",
    pythonToast: "menara = range(1, 5)  # 4 lantai ✓",
    options: [
      { id: "a", spec: { kind: "tower", floors: 4 } },
      { id: "b", spec: { kind: "tower", floors: 3 } },
      { id: "c", spec: { kind: "tower", floors: 5 } },
    ],
  },
  {
    id: "pb-5",
    title: "Persegi Titik (n × n)",
    steps: [
      { kind: "dot-grid", rows: 1, cols: 1 },
      { kind: "dot-grid", rows: 2, cols: 2 },
      { kind: "dot-grid", rows: 3, cols: 3 },
    ],
    correctOptionId: "b",
    pythonToast: "persegi = 4 * 4  # 16 titik ✓",
    options: [
      { id: "a", spec: { kind: "dot-grid", rows: 3, cols: 4 } },
      { id: "b", spec: { kind: "dot-grid", rows: 4, cols: 4 } },
      { id: "c", spec: { kind: "dot-grid", rows: 3, cols: 3 } },
    ],
  },
];

const TOWER_COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#a855f7"];

function PatternVisualSvg({ spec, sizeClass = "size-16 sm:size-20" }: { spec: PatternSpec; sizeClass?: string }) {
  if (spec.kind === "inv-circles") {
    const r = 6.5;
    const gapX = 16;
    const gapY = 15;
    const totalRows = spec.rows.length;
    const startY = 50 - ((totalRows - 1) * gapY) / 2;

    return (
      <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label="Segitiga lingkaran">
        {spec.rows.map((cnt, rIdx) => {
          const y = startY + rIdx * gapY;
          const startX = 42 - ((cnt - 1) * gapX) / 2;
          return Array.from({ length: cnt }, (_, cIdx) => (
            <circle
              key={`${rIdx}-${cIdx}`}
              cx={startX + cIdx * gapX}
              cy={y}
              r={r}
              fill="#d9a363"
              stroke="#78350f"
              strokeWidth="1.5"
            />
          ));
        })}
      </svg>
    );
  }

  if (spec.kind === "inv-v") {
    // Hollow V shape (7 circles)
    const pts: [number, number][] = [
      [18, 20], [66, 20],
      [26, 36], [58, 36],
      [34, 52], [50, 52],
      [42, 68],
    ];
    return (
      <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label="Pola V berlubang">
        {pts.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={6.5} fill="#d9a363" stroke="#78350f" strokeWidth="1.5" />
        ))}
      </svg>
    );
  }

  if (spec.kind === "stairs") {
    const cell = 13;
    const gap = 2;
    const cols = spec.heights.length;
    const startX = 42 - (cols * (cell + gap) - gap) / 2;
    const baseY = 72;

    return (
      <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label="Tangga kotak">
        {spec.heights.map((h, cIdx) =>
          Array.from({ length: h }, (_, rIdx) => (
            <rect
              key={`${cIdx}-${rIdx}`}
              x={startX + cIdx * (cell + gap)}
              y={baseY - (rIdx + 1) * (cell + gap)}
              width={cell}
              height={cell}
              rx="2.5"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.5"
            />
          )),
        )}
      </svg>
    );
  }

  if (spec.kind === "stars") {
    const perRow = 4;
    return (
      <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label={`${spec.count} bintang`}>
        {Array.from({ length: spec.count }, (_, idx) => {
          const row = Math.floor(idx / perRow);
          const col = idx % perRow;
          const cx = 16 + col * 17;
          const cy = spec.count > 4 ? 30 + row * 24 : 42;
          return (
            <polygon
              key={idx}
              transform={`translate(${cx} ${cy})`}
              points="0,-7 2,-2 7,-2 3,1 4.5,6 0,3 -4.5,6 -3,1 -7,-2 -2,-2"
              fill="#facc15"
              stroke="#b45309"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    );
  }

  if (spec.kind === "tower") {
    const h = 11;
    const gap = 2;
    const baseY = 74;
    return (
      <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label={`Menara ${spec.floors} lantai`}>
        {Array.from({ length: spec.floors }, (_, i) => (
          <rect
            key={i}
            x="24"
            y={baseY - (i + 1) * (h + gap)}
            width="36"
            height={h}
            rx="3"
            fill={TOWER_COLORS[i % TOWER_COLORS.length]}
            stroke="#1e293b"
            strokeWidth="1.4"
          />
        ))}
      </svg>
    );
  }

  // dot-grid
  const gap = 14;
  const startX = 42 - ((spec.cols - 1) * gap) / 2;
  const startY = 42 - ((spec.rows - 1) * gap) / 2;
  return (
    <svg viewBox="0 0 84 84" className={`${sizeClass} shrink-0`} aria-label={`Grid ${spec.rows} kali ${spec.cols}`}>
      {Array.from({ length: spec.rows }, (_, r) =>
        Array.from({ length: spec.cols }, (_, c) => (
          <circle
            key={`${r}-${c}`}
            cx={startX + c * gap}
            cy={startY + r * gap}
            r="4.8"
            fill="#8b5cf6"
            stroke="#4c1d95"
            strokeWidth="1.3"
          />
        )),
      )}
    </svg>
  );
}

export function PolaBertumbuhMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: PolaBertumbuhMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["pola-bertumbuh"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 71);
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
  const winningSpec = q.options.find((o) => o.id === q.correctOptionId)?.spec ?? q.steps[2];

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
        const saved = saveGameBestScore("pola-bertumbuh", nextScore);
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
      const saved = saveGameBestScore("pola-bertumbuh", score);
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

        <div key={q.id} className="animate-slide-fade-in space-y-4">
          {/* Sequence Strip: 1 -> 2 -> 3 -> [ ? ] */}
          <div className="flex flex-col items-center rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-3.5 text-center shadow-sm sm:p-4">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-amber-900 shadow-xs ring-1 ring-amber-200">
              <Sparkles className="size-3.5 text-amber-500" />
              {q.title}
            </span>

            <div className="grid w-full grid-cols-7 items-center gap-1 sm:gap-2">
              {q.steps.map((stepSpec, sIdx) => (
                <div key={sIdx} className="contents">
                  <div className="flex flex-col items-center rounded-2xl border border-amber-200 bg-white p-1.5 shadow-xs">
                    <PatternVisualSvg spec={stepSpec} sizeClass="size-13 sm:size-16" />
                  </div>
                  <div className="flex justify-center">
                    <ArrowRight className="size-4 text-amber-500 sm:size-5" />
                  </div>
                </div>
              ))}

              {/* Target [ ? ] */}
              {status === "correct" ? (
                <div className="animate-pop-in flex flex-col items-center rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-1.5 shadow-sm ring-2 ring-emerald-200">
                  <PatternVisualSvg spec={winningSpec} sizeClass="size-13 sm:size-16" />
                </div>
              ) : (
                <div
                  className={`flex aspect-square items-center justify-center rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 text-2xl font-black text-amber-700 ${
                    prefersReducedMotion ? "" : "animate-pulse"
                  }`}
                >
                  ?
                </div>
              )}
            </div>
          </div>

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

                  <PatternVisualSvg spec={opt.spec} sizeClass="size-16 sm:size-20" />
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Benar! Polanya bertambah secara teratur di langkah ke-4!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Amati berapa banyak benda yang bertambah di setiap langkah!</p>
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
              Ketuk pola berikutnya yang tepat (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
