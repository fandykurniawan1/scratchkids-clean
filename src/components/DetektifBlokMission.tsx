import { useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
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
  arenaBlocks?: { id: string; shape: BlockShapeId; offsetClass: string }[];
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

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build20BlockQuestions(grade: GradeLevel): BlockQuestion[] {
  const seed = grade === "1-2" ? 1901 : grade === "3-4" ? 2901 : 3901;
  const rng = createSeededRng(seed);
  const shapes: BlockShapeId[] = ["T", "Z", "U", "O", "ZZ"];
  const offsets = ["translate-y-0", "translate-y-1", "-translate-y-1", "translate-y-0.5", "-translate-y-0.5"];
  const list: BlockQuestion[] = [...QUESTIONS];

  for (let i = QUESTIONS.length; i < 20; i += 1) {
    const totalBlocks = i < 7 ? (grade === "1-2" ? 9 : 11) : i < 14 ? 13 : 15;
    const targetShape = shapes[i % shapes.length];
    const arenaBlocks: { id: string; shape: BlockShapeId; offsetClass: string }[] = [];
    let count = 0;
    for (let k = 0; k < totalBlocks; k += 1) {
      const sh = shapes[Math.floor(rng() * shapes.length)];
      if (sh === targetShape) count += 1;
      arenaBlocks.push({
        id: `b-${i}-${k}`,
        shape: sh,
        offsetClass: offsets[k % offsets.length],
      });
    }
    if (count === 0) {
      arenaBlocks[0].shape = targetShape;
      count = 1;
    }
    const d1 = count + 1;
    const d2 = count > 1 ? count - 1 : count + 2;
    const raw = shuffleDeterministic(
      [
        { count, ok: true },
        { count: d1, ok: false },
        { count: d2, ok: false },
      ],
      seed + i * 19,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const correctOptionId = labels[raw.findIndex((o) => o.ok)];
    list.push({
      id: `db-gen-${grade}-${i + 1}`,
      targetShape,
      correctCount: count,
      correctOptionId,
      arenaBlocks,
      pythonToast: `jumlah(blok == "${targetShape}") == ${count} ✓`,
      options: raw.map((o, oIdx) => ({ id: labels[oIdx], count: o.count })),
    });
  }

  return grade === "5-6"
    ? list.map((item, qIdx) => {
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
    : list;
}

interface BlockStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string; shape?: BlockShapeId }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildBlockStage2Questions(grade: GradeLevel): BlockStage2Question[] {
  const isUpper = grade === "5-6";
  return [
    {
      id: "db-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Pada arena acuan, terdapat 3 buah blok Z Vertikal."
        : "Cek Fakta: Pada arena acuan, terdapat 4 buah blok T.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Benar! Ada tepat 3 blok Z Vertikal di dalam arena acuan."
        : "✓ Benar! Ada tepat 4 blok T di dalam arena acuan.",
      badFeedback: "✗ Hitung kembali di arena acuan di atas.",
    },
    {
      id: "db-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: "Cek Fakta Ganda: Terdapat 2 buah Kotak 2×2 DAN 2 buah Blok U di dalam arena.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Kotak 2×2 berjumlah 2 DAN Blok U juga berjumlah 2.",
      badFeedback: "✗ Cek kedua bentuk pada arena: masing-masing ada 2 buah.",
    },
    {
      id: "db-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih blok yang jumlahnya BUKAN 2 buah di arena!",
      choices: [
        { id: "a", label: "a. Blok U", shape: "U" },
        { id: "b", label: "b. Kotak 2×2", shape: "O" },
        { id: "c", label: "c. Blok T", shape: "T" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Blok T berjumlah 4 buah di arena, jadi BUKAN 2 buah.",
      badFeedback: "✗ Blok U dan Kotak 2×2 masing-masing berjumlah 2 buah.",
    },
    {
      id: "db-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Blok Zigzag Panjang TIDAK lebih banyak daripada Blok T.",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Zigzag Panjang ada 2, sedangkan Blok T ada 4 (2 tidak > 4).",
      badFeedback: "✗ Karena 2 lebih sedikit dari 4, pernyataan bernilai BENAR.",
    },
    {
      id: "db-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih blok yang BUKAN berbentuk Kotak 2×2, TETAPI jumlahnya di arena sama dengan 3!",
      choices: [
        { id: "a", label: "a. Kotak 2×2", shape: "O" },
        { id: "b", label: "b. Z Vertikal", shape: "Z" },
        { id: "c", label: "c. Blok T", shape: "T" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Z Vertikal bukan Kotak 2×2 DAN jumlahnya tepat 3 buah.",
      badFeedback: "✗ Syaratnya dua: BUKAN Kotak 2×2 DAN jumlahnya 3 buah.",
    },
  ];
}

export function DetektifBlokMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: DetektifBlokMissionProps) {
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["detektif-blok"] ?? 0);

  const activeQuestions = build20BlockQuestions(gradeLevel);

  useEffect(() => {
    setIdx(0);
    setStage2Mode(false);
    setS2Idx(0);
    setSelectedId(null);
    setStatus("idle");
    setMarkedIds([]);
  }, [gradeLevel]);

  const q = activeQuestions[idx];
  if (!q) return null;

  const arenaList = q.arenaBlocks ?? ARENA_BLOCKS;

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
    const s2List = buildBlockStage2Questions(gradeLevel);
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
              Tahap 1: 20 Soal Detektif Blok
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

            <div className="mx-auto flex max-w-sm flex-wrap items-center justify-center gap-3 rounded-2xl border border-purple-200 bg-white p-3.5 shadow-xs">
              {ARENA_BLOCKS.map((blk) => (
                <div key={`s2-${blk.id}`} className={`${blk.offsetClass} p-1`}>
                  <PolyominoGrid shape={blk.shape} cellSizeClass="size-2.5" />
                </div>
              ))}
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
                  {ch.shape && <PolyominoGrid shape={ch.shape} cellSizeClass="size-3.5" />}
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
                    const saved = saveGameBestScore("detektif-blok", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:detektif-blok:stage2:${gradeLevel}`,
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
            Tahap 1: 20 Soal Detektif Blok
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

        {/* Block Arena */}
        <div className="rounded-3xl border-2 border-slate-800 bg-white p-3.5 shadow-sm sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
            {arenaList.map((blk) => {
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
