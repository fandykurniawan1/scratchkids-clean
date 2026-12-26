import { useState } from "react";
import { Check, CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface KoordinatTabelMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type ShapeRowKey = "persegi" | "segitiga" | "lingkaran";
type ColorColKey = "kuning" | "merah" | "hijau" | "biru";

const COLUMNS: { key: ColorColKey; label: string; hex: string }[] = [
  { key: "kuning", label: "Kuning", hex: "#ffd94a" },
  { key: "merah", label: "Merah", hex: "#f03e3e" },
  { key: "hijau", label: "Hijau", hex: "#11b561" },
  { key: "biru", label: "Biru", hex: "#0c72b8" },
];

const ROWS: { key: ShapeRowKey; label: string; cells: [string, string, string, string] }[] = [
  { key: "persegi", label: "Persegi", cells: ["a", "b", "c", "d"] },
  { key: "segitiga", label: "Segitiga", cells: ["e", "f", "g", "h"] },
  { key: "lingkaran", label: "Lingkaran", cells: ["i", "j", "k", "l"] },
];

const HEX_BY_COLOR: Record<ColorColKey, string> = {
  kuning: "#ffd94a",
  merah: "#f03e3e",
  hijau: "#11b561",
  biru: "#0c72b8",
};

interface CoordChoice {
  id: "a" | "b" | "c";
  shape: ShapeRowKey;
  color: ColorColKey;
  label: string;
}

interface CoordQuestion {
  id: string;
  targetLetter: string;
  rowKey: ShapeRowKey;
  colKey: ColorColKey;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: CoordChoice[];
}

const QUESTIONS: CoordQuestion[] = [
  {
    id: "tc-1",
    targetLetter: "c",
    rowKey: "persegi",
    colKey: "hijau",
    correctOptionId: "a",
    pythonToast: 'tabel["persegi"]["hijau"] == "c" ✓',
    options: [
      { id: "a", shape: "persegi", color: "hijau", label: "Persegi Hijau" },
      { id: "b", shape: "segitiga", color: "biru", label: "Segitiga Biru" },
      { id: "c", shape: "persegi", color: "kuning", label: "Persegi Kuning" },
    ],
  },
  {
    id: "tc-2",
    targetLetter: "h",
    rowKey: "segitiga",
    colKey: "biru",
    correctOptionId: "b",
    pythonToast: 'tabel["segitiga"]["biru"] == "h" ✓',
    options: [
      { id: "a", shape: "lingkaran", color: "biru", label: "Lingkaran Biru" },
      { id: "b", shape: "segitiga", color: "biru", label: "Segitiga Biru" },
      { id: "c", shape: "segitiga", color: "hijau", label: "Segitiga Hijau" },
    ],
  },
  {
    id: "tc-3",
    targetLetter: "i",
    rowKey: "lingkaran",
    colKey: "kuning",
    correctOptionId: "c",
    pythonToast: 'tabel["lingkaran"]["kuning"] == "i" ✓',
    options: [
      { id: "a", shape: "persegi", color: "kuning", label: "Persegi Kuning" },
      { id: "b", shape: "lingkaran", color: "merah", label: "Lingkaran Merah" },
      { id: "c", shape: "lingkaran", color: "kuning", label: "Lingkaran Kuning" },
    ],
  },
  {
    id: "tc-4",
    targetLetter: "k",
    rowKey: "lingkaran",
    colKey: "hijau",
    correctOptionId: "a",
    pythonToast: 'tabel["lingkaran"]["hijau"] == "k" ✓',
    options: [
      { id: "a", shape: "lingkaran", color: "hijau", label: "Lingkaran Hijau" },
      { id: "b", shape: "persegi", color: "hijau", label: "Persegi Hijau" },
      { id: "c", shape: "segitiga", color: "hijau", label: "Segitiga Hijau" },
    ],
  },
  {
    id: "tc-5",
    targetLetter: "b",
    rowKey: "persegi",
    colKey: "merah",
    correctOptionId: "c",
    pythonToast: 'tabel["persegi"]["merah"] == "b" ✓',
    options: [
      { id: "a", shape: "segitiga", color: "merah", label: "Segitiga Merah" },
      { id: "b", shape: "lingkaran", color: "merah", label: "Lingkaran Merah" },
      { id: "c", shape: "persegi", color: "merah", label: "Persegi Merah" },
    ],
  },
];

function ShapeGlyph({
  shape,
  fill = "#475569",
  sizeClass = "size-8",
}: {
  shape: ShapeRowKey;
  fill?: string;
  sizeClass?: string;
}) {
  return (
    <svg viewBox="0 0 40 40" className={`${sizeClass} shrink-0`} aria-hidden="true">
      {shape === "persegi" && (
        <rect
          x="6"
          y="6"
          width="28"
          height="28"
          rx="4"
          fill={fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {shape === "segitiga" && (
        <polygon
          points="20,5 35,34 5,34"
          fill={fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {shape === "lingkaran" && (
        <circle cx="20" cy="20" r="14" fill={fill} stroke="#1e293b" strokeWidth="2.2" />
      )}
    </svg>
  );
}

interface CoordStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string; shape?: ShapeRowKey; color?: ColorColKey }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildCoordStage2Questions(grade: GradeLevel): CoordStage2Question[] {
  const isUpper = grade === "5-6";
  return [
    {
      id: "tc-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Huruf h berada pada baris Segitiga dan kolom Biru."
        : "Cek Fakta: Huruf f berada pada baris Segitiga dan kolom Merah.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Benar! Pertemuan baris Segitiga dan kolom Biru berisi huruf h."
        : "✓ Benar! Pertemuan baris Segitiga dan kolom Merah berisi huruf f.",
      badFeedback: "✗ Lihat tabel koordinat di atas: hurufnya tepat di pertemuan baris & kolom tersebut.",
    },
    {
      id: "tc-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: "Cek Fakta Ganda: Huruf c berbentuk Persegi DAN berwarna Hijau.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Huruf c ada di baris Persegi DAN kolom Hijau.",
      badFeedback: "✗ Periksa baris Persegi dan kolom Hijau di tabel: isinya adalah c.",
    },
    {
      id: "tc-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih huruf yang BUKAN berada di baris Persegi!",
      choices: [
        { id: "a", label: "a. Huruf b", shape: "persegi", color: "merah" },
        { id: "b", label: "b. Huruf d", shape: "persegi", color: "biru" },
        { id: "c", label: "c. Huruf k", shape: "lingkaran", color: "hijau" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Huruf k berada di baris Lingkaran, jadi BUKAN baris Persegi.",
      badFeedback: "✗ Huruf b dan d ada di baris Persegi; cari yang BUKAN di baris Persegi.",
    },
    {
      id: "tc-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Huruf j TIDAK berwarna Kuning.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Huruf j berada di kolom Merah, jadi memang TIDAK berwarna Kuning.",
      badFeedback: "✗ Di tabel, huruf j ada di kolom Merah (bukan Kuning), jadi BENAR.",
    },
    {
      id: "tc-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih huruf yang BUKAN di kolom Kuning, TETAPI berbentuk Lingkaran!",
      choices: [
        { id: "a", label: "a. Huruf i", shape: "lingkaran", color: "kuning" },
        { id: "b", label: "b. Huruf l", shape: "lingkaran", color: "biru" },
        { id: "c", label: "c. Huruf g", shape: "segitiga", color: "hijau" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Huruf l berada di kolom Biru (bukan Kuning) DAN baris Lingkaran.",
      badFeedback: "✗ Huruf i ada di kolom Kuning, sedangkan g berbentuk Segitiga.",
    },
  ];
}

export function KoordinatTabelMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: KoordinatTabelMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["koordinat-tabel"] ?? 0);

  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 4) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 23);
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
        const saved = saveGameBestScore("koordinat-tabel", nextScore);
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
      const saved = saveGameBestScore("koordinat-tabel", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  if (stage2Mode) {
    const s2List = buildCoordStage2Questions(gradeLevel);
    const q2 = s2List[s2Idx];
    const isLastS2 = s2Idx === s2List.length - 1;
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
              Tahap 1: Koordinat Tabel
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
                {s2Idx + 1} / {s2List.length}
              </span>
            </div>

            <div className="mx-auto flex max-w-sm items-center justify-center overflow-x-auto rounded-2xl border border-purple-200 bg-white p-3 shadow-xs">
              <table className="w-full border-separate border-spacing-1 text-center">
                <thead>
                  <tr>
                    <th className="w-9" />
                    {COLUMNS.map((col) => (
                      <th key={`s2c-${col.key}`}>
                        <span
                          style={{ backgroundColor: col.hex }}
                          className="mx-auto block size-5 rounded-full border-2 border-slate-700"
                          title={col.label}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={`s2r-${row.key}`}>
                      <td className="text-center">
                        <div className="flex justify-center">
                          <ShapeGlyph shape={row.key} fill="#e2e8f0" sizeClass="size-6" />
                        </div>
                      </td>
                      {row.cells.map((letter) => (
                        <td key={`s2l-${letter}`}>
                          <span className="flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 font-mono text-sm font-black text-slate-800">
                            {letter}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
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
                  className={`flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all ${
                    isCorrect
                      ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {ch.shape && ch.color && (
                    <ShapeGlyph shape={ch.shape} fill={HEX_BY_COLOR[ch.color]} sizeClass="size-8" />
                  )}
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
                    const saved = saveGameBestScore("koordinat-tabel", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:koordinat-tabel:stage2:${gradeLevel}`,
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
            Tahap 1: Koordinat Tabel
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

        {/* Reference Table Card */}
        <div className="rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-3.5 shadow-sm sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-amber-900 shadow-xs ring-1 ring-amber-200">
              <Sparkles className="size-3.5 text-amber-500" />
              Contoh: <span className="font-mono text-indigo-700">f</span> = Segitiga Merah
            </span>
            <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-black text-white shadow-xs">
              Soal: <span className="font-mono">{q.targetLetter} = ?</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="mx-auto w-full max-w-md border-separate border-spacing-1.5 text-center">
              <thead>
                <tr>
                  <th className="w-12" />
                  {COLUMNS.map((col) => {
                    const isColActive = status === "correct" && q.colKey === col.key;
                    return (
                      <th key={col.key} className="pb-1">
                        <div
                          className={`mx-auto flex flex-col items-center gap-0.5 rounded-xl px-1.5 py-1 transition ${
                            isColActive ? "bg-emerald-100 ring-2 ring-emerald-400" : ""
                          }`}
                        >
                          <span
                            style={{ backgroundColor: col.hex }}
                            className="size-6 rounded-full border-2 border-slate-700 shadow-xs sm:size-7"
                          />
                          <span className="text-[10px] font-extrabold text-slate-600">
                            {col.label}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => {
                  const isRowActive = status === "correct" && q.rowKey === row.key;
                  return (
                    <tr key={row.key}>
                      <th className="pr-1">
                        <div
                          className={`flex flex-col items-center justify-center rounded-xl p-1.5 transition ${
                            isRowActive ? "bg-emerald-100 ring-2 ring-emerald-400" : ""
                          }`}
                        >
                          <ShapeGlyph shape={row.key} fill="#e2e8f0" sizeClass="size-7 sm:size-8" />
                        </div>
                      </th>
                      {row.cells.map((letter, cIdx) => {
                        const colKey = COLUMNS[cIdx].key;
                        const isTarget = letter === q.targetLetter;
                        const isHighlightedPath =
                          status === "correct" && (row.key === q.rowKey || colKey === q.colKey);

                        return (
                          <td key={letter}>
                            <div
                              className={`flex h-11 items-center justify-center rounded-xl border-2 font-mono text-base font-black transition-all sm:h-12 sm:text-lg ${
                                isTarget && status === "correct"
                                  ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white shadow-md ring-4 ring-emerald-200"
                                  : isTarget
                                    ? `border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-300 ${
                                        prefersReducedMotion ? "" : "animate-pulse"
                                      }`
                                    : isHighlightedPath
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                      : "border-slate-200 bg-white text-slate-700"
                              }`}
                            >
                              {letter}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div key={q.id} className="animate-slide-fade-in space-y-3">
          {/* 3 Squishy Choice Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                  className={`flex min-h-[68px] cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 border-b-[5px] px-3.5 py-2.5 text-left shadow-sm transition-all duration-150 sm:flex-col sm:justify-center sm:text-center ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                      : isWrong
                        ? "border-amber-400 border-b-amber-600 bg-amber-50 ring-2 ring-amber-200"
                        : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md active:translate-y-1 active:border-b-2"
                  } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                >
                  <div className="flex items-center gap-2.5 sm:flex-col sm:gap-1.5">
                    <span
                      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold uppercase ${
                        isCorrect
                          ? "bg-emerald-500 text-white"
                          : isWrong
                            ? "bg-amber-500 text-white"
                            : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {opt.id}
                    </span>

                    <ShapeGlyph
                      shape={opt.shape}
                      fill={HEX_BY_COLOR[opt.color]}
                      sizeClass="size-10 sm:size-11"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-800">{opt.label}</span>
                    {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {status === "correct" && (
            <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
              <p className="text-xs font-extrabold sm:text-sm">
                Benar! Pertemuan baris dan kolomnya tepat!
              </p>
              <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {q.pythonToast}
              </p>
            </div>
          )}

          {status === "wrong" && (
            <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <p>Ikuti baris ke kiri untuk bentuknya, lalu ikuti kolom ke atas untuk warnanya!</p>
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
              Ketuk salah satu kartu pilihan (a, b, atau c) di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
