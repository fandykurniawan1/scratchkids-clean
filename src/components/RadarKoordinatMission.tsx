import { useState } from "react";
import { CheckCircle2, ChevronRight, Flame, HelpCircle, Radar, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface RadarKoordinatMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;
const ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

type ColLetter = (typeof COLS)[number];
type RowNum = (typeof ROWS)[number];

interface GridObject {
  col: ColLetter;
  row: RowNum;
  label: string;
  emoji?: string;
  isStarfish?: boolean;
}

const GRID_OBJECTS: GridObject[] = [
  { col: "A", row: 1, label: "Mobil merah", emoji: "🚗" },
  { col: "G", row: 1, label: "Boneka beruang", emoji: "🧸" },
  { col: "C", row: 2, label: "Bola basket", emoji: "🏀" },
  { col: "I", row: 2, label: "Gunting", emoji: "✂️" },
  { col: "E", row: 3, label: "Pesawat biru", emoji: "✈️" },
  { col: "H", row: 4, label: "Ikan kuning", emoji: "🐠" },
  { col: "D", row: 5, label: "Ikan oranye", emoji: "🐟" },
  { col: "B", row: 6, label: "Helikopter", emoji: "🚁" },
  { col: "F", row: 7, label: "Bintang laut", isStarfish: true },
  { col: "I", row: 8, label: "Bola sepak", emoji: "⚽" },
  { col: "B", row: 9, label: "Rumah", emoji: "🏠" },
  { col: "G", row: 9, label: "Burung merah", emoji: "🐦" },
];

const OBJECT_BY_CELL = new Map<string, GridObject>(
  GRID_OBJECTS.map((o) => [`${o.col}-${o.row}`, o]),
);

interface RadarQuestion {
  id: string;
  targetLabel: string;
  targetEmoji: string;
  col: ColLetter;
  row: RowNum;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; label: string }[];
}

const QUESTIONS: RadarQuestion[] = [
  {
    id: "rc-1",
    targetLabel: "Pesawat",
    targetEmoji: "✈️",
    col: "E",
    row: 3,
    correctOptionId: "b",
    pythonToast: 'posisi["pesawat"] == ("E", 3) ✓',
    options: [
      { id: "a", label: "D, 3" },
      { id: "b", label: "E, 3" },
      { id: "c", label: "F, 3" },
    ],
  },
  {
    id: "rc-2",
    targetLabel: "Bola basket",
    targetEmoji: "🏀",
    col: "C",
    row: 2,
    correctOptionId: "a",
    pythonToast: 'posisi["basket"] == ("C", 2) ✓',
    options: [
      { id: "a", label: "C, 2" },
      { id: "b", label: "B, 2" },
      { id: "c", label: "C, 3" },
    ],
  },
  {
    id: "rc-3",
    targetLabel: "Helikopter",
    targetEmoji: "🚁",
    col: "B",
    row: 6,
    correctOptionId: "c",
    pythonToast: 'posisi["helikopter"] == ("B", 6) ✓',
    options: [
      { id: "a", label: "B, 5" },
      { id: "b", label: "C, 6" },
      { id: "c", label: "B, 6" },
    ],
  },
  {
    id: "rc-4",
    targetLabel: "Ikan kuning",
    targetEmoji: "🐠",
    col: "H",
    row: 4,
    correctOptionId: "b",
    pythonToast: 'posisi["ikan_kuning"] == ("H", 4) ✓',
    options: [
      { id: "a", label: "G, 4" },
      { id: "b", label: "H, 4" },
      { id: "c", label: "H, 5" },
    ],
  },
  {
    id: "rc-5",
    targetLabel: "Bola sepak",
    targetEmoji: "⚽",
    col: "I",
    row: 8,
    correctOptionId: "c",
    pythonToast: 'posisi["bola_sepak"] == ("I", 8) ✓',
    options: [
      { id: "a", label: "I, 7" },
      { id: "b", label: "H, 8" },
      { id: "c", label: "I, 8" },
    ],
  },
  {
    id: "rc-6",
    targetLabel: "Rumah",
    targetEmoji: "🏠",
    col: "B",
    row: 9,
    correctOptionId: "a",
    pythonToast: 'posisi["rumah"] == ("B", 9) ✓',
    options: [
      { id: "a", label: "B, 9" },
      { id: "b", label: "B, 8" },
      { id: "c", label: "A, 9" },
    ],
  },
];

function BlueStarfishSvg() {
  return (
    <svg viewBox="0 0 32 32" className="size-4 sm:size-5" aria-label="Bintang laut">
      <polygon
        points="16,3 19.5,11.5 28.5,12 21.5,18 24,27 16,22 8,27 10.5,18 3.5,12 12.5,11.5"
        fill="#38bdf8"
        stroke="#0284c7"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="1.1" fill="#0f172a" />
      <circle cx="18" cy="14" r="1.1" fill="#0f172a" />
    </svg>
  );
}

export function RadarKoordinatMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: RadarKoordinatMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [radarCol, setRadarCol] = useState<ColLetter | null>(null);
  const [radarRow, setRadarRow] = useState<RowNum | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["radar-koordinat"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 31);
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
        const saved = saveGameBestScore("radar-koordinat", nextScore);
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
      const saved = saveGameBestScore("radar-koordinat", score);
      setBestScore(saved.bestScore);
      onAllSolved();
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setRadarCol(null);
      setRadarRow(null);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 space-y-3.5">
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

        {/* 9x9 Radar Grid Card */}
        <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/90 via-white to-emerald-50/40 p-2.5 shadow-sm sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-sky-900 shadow-xs ring-1 ring-sky-200">
              <Radar className="size-3.5 text-sky-600" />
              Contoh: 🚗 = <span className="font-mono text-indigo-700">(A, 1)</span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-black text-white shadow-xs">
              <span>{q.targetEmoji}</span>
              <span>{q.targetLabel} = (?, ?)</span>
            </span>
          </div>

          <div
            onMouseLeave={() => {
              setRadarCol(null);
              setRadarRow(null);
            }}
            className="mx-auto grid max-w-md grid-cols-10 gap-0.5 sm:gap-1"
          >
            {/* Top-left corner */}
            <div className="flex aspect-square items-center justify-center rounded-md bg-slate-100 text-[9px] font-bold text-slate-400">
              ↘
            </div>

            {/* Column headers A..I */}
            {COLS.map((c) => {
              const isSolvedCol = status === "correct" && q.col === c;
              const isRadarCol = radarCol === c;
              return (
                <button
                  key={c}
                  type="button"
                  onMouseEnter={() => setRadarCol(c)}
                  onClick={() => setRadarCol((prev) => (prev === c ? null : c))}
                  className={`flex aspect-square cursor-pointer items-center justify-center rounded-md text-[11px] font-black transition sm:text-xs ${
                    isSolvedCol
                      ? "bg-emerald-500 text-white shadow-xs"
                      : isRadarCol
                        ? "bg-sky-500 text-white"
                        : "bg-slate-200/80 text-slate-700 hover:bg-sky-100"
                  }`}
                >
                  {c}
                </button>
              );
            })}

            {/* Rows 1..9 */}
            {ROWS.map((r) => {
              const isSolvedRow = status === "correct" && q.row === r;
              const isRadarRow = radarRow === r;

              return (
                <div key={r} className="contents">
                  {/* Row header */}
                  <button
                    type="button"
                    onMouseEnter={() => setRadarRow(r)}
                    onClick={() => setRadarRow((prev) => (prev === r ? null : r))}
                    className={`flex aspect-square cursor-pointer items-center justify-center rounded-md text-[11px] font-black transition sm:text-xs ${
                      isSolvedRow
                        ? "bg-emerald-500 text-white shadow-xs"
                        : isRadarRow
                          ? "bg-sky-500 text-white"
                          : "bg-slate-200/80 text-slate-700 hover:bg-sky-100"
                    }`}
                  >
                    {r}
                  </button>

                  {COLS.map((c) => {
                    const obj = OBJECT_BY_CELL.get(`${c}-${r}`);
                    const isTarget = q.col === c && q.row === r;
                    const isCrosshairSolved = status === "correct" && (q.col === c || q.row === r);
                    const isCrosshairRadar = radarCol === c || radarRow === r;

                    return (
                      <div
                        key={`${c}-${r}`}
                        onMouseEnter={() => {
                          setRadarCol(c);
                          setRadarRow(r);
                        }}
                        onClick={() => {
                          setRadarCol(c);
                          setRadarRow(r);
                        }}
                        className={`flex aspect-square cursor-pointer items-center justify-center rounded-md border text-sm transition-all sm:text-lg ${
                          isTarget && status === "correct"
                            ? "animate-pop-in border-emerald-500 bg-emerald-200 ring-2 ring-emerald-400"
                            : isTarget
                              ? `border-amber-400 bg-amber-100/90 ring-2 ring-amber-300 ${
                                  prefersReducedMotion ? "" : "animate-pulse"
                                }`
                              : isCrosshairSolved
                                ? "border-emerald-200 bg-emerald-100/70"
                                : isCrosshairRadar
                                  ? "border-sky-300 bg-sky-100/75"
                                  : "border-slate-200/90 bg-white"
                        }`}
                        title={obj ? `${obj.label} (${c}, ${r})` : `(${c}, ${r})`}
                      >
                        {obj?.isStarfish ? (
                          <BlueStarfishSvg />
                        ) : obj?.emoji ? (
                          <span className="leading-none select-none">{obj.emoji}</span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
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
                  className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[5px] px-2 py-2.5 shadow-sm transition-all duration-150 ${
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

                  <span className="font-mono text-sm font-black text-slate-900 sm:text-base">
                    ({opt.label})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Tepat! {q.targetEmoji} {q.targetLabel} ada di koordinat ({q.col}, {q.row})!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Baca huruf kolom di atas dulu, baru angka baris di sebelah kiri!</p>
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
              Ketuk koordinat (a, b, atau c) yang sesuai di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
