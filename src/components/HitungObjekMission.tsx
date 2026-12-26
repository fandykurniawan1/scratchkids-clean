import { useState } from "react";
import { Check, CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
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

interface HitungStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string; shapeKind?: CollageShapeKind }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildHitungStage2Questions(grade: GradeLevel): HitungStage2Question[] {
  const isUpper = grade === "5-6";
  return [
    {
      id: "ho-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Pada kolase gambar, terdapat 5 buah Segitiga koral."
        : "Cek Fakta: Pada kolase gambar, terdapat 5 buah Hati toska.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Benar! Ada tepat 5 buah Segitiga koral di dalam kolase."
        : "✓ Benar! Ada tepat 5 buah Hati toska di dalam kolase.",
      badFeedback: "✗ Hitung lagi pada kolase gambar di atas: jumlahnya tepat 5 buah.",
    },
    {
      id: "ho-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: "Cek Fakta Ganda: Ada 4 buah Bintang kuning DAN ada 2 buah Oktagon pink di dalam kolase.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Bintang kuning berjumlah 4 DAN Oktagon pink berjumlah 2.",
      badFeedback: "✗ Cek kedua jumlah pada gambar: 4 Bintang kuning dan 2 Oktagon pink.",
    },
    {
      id: "ho-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih bentuk yang jumlahnya BUKAN 4 buah di dalam kolase!",
      choices: [
        { id: "a", label: "a. Bintang kuning", shapeKind: "star" },
        { id: "b", label: "b. Persegi hijau", shapeKind: "square" },
        { id: "c", label: "c. Lingkaran oranye", shapeKind: "circle" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Lingkaran oranye berjumlah 3 buah, jadi BUKAN 4 buah.",
      badFeedback: "✗ Bintang kuning dan Persegi hijau masing-masing berjumlah 4 buah.",
    },
    {
      id: "ho-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Jumlah Persegi panjang biru TIDAK lebih banyak dari jumlah Hati toska.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Persegi panjang biru ada 2, sedangkan Hati toska ada 5 (2 tidak > 5).",
      badFeedback: "✗ Karena 2 lebih sedikit dari 5, pernyataan 'TIDAK lebih banyak' bernilai BENAR.",
    },
    {
      id: "ho-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih bentuk yang BUKAN berwarna hijau, TETAPI jumlahnya di kolase sama dengan 4!",
      choices: [
        { id: "a", label: "a. Persegi hijau", shapeKind: "square" },
        { id: "b", label: "b. Bintang kuning", shapeKind: "star" },
        { id: "c", label: "c. Oval biru tua", shapeKind: "oval" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Bintang kuning bukan hijau DAN jumlahnya tepat 4 buah.",
      badFeedback: "✗ Syaratnya dua: BUKAN hijau DAN jumlahnya 4 buah.",
    },
  ];
}

export function HitungObjekMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: HitungObjekMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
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
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setMarkedIds([]);
    }
  };

  if (stage2Mode) {
    const s2List = buildHitungStage2Questions(gradeLevel);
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
              Tahap 1: Hitung Objek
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

            <div className="mx-auto flex max-w-sm items-center justify-center rounded-2xl border border-purple-200 bg-white p-3 shadow-xs">
              <svg viewBox="0 0 320 194" className="h-40 w-full" role="img" aria-label="Kolase bentuk acuan">
                {COLLAGE_ITEMS.map((item) => (
                  <g key={item.id} transform={`translate(${item.cx}, ${item.cy}) rotate(${item.rot})`}>
                    <ShapeVector kind={item.kind} fill={SHAPE_META[item.kind].fill} />
                  </g>
                ))}
              </svg>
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
                  {ch.shapeKind && (
                    <svg viewBox="-18 -18 36 36" className="size-9" aria-hidden="true">
                      <ShapeVector kind={ch.shapeKind} fill={SHAPE_META[ch.shapeKind].fill} />
                    </svg>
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
                    const saved = saveGameBestScore("hitung-objek", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:hitung-objek:stage2:${gradeLevel}`,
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
            Tahap 1: Hitung Objek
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
