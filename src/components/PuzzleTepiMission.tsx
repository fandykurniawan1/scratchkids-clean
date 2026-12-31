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

type EdgeShape =
  | "biru"
  | "kuning"
  | "ungu"
  | "oranye"
  | "cincin_hijau"
  | "cincin_merah"
  | "bintang_kuning";

interface TileEdges {
  atas: EdgeShape;
  kanan: EdgeShape;
  bawah: EdgeShape;
  kiri: EdgeShape;
}

interface EdgeOption {
  label: "a" | "b" | "c";
  edges: TileEdges;
}

interface EdgePuzzleQuestion {
  id: string;
  title: string;
  gridSize: 2 | 3;
  missingPos: [number, number];
  answerEdges: TileEdges;
  options: EdgeOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  didYouKnow: string;
}

const QUESTIONS_PER_ROUND = 5;

const SHAPE_POOL: EdgeShape[] = [
  "biru",
  "kuning",
  "ungu",
  "oranye",
  "cincin_hijau",
  "cincin_merah",
  "bintang_kuning",
];

const SHAPE_LABELS: Record<EdgeShape, string> = {
  biru: "Biru",
  kuning: "Kuning",
  ungu: "Ungu",
  oranye: "Oranye",
  cincin_hijau: "Cincin Hijau",
  cincin_merah: "Cincin Merah",
  bintang_kuning: "Bintang Kuning",
};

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

function edgesEqual(a: TileEdges, b: TileEdges): boolean {
  return (
    a.atas === b.atas &&
    a.kanan === b.kanan &&
    a.bawah === b.bawah &&
    a.kiri === b.kiri
  );
}

function rotateEdges90(e: TileEdges): TileEdges {
  return {
    atas: e.kiri,
    kanan: e.atas,
    bawah: e.kanan,
    kiri: e.bawah,
  };
}

function buildConsistentGrid(
  size: 2 | 3,
  missingPos: [number, number],
  answerEdges: TileEdges,
  seed: number,
): TileEdges[][] {
  const pick = (n: number): EdgeShape => SHAPE_POOL[(n + seed) % SHAPE_POOL.length];
  const grid: TileEdges[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      atas: pick(r * 5 + c * 3 + 1),
      kanan: pick(r * 7 + c * 2 + 2),
      bawah: pick((r + 1) * 5 + c * 3 + 1),
      kiri: pick(r * 7 + (c + 1) * 2 + 4),
    })),
  );

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (c > 0) {
        grid[r][c].kiri = grid[r][c - 1].kanan;
      }
      if (r > 0) {
        grid[r][c].atas = grid[r - 1][c].bawah;
      }
    }
  }

  const [mr, mc] = missingPos;
  grid[mr][mc] = { ...answerEdges };
  if (mr > 0) grid[mr - 1][mc].bawah = answerEdges.atas;
  if (mr < size - 1) grid[mr + 1][mc].atas = answerEdges.bawah;
  if (mc > 0) grid[mr][mc - 1].kanan = answerEdges.kiri;
  if (mc < size - 1) grid[mr][mc + 1].kiri = answerEdges.kanan;

  return grid;
}

const WARMUP_K12: EdgePuzzleQuestion[] = [
  {
    id: "ep-12-1",
    title: "Sudut Kanan Atas",
    gridSize: 2,
    missingPos: [0, 1],
    answerEdges: {
      atas: "biru",
      kanan: "kuning",
      bawah: "cincin_hijau",
      kiri: "ungu",
    },
    options: [
      {
        label: "a",
        edges: { atas: "biru", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
      },
      {
        label: "b",
        edges: { atas: "oranye", kanan: "cincin_merah", bawah: "biru", kiri: "kuning" },
      },
      {
        label: "c",
        edges: { atas: "bintang_kuning", kanan: "ungu", bawah: "oranye", kiri: "biru" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
    didYouKnow:
      "Mencocokkan bentuk di sisi kiri dan bawah melatih ketelitian mata seperti komputer!",
  },
  {
    id: "ep-12-2",
    title: "Sudut Kiri Bawah",
    gridSize: 2,
    missingPos: [1, 0],
    answerEdges: {
      atas: "oranye",
      kanan: "bintang_kuning",
      bawah: "biru",
      kiri: "cincin_merah",
    },
    options: [
      {
        label: "a",
        edges: { atas: "ungu", kanan: "biru", bawah: "kuning", kiri: "oranye" },
      },
      {
        label: "b",
        edges: { atas: "oranye", kanan: "bintang_kuning", bawah: "biru", kiri: "cincin_merah" },
      },
      {
        label: "c",
        edges: { atas: "cincin_hijau", kanan: "oranye", bawah: "ungu", kiri: "kuning" },
      },
    ],
    correctLabel: "b",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "b" ✓',
    didYouKnow: "Setiap sisi potongan puzzle harus menyatu dengan kotak tetangganya!",
  },
  {
    id: "ep-12-3",
    title: "Sudut Kiri Atas",
    gridSize: 2,
    missingPos: [0, 0],
    answerEdges: {
      atas: "kuning",
      kanan: "cincin_hijau",
      bawah: "ungu",
      kiri: "biru",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_merah", kanan: "oranye", bawah: "biru", kiri: "kuning" },
      },
      {
        label: "b",
        edges: { atas: "bintang_kuning", kanan: "biru", bawah: "oranye", kiri: "ungu" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "cincin_hijau", bawah: "ungu", kiri: "biru" },
      },
    ],
    correctLabel: "c",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "c" ✓',
    didYouKnow: "Di Python, memeriksa dua sisi sekaligus memakai aturan DAN (and)!",
  },
  {
    id: "ep-12-4",
    title: "Sudut Kanan Bawah",
    gridSize: 2,
    missingPos: [1, 1],
    answerEdges: {
      atas: "cincin_merah",
      kanan: "oranye",
      bawah: "kuning",
      kiri: "bintang_kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_merah", kanan: "oranye", bawah: "kuning", kiri: "bintang_kuning" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "ungu", bawah: "cincin_hijau", kiri: "oranye" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "biru", bawah: "ungu", kiri: "cincin_merah" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
    didYouKnow: "Memeriksa sisi atas dan sisi kiri sekaligus membuat puzzle tersusun rapi!",
  },
];

function build50EdgePuzzleQuestions(grade: GradeLevel): EdgePuzzleQuestion[] {
  const baseSeed = grade === "1-2" ? 16101 : grade === "3-4" ? 16301 : 16501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const questions: EdgePuzzleQuestion[] = [];

  const pushUnique = (q: EdgePuzzleQuestion): boolean => {
    const sig = `${q.gridSize}|${q.missingPos[0]},${q.missingPos[1]}|${q.answerEdges.atas},${q.answerEdges.kanan},${q.answerEdges.bawah},${q.answerEdges.kiri}`;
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

  const pos2x2: [number, number][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  const corners3x3: [number, number][] = [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ];
  const inner3x3: [number, number][] = [
    [1, 1],
    [0, 1],
    [1, 0],
    [1, 2],
    [2, 1],
  ];

  let guard = 0;
  while (questions.length < 50 && guard < 4000) {
    guard++;
    const qNum = questions.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    const pool = shuffleDeterministic(SHAPE_POOL, baseSeed + guard * 17);
    const answerEdges: TileEdges = {
      atas: pool[0],
      kanan: pool[1],
      bawah: pool[2],
      kiri: pool[3],
    };

    let gridSize: 2 | 3 = 2;
    let missingPos: [number, number] = [0, 1];
    let title = "Sudut Puzzle";

    if (grade === "1-2") {
      if (isEasy || isMedium) {
        gridSize = 2;
        missingPos = pos2x2[seededInt(rng, 0, pos2x2.length - 1)];
        title = `Grid 2×2 • Kotak (${missingPos[0] + 1},${missingPos[1] + 1})`;
      } else {
        gridSize = 3;
        missingPos = corners3x3[seededInt(rng, 0, corners3x3.length - 1)];
        title = `Grid 3×3 • Sudut (${missingPos[0] + 1},${missingPos[1] + 1})`;
      }
    } else if (grade === "3-4") {
      gridSize = 3;
      if (isEasy) {
        missingPos = corners3x3[seededInt(rng, 0, corners3x3.length - 1)];
        title = `Sudut Grid 3×3 (${missingPos[0] + 1},${missingPos[1] + 1})`;
      } else {
        missingPos = inner3x3[seededInt(rng, 0, inner3x3.length - 1)];
        title =
          missingPos[0] === 1 && missingPos[1] === 1
            ? "Pusat Grid 3×3"
            : `Tepi Grid 3×3 (${missingPos[0] + 1},${missingPos[1] + 1})`;
      }
    } else {
      gridSize = 3;
      if (isEasy) {
        missingPos = corners3x3[seededInt(rng, 0, corners3x3.length - 1)];
        title = `Rotasi Sudut (${missingPos[0] + 1},${missingPos[1] + 1})`;
      } else {
        missingPos = inner3x3[seededInt(rng, 0, inner3x3.length - 1)];
        title =
          missingPos[0] === 1 && missingPos[1] === 1
            ? "Pusat Spasial 3×3"
            : `Tantangan Spasial (${missingPos[0] + 1},${missingPos[1] + 1})`;
      }
    }

    // Build 2 distinct distractors scaled by tier
    const distractors: TileEdges[] = [];
    const rot90 = rotateEdges90(answerEdges);
    const rot180 = rotateEdges90(rot90);
    const rot270 = rotateEdges90(rot180);

    const candidates: TileEdges[] =
      grade === "1-2" && isEasy
        ? [
            { atas: pool[4], kanan: pool[5], bawah: pool[6], kiri: pool[0] },
            { atas: pool[5], kanan: pool[6], bawah: pool[4], kiri: pool[1] },
          ]
        : grade === "1-2" && isMedium
          ? [
              { ...answerEdges, atas: pool[4], kanan: pool[5] },
              { ...answerEdges, bawah: pool[5], kiri: pool[6] },
            ]
          : grade === "5-6" || (!isEasy && grade === "3-4")
            ? [rot90, rot180, rot270, { ...answerEdges, kanan: pool[4] }]
            : [
                { ...answerEdges, atas: pool[4] },
                { ...answerEdges, kiri: pool[5] },
                rot90,
              ];

    for (const cand of candidates) {
      if (
        !edgesEqual(cand, answerEdges) &&
        !distractors.some((d) => edgesEqual(d, cand))
      ) {
        distractors.push(cand);
      }
      if (distractors.length === 2) break;
    }
    if (distractors.length < 2) continue;

    const rawOpts = shuffleDeterministic(
      [
        { edges: answerEdges, isCorrect: true },
        { edges: distractors[0], isCorrect: false },
        { edges: distractors[1], isCorrect: false },
      ],
      baseSeed + guard * 31,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: EdgeOption[] = rawOpts.map((o, idx) => ({
      label: labels[idx],
      edges: o.edges,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctLabel = labels[correctIdx >= 0 ? correctIdx : 0];

    pushUnique({
      id: `ep-${grade}-${qNum}`,
      title,
      gridSize,
      missingPos,
      answerEdges,
      options,
      correctLabel,
      toastCode: `cocok_tepi(atas, kanan, bawah, kiri) == "${correctLabel}" ✓`,
      didYouKnow:
        gridSize === 2
          ? "Setiap sisi potongan puzzle harus menyatu dengan kotak tetangganya!"
          : "Di grid 3×3, mengecek semua sisi tetangga sekaligus melatih syarat majemuk (and)!",
    });
  }

  return questions;
}

function HalfShapeMark({
  shape,
  side,
}: {
  shape: EdgeShape;
  side: "atas" | "kanan" | "bawah" | "kiri";
}) {
  const rotation =
    side === "atas" ? 0 : side === "kanan" ? 90 : side === "bawah" ? 180 : 270;

  return (
    <g transform={`rotate(${rotation} 50 50)`}>
      {shape === "biru" && <rect x="36" y="0" width="28" height="14" rx="2" fill="#1d4ed8" />}
      {shape === "kuning" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#eab308" />}
      {shape === "ungu" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#8b5cf6" />}
      {shape === "oranye" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#fb923c" />}
      {shape === "cincin_hijau" && (
        <path
          d="M 34 0 A 16 16 0 0 0 66 0 L 58 0 A 8 8 0 0 1 42 0 Z"
          fill="#16a34a"
        />
      )}
      {shape === "cincin_merah" && (
        <path
          d="M 34 0 A 16 16 0 0 0 66 0 L 58 0 A 8 8 0 0 1 42 0 Z"
          fill="#dc2626"
        />
      )}
      {shape === "bintang_kuning" && (
        <polygon
          points="36,0 42,10 50,18 58,10 64,0"
          fill="#facc15"
          stroke="#ca8a04"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

function PuzzleTileSvg({
  edges,
  sizeClass = "h-20 w-20 sm:h-24 sm:w-24",
  highlightEdges = false,
}: {
  edges: TileEdges;
  sizeClass?: string;
  highlightEdges?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} max-w-full h-auto rounded-xl border-2 ${
        highlightEdges
          ? "border-amber-400 bg-amber-50/40 ring-2 ring-amber-200"
          : "border-slate-700 bg-white"
      }`}
    >
      <HalfShapeMark shape={edges.atas} side="atas" />
      <HalfShapeMark shape={edges.kanan} side="kanan" />
      <HalfShapeMark shape={edges.bawah} side="bawah" />
      <HalfShapeMark shape={edges.kiri} side="kiri" />
    </svg>
  );
}

interface EdgeStage2Question {
  id: string;
  tag: string;
  prompt: string;
  tileEdges: TileEdges;
  choices: Array<{ id: string; label: string; edges?: TileEdges }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildEdgeStage2Questions(grade: GradeLevel): EdgeStage2Question[] {
  const isBasic = grade === "1-2";
  const refTile: TileEdges = {
    atas: "biru",
    kanan: "kuning",
    bawah: "cincin_hijau",
    kiri: "ungu",
  };
  return [
    {
      id: "ep-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Sisi ATAS potongan puzzle ini berwarna BIRU?"
        : "Cek Fakta: Sisi ATAS pada potongan puzzle acuan berbentuk balok BIRU.",
      tileEdges: refTile,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Sisi atasnya memang balok biru.",
      didYouKnow: "Di Python, memeriksa sisi atas ditulis tile.atas == 'biru'!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ep-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Sisi ATAS berwarna BIRU DAN sisi KIRI berwarna UNGU?"
        : "Cek Fakta Ganda: Sisi ATAS adalah BIRU DAN sisi KIRI adalah UNGU.",
      tileEdges: refTile,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Kedua sisinya benar.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua sisi sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ep-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana potongan yang sisi ATAS-nya BUKAN warna biru?"
        : "Pilih potongan puzzle yang sisi ATAS-nya BUKAN balok biru!",
      tileEdges: refTile,
      choices: [
        {
          id: "a",
          label: "Pilihan A",
          edges: { atas: "biru", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
        },
        {
          id: "b",
          label: "Pilihan B",
          edges: { atas: "biru", kanan: "oranye", bawah: "biru", kiri: "kuning" },
        },
        {
          id: "c",
          label: "Pilihan C",
          edges: { atas: "oranye", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
        },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Pilihan C sisi atasnya oranye, jadi BUKAN biru!",
      didYouKnow: "Kata BUKAN dalam koding ditulis != (tidak sama dengan)!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ep-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Sisi BAWAH potongan puzzle ini TIDAK berwarna merah?"
        : "Pernyataan: Sisi BAWAH pada potongan puzzle acuan TIDAK berwarna merah.",
      tileEdges: refTile,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Sisi bawahnya cincin hijau, jadi memang TIDAK berwarna merah.",
      didYouKnow: 'Pernyataan "TIDAK merah" ditulis tile.bawah != "cincin_merah" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ep-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana potongan yang sisi ATAS-nya BIRU, tapi sisi KANAN-nya BUKAN ungu?"
        : "Pilih potongan yang sisi ATAS == BIRU DAN sisi KANAN != UNGU!",
      tileEdges: refTile,
      choices: [
        {
          id: "a",
          label: "Pilihan A",
          edges: { atas: "biru", kanan: "ungu", bawah: "cincin_hijau", kiri: "kuning" },
        },
        {
          id: "b",
          label: "Pilihan B",
          edges: { atas: "biru", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
        },
        {
          id: "c",
          label: "Pilihan C",
          edges: { atas: "oranye", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
        },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Pilihan B atasnya biru dan kanannya kuning.",
      didYouKnow: "Kita baru saja memakai syarat gabungan == dan != untuk memilih puzzle!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Puzzle Tepi Kilat! 🧩 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface EdgeBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  targetEdges: TileEdges;
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    edges?: TileEdges;
    isCorrect: boolean;
  }>;
}

function buildEdgeBonusChallenges(): EdgeBonusChallenge[] {
  const challenges: EdgeBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk potongan puzzle yang SAMA PERSIS dengan target
  for (let i = 0; i < 5; i++) {
    const pool = shuffleDeterministic(SHAPE_POOL, 10100 + i * 17);
    const target: TileEdges = {
      atas: pool[0],
      kanan: pool[1],
      bawah: pool[2],
      kiri: pool[3],
    };
    const d1 = rotateEdges90(target);
    const d2: TileEdges = { atas: pool[4], kanan: pool[5], bawah: pool[6], kiri: pool[0] };
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-0`, label: "Pilihan 1", edges: target, isCorrect: true },
        { id: `r1-${i}-1`, label: "Pilihan 2", edges: d1, isCorrect: false },
        { id: `r1-${i}-2`, label: "Pilihan 3", edges: d2, isCorrect: false },
      ],
      10120 + i * 19,
    );
    challenges.push({
      id: `epg-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk potongan puzzle yang SAMA PERSIS dengan gambar di atas!",
      targetEdges: target,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const pool = shuffleDeterministic(SHAPE_POOL, 10200 + i * 21);
    const target: TileEdges = {
      atas: pool[0],
      kanan: pool[1],
      bawah: pool[2],
      kiri: pool[3],
    };
    const isFactTrue = i % 2 === 0;
    const claimedShape = isFactTrue ? target.atas : pool[4];
    challenges.push({
      id: `epg-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Sisi ATAS potongan puzzle ini adalah ${SHAPE_LABELS[claimedShape]}?`,
      targetEdges: target,
      options: [
        { id: "true", label: "BENAR", isCorrect: isFactTrue },
        { id: "false", label: "SALAH", isCorrect: !isFactTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu besar + tombol Petunjuk 💡
  for (let i = 0; i < 5; i++) {
    const pool = shuffleDeterministic(SHAPE_POOL, 10300 + i * 23);
    const target: TileEdges = {
      atas: pool[0],
      kanan: pool[1],
      bawah: pool[2],
      kiri: pool[3],
    };
    const matchingBottom: TileEdges = {
      atas: target.bawah,
      kanan: pool[4],
      bawah: pool[5],
      kiri: pool[6],
    };
    const opts = shuffleDeterministic(
      [
        { id: `r3-${i}-0`, label: "Kartu 1", edges: matchingBottom, isCorrect: true },
        {
          id: `r3-${i}-1`,
          label: "Kartu 2",
          edges: { atas: pool[4], kanan: pool[5], bawah: pool[6], kiri: pool[0] },
          isCorrect: false,
        },
        {
          id: `r3-${i}-2`,
          label: "Kartu 3",
          edges: { atas: pool[5], kanan: pool[6], bawah: pool[0], kiri: pool[1] },
          isCorrect: false,
        },
        {
          id: `r3-${i}-3`,
          label: "Kartu 4",
          edges: { atas: pool[6], kanan: pool[0], bawah: pool[1], kiri: pool[4] },
          isCorrect: false,
        },
      ],
      10320 + i * 29,
    );
    challenges.push({
      id: `epg-3-${i + 1}`,
      round: 3,
      prompt: "Pilih potongan yang sisi ATAS-nya cocok menyambung dengan sisi BAWAH gambar di atas!",
      targetEdges: target,
      hintText: `Lihat bentuk di sisi BAWAH gambar di atas (${SHAPE_LABELS[target.bawah]}), lalu cari kartu yang sisi ATAS-nya sama!`,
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

function PuzzleTepiBonusGame({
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
  const challenges = useMemo(() => buildEdgeBonusChallenges(), []);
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
      saveGameBestScore("puzzle-tepi", finalScore);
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
              key={`epg-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Puzzle Tepi Selesai! 🎮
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
            Amati potongan puzzle acuan di bawah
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

        <div className="flex justify-center">
          <PuzzleTileSvg
            edges={ch.targetEdges}
            sizeClass="h-24 w-24 sm:h-28 sm:w-28"
            highlightEdges={showHint}
          />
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
              {opt.edges && (
                <PuzzleTileSvg edges={opt.edges} sizeClass="h-16 w-16 sm:h-20 sm:w-20" />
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

interface PuzzleTepiMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PuzzleTepiMission: React.FC<PuzzleTepiMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50EdgePuzzleQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildEdgeStage2Questions(gradeLevel), [gradeLevel]);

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
      const raw = window.localStorage.getItem(`nalarkode:puzzle-tepi:solved:${gradeLevel}`);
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
    return scores["puzzle-tepi"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:puzzle-tepi:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const currentQ = activeQuestions[stepIdx];
  const grid = useMemo(() => {
    if (!currentQ) return [];
    return buildConsistentGrid(
      currentQ.gridSize,
      currentQ.missingPos,
      currentQ.answerEdges,
      stepIdx * 3 + 1,
    );
  }, [currentQ, stepIdx]);

  if (!currentQ) return null;

  const isLastS1 = stepIdx === totalSteps - 1;
  const currentRound = Math.floor(stepIdx / QUESTIONS_PER_ROUND) + 1;
  const roundStart = (currentRound - 1) * QUESTIONS_PER_ROUND + 1;
  const roundEnd = Math.min(currentRound * QUESTIONS_PER_ROUND, totalSteps);
  const [mr, mc] = currentQ.missingPos;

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
      const saved = saveGameBestScore("puzzle-tepi", nextScore);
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
      const saved = saveGameBestScore("puzzle-tepi", score);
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
            Tahap 1: 50 Soal Puzzle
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
          <PuzzleTepiBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["puzzle-tepi"] ?? 0);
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
                  Amati gambar potongan puzzle acuan di bawah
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

              <div className="flex justify-center">
                <PuzzleTileSvg
                  edges={q2.tileEdges}
                  sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                  highlightEdges={showHint}
                />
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
                    {ch.edges && (
                      <PuzzleTileSvg edges={ch.edges} sizeClass="h-16 w-16 sm:h-20 sm:w-20" />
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
                        const saved = saveGameBestScore("puzzle-tepi", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:puzzle-tepi:stage2:${gradeLevel}`,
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

            {/* Collapsible Compact Edge Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan 4 Sisi Kotak [ ? ]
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
                <div className="mt-1.5 flex max-h-[84px] flex-wrap items-center justify-center gap-1.5 overflow-y-auto text-[11px] font-bold text-slate-700 sm:mt-2 sm:max-h-none">
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    Atas: {SHAPE_LABELS[currentQ.answerEdges.atas]}
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    Kanan: {SHAPE_LABELS[currentQ.answerEdges.kanan]}
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    Bawah: {SHAPE_LABELS[currentQ.answerEdges.bawah]}
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    Kiri: {SHAPE_LABELS[currentQ.answerEdges.kiri]}
                  </span>
                </div>
              )}
            </div>

            <div key={currentQ.id} className="animate-slide-fade-in space-y-3.5">
              {/* Puzzle Grid Card */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSolvedStep && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Semua Sisi Cocok!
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

                <div className="flex justify-center">
                  <div
                    className="grid gap-1.5 rounded-2xl border-2 border-slate-700 bg-slate-200/80 p-2 shadow-inner"
                    style={{
                      gridTemplateColumns: `repeat(${currentQ.gridSize}, minmax(0, 1fr))`,
                    }}
                  >
                    {grid.map((row, rIdx) =>
                      row.map((tile, cIdx) => {
                        const isMissing = rIdx === mr && cIdx === mc;
                        const isNeighbor = Math.abs(rIdx - mr) + Math.abs(cIdx - mc) === 1;
                        const tileSize =
                          currentQ.gridSize === 2
                            ? "h-20 w-20 sm:h-24 sm:w-24"
                            : "h-16 w-16 sm:h-20 sm:w-20";

                        if (isMissing) {
                          return isSolvedStep ? (
                            <div key={`${rIdx}-${cIdx}`} className="animate-pop-in">
                              <PuzzleTileSvg
                                edges={currentQ.answerEdges}
                                sizeClass={tileSize}
                                highlightEdges
                              />
                            </div>
                          ) : (
                            <div
                              key={`${rIdx}-${cIdx}`}
                              className={`flex items-center justify-center rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 text-2xl font-black text-amber-700 ${tileSize} ${
                                prefersReducedMotion ? "" : "animate-target-pulse-glow"
                              }`}
                            >
                              ?
                            </div>
                          );
                        }

                        return (
                          <div key={`${rIdx}-${cIdx}`}>
                            <PuzzleTileSvg
                              edges={tile}
                              sizeClass={tileSize}
                              highlightEdges={showHint && isNeighbor}
                            />
                          </div>
                        );
                      }),
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {isBasic
                    ? "Potongan mana yang sisinya menyatu pas di kotak [ ? ]?"
                    : "Cocokkan keempat sisi potongan puzzle dengan tetangga kotak [?]!"}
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

                      <PuzzleTileSvg
                        edges={opt.edges}
                        sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                      />
                    </button>
                  );
                })}
              </div>

              {isSolvedStep && (
                <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                  <p className="text-xs font-extrabold sm:text-sm">
                    Hebat! Jawabanmu tepat sekali! Semua sisi menyatu pas!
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
