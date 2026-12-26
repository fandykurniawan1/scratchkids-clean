import { useState } from "react";
import { Check, CheckCircle2, ChevronRight, Flame, HelpCircle, Radar, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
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

interface RadarStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

const RADAR_STAGE2_QUESTIONS: RadarStage2Question[] = [
  {
    id: "rc-s2-1",
    tag: "Soal 1 • Cek Fakta",
    prompt: "Cek Fakta: Mobil merah (🚗) berada di koordinat (A, 1).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Mobil merah berada di kolom A baris 1.",
    badFeedback: "✗ Lihat pojok kiri atas radar: 🚗 ada di (A, 1).",
  },
  {
    id: "rc-s2-2",
    tag: "Soal 2 • Cek Fakta Ganda",
    prompt: "Cek Fakta Ganda: Pesawat (✈️) berada di kolom E DAN baris 3.",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! ✈️ terletak tepat di pertemuan kolom E dan baris 3.",
    badFeedback: "✗ Cek kolom E dan baris 3 pada peta radar: di sana ada ✈️.",
  },
  {
    id: "rc-s2-3",
    tag: "Soal 3 • Negasi Dasar (BUKAN)",
    prompt: "Pilih benda yang BUKAN berada di baris 2!",
    choices: [
      { id: "a", label: "a. Bola basket (🏀)" },
      { id: "b", label: "b. Gunting (✂️)" },
      { id: "c", label: "c. Helikopter (🚁)" },
    ],
    correctId: "c",
    okFeedback: "✓ Tepat! Helikopter ada di (B, 6), jadi BUKAN di baris 2.",
    badFeedback: "✗ Bola basket (C, 2) dan Gunting (I, 2) ada di baris 2.",
  },
  {
    id: "rc-s2-4",
    tag: "Soal 4 • Negasi & Cek Fakta",
    prompt: "Pernyataan: Rumah (🏠) TIDAK berada di kolom G.",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Rumah ada di kolom B baris 9, jadi memang TIDAK di kolom G.",
    badFeedback: "✗ Di (G, 9) ada burung merah 🐦, sedangkan rumah 🏠 di (B, 9).",
  },
  {
    id: "rc-s2-5",
    tag: "Soal 5 • Tantangan Negasi",
    prompt: "Pilih objek yang BUKAN berada di baris 1, TETAPI berada di kolom G!",
    choices: [
      { id: "a", label: "a. Boneka beruang (🧸)" },
      { id: "b", label: "b. Burung merah (🐦)" },
      { id: "c", label: "c. Rumah (🏠)" },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Burung merah ada di (G, 9): bukan baris 1 DAN di kolom G.",
    badFeedback: "✗ 🧸 ada di baris 1 (G, 1), sedangkan 🏠 ada di kolom B.",
  },
];

export function RadarKoordinatMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: RadarKoordinatMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [s2Idx, setS2Idx] = useState(0);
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

  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");

  const handleNextOrFinish = () => {
    if (isLast) {
      const saved = saveGameBestScore("radar-koordinat", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setRadarCol(null);
      setRadarRow(null);
    }
  };

  if (stage2Mode) {
    const q2 = RADAR_STAGE2_QUESTIONS[s2Idx];
    const isLastS2 = s2Idx === RADAR_STAGE2_QUESTIONS.length - 1;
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
              Tahap 1: Radar Koordinat
            </button>
            <span className="text-slate-400">→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400 bg-purple-100 px-3 py-1 text-purple-900 ring-2 ring-purple-200">
              Tahap 2: Cek Fakta &amp; Negasi
            </span>
          </div>

          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 text-center shadow-sm">
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                Tahap 2 • {q2.tag}
              </span>
              <span className="text-slate-500">
                {s2Idx + 1} / {RADAR_STAGE2_QUESTIONS.length}
              </span>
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
                  className={`flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all ${
                    isCorrect
                      ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                  {ch.id === "false" && <X className="size-4 text-rose-600" />}
                  <span>{ch.label}</span>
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
                    const saved = saveGameBestScore("radar-koordinat", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:radar-koordinat:stage2:${gradeLevel}`,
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

      <div className="relative z-10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400 bg-sky-100 px-3 py-1 text-sky-900 ring-2 ring-sky-200">
            Tahap 1: Radar Koordinat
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
