import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flame,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

type BlockKey = "T" | "Z" | "O" | "U" | "L";

const ALL_BLOCKS: BlockKey[] = ["T", "Z", "O", "U", "L"];

const BLOCK_NAMES: Record<BlockKey, string> = {
  T: "Blok T",
  Z: "Blok Z",
  O: "Blok Kotak",
  U: "Blok U",
  L: "Blok L",
};

const QUESTIONS_PER_ROUND = 5;

const BLOCK_MATRICES: Record<BlockKey, number[][]> = {
  T: [
    [1, 1, 1],
    [0, 1, 0],
  ],
  Z: [
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  U: [
    [1, 0, 1],
    [1, 1, 1],
  ],
  L: [
    [1, 0],
    [1, 0],
    [1, 1],
  ],
};

interface BlockOption {
  label: "a" | "b" | "c";
  items: BlockKey[];
}

interface BlockPatternQuestion {
  id: string;
  title: string;
  cycleLength: number;
  sequence: (BlockKey | null)[];
  options: BlockOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  didYouKnow: string;
}

const WARMUP_K12: BlockPatternQuestion[] = [
  {
    id: "bp-12-1",
    title: "Blok T dan Kotak",
    cycleLength: 2,
    sequence: ["T", "O", "T", "O", null],
    options: [
      { label: "a", items: ["T"] },
      { label: "b", items: ["O"] },
      { label: "c", items: ["U"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["T"] ✓',
    didYouKnow: "Pola bergantian Blok T lalu Blok Kotak di komputer memakai perulangan!",
  },
  {
    id: "bp-12-3",
    title: "Langkah T dan Z",
    cycleLength: 2,
    sequence: ["T", "Z", "T", null, "T", "Z"],
    options: [
      { label: "a", items: ["T"] },
      { label: "b", items: ["O"] },
      { label: "c", items: ["Z"] },
    ],
    correctLabel: "c",
    toastCode: 'pola_berikut == ["Z"] ✓',
    didYouKnow: "Setiap 2 langkah, urutannya kembali lagi ke Blok T lalu Blok Z!",
  },
  {
    id: "bp-12-2",
    title: "Dua Kotak Satu U",
    cycleLength: 3,
    sequence: ["O", "O", "U", "O", "O", null],
    options: [
      { label: "a", items: ["O"] },
      { label: "b", items: ["U"] },
      { label: "c", items: ["T"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikut == ["U"] ✓',
    didYouKnow: "Polanya berulang tiap 3 blok: Kotak, Kotak, lalu U!",
  },
  {
    id: "bp-12-4",
    title: "Trio Blok",
    cycleLength: 3,
    sequence: ["U", "T", "O", "U", "T", null],
    options: [
      { label: "a", items: ["O"] },
      { label: "b", items: ["T"] },
      { label: "c", items: ["U"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["O"] ✓',
    didYouKnow: "Di Python, mencari bentuk blok dalam siklus berulang memakai sisa bagi (%)!",
  },
];

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function seededInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffleDeterministic<T>(items: T[], seed: number): T[] {
  const rng = createSeededRng(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function blocksEqual(a: BlockKey[], b: BlockKey[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => item === b[idx]);
}

function build50BlockPatternQuestions(grade: GradeLevel): BlockPatternQuestion[] {
  const baseSeed = grade === "1-2" ? 15101 : grade === "3-4" ? 15301 : 15501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const questions: BlockPatternQuestion[] = [];

  const pushUnique = (q: BlockPatternQuestion): boolean => {
    const sig = `${q.cycleLength}|${q.sequence.map((b) => b ?? "?").join(",")}`;
    if (seen.has(sig)) return false;
    seen.add(sig);
    questions.push(q);
    return true;
  };

  if (grade === "1-2") {
    for (const w of WARMUP_K12) {
      pushUnique(w);
    }
  }

  let guard = 0;
  while (questions.length < 50 && guard < 4000) {
    guard++;
    const qNum = questions.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;
    const pool = shuffleDeterministic(ALL_BLOCKS, baseSeed + guard * 17);

    let cycle: BlockKey[] = [];
    let totalLen = 6;
    let missingIndices: number[] = [];

    if (grade === "1-2") {
      if (isEasy) {
        cycle = [pool[0], pool[1]];
        totalLen = seededInt(rng, 5, 7);
        missingIndices = [seededInt(rng, 2, totalLen - 1)];
      } else if (isMedium) {
        cycle =
          guard % 3 === 0
            ? [pool[0], pool[1], pool[2]]
            : guard % 3 === 1
              ? [pool[0], pool[0], pool[1]]
              : [pool[0], pool[1], pool[1]];
        totalLen = seededInt(rng, 6, 8);
        missingIndices = [seededInt(rng, 2, totalLen - 1)];
      } else {
        cycle =
          guard % 2 === 0
            ? [pool[0], pool[1], pool[2]]
            : [pool[0], pool[1], pool[1]];
        totalLen = seededInt(rng, 7, 9);
        const start = seededInt(rng, 1, totalLen - 2);
        missingIndices = [start, start + 1];
      }
    } else if (grade === "3-4") {
      if (isEasy) {
        cycle =
          guard % 2 === 0
            ? [pool[0], pool[1], pool[2]]
            : [pool[0], pool[1], pool[1]];
        totalLen = seededInt(rng, 6, 8);
        if (qNum <= 8) {
          missingIndices = [seededInt(rng, 2, totalLen - 1)];
        } else {
          const s = seededInt(rng, 2, totalLen - 2);
          missingIndices = [s, s + 1];
        }
      } else if (isMedium) {
        cycle =
          guard % 2 === 0
            ? [pool[0], pool[1], pool[2], pool[3]]
            : [pool[0], pool[0], pool[1], pool[2]];
        totalLen = seededInt(rng, 8, 10);
        const s = seededInt(rng, 2, totalLen - 2);
        missingIndices = [s, s + 1];
      } else {
        cycle = [pool[0], pool[1], pool[2], pool[3]];
        totalLen = seededInt(rng, 9, 12);
        const first = seededInt(rng, 2, totalLen - 4);
        missingIndices = guard % 2 === 0 ? [first, first + 1, first + 2] : [first, first + 2];
      }
    } else {
      // 5-6
      if (isEasy) {
        cycle = [pool[0], pool[1], pool[2], pool[3]];
        totalLen = seededInt(rng, 8, 10);
        const s = seededInt(rng, 3, totalLen - 2);
        missingIndices = [s, s + 1];
      } else if (isMedium) {
        cycle =
          guard % 2 === 0
            ? [pool[0], pool[1], pool[2], pool[3], pool[4]]
            : [pool[0], pool[1], pool[2], pool[1]];
        totalLen = seededInt(rng, 10, 12);
        const first = seededInt(rng, 2, totalLen - 4);
        missingIndices = [first, first + 2];
      } else {
        cycle = [pool[0], pool[1], pool[2], pool[3], pool[4]];
        totalLen = seededInt(rng, 11, 14);
        const first = seededInt(rng, 3, totalLen - 4);
        missingIndices = [first, first + 1, first + 3];
      }
    }

    const fullSeq: BlockKey[] = Array.from(
      { length: totalLen },
      (_, idx) => cycle[idx % cycle.length],
    );
    const missingSet = new Set(missingIndices);
    const sequence: (BlockKey | null)[] = fullSeq.map((b, idx) =>
      missingSet.has(idx) ? null : b,
    );
    const answerItems = missingIndices.map((idx) => fullSeq[idx]);

    const distractors: BlockKey[][] = [];
    for (let attempt = 0; attempt < 40 && distractors.length < 2; attempt++) {
      let cand: BlockKey[];
      if (answerItems.length === 1) {
        cand = [pool[(attempt + guard) % pool.length]];
      } else if (attempt === 0) {
        cand = [...answerItems].reverse();
      } else {
        cand = answerItems.map((_, idx) => pool[(idx + attempt + 1) % pool.length]);
      }
      if (
        !blocksEqual(cand, answerItems) &&
        !distractors.some((d) => blocksEqual(d, cand))
      ) {
        distractors.push(cand);
      }
    }
    if (distractors.length < 2) continue;

    const rawOpts = shuffleDeterministic(
      [
        { items: answerItems, isCorrect: true },
        { items: distractors[0], isCorrect: false },
        { items: distractors[1], isCorrect: false },
      ],
      baseSeed + guard * 31,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: BlockOption[] = rawOpts.map((o, idx) => ({
      label: labels[idx],
      items: o.items,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctLabel = labels[correctIdx >= 0 ? correctIdx : 0];
    const title = `${BLOCK_NAMES[cycle[0]]} & ${BLOCK_NAMES[cycle[1]]}`;

    pushUnique({
      id: `bp-${grade}-${qNum}`,
      title,
      cycleLength: cycle.length,
      sequence,
      options,
      correctLabel,
      toastCode: `pola_berikut == [${answerItems.map((x) => `"${x}"`).join(", ")}] ✓`,
      didYouKnow:
        cycle.length === 2
          ? "Polanya bergantian setiap 2 blok! Di Python, ini memakai sisa bagi i % 2."
          : `Polanya berulang setiap ${cycle.length} blok! Di Python, mencari posisi siklus memakai i % ${cycle.length}.`,
    });
  }

  return questions;
}

function PolyominoBlock({
  shape,
  size = "md",
}: {
  shape: BlockKey;
  size?: "sm" | "md";
}) {
  const matrix = BLOCK_MATRICES[shape];
  const cellSize = size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3 sm:h-3.5 sm:w-3.5";

  return (
    <div
      className="inline-flex flex-col gap-[2px]"
      aria-label={BLOCK_NAMES[shape]}
    >
      {matrix.map((row, rIdx) => (
        <div key={rIdx} className="flex gap-[2px]">
          {row.map((cell, cIdx) => (
            <span
              key={cIdx}
              className={`${cellSize} rounded-[2px] ${
                cell === 1 ? "bg-[#111111]" : "bg-transparent"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

interface BlockStage2Question {
  id: string;
  tag: string;
  prompt: string;
  cycleLength: number;
  sequence: BlockKey[];
  choices: Array<{ id: string; label: string; items?: BlockKey[] }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildBlockPatternStage2Questions(grade: GradeLevel): BlockStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "bp-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Setelah Blok T, gambar berikutnya adalah Blok Kotak?"
        : "Cek Fakta: Pada pola Blok T → Blok Kotak, setelah Blok T selalu muncul Blok Kotak.",
      cycleLength: 2,
      sequence: ["T", "O", "T", "O"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Urutannya selalu Blok T lalu Blok Kotak.",
      didYouKnow: "Di Python, pola bergantian 2 blok memakai i % 2!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "bp-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Pola di atas berulang tiap 3 blok DAN urutannya Kotak, Kotak, U?"
        : "Cek Fakta Ganda: Pola berulang setiap 3 blok DAN urutannya Kotak, Kotak, U.",
      cycleLength: 3,
      sequence: ["O", "O", "U", "O", "O", "U"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Siklusnya 3 blok: Kotak, Kotak, U.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua pernyataan sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "bp-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana blok yang BUKAN bagian dari pola Blok T → Blok Kotak?"
        : "Pilih blok yang BUKAN bagian dari pola Blok T → Blok Kotak!",
      cycleLength: 2,
      sequence: ["T", "O", "T", "O"],
      choices: [
        { id: "a", label: "Blok T", items: ["T"] },
        { id: "b", label: "Blok Kotak", items: ["O"] },
        { id: "c", label: "Blok U", items: ["U"] },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Blok U tidak ada di pola Blok T → Blok Kotak, jadi BUKAN bagiannya.",
      didYouKnow: "Kata BUKAN dalam koding ditulis != atau not in!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "bp-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Blok ke-4 di pola atas TIDAK berbentuk Blok T?"
        : "Pernyataan: Elemen ke-4 pada pola Blok T → Blok Z → Blok T → ... TIDAK berbentuk Blok T.",
      cycleLength: 2,
      sequence: ["T", "Z", "T", "Z"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Blok ke-4 berbentuk Blok Z, jadi memang TIDAK berbentuk Blok T.",
      didYouKnow: 'Pernyataan "TIDAK Blok T" ditulis pola[3] != "T" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "bp-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana blok yang BUKAN Blok Kotak, tapi melengkapi pola U → T → [ ? ]?"
        : "Pilih blok yang BUKAN Blok U, TETAPI Blok Kotak untuk melengkapi pola U → T → [ ? ]!",
      cycleLength: 3,
      sequence: ["U", "T", "O", "U", "T"],
      choices: [
        { id: "a", label: "Blok U", items: ["U"] },
        { id: "b", label: "Blok Kotak", items: ["O"] },
        { id: "c", label: "Blok T", items: ["T"] },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Blok Kotak melengkapi siklus U → T → Kotak.",
      didYouKnow: "Kita baru saja memakai syarat gabungan != dan == untuk memilih blok yang tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Rakit Blok Kilat! 🧱 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface BlockBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  cycleLength: number;
  sequence: (BlockKey | null)[];
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    items?: BlockKey[];
    isCorrect: boolean;
  }>;
}

function buildBlockBonusChallenges(): BlockBonusChallenge[] {
  const challenges: BlockBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk blok yang pas untuk [ ? ]
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_BLOCKS, 9700 + i * 17);
    const a = shapes[0];
    const b = shapes[1];
    const c = shapes[2];
    const isFirstSlot = i % 2 === 0;
    const seq: (BlockKey | null)[] = isFirstSlot
      ? [a, b, a, b, null, b]
      : [a, b, a, null, a, b];
    const correct = isFirstSlot ? a : b;
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-a`, label: BLOCK_NAMES[a], items: [a], isCorrect: correct === a },
        { id: `r1-${i}-b`, label: BLOCK_NAMES[b], items: [b], isCorrect: correct === b },
        { id: `r1-${i}-c`, label: BLOCK_NAMES[c], items: [c], isCorrect: false },
      ],
      9720 + i * 19,
    );
    challenges.push({
      id: `bbg-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk blok yang paling cocok untuk kotak [ ? ]!",
      cycleLength: 2,
      sequence: seq,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_BLOCKS, 9800 + i * 21);
    const a = shapes[0];
    const b = shapes[1];
    const c = shapes[2];
    const cycle = i % 2 === 0 ? [a, b] : [a, b, c];
    const seq: BlockKey[] = Array.from({ length: 6 }, (_, idx) => cycle[idx % cycle.length]);
    const isFactTrue = i % 2 === 0;
    const actualBlock = seq[4];
    const claimedBlock = isFactTrue ? actualBlock : cycle[(4 + 1) % cycle.length];

    challenges.push({
      id: `bbg-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Blok ke-5 di atas adalah ${BLOCK_NAMES[claimedBlock]}?`,
      cycleLength: cycle.length,
      sequence: seq,
      options: [
        { id: "true", label: "BENAR", isCorrect: isFactTrue },
        { id: "false", label: "SALAH", isCorrect: !isFactTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu besar + tombol Petunjuk 💡
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_BLOCKS, 9900 + i * 23);
    const a = shapes[0];
    const b = shapes[1];
    const c = shapes[2];
    const d = shapes[3];
    const seq: BlockKey[] = [a, b, c, a, b, c];
    const askNotInPattern = i % 2 === 0;

    const opts = askNotInPattern
      ? shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: BLOCK_NAMES[a], items: [a], isCorrect: false },
            { id: `r3-${i}-1`, label: BLOCK_NAMES[b], items: [b], isCorrect: false },
            { id: `r3-${i}-2`, label: BLOCK_NAMES[c], items: [c], isCorrect: false },
            { id: `r3-${i}-3`, label: BLOCK_NAMES[d], items: [d], isCorrect: true },
          ],
          9920 + i * 23,
        )
      : shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: "Pasangan 1", items: [a, b], isCorrect: true },
            { id: `r3-${i}-1`, label: "Pasangan 2", items: [b, c], isCorrect: false },
            { id: `r3-${i}-2`, label: "Pasangan 3", items: [c, a], isCorrect: false },
            { id: `r3-${i}-3`, label: "Pasangan 4", items: [a, c], isCorrect: false },
          ],
          9960 + i * 29,
        );

    challenges.push({
      id: `bbg-3-${i + 1}`,
      round: 3,
      prompt: askNotInPattern
        ? "Pilih blok yang BUKAN bagian dari pola di atas!"
        : "Pilih pasangan 2 blok berikutnya setelah pola di atas!",
      cycleLength: 3,
      sequence: seq,
      hintText: askNotInPattern
        ? "Lihat 3 blok yang berulang di atas, lalu cari blok yang tidak pernah muncul!"
        : `Pola berulang tiap 3 blok (${BLOCK_NAMES[a]} → ${BLOCK_NAMES[b]} → ${BLOCK_NAMES[c]}). Setelah ${BLOCK_NAMES[c]}, mulai lagi dari ${BLOCK_NAMES[a]}!`,
      options: opts,
    });
  }

  return challenges;
}

const CONFETTI_PIECES = [
  { left: "10%", color: "#f59e0b", delay: "0s" },
  { left: "24%", color: "#10b981", delay: "0.15s" },
  { left: "40%", color: "#3b82f6", delay: "0.08s" },
  { left: "58%", color: "#ec4899", delay: "0.22s" },
  { left: "74%", color: "#8b5cf6", delay: "0.12s" },
  { left: "88%", color: "#f97316", delay: "0.25s" },
];

function PolaBlokBonusGame({
  soundMuted,
  onBurst,
  onCelebrate,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onCelebrate: () => void;
  onBackToMission: () => void;
}) {
  const { prefersReducedMotion } = useAnimation3D();
  const challenges = useMemo(() => buildBlockBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const ch = challenges[step];
  if (!ch) return null;

  const roundLabel =
    ch.round === 1
      ? "Ronde 1 • Cocok Cepat"
      : ch.round === 2
        ? "Ronde 2 • Detektif Cepat"
        : "Ronde 3 • Tantangan Campur";

  const handleTapOption = (opt: { id: string; isCorrect: boolean }) => {
    if (solved) return;
    if (opt.isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setSolved(true);
      setPickedId(opt.id);
      playStreakChimeSound(soundMuted, nextStreak);
      onBurst();
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongId(opt.id);
      window.setTimeout(() => setWrongId((prev) => (prev === opt.id ? null : prev)), 320);
    }
  };

  const handleNext = () => {
    setShowHint(false);
    if (step + 1 >= challenges.length) {
      const finalScore = Math.max(score, 600);
      saveGameBestScore("pola-blok", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedId(null);
      setWrongId(null);
      setSolved(false);
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`bbg-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Blok Selesai! 🎮
        </h3>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          Semua 3 ronde (15 tantangan cepat) berhasil kamu selesaikan!
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-black text-amber-900">
          <Sparkles className="size-4 text-amber-500" />
          Skor Game Bonus: {Math.max(score, 600)}
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => {
              setStep(0);
              setScore(0);
              setStreak(0);
              setPickedId(null);
              setWrongId(null);
              setSolved(false);
              setFinished(false);
              setShowHint(false);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-indigo-700 bg-indigo-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-105"
          >
            <RotateCcw className="size-4" />
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onBackToMission}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-105"
          >
            Kembali ke Misi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-100 px-3 py-1 font-black text-indigo-900">
          {roundLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
              streak > 1
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <Flame className="size-3.5" />
            {streak}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
            <Sparkles className="mr-1 inline size-3.5" />
            {score}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
            {step + 1} / {challenges.length}
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
        <div
          style={{ width: `${Math.round(((step + (solved ? 1 : 0)) / challenges.length) * 100)}%` }}
          className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-500 transition-all duration-500 ease-out"
        />
      </div>

      <div className="space-y-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-white to-amber-50/40 p-3.5 text-center shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-600">
            Amati deretan blok di bawah
          </span>
          {ch.hintText && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                showHint
                  ? "border-amber-400 bg-amber-100 text-amber-900"
                  : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
              }`}
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
            </button>
          )}
        </div>

        {showHint && ch.hintText && (
          <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
            <Lightbulb className="size-4 shrink-0 text-amber-600" />
            <span>{ch.hintText}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {ch.sequence.map((shape, i) => (
            <div
              key={`bbg-seq-${i}`}
              className={`flex min-h-[54px] min-w-[54px] items-center justify-center rounded-2xl border-2 p-2 shadow-xs transition-all ${
                shape === null
                  ? `border-amber-500 bg-amber-50 ${prefersReducedMotion ? "" : "animate-target-pulse-glow"}`
                  : showHint && i < ch.cycleLength
                    ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                    : "border-slate-200 bg-white"
              }`}
            >
              {shape ? (
                <PolyominoBlock shape={shape} size="md" />
              ) : (
                <span className="text-lg font-black text-amber-700 sm:text-xl">?</span>
              )}
            </div>
          ))}
        </div>

        <p className="text-sm font-extrabold text-slate-900 sm:text-base">{ch.prompt}</p>
      </div>

      <div
        className={`grid w-full min-w-0 gap-2.5 ${
          ch.options.length === 2
            ? "grid-cols-2"
            : ch.options.length === 4
              ? "grid-cols-2 sm:grid-cols-4"
              : "grid-cols-1 sm:grid-cols-3"
        }`}
      >
        {ch.options.map((opt) => {
          const isPicked = solved && pickedId === opt.id;
          const isWrong = wrongId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={solved}
              onClick={() => handleTapOption(opt)}
              className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-[5px] p-3 text-sm font-extrabold transition-all duration-200 ${
                isPicked
                  ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                  : isWrong
                    ? "border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                    : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-indigo-400 active:scale-95"
              } ${isWrong && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
            >
              {isPicked && !prefersReducedMotion && (
                <span
                  aria-hidden="true"
                  className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                />
              )}
              {opt.items && (
                <div className="flex items-center justify-center gap-2">
                  {opt.items.map((shape, idx2) => (
                    <PolyominoBlock key={idx2} shape={shape} size="sm" />
                  ))}
                </div>
              )}
              <span className="text-xs font-extrabold sm:text-sm">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {solved && (
        <div className="animate-slide-fade-in rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center text-xs font-extrabold text-emerald-900 sm:text-sm">
          Hebat! Jawabanmu tepat sekali!
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {solved ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
          >
            {step + 1 >= challenges.length ? "Lihat Hasil Game Bonus 🎉" : "Tantangan Berikutnya ➡️"}
          </button>
        ) : (
          <p className="text-center text-xs font-semibold text-slate-500">
            Ketuk kartu jawaban yang benar di atas ya!
          </p>
        )}
      </div>
    </div>
  );
}

const CYCLE_RING_CLASSES = [
  "border-emerald-400 bg-emerald-50/70",
  "border-sky-400 bg-sky-50/70",
  "border-violet-400 bg-violet-50/70",
];

interface PolaBlokMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBlokMission: React.FC<PolaBlokMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50BlockPatternQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(
    () => buildBlockPatternStage2Questions(gradeLevel),
    [gradeLevel],
  );

  const activeQuestions = useMemo(
    () =>
      stage1Questions.map((item, qIdx) => {
        const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 73);
        return {
          ...item,
          options: adapted.options,
          correctLabel: adapted.correctLabel,
        };
      }),
    [stage1Questions, gradeLevel],
  );

  const totalSteps = activeQuestions.length;
  const totalRounds = Math.ceil(totalSteps / QUESTIONS_PER_ROUND);

  const [stepIdx, setStepIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [showBonusTab, setShowBonusTab] = useState(false);

  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [s2Shaking, setS2Shaking] = useState<string | null>(null);

  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [refCollapsed, setRefCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:pola-blok:solved:${gradeLevel}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const countedCorrectRef = useRef<Set<string>>(new Set());

  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["pola-blok"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:pola-blok:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const currentQ = activeQuestions[stepIdx];
  if (!currentQ) return null;

  const isLastS1 = stepIdx === totalSteps - 1;
  const currentRound = Math.floor(stepIdx / QUESTIONS_PER_ROUND) + 1;
  const roundStart = (currentRound - 1) * QUESTIONS_PER_ROUND + 1;
  const roundEnd = Math.min(currentRound * QUESTIONS_PER_ROUND, totalSteps);

  const winningItems =
    currentQ.options.find((o) => o.label === currentQ.correctLabel)?.items ?? [];

  const registerCorrect = (
    questionId: string,
    isFinalCelebration: boolean,
    isStage1: boolean,
  ) => {
    if (isStage1) {
      setSolvedS1Ids((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
    }
    if (!countedCorrectRef.current.has(questionId)) {
      countedCorrectRef.current.add(questionId);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const nextScore = score + 100 * Math.min(5, nextStreak);
      setScore(nextScore);
      playStreakChimeSound(soundMuted, nextStreak);
      const saved = saveGameBestScore("pola-blok", nextScore);
      setBestScore(saved.bestScore);
    } else {
      playStreakChimeSound(soundMuted, Math.max(1, streak));
    }

    if (isFinalCelebration) {
      setCelebrateTrigger((c) => c + 1);
      playWinSound(soundMuted, false);
    } else {
      setBurstTrigger((c) => c + 1);
    }
  };

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep) return;
    setSelectedLabel(label);

    if (label === currentQ.correctLabel) {
      setWrongLabel(null);
      setIsSolvedStep(true);
      registerCorrect(currentQ.id, isLastS1, true);
    } else {
      setWrongLabel(label);
      setStreak(0);
      playSoftBoopSound(soundMuted);
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === label ? null : prev));
      }, 320);
    }
  };

  const handleNextStep = () => {
    setShowHint(false);
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
    } else {
      const saved = saveGameBestScore("pola-blok", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    }
  };

  const q2 = stage2Questions[s2Idx];
  const isLastS2 = s2Idx === stage2Questions.length - 1;
  const s2ProgressPct = Math.round(
    ((s2Idx + (s2Status === "correct" ? 1 : 0)) / stage2Questions.length) * 100,
  );
  const progressPct = Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);
  let missingCounter = 0;

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-0.5 sm:p-1">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      <div className="relative z-10 w-full min-w-0 overflow-x-hidden space-y-3 sm:space-y-4">
        {/* Stage & Bonus Game Stepper (all unlocked) */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              setStage2Mode(false);
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && !stage2Mode
                ? "border-amber-400 bg-amber-100 text-amber-900 ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Blok
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              setStage2Mode(true);
              setS2Idx(0);
              setS2Selected(null);
              setS2Status("idle");
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && stage2Mode
                ? "border-purple-400 bg-purple-100 text-purple-900 ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(true);
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              showBonusTab
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 ring-2 ring-indigo-200"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            🎮 Game Bonus
          </button>
        </div>

        {showBonusTab ? (
          <PolaBlokBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["pola-blok"] ?? 0);
            }}
          />
        ) : stage2Mode && q2 ? (
          <div className="space-y-3.5 sm:space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                  Tahap 2 • {q2.tag}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                      streak > 1
                        ? "bg-orange-50 text-orange-700 ring-orange-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                    }`}
                  >
                    <Flame className="size-3.5" />
                    {streak}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
                    {s2Idx + 1} / {stage2Questions.length}
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
                <div
                  style={{ width: `${s2ProgressPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-emerald-500 transition-all duration-500 ease-out"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">
                  Amati deretan blok di bawah
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                    showHint
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                  }`}
                >
                  <Lightbulb className="size-3.5 text-amber-500" />
                  {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
                </button>
              </div>

              {showHint && (
                <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                {q2.sequence.map((shape, i) => (
                  <div
                    key={`s2-blk-${i}`}
                    className={`flex min-h-[54px] min-w-[54px] items-center justify-center rounded-2xl border-2 p-2 shadow-xs transition-all ${
                      showHint && i < q2.cycleLength
                        ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <PolyominoBlock shape={shape} size="md" />
                  </div>
                ))}
              </div>

              <div key={q2.id} className="animate-slide-fade-in">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
              </div>
            </div>

            <div
              key={`${q2.id}-choices`}
              className={`animate-slide-fade-in grid w-full min-w-0 gap-2.5 ${
                q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
              }`}
            >
              {q2.choices.map((ch) => {
                const isSelected = s2Selected === ch.id;
                const isCorrect = s2Status === "correct" && ch.id === q2.correctId;
                const isWrong = s2Status === "wrong" && isSelected;
                const isShaking = s2Shaking === ch.id;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={s2Status === "correct"}
                    onClick={() => {
                      setS2Selected(ch.id);
                      if (ch.id === q2.correctId) {
                        setS2Status("correct");
                        registerCorrect(q2.id, isLastS2, false);
                      } else {
                        playSoftBoopSound(soundMuted);
                        setS2Status("wrong");
                        setStreak(0);
                        setS2Shaking(ch.id);
                        onWrongAttempt?.();
                        window.setTimeout(() => {
                          setS2Shaking((prev) => (prev === ch.id ? null : prev));
                        }, 320);
                      }
                    }}
                    className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all duration-200 ${
                      isCorrect
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                        : isWrong
                          ? "border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                          : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-purple-400 active:scale-95"
                    } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                  >
                    {isCorrect && !prefersReducedMotion && (
                      <span
                        aria-hidden="true"
                        className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                      />
                    )}
                    {ch.items && (
                      <div className="flex items-center gap-2">
                        {ch.items.map((shape, idx3) => (
                          <PolyominoBlock key={idx3} shape={shape} size="sm" />
                        ))}
                      </div>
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
              <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                <p className="text-xs font-extrabold sm:text-sm">{q2.okFeedback}</p>
                <div className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                  <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                  {q2.didYouKnow}
                </div>
              </div>
            )}
            {s2Status === "wrong" && (
              <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
                <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                <p>{q2.badFeedback}</p>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {s2Status === "correct" ? (
                isLastS2 ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        playNodeClickSound(soundMuted);
                        setShowBonusTab(true);
                      }}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      <Gamepad2 className="size-4" />
                      Main Game Bonus 🎮
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const bonus = gradeLevel === "5-6" ? 150 : 0;
                        const finalScore = Math.max(score, 400) + bonus;
                        const saved = saveGameBestScore("pola-blok", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:pola-blok:stage2:${gradeLevel}`,
                            JSON.stringify({ done: true, score: finalScore }),
                          );
                        } catch {
                          // Ignore storage errors
                        }
                        onAllSolved?.();
                      }}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      Lanjut ➡️
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowHint(false);
                      setS2Idx((i) => i + 1);
                      setS2Selected(null);
                      setS2Status("idle");
                    }}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                  >
                    Lanjut Soal Berikutnya
                    <ChevronRight className="size-4" />
                  </button>
                )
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
        ) : (
          <div className="space-y-3.5 sm:space-y-4">
            {/* Round & Progress Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
                  {stepIdx + 1}
                </span>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
                  Ronde {currentRound}/{totalRounds} • Soal {roundStart}–{roundEnd}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800 ring-1 ring-emerald-200">
                  {solvedS1Ids.length} / {totalSteps} Selesai
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                    streak > 1
                      ? "bg-orange-50 text-orange-700 ring-orange-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  <Flame className="size-3.5" />
                  {streak}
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

            {/* 10-Round Quick Jump Strip */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {Array.from({ length: totalRounds }, (_, rIdx) => {
                const roundNum = rIdx + 1;
                const isActiveRound = roundNum === currentRound;
                const roundQuestions = activeQuestions.slice(
                  rIdx * QUESTIONS_PER_ROUND,
                  (rIdx + 1) * QUESTIONS_PER_ROUND,
                );
                const roundDone =
                  roundQuestions.length > 0 &&
                  roundQuestions.every((rq) => solvedS1Ids.includes(rq.id));
                return (
                  <button
                    key={`round-pill-${roundNum}`}
                    type="button"
                    onClick={() => {
                      setStepIdx(rIdx * QUESTIONS_PER_ROUND);
                      setSelectedLabel(null);
                      setWrongLabel(null);
                      setIsSolvedStep(false);
                      setShowHint(false);
                    }}
                    className={`min-h-[28px] cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                      isActiveRound
                        ? "border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                        : roundDone
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    R{roundNum}
                  </button>
                );
              })}
            </div>

            {/* Gradient Progress Bar */}
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Collapsible Compact Block Cycle Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan Siklus ({currentQ.cycleLength} Blok)
                </span>
                <button
                  type="button"
                  onClick={() => setRefCollapsed((v) => !v)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                >
                  {refCollapsed ? "Lihat Acuan ▾" : "Sembunyikan ▴"}
                  {refCollapsed ? (
                    <ChevronDown className="hidden size-3.5 sm:inline" />
                  ) : (
                    <ChevronUp className="hidden size-3.5 sm:inline" />
                  )}
                </button>
              </div>
              {!refCollapsed && (
                <div className="mt-1.5 flex max-h-[84px] flex-wrap items-center justify-center gap-1.5 overflow-y-auto sm:mt-2 sm:max-h-none">
                  {Array.from({ length: currentQ.cycleLength }, (_, i) => {
                    const shape =
                      currentQ.sequence[i] ??
                      currentQ.sequence[i + currentQ.cycleLength] ??
                      null;
                    return (
                      <div
                        key={`ref-blk-${i}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-1 text-xs font-bold text-slate-800"
                      >
                        {shape ? (
                          <>
                            <PolyominoBlock shape={shape} size="sm" />
                            <span className="hidden text-[11px] sm:inline">
                              {BLOCK_NAMES[shape]}
                            </span>
                          </>
                        ) : (
                          <span>?</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div key={currentQ.id} className="animate-slide-fade-in space-y-3.5">
              {/* Block Sequence Card */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSolvedStep && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Siklus {currentQ.cycleLength} Blok!
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition sm:text-xs ${
                        showHint
                          ? "border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                          : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                      }`}
                    >
                      <Lightbulb className="size-3.5 text-amber-500" />
                      {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
                    </button>
                  </div>
                </div>

                {showHint && (
                  <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                    <Lightbulb className="size-4 shrink-0 text-amber-600" />
                    <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {currentQ.sequence.map((shape, idx) => {
                    const isMissing = shape === null;
                    const filledShape =
                      isMissing && isSolvedStep
                        ? winningItems[missingCounter++]
                        : shape;
                    const cycleIdx = Math.floor(idx / currentQ.cycleLength);
                    const isFirstCycleHint = showHint && idx < currentQ.cycleLength;
                    const cycleClass = isSolvedStep
                      ? CYCLE_RING_CLASSES[cycleIdx % CYCLE_RING_CLASSES.length]
                      : isFirstCycleHint
                        ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                        : isMissing
                          ? `border-amber-500 bg-amber-50 ${
                              prefersReducedMotion ? "" : "animate-target-pulse-glow"
                            }`
                          : "border-slate-200 bg-white";

                    return (
                      <div
                        key={idx}
                        className={`flex min-h-[54px] min-w-[54px] items-center justify-center rounded-2xl border-2 p-2 shadow-xs transition-all sm:min-h-[60px] sm:min-w-[60px] ${cycleClass}`}
                      >
                        {filledShape ? (
                          <div className={isMissing && isSolvedStep ? "animate-pop-in" : ""}>
                            <PolyominoBlock shape={filledShape} size="md" />
                          </div>
                        ) : (
                          <span className="text-xl font-black text-amber-700 sm:text-2xl">
                            ?
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {isBasic
                    ? "Bentuk blok apa yang cocok untuk kotak [ ? ]?"
                    : "Amati urutan bentuk blok dari kiri, lalu lengkapi bagian [?]!"}
                </p>
              </div>

              {/* 3 Choices */}
              <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
                {currentQ.options.map((opt) => {
                  const isCorrectChosen =
                    isSolvedStep && opt.label === currentQ.correctLabel;
                  const isWrongChosen = wrongLabel === opt.label;
                  const isSelected = selectedLabel === opt.label;

                  let cardClasses =
                    "border-slate-200 border-b-slate-300 bg-white hover:-translate-y-1 hover:border-indigo-400 hover:bg-indigo-50/40 active:scale-95";
                  if (isCorrectChosen) {
                    cardClasses =
                      "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200";
                  } else if (isWrongChosen) {
                    cardClasses =
                      "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200";
                  } else if (isSelected) {
                    cardClasses =
                      "border-indigo-400 border-b-indigo-600 bg-indigo-50";
                  }

                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={isSolvedStep}
                      onClick={() => handleSelectOption(opt.label)}
                      className={`group relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-[5px] p-3 shadow-sm transition-all duration-200 disabled:cursor-default ${cardClasses} ${
                        isWrongChosen && !prefersReducedMotion ? "animate-gentle-shake" : ""
                      }`}
                      style={{ touchAction: "manipulation" }}
                    >
                      {isCorrectChosen && !prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                        />
                      )}
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                            isCorrectChosen
                              ? "bg-emerald-500 text-white"
                              : isWrongChosen
                                ? "bg-rose-500 text-white"
                                : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                          }`}
                        >
                          {opt.label}
                        </span>
                        {isCorrectChosen && (
                          <CheckCircle2 className="size-4 text-emerald-600" />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
                        {opt.items.map((shape, i) => (
                          <PolyominoBlock key={i} shape={shape} size="sm" />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {isSolvedStep && (
                <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                  <p className="text-xs font-extrabold sm:text-sm">
                    Hebat! Jawabanmu tepat sekali! Polanya berulang dengan pas!
                  </p>
                  {isBasic ? (
                    <div className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                      <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                      {currentQ.didYouKnow}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                      {currentQ.toastCode}
                    </p>
                  )}
                </div>
              )}

              {wrongLabel && !isSolvedStep && (
                <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900 sm:text-sm">
                  <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  <p>Hampir benar! Coba cek lagi pelan-pelan ya.</p>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                {isSolvedStep ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                    style={{ touchAction: "manipulation" }}
                  >
                    {stepIdx + 1 < totalSteps ? (
                      <>
                        Lanjut Soal Berikutnya
                        <ChevronRight className="size-4" />
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4" />
                        Lanjut ke Tahap 2!
                      </>
                    )}
                  </button>
                ) : (
                  <p className="text-center text-xs font-semibold text-slate-500">
                    Ketuk pilihan (a, b, atau c) yang sesuai di atas ya!
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
