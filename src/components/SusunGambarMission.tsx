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

type SceneKind = "perahu" | "rumah" | "roket" | "pohon" | "balon";

const ALL_SCENES: SceneKind[] = ["perahu", "rumah", "roket", "pohon", "balon"];

const SCENE_TITLES: Record<SceneKind, string> = {
  perahu: "Perahu Layar",
  rumah: "Rumah Taman",
  roket: "Roket Angkasa",
  pohon: "Pohon Berbuah",
  balon: "Balon Udara",
};

const QUESTIONS_PER_ROUND = 5;

interface MatrixOption {
  label: "a" | "b" | "c";
  matrix: string[][];
}

interface SusunQuestion {
  id: string;
  title: string;
  scene: SceneKind;
  rows: number;
  cols: number;
  letterToPos: Record<string, [number, number]>;
  options: MatrixOption[];
  correctLabel: "a" | "b" | "c";
  didYouKnow: string;
  toastCode: string;
}

const WARMUP_K12: SusunQuestion[] = [
  {
    id: "sg-12-1",
    title: "Perahu Layar",
    scene: "perahu",
    rows: 2,
    cols: 2,
    letterToPos: { D: [0, 0], B: [0, 1], A: [1, 0], C: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["A", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["A", "C"],
        ],
      },
    ],
    correctLabel: "c",
    toastCode: 'susunan_huruf == [["D", "B"], ["A", "C"]] ✓',
    didYouKnow:
      "Menyusun potongan gambar ke kotak baris dan kolom seperti ini adalah konsep matriks 2D!",
  },
  {
    id: "sg-12-2",
    title: "Rumah Taman",
    scene: "rumah",
    rows: 2,
    cols: 2,
    letterToPos: { B: [0, 0], D: [0, 1], C: [1, 0], A: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["B", "D"],
          ["C", "A"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["C", "A"],
          ["B", "D"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["A", "C"],
        ],
      },
    ],
    correctLabel: "a",
    toastCode: 'susunan_huruf == [["B", "D"], ["C", "A"]] ✓',
    didYouKnow: "Atap merah berada di baris atas dan rumput hijau di baris bawah!",
  },
  {
    id: "sg-12-3",
    title: "Roket Angkasa",
    scene: "roket",
    rows: 2,
    cols: 2,
    letterToPos: { C: [0, 0], A: [0, 1], D: [1, 0], B: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["D", "B"],
          ["C", "A"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["C", "A"],
          ["D", "B"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
    ],
    correctLabel: "b",
    toastCode: 'susunan_huruf == [["C", "A"], ["D", "B"]] ✓',
    didYouKnow: "Setiap potongan punya posisi baris dan kolom sendiri di komputer!",
  },
  {
    id: "sg-12-4",
    title: "Pohon Berbuah",
    scene: "pohon",
    rows: 2,
    cols: 2,
    letterToPos: { A: [0, 0], C: [0, 1], B: [1, 0], D: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["A", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["C", "A"],
          ["D", "B"],
        ],
      },
    ],
    correctLabel: "a",
    toastCode: 'susunan_huruf == [["A", "C"], ["B", "D"]] ✓',
    didYouKnow: "Daun dan apel di atas, batang pohon di bawah membentuk gambar utuh!",
  },
];

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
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

function matrixToSig(m: string[][]): string {
  return m.map((r) => r.join(",")).join("/");
}

function cloneMatrix(m: string[][]): string[][] {
  return m.map((r) => [...r]);
}

function build50SusunQuestions(grade: GradeLevel): SusunQuestion[] {
  const baseSeed = grade === "1-2" ? 17101 : grade === "3-4" ? 17301 : 17501;
  const seen = new Set<string>();
  const questions: SusunQuestion[] = [];

  const pushUnique = (q: SusunQuestion): boolean => {
    const correctMatrix = q.options.find((o) => o.label === q.correctLabel)?.matrix ?? [];
    const sig = `${q.scene}|${q.rows}x${q.cols}|${matrixToSig(correctMatrix)}`;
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

    const scene = ALL_SCENES[(qNum + guard) % ALL_SCENES.length];
    let rows = 2;
    let cols = 2;

    if (grade === "1-2") {
      if (isEasy || isMedium) {
        rows = 2;
        cols = 2;
      } else {
        rows = 2;
        cols = 3;
      }
    } else if (grade === "3-4") {
      if (isEasy) {
        rows = 2;
        cols = 2;
      } else if (isMedium) {
        rows = 2;
        cols = 3;
      } else {
        rows = 3;
        cols = 3;
      }
    } else {
      if (isEasy) {
        rows = 2;
        cols = 3;
      } else {
        rows = 3;
        cols = 3;
      }
    }

    const totalCells = rows * cols;
    const letters = "ABCDEFGHI".slice(0, totalCells).split("");
    const shuffledLetters = shuffleDeterministic(letters, baseSeed + guard * 17);

    const correctMatrix: string[][] = [];
    const letterToPos: Record<string, [number, number]> = {};
    for (let r = 0; r < rows; r++) {
      const rowArr: string[] = [];
      for (let c = 0; c < cols; c++) {
        const l = shuffledLetters[r * cols + c];
        rowArr.push(l);
        letterToPos[l] = [r, c];
      }
      correctMatrix.push(rowArr);
    }

    // Build 2 distinct distractor matrices
    const distractors: string[][][] = [];
    const d1 = cloneMatrix(correctMatrix);
    [d1[0], d1[rows - 1]] = [d1[rows - 1], d1[0]]; // swap top and bottom rows

    const d2 = cloneMatrix(correctMatrix);
    [d2[0][0], d2[0][cols - 1]] = [d2[0][cols - 1], d2[0][0]]; // swap top-left and top-right

    const d3 = cloneMatrix(correctMatrix);
    [d3[rows - 1][0], d3[rows - 1][cols - 1]] = [d3[rows - 1][cols - 1], d3[rows - 1][0]]; // swap bottom row

    const d4 = cloneMatrix(correctMatrix);
    [d4[0][0], d4[1][0]] = [d4[1][0], d4[0][0]]; // swap col 0

    for (const cand of [d1, d2, d3, d4]) {
      const sig = matrixToSig(cand);
      if (
        sig !== matrixToSig(correctMatrix) &&
        !distractors.some((existing) => matrixToSig(existing) === sig)
      ) {
        distractors.push(cand);
      }
      if (distractors.length === 2) break;
    }
    if (distractors.length < 2) continue;

    const rawOpts = shuffleDeterministic(
      [
        { matrix: correctMatrix, isCorrect: true },
        { matrix: distractors[0], isCorrect: false },
        { matrix: distractors[1], isCorrect: false },
      ],
      baseSeed + guard * 31,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: MatrixOption[] = rawOpts.map((o, idx) => ({
      label: labels[idx],
      matrix: o.matrix,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctLabel = labels[correctIdx >= 0 ? correctIdx : 0];

    pushUnique({
      id: `sg-${grade}-${qNum}`,
      title: `${SCENE_TITLES[scene]} (${rows}×${cols})`,
      scene,
      rows,
      cols,
      letterToPos,
      options,
      correctLabel,
      toastCode: `susunan_huruf == ${JSON.stringify(correctMatrix)} ✓`,
      didYouKnow:
        rows === 2 && cols === 2
          ? "Menyusun potongan gambar ke kotak baris dan kolom seperti ini adalah konsep matriks 2D!"
          : `Grid ${rows}×${cols} memiliki ${rows} baris dan ${cols} kolom potongan gambar!`,
    });
  }

  return questions;
}

function SceneSvgContent({ scene }: { scene: SceneKind }) {
  if (scene === "perahu") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#bae6fd" />
        <circle cx="96" cy="24" r="12" fill="#fde047" stroke="#f59e0b" strokeWidth="2" />
        <path d="M14 28 Q20 18 30 22 Q38 14 48 22 Q54 24 52 30 H14 Z" fill="#ffffff" />
        <polygon points="60,20 60,72 28,72" fill="#fb7185" stroke="#be123c" strokeWidth="2" />
        <polygon points="64,28 64,72 90,72" fill="#fef08a" stroke="#ca8a04" strokeWidth="2" />
        <rect x="59" y="18" width="4" height="58" fill="#78350f" />
        <polygon points="24,74 96,74 82,92 38,92" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        <path d="M0 90 Q15 84 30 90 T60 90 T90 90 T120 90 L120 120 L0 120 Z" fill="#0284c7" />
        <path d="M0 102 Q20 96 40 102 T80 102 T120 102" fill="none" stroke="#7dd3fc" strokeWidth="3" />
      </>
    );
  }

  if (scene === "rumah") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#dbeafe" />
        <circle cx="24" cy="24" r="11" fill="#fde047" />
        <rect x="0" y="88" width="120" height="32" fill="#4ade80" />
        <rect x="76" y="24" width="12" height="24" fill="#9a3412" />
        <polygon points="20,56 60,22 100,56" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <rect x="28" y="56" width="64" height="40" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        <rect x="52" y="68" width="16" height="28" rx="2" fill="#92400e" />
        <rect x="35" y="64" width="12" height="12" rx="2" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
        <rect x="73" y="64" width="12" height="12" rx="2" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
      </>
    );
  }

  if (scene === "roket") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#1e1b4b" />
        <circle cx="20" cy="22" r="2.5" fill="#fef08a" />
        <circle cx="96" cy="26" r="9" fill="#38bdf8" />
        <ellipse cx="96" cy="26" rx="14" ry="3.5" fill="none" stroke="#fde047" strokeWidth="2" />
        <circle cx="24" cy="84" r="2" fill="#ffffff" />
        <polygon points="44,68 28,90 46,84" fill="#f97316" />
        <polygon points="76,68 92,90 74,84" fill="#f97316" />
        <path d="M60 14 C74 30 76 58 74 84 L46 84 C44 58 46 30 60 14 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M60 14 C68 24 72 34 73 40 L47 40 C48 34 52 24 60 14 Z" fill="#ef4444" />
        <circle cx="60" cy="56" r="9" fill="#38bdf8" stroke="#0284c7" strokeWidth="2.5" />
        <polygon points="50,84 60,112 70,84" fill="#facc15" />
        <polygon points="54,84 60,102 66,84" fill="#ef4444" />
      </>
    );
  }

  if (scene === "pohon") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#e0f2fe" />
        <circle cx="96" cy="22" r="11" fill="#fde047" />
        <rect x="0" y="92" width="120" height="28" fill="#86efac" />
        <rect x="52" y="62" width="16" height="38" fill="#92400e" />
        <circle cx="60" cy="44" r="28" fill="#22c55e" />
        <circle cx="38" cy="54" r="18" fill="#16a34a" />
        <circle cx="82" cy="54" r="18" fill="#16a34a" />
        <circle cx="48" cy="42" r="5" fill="#ef4444" />
        <circle cx="68" cy="36" r="5" fill="#ef4444" />
        <circle cx="72" cy="56" r="5" fill="#ef4444" />
        <circle cx="42" cy="58" r="5" fill="#ef4444" />
      </>
    );
  }

  return (
    <>
      <rect x="0" y="0" width="120" height="120" fill="#bae6fd" />
      <path d="M10 34 Q18 24 28 28 Q36 20 44 28 H10 Z" fill="#ffffff" />
      <path d="M80 28 Q88 18 98 22 Q106 16 114 24 H80 Z" fill="#ffffff" />
      <line x1="48" y1="74" x2="52" y2="90" stroke="#78350f" strokeWidth="2" />
      <line x1="72" y1="74" x2="68" y2="90" stroke="#78350f" strokeWidth="2" />
      <rect x="49" y="90" width="22" height="16" rx="3" fill="#b45309" stroke="#78350f" strokeWidth="2" />
      <circle cx="60" cy="44" r="28" fill="#f43f5e" />
      <ellipse cx="60" cy="44" rx="16" ry="28" fill="#fbbf24" />
      <ellipse cx="60" cy="44" rx="7" ry="28" fill="#38bdf8" />
    </>
  );
}

function SlicedPieceSvg({
  scene,
  row,
  col,
  rows,
  cols,
}: {
  scene: SceneKind;
  row: number;
  col: number;
  rows: number;
  cols: number;
}) {
  const w = 120 / cols;
  const h = 120 / rows;
  const x = col * w;
  const y = row * h;
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} className="block h-full w-full max-w-full">
      <SceneSvgContent scene={scene} />
    </svg>
  );
}

const PIECE_BORDER_COLORS = [
  "border-rose-400",
  "border-sky-400",
  "border-emerald-400",
  "border-amber-400",
  "border-violet-400",
  "border-orange-400",
];

interface SusunStage2Question {
  id: string;
  tag: string;
  prompt: string;
  scene: SceneKind;
  letterToPos: Record<string, [number, number]>;
  choices: Array<{ id: string; label: string; matrix?: string[][] }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildSusunStage2Questions(grade: GradeLevel): SusunStage2Question[] {
  const isBasic = grade === "1-2";
  const perahuMap: Record<string, [number, number]> = {
    D: [0, 0],
    B: [0, 1],
    A: [1, 0],
    C: [1, 1],
  };
  return [
    {
      id: "sg-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Potongan D (awan) ada di baris ATAS?"
        : "Cek Fakta: Pada gambar Perahu Layar, potongan D berada di baris paling atas.",
      scene: "perahu",
      letterToPos: perahuMap,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Potongan D memang ada di baris atas.",
      didYouKnow: "Di Python, baris atas adalah indeks 0 (grid[0])!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sg-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Potongan D di kiri atas DAN potongan B di kanan atas?"
        : "Cek Fakta Ganda: Potongan D di kiri atas DAN potongan B di kanan atas.",
      scene: "perahu",
      letterToPos: perahuMap,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Kedua potongan ada di baris atas.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua posisi sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sg-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana susunan yang BUKAN gambar Perahu Layar yang benar?"
        : "Pilih susunan matriks yang BUKAN susunan Perahu Layar yang benar!",
      scene: "perahu",
      letterToPos: perahuMap,
      choices: [
        {
          id: "a",
          label: "Susunan A",
          matrix: [
            ["D", "B"],
            ["A", "C"],
          ],
        },
        {
          id: "b",
          label: "Susunan B",
          matrix: [
            ["A", "C"],
            ["D", "B"],
          ],
        },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Susunan B terbalik (ombak di atas), jadi BUKAN susunan yang benar.",
      didYouKnow: "Kata BUKAN dalam koding ditulis != (tidak sama dengan)!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sg-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Ombak biru (potongan A dan C) TIDAK berada di baris atas?"
        : "Pernyataan: Potongan ombak biru (A dan C) TIDAK berada di baris atas.",
      scene: "perahu",
      letterToPos: perahuMap,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Ombak biru ada di baris bawah, jadi memang TIDAK di baris atas.",
      didYouKnow: 'Pernyataan "TIDAK di baris 0" ditulis row != 0 (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sg-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana susunan yang baris atasnya [D, B] DAN baris bawahnya [A, C]?"
        : "Pilih matriks yang baris[0] == [D, B] DAN baris[1] == [A, C]!",
      scene: "perahu",
      letterToPos: perahuMap,
      choices: [
        {
          id: "a",
          label: "Pilihan A",
          matrix: [
            ["B", "D"],
            ["A", "C"],
          ],
        },
        {
          id: "b",
          label: "Pilihan B",
          matrix: [
            ["D", "B"],
            ["A", "C"],
          ],
        },
        {
          id: "c",
          label: "Pilihan C",
          matrix: [
            ["D", "B"],
            ["C", "A"],
          ],
        },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Pilihan B menyusun Perahu Layar dengan utuh.",
      didYouKnow: "Kita baru saja mencocokkan baris atas dan baris bawah seperti array 2D!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Susun Gambar Kilat! 🖼️ (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface SusunBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  scene: SceneKind;
  targetPos?: [number, number];
  letterToPos?: Record<string, [number, number]>;
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    piecePos?: [number, number];
    matrix?: string[][];
    isCorrect: boolean;
  }>;
}

function buildSusunBonusChallenges(): SusunBonusChallenge[] {
  const challenges: SusunBonusChallenge[] = [];
  const positions2x2: [number, number][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk potongan gambar yang cocok untuk kotak [ ? ]
  for (let i = 0; i < 5; i++) {
    const scene = ALL_SCENES[i % ALL_SCENES.length];
    const targetPos = positions2x2[i % 4];
    const otherPositions = positions2x2.filter(
      ([r, c]) => !(r === targetPos[0] && c === targetPos[1]),
    );
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-0`, label: "Potongan 1", piecePos: targetPos, isCorrect: true },
        { id: `r1-${i}-1`, label: "Potongan 2", piecePos: otherPositions[0], isCorrect: false },
        { id: `r1-${i}-2`, label: "Potongan 3", piecePos: otherPositions[1], isCorrect: false },
      ],
      11100 + i * 19,
    );
    challenges.push({
      id: `sgb-1-${i + 1}`,
      round: 1,
      prompt: `Ketuk potongan gambar yang cocok untuk kotak (${targetPos[0] === 0 ? "Atas" : "Bawah"}, ${targetPos[1] === 0 ? "Kiri" : "Kanan"})!`,
      scene,
      targetPos,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const scene = ALL_SCENES[(i + 1) % ALL_SCENES.length];
    const letterToPos: Record<string, [number, number]> = {
      A: [0, 0],
      B: [0, 1],
      C: [1, 0],
      D: [1, 1],
    };
    const isFactTrue = i % 2 === 0;
    const targetLetter = i % 2 === 0 ? "A" : "B";
    const claimedRow = isFactTrue ? "ATAS" : "BAWAH";
    challenges.push({
      id: `sgb-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Potongan ${targetLetter} pada ${SCENE_TITLES[scene]} ada di baris ${claimedRow}?`,
      scene,
      letterToPos,
      options: [
        { id: "true", label: "BENAR", isCorrect: isFactTrue },
        { id: "false", label: "SALAH", isCorrect: !isFactTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu matriks + Petunjuk 💡
  for (let i = 0; i < 5; i++) {
    const scene = ALL_SCENES[(i + 2) % ALL_SCENES.length];
    const shuffled = shuffleDeterministic(["A", "B", "C", "D"], 11300 + i * 23);
    const letterToPos: Record<string, [number, number]> = {
      [shuffled[0]]: [0, 0],
      [shuffled[1]]: [0, 1],
      [shuffled[2]]: [1, 0],
      [shuffled[3]]: [1, 1],
    };
    const correctMatrix = [
      [shuffled[0], shuffled[1]],
      [shuffled[2], shuffled[3]],
    ];
    const opts = shuffleDeterministic(
      [
        { id: `r3-${i}-0`, label: "Susunan 1", matrix: correctMatrix, isCorrect: true },
        {
          id: `r3-${i}-1`,
          label: "Susunan 2",
          matrix: [
            [shuffled[2], shuffled[3]],
            [shuffled[0], shuffled[1]],
          ],
          isCorrect: false,
        },
        {
          id: `r3-${i}-2`,
          label: "Susunan 3",
          matrix: [
            [shuffled[1], shuffled[0]],
            [shuffled[2], shuffled[3]],
          ],
          isCorrect: false,
        },
        {
          id: `r3-${i}-3`,
          label: "Susunan 4",
          matrix: [
            [shuffled[0], shuffled[1]],
            [shuffled[3], shuffled[2]],
          ],
          isCorrect: false,
        },
      ],
      11350 + i * 29,
    );
    challenges.push({
      id: `sgb-3-${i + 1}`,
      round: 3,
      prompt: `Pilih susunan huruf yang benar untuk gambar ${SCENE_TITLES[scene]}!`,
      scene,
      letterToPos,
      hintText: `Baris atas berisi [${shuffled[0]}, ${shuffled[1]}] dan baris bawah berisi [${shuffled[2]}, ${shuffled[3]}].`,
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

function SusunGambarBonusGame({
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
  const challenges = useMemo(() => buildSusunBonusChallenges(), []);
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
      saveGameBestScore("susun-gambar", finalScore);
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
              key={`sgb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Susun Gambar Selesai! 🎮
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
            Amati gambar acuan di bawah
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

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <div className="relative h-24 w-24 overflow-hidden rounded-2xl border-2 border-slate-700 shadow-sm sm:h-28 sm:w-28">
            <svg viewBox="0 0 120 120" className="h-full w-full max-w-full">
              <SceneSvgContent scene={ch.scene} />
              {ch.targetPos && (
                <rect
                  x={ch.targetPos[1] * 60}
                  y={ch.targetPos[0] * 60}
                  width="60"
                  height="60"
                  fill="rgba(245, 158, 11, 0.32)"
                  stroke="#d97706"
                  strokeWidth="3"
                  strokeDasharray="4 2"
                />
              )}
            </svg>
          </div>

          {ch.letterToPos && (
            <div className="flex flex-wrap justify-center gap-2">
              {Object.keys(ch.letterToPos)
                .sort()
                .map((letter) => {
                  const [tr, tc] = ch.letterToPos![letter];
                  return (
                    <div
                      key={`sgb-piece-${letter}`}
                      className={`flex flex-col items-center rounded-xl border-2 bg-white p-1.5 shadow-xs ${
                        showHint && tr === 0
                          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                          : "border-slate-300"
                      }`}
                    >
                      <div className="h-11 w-11 overflow-hidden rounded-lg border border-slate-200">
                        <SlicedPieceSvg scene={ch.scene} row={tr} col={tc} rows={2} cols={2} />
                      </div>
                      <span className="mt-0.5 text-xs font-black text-slate-800">{letter}</span>
                    </div>
                  );
                })}
            </div>
          )}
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
              {opt.piecePos && (
                <div className="h-14 w-14 overflow-hidden rounded-xl border border-slate-300">
                  <SlicedPieceSvg
                    scene={ch.scene}
                    row={opt.piecePos[0]}
                    col={opt.piecePos[1]}
                    rows={2}
                    cols={2}
                  />
                </div>
              )}
              {opt.matrix && (
                <div className="grid grid-cols-2 gap-1">
                  {opt.matrix.flatMap((row, rIdx) =>
                    row.map((letter, cIdx) => (
                      <span
                        key={`${rIdx}-${cIdx}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-xs font-black text-slate-800"
                      >
                        {letter}
                      </span>
                    )),
                  )}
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

interface SusunGambarMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const SusunGambarMission: React.FC<SusunGambarMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50SusunQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildSusunStage2Questions(gradeLevel), [gradeLevel]);

  const activeQuestions = useMemo(
    () =>
      stage1Questions.map((item, qIdx) => {
        const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 97);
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
      const raw = window.localStorage.getItem(`nalarkode:susun-gambar:solved:${gradeLevel}`);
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
    return scores["susun-gambar"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:susun-gambar:solved:${gradeLevel}`,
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
  const winningMatrix =
    currentQ.options.find((o) => o.label === currentQ.correctLabel)?.matrix ?? [];
  const sortedLetters = Object.keys(currentQ.letterToPos).sort();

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
      const saved = saveGameBestScore("susun-gambar", nextScore);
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
      const saved = saveGameBestScore("susun-gambar", score);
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
            Tahap 1: 50 Soal Gambar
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
          <SusunGambarBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["susun-gambar"] ?? 0);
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
                  Amati gambar utuh dan potongan hurufnya di bawah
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

              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <svg
                  viewBox="0 0 120 120"
                  className="h-24 w-24 max-w-full overflow-hidden rounded-2xl border-2 border-slate-700 shadow-sm sm:h-28 sm:w-28"
                >
                  <SceneSvgContent scene={q2.scene} />
                </svg>
                <div className="flex flex-wrap justify-center gap-2">
                  {Object.keys(q2.letterToPos)
                    .sort()
                    .map((letter) => {
                      const [tr, tc] = q2.letterToPos[letter];
                      const isTopRow = tr === 0;
                      return (
                        <div
                          key={`s2-piece-${letter}`}
                          className={`flex flex-col items-center rounded-xl border-2 bg-white p-1.5 shadow-xs ${
                            showHint && isTopRow
                              ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                              : "border-slate-300"
                          }`}
                        >
                          <div className="h-11 w-11 overflow-hidden rounded-lg border border-slate-200">
                            <SlicedPieceSvg
                              scene={q2.scene}
                              row={tr}
                              col={tc}
                              rows={2}
                              cols={2}
                            />
                          </div>
                          <span className="mt-1 text-xs font-black text-slate-800">{letter}</span>
                        </div>
                      );
                    })}
                </div>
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
                    {ch.matrix && (
                      <div className="grid grid-cols-2 gap-1">
                        {ch.matrix.flatMap((row, rIdx) =>
                          row.map((letter, cIdx) => (
                            <span
                              key={`${rIdx}-${cIdx}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-xs font-black text-slate-800"
                            >
                              {letter}
                            </span>
                          )),
                        )}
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
                        const saved = saveGameBestScore("susun-gambar", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:susun-gambar:stage2:${gradeLevel}`,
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
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-amber-400 to-emerald-500 transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Collapsible Compact Grid Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan Ukuran Grid: {currentQ.rows} Baris × {currentQ.cols} Kolom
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
                <p className="mt-1 text-center text-[11px] font-semibold text-slate-600">
                  Cocokkan potongan berlabel huruf dengan posisi kotak pada Gambar Target di bawah!
                </p>
              )}
            </div>

            <div key={currentQ.id} className="animate-slide-fade-in space-y-3.5">
              {/* Target Full Picture + Sliced Labeled Pieces */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSolvedStep && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Tersusun Utuh!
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

                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      {isSolvedStep ? "Hasil Gabungan" : "Gambar Target"}
                    </span>
                    {isSolvedStep ? (
                      <div
                        className={`grid overflow-hidden rounded-2xl border-2 border-emerald-500 shadow-md ${
                          currentQ.cols === 2 ? "grid-cols-2" : "grid-cols-3"
                        } h-28 w-28 sm:h-32 sm:w-32`}
                      >
                        {winningMatrix.flatMap((row, rIdx) =>
                          row.map((letter, cIdx) => {
                            const [tr, tc] = currentQ.letterToPos[letter] ?? [0, 0];
                            return (
                              <div key={`${rIdx}-${cIdx}`} className="animate-pop-in overflow-hidden">
                                <SlicedPieceSvg
                                  scene={currentQ.scene}
                                  row={tr}
                                  col={tc}
                                  rows={currentQ.rows}
                                  cols={currentQ.cols}
                                />
                              </div>
                            );
                          }),
                        )}
                      </div>
                    ) : (
                      <svg
                        viewBox="0 0 120 120"
                        className={`h-28 w-28 max-w-full overflow-hidden rounded-2xl border-2 border-slate-700 shadow-sm sm:h-32 sm:w-32 ${
                          prefersReducedMotion ? "" : "animate-target-pulse-glow"
                        }`}
                      >
                        <SceneSvgContent scene={currentQ.scene} />
                      </svg>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <span className="block text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500 sm:text-left">
                      Potongan Berlabel Huruf ({currentQ.rows}×{currentQ.cols})
                    </span>
                    <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                      {sortedLetters.map((letter, idx) => {
                        const [tr, tc] = currentQ.letterToPos[letter];
                        const isTopRow = tr === 0;
                        const borderClass =
                          showHint && isTopRow
                            ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                            : isBasic
                              ? PIECE_BORDER_COLORS[idx % PIECE_BORDER_COLORS.length]
                              : "border-slate-300";
                        return (
                          <div
                            key={letter}
                            className={`flex flex-col items-center rounded-xl border-2 bg-white p-1.5 shadow-xs transition-all ${borderClass}`}
                          >
                            <div className="h-12 w-12 overflow-hidden rounded-lg border border-slate-200 sm:h-14 sm:w-14">
                              <SlicedPieceSvg
                                scene={currentQ.scene}
                                row={tr}
                                col={tc}
                                rows={currentQ.rows}
                                cols={currentQ.cols}
                              />
                            </div>
                            <span className="mt-1 text-xs font-black text-slate-800">
                              {letter}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {isBasic
                    ? "Susunan huruf mana yang cocok dengan gambar di atas?"
                    : "Susun potongan berlabel huruf agar kembali menjadi gambar utuh!"}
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

                      <div
                        className={`grid gap-1 ${
                          currentQ.cols === 2 ? "grid-cols-2" : "grid-cols-3"
                        }`}
                      >
                        {opt.matrix.flatMap((row, rIdx) =>
                          row.map((letter, cIdx) => (
                            <span
                              key={`${rIdx}-${cIdx}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-xs font-black text-slate-800"
                            >
                              {letter}
                            </span>
                          )),
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {isSolvedStep && (
                <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                  <p className="text-xs font-extrabold sm:text-sm">
                    Hebat! Jawabanmu tepat sekali! Gambarnya tersusun utuh!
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
