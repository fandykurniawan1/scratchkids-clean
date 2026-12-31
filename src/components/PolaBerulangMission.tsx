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

interface PatternToken {
  symbol: string;
  label?: string;
}

interface RepeatOption {
  label: "a" | "b" | "c";
  items: PatternToken[];
}

interface RepeatQuestion {
  id: string;
  title: string;
  cycleLength: number;
  sequence: (PatternToken | null)[];
  options: RepeatOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  didYouKnow: string;
}

const QUESTIONS_PER_ROUND = 5;

const PATTERN_THEMES: Array<{
  title: string;
  tokens: PatternToken[];
  distractor: PatternToken;
}> = [
  {
    title: "Buah Segar",
    tokens: [
      { symbol: "🍎", label: "Apel" },
      { symbol: "🍌", label: "Pisang" },
      { symbol: "🍇", label: "Anggur" },
      { symbol: "🍉", label: "Semangka" },
      { symbol: "🍓", label: "Stroberi" },
    ],
    distractor: { symbol: "🍊", label: "Jeruk" },
  },
  {
    title: "Teman Lucu",
    tokens: [
      { symbol: "🐱", label: "Kucing" },
      { symbol: "🐰", label: "Kelinci" },
      { symbol: "🐸", label: "Katak" },
      { symbol: "🐼", label: "Panda" },
      { symbol: "🐨", label: "Koala" },
    ],
    distractor: { symbol: "🐶", label: "Anjing" },
  },
  {
    title: "Langit Cerah",
    tokens: [
      { symbol: "⭐", label: "Bintang" },
      { symbol: "🌙", label: "Bulan" },
      { symbol: "☀️", label: "Matahari" },
      { symbol: "☁️", label: "Awan" },
      { symbol: "🌈", label: "Pelangi" },
    ],
    distractor: { symbol: "⚡", label: "Petir" },
  },
  {
    title: "Taman Bunga",
    tokens: [
      { symbol: "🌸", label: "Sakura" },
      { symbol: "🌻", label: "Bunga" },
      { symbol: "🌷", label: "Tulip" },
      { symbol: "🍀", label: "Daun" },
      { symbol: "🦋", label: "Kupu" },
    ],
    distractor: { symbol: "🌵", label: "Kaktus" },
  },
  {
    title: "Mainan Seru",
    tokens: [
      { symbol: "⚽", label: "Bola" },
      { symbol: "🎈", label: "Balon" },
      { symbol: "🚗", label: "Mobil" },
      { symbol: "🚀", label: "Roket" },
      { symbol: "🪁", label: "Layangan" },
    ],
    distractor: { symbol: "🥁", label: "Drum" },
  },
  {
    title: "Kue Manis",
    tokens: [
      { symbol: "🍩", label: "Donat" },
      { symbol: "🧁", label: "Kue" },
      { symbol: "🍪", label: "Biskuit" },
      { symbol: "🍦", label: "Es Krim" },
      { symbol: "🍭", label: "Permen" },
    ],
    distractor: { symbol: "🥐", label: "Roti" },
  },
  {
    title: "Dunia Laut",
    tokens: [
      { symbol: "🐟", label: "Ikan" },
      { symbol: "🦀", label: "Kepiting" },
      { symbol: "🐙", label: "Gurita" },
      { symbol: "🐳", label: "Paus" },
      { symbol: "🐚", label: "Kerang" },
    ],
    distractor: { symbol: "🦈", label: "Hiu" },
  },
  {
    title: "Alat Musik",
    tokens: [
      { symbol: "🎹", label: "Piano" },
      { symbol: "🎸", label: "Gitar" },
      { symbol: "🎺", label: "Terompet" },
      { symbol: "🥁", label: "Drum" },
      { symbol: "🎻", label: "Biola" },
    ],
    distractor: { symbol: "🔔", label: "Lonceng" },
  },
];

const WARMUP_K12: RepeatQuestion[] = [
  {
    id: "rp-12-2",
    title: "Buah Segar",
    cycleLength: 2,
    sequence: [
      { symbol: "🍎", label: "Apel" },
      { symbol: "🍌", label: "Pisang" },
      { symbol: "🍎", label: "Apel" },
      { symbol: "🍌", label: "Pisang" },
      null,
      { symbol: "🍌", label: "Pisang" },
    ],
    options: [
      { label: "a", items: [{ symbol: "🍌", label: "Pisang" }] },
      { label: "b", items: [{ symbol: "🍎", label: "Apel" }] },
      { label: "c", items: [{ symbol: "🍊", label: "Jeruk" }] },
    ],
    correctLabel: "b",
    toastCode: 'pola[i % 2] == "Apel" ✓',
    didYouKnow:
      "Pola berulang seperti Apel → Pisang → Apel → Pisang di komputer memakai perulangan!",
  },
  {
    id: "rp-12-4",
    title: "Teman Lucu",
    cycleLength: 2,
    sequence: [
      { symbol: "🐱", label: "Kucing" },
      { symbol: "🐰", label: "Kelinci" },
      { symbol: "🐱", label: "Kucing" },
      null,
      { symbol: "🐱", label: "Kucing" },
      { symbol: "🐰", label: "Kelinci" },
    ],
    options: [
      { label: "a", items: [{ symbol: "🐰", label: "Kelinci" }] },
      { label: "b", items: [{ symbol: "🐱", label: "Kucing" }] },
      { label: "c", items: [{ symbol: "🐶", label: "Anjing" }] },
    ],
    correctLabel: "a",
    toastCode: 'pola[i % 2] == "Kelinci" ✓',
    didYouKnow: "Setiap 2 langkah, urutannya kembali lagi ke Kucing lalu Kelinci!",
  },
  {
    id: "rp-12-3",
    title: "Bintang & Hati",
    cycleLength: 3,
    sequence: [
      { symbol: "⭐", label: "Bintang" },
      { symbol: "❤️", label: "Hati" },
      { symbol: "❤️", label: "Hati" },
      { symbol: "⭐", label: "Bintang" },
      null,
      { symbol: "❤️", label: "Hati" },
    ],
    options: [
      { label: "a", items: [{ symbol: "⭐", label: "Bintang" }] },
      { label: "b", items: [{ symbol: "🌙", label: "Bulan" }] },
      { label: "c", items: [{ symbol: "❤️", label: "Hati" }] },
    ],
    correctLabel: "c",
    toastCode: 'pola[i % 3] == "Hati" ✓',
    didYouKnow: "Polanya berulang tiap 3 gambar: Bintang, Hati, Hati!",
  },
  {
    id: "rp-12-1",
    title: "Keluarga Ayam",
    cycleLength: 3,
    sequence: [
      { symbol: "🐔", label: "Induk" },
      { symbol: "🐥", label: "Anak" },
      { symbol: "🐥", label: "Anak" },
      { symbol: "🐔", label: "Induk" },
      { symbol: "🐥", label: "Anak" },
      null,
      null,
      { symbol: "🐥", label: "Anak" },
    ],
    options: [
      {
        label: "a",
        items: [
          { symbol: "🐥", label: "Anak" },
          { symbol: "🐔", label: "Induk" },
        ],
      },
      {
        label: "b",
        items: [
          { symbol: "🐔", label: "Induk" },
          { symbol: "🐥", label: "Anak" },
        ],
      },
      {
        label: "c",
        items: [
          { symbol: "🐥", label: "Anak" },
          { symbol: "🐥", label: "Anak" },
        ],
      },
    ],
    correctLabel: "a",
    toastCode: 'pola[i % 3] == "Anak, Induk" ✓',
    didYouKnow: "Di Python, mencari posisi dalam siklus berulang memakai sisa bagi (%)!",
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

function tokensEqual(a: PatternToken[], b: PatternToken[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((tok, idx) => tok.symbol === b[idx]?.symbol);
}

function build50RepeatQuestions(grade: GradeLevel): RepeatQuestion[] {
  const baseSeed = grade === "1-2" ? 13101 : grade === "3-4" ? 13301 : 13501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const questions: RepeatQuestion[] = [];

  const pushUnique = (q: RepeatQuestion): boolean => {
    const sig = `${q.cycleLength}|${q.sequence.map((t) => (t ? t.symbol : "?")).join(",")}`;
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
  while (questions.length < 50 && guard < 3000) {
    guard++;
    const qNum = questions.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    const theme = PATTERN_THEMES[(qNum + guard) % PATTERN_THEMES.length];
    const pool = shuffleDeterministic(theme.tokens, baseSeed + guard * 17);

    let cycle: PatternToken[] = [];
    let totalLen = 6;
    let missingIndices: number[] = [];

    if (grade === "1-2") {
      if (isEasy) {
        // 2-element cycle, 1 missing slot
        cycle = [pool[0], pool[1]];
        totalLen = 6;
        const m = seededInt(rng, 2, totalLen - 1);
        missingIndices = [m];
      } else if (isMedium) {
        // 3-element cycle (ABB or ABC), 1 missing slot
        const useAbc = guard % 2 === 0;
        cycle = useAbc ? [pool[0], pool[1], pool[2]] : [pool[0], pool[1], pool[1]];
        totalLen = seededInt(rng, 6, 7);
        const m = seededInt(rng, 2, totalLen - 1);
        missingIndices = [m];
      } else {
        // Hard for 1-2: 3-element cycle with 2 missing slots (or middle/start)
        cycle = [pool[0], pool[1], pool[2]];
        totalLen = seededInt(rng, 7, 8);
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
        const mCount = qNum <= 8 ? 1 : 2;
        if (mCount === 1) {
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
        totalLen = seededInt(rng, 8, 9);
        const s = seededInt(rng, 2, totalLen - 2);
        missingIndices = [s, s + 1];
      } else {
        cycle = [pool[0], pool[1], pool[2], pool[3]];
        totalLen = seededInt(rng, 9, 11);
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

    const fullSeq: PatternToken[] = Array.from(
      { length: totalLen },
      (_, idx) => cycle[idx % cycle.length],
    );
    const missingSet = new Set(missingIndices);
    const sequence: (PatternToken | null)[] = fullSeq.map((tok, idx) =>
      missingSet.has(idx) ? null : tok,
    );
    const answerItems = missingIndices.map((idx) => fullSeq[idx]);

    // Build 2 distinct distractors
    const candidatePool = [...cycle, theme.distractor, ...pool];
    const distractors: PatternToken[][] = [];
    for (let attempt = 0; attempt < 40 && distractors.length < 2; attempt++) {
      let cand: PatternToken[];
      if (answerItems.length === 1) {
        const pick = candidatePool[(attempt + guard) % candidatePool.length];
        cand = [pick];
      } else if (attempt === 0) {
        // Reverse or shift
        cand = [...answerItems].reverse();
      } else {
        cand = answerItems.map(
          (_, idx) => candidatePool[(idx + attempt + 1) % candidatePool.length],
        );
      }
      if (
        !tokensEqual(cand, answerItems) &&
        !distractors.some((d) => tokensEqual(d, cand))
      ) {
        distractors.push(cand);
      }
    }
    if (distractors.length < 2) continue;

    const rawOpts: Array<{ items: PatternToken[]; isCorrect: boolean }> = shuffleDeterministic(
      [
        { items: answerItems, isCorrect: true },
        { items: distractors[0], isCorrect: false },
        { items: distractors[1], isCorrect: false },
      ],
      baseSeed + guard * 31,
    );

    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: RepeatOption[] = rawOpts.map((o, idx) => ({
      label: labels[idx],
      items: o.items,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctLabel = labels[correctIdx >= 0 ? correctIdx : 0];
    const answerText = answerItems.map((t) => t.symbol).join(", ");

    pushUnique({
      id: `rp-${grade}-${qNum}`,
      title: theme.title,
      cycleLength: cycle.length,
      sequence,
      options,
      correctLabel,
      toastCode: `pola[i % ${cycle.length}] == "${answerText}" ✓`,
      didYouKnow:
        cycle.length === 2
          ? "Polanya bergantian setiap 2 gambar! Di Python, ini memakai sisa bagi i % 2."
          : `Polanya berulang setiap ${cycle.length} gambar! Di Python, mencari posisi siklus memakai i % ${cycle.length}.`,
    });
  }

  return questions;
}

interface RepeatStage2Question {
  id: string;
  tag: string;
  prompt: string;
  cycleLength: number;
  sequence: PatternToken[];
  choices: Array<{ id: string; label: string; items?: PatternToken[] }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildRepeatStage2Questions(grade: GradeLevel): RepeatStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "rp-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Setelah 🍎, gambar berikutnya adalah 🍌?"
        : "Cek Fakta: Pada pola buah segar, setelah 🍎 selalu muncul 🍌.",
      cycleLength: 2,
      sequence: [{ symbol: "🍎" }, { symbol: "🍌" }, { symbol: "🍎" }, { symbol: "🍌" }],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Urutannya selalu 🍎 lalu 🍌.",
      didYouKnow: "Di Python, pola bergantian 2 gambar memakai i % 2!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "rp-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Pola ayam berulang tiap 3 gambar DAN urutannya 🐔, 🐥, 🐥?"
        : "Cek Fakta Ganda: Pola ayam berulang setiap 3 elemen DAN urutannya 🐔, 🐥, 🐥.",
      cycleLength: 3,
      sequence: [
        { symbol: "🐔" },
        { symbol: "🐥" },
        { symbol: "🐥" },
        { symbol: "🐔" },
        { symbol: "🐥" },
        { symbol: "🐥" },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Siklusnya 3 gambar: 🐔, 🐥, 🐥.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua pernyataan sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "rp-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana gambar yang BUKAN bagian dari pola 🍎 → 🍌?"
        : "Pilih gambar yang BUKAN bagian dari pola buah 🍎 → 🍌!",
      cycleLength: 2,
      sequence: [{ symbol: "🍎" }, { symbol: "🍌" }, { symbol: "🍎" }, { symbol: "🍌" }],
      choices: [
        { id: "a", label: "Apel", items: [{ symbol: "🍎" }] },
        { id: "b", label: "Pisang", items: [{ symbol: "🍌" }] },
        { id: "c", label: "Jeruk", items: [{ symbol: "🍊" }] },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Jeruk (🍊) tidak ada di pola 🍎 → 🍌, jadi BUKAN bagiannya.",
      didYouKnow: "Kata BUKAN dalam koding ditulis != atau not in!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "rp-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Kotak ke-4 di pola 🐱 → 🐰 TIDAK berisi 🐱?"
        : "Pernyataan: Elemen ke-4 pada pola 🐱 → 🐰 → 🐱 → ... TIDAK berisi 🐱.",
      cycleLength: 2,
      sequence: [{ symbol: "🐱" }, { symbol: "🐰" }, { symbol: "🐱" }, { symbol: "🐰" }],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Kotak ke-4 berisi 🐰, jadi memang TIDAK berisi 🐱.",
      didYouKnow: 'Pernyataan "TIDAK 🐱" ditulis pola[3] != "🐱" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "rp-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana pasangan yang BUKAN 2 anak ayam (🐥🐥), tapi [🐥, 🐔]?"
        : "Pilih pasangan yang BUKAN [🐥, 🐥], TETAPI [🐥, 🐔] untuk melengkapi pola ayam!",
      cycleLength: 3,
      sequence: [
        { symbol: "🐔" },
        { symbol: "🐥" },
        { symbol: "🐥" },
        { symbol: "🐔" },
        { symbol: "🐥" },
      ],
      choices: [
        { id: "a", label: "Pilihan A", items: [{ symbol: "🐥" }, { symbol: "🐥" }] },
        { id: "b", label: "Pilihan B", items: [{ symbol: "🐥" }, { symbol: "🐔" }] },
        { id: "c", label: "Pilihan C", items: [{ symbol: "🐔" }, { symbol: "🐔" }] },
      ],
      correctId: "b",
      okFeedback:
        "✓ Hebat! Jawabanmu tepat sekali! Pilihan B melengkapi siklus menjadi [🐥, 🐔].",
      didYouKnow:
        "Kita baru saja memakai syarat gabungan != dan == untuk memilih pasangan tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Tantangan Pola Kilat! 🎯 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface RepeatBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  cycleLength: number;
  sequence: (PatternToken | null)[];
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    items?: PatternToken[];
    isCorrect: boolean;
  }>;
}

function buildRepeatBonusChallenges(): RepeatBonusChallenge[] {
  const challenges: RepeatBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk gambar yang pas untuk [ ? ]
  for (let i = 0; i < 5; i++) {
    const theme = PATTERN_THEMES[i % PATTERN_THEMES.length];
    const a = theme.tokens[0];
    const b = theme.tokens[1];
    const c = theme.distractor;
    const isFirstSlot = i % 2 === 0;
    const seq: (PatternToken | null)[] = isFirstSlot
      ? [a, b, a, b, null, b]
      : [a, b, a, null, a, b];
    const correct = isFirstSlot ? a : b;
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-a`, label: a.label ?? a.symbol, items: [a], isCorrect: correct.symbol === a.symbol },
        { id: `r1-${i}-b`, label: b.label ?? b.symbol, items: [b], isCorrect: correct.symbol === b.symbol },
        { id: `r1-${i}-c`, label: c.label ?? c.symbol, items: [c], isCorrect: false },
      ],
      8100 + i * 19,
    );
    challenges.push({
      id: `rbg-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk gambar yang paling cocok untuk kotak [ ? ]!",
      cycleLength: 2,
      sequence: seq,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const theme = PATTERN_THEMES[(i + 2) % PATTERN_THEMES.length];
    const a = theme.tokens[0];
    const b = theme.tokens[1];
    const c = theme.tokens[2];
    const cycle = i % 2 === 0 ? [a, b] : [a, b, c];
    const seq: PatternToken[] = Array.from({ length: 6 }, (_, idx) => cycle[idx % cycle.length]);
    const isFactTrue = i % 2 === 0;
    const targetIdx = 4; // 5th item (1-based)
    const actualToken = seq[targetIdx];
    const claimedToken = isFactTrue ? actualToken : cycle[(targetIdx + 1) % cycle.length];

    challenges.push({
      id: `rbg-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Gambar ke-5 pada pola di atas adalah ${claimedToken.symbol}?`,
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
    const theme = PATTERN_THEMES[(i + 4) % PATTERN_THEMES.length];
    const a = theme.tokens[0];
    const b = theme.tokens[1];
    const c = theme.tokens[2];
    const d = theme.distractor;
    const cycle = [a, b, c];
    const seq: PatternToken[] = [a, b, c, a, b, c];
    const askNotInPattern = i % 2 === 0;

    const opts = askNotInPattern
      ? shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: a.label ?? a.symbol, items: [a], isCorrect: false },
            { id: `r3-${i}-1`, label: b.label ?? b.symbol, items: [b], isCorrect: false },
            { id: `r3-${i}-2`, label: c.label ?? c.symbol, items: [c], isCorrect: false },
            { id: `r3-${i}-3`, label: d.label ?? d.symbol, items: [d], isCorrect: true },
          ],
          8300 + i * 23,
        )
      : shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: "Pasangan 1", items: [a, b], isCorrect: true },
            { id: `r3-${i}-1`, label: "Pasangan 2", items: [b, c], isCorrect: false },
            { id: `r3-${i}-2`, label: "Pasangan 3", items: [c, a], isCorrect: false },
            { id: `r3-${i}-3`, label: "Pasangan 4", items: [a, c], isCorrect: false },
          ],
          8350 + i * 29,
        );

    challenges.push({
      id: `rbg-3-${i + 1}`,
      round: 3,
      prompt: askNotInPattern
        ? "Pilih gambar yang BUKAN bagian dari pola di atas!"
        : "Pilih pasangan 2 gambar berikutnya setelah pola di atas!",
      cycleLength: 3,
      sequence: seq,
      hintText: askNotInPattern
        ? "Lihat 3 gambar yang berulang di atas, lalu cari gambar yang tidak pernah muncul!"
        : `Pola berulang tiap 3 gambar (${a.symbol} → ${b.symbol} → ${c.symbol}). Setelah ${c.symbol}, mulai lagi dari ${a.symbol}!`,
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

function PolaBerulangBonusGame({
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
  const challenges = useMemo(() => buildRepeatBonusChallenges(), []);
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
      saveGameBestScore("pola-berulang", finalScore);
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
              key={`rbg-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Pola Selesai! 🎮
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
            Amati deretan pola berulang di bawah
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
          {ch.sequence.map((tok, i) => (
            <div
              key={`rbg-seq-${i}`}
              className={`flex min-w-[46px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-1.5 shadow-xs ${
                tok === null
                  ? `border-amber-500 bg-amber-50 ${prefersReducedMotion ? "" : "animate-target-pulse-glow"}`
                  : showHint && i < ch.cycleLength
                    ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                    : "border-slate-200 bg-white"
              }`}
            >
              {tok ? (
                <span className="text-xl sm:text-2xl">{tok.symbol}</span>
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
                <div className="flex items-center justify-center gap-1.5">
                  {opt.items.map((it, idx2) => (
                    <span key={idx2} className="text-2xl sm:text-3xl">
                      {it.symbol}
                    </span>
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
  "border-emerald-300 bg-emerald-50/60",
  "border-sky-300 bg-sky-50/60",
  "border-violet-300 bg-violet-50/60",
];

interface PolaBerulangMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBerulangMission: React.FC<PolaBerulangMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50RepeatQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildRepeatStage2Questions(gradeLevel), [gradeLevel]);

  const activeQuestions = useMemo(
    () =>
      stage1Questions.map((item, qIdx) => {
        const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 37);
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
      const raw = window.localStorage.getItem(`nalarkode:pola-berulang:solved:${gradeLevel}`);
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
    return scores["pola-berulang"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:pola-berulang:solved:${gradeLevel}`,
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
      const saved = saveGameBestScore("pola-berulang", nextScore);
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
      const saved = saveGameBestScore("pola-berulang", score);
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
            Tahap 1: 50 Soal Pola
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
          <PolaBerulangBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["pola-berulang"] ?? 0);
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
                  Amati deretan pola berulang di bawah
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
                {q2.sequence.map((tok, i) => (
                  <div
                    key={`s2-tok-${i}`}
                    className={`flex min-w-[46px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-1.5 shadow-xs ${
                      showHint && i < q2.cycleLength
                        ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <span className="text-xl sm:text-2xl">{tok.symbol}</span>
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
                      <div className="flex items-center gap-1.5">
                        {ch.items.map((it, idx3) => (
                          <span key={idx3} className="text-2xl">
                            {it.symbol}
                          </span>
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
                        const saved = saveGameBestScore("pola-berulang", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:pola-berulang:stage2:${gradeLevel}`,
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
            <div className="flex flex-wrap items-center justify-center gap-1">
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
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Collapsible Compact Pattern Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan Siklus ({currentQ.cycleLength} Gambar)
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
                    const tok =
                      currentQ.sequence[i] ??
                      currentQ.sequence[i + currentQ.cycleLength] ??
                      null;
                    return (
                      <div
                        key={`ref-tok-${i}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-xs font-bold text-slate-800 sm:px-2.5 sm:py-1"
                      >
                        <span className="text-base">{tok ? tok.symbol : "?"}</span>
                        {tok?.label && (
                          <span className="hidden text-[11px] sm:inline">{tok.label}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div key={currentQ.id} className="animate-slide-fade-in space-y-3.5">
              {/* Sequence Card */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSolvedStep && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Siklus {currentQ.cycleLength} Gambar!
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
                  {currentQ.sequence.map((token, idx) => {
                    const isMissing = token === null;
                    const filledToken =
                      isMissing && isSolvedStep
                        ? winningItems[missingCounter++]
                        : token;
                    const cycleIdx = Math.floor(idx / currentQ.cycleLength);
                    const isFirstCycleHint = showHint && idx < currentQ.cycleLength;
                    const cycleClass = isSolvedStep
                      ? `border-dashed ${CYCLE_RING_CLASSES[cycleIdx % CYCLE_RING_CLASSES.length]}`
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
                        className={`flex min-w-[46px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2 shadow-xs transition-all sm:min-w-[56px] ${cycleClass}`}
                      >
                        {filledToken ? (
                          <span
                            className={`text-2xl font-black text-slate-800 sm:text-3xl ${
                              isMissing && isSolvedStep ? "animate-pop-in" : ""
                            }`}
                          >
                            {filledToken.symbol}
                          </span>
                        ) : (
                          <span className="text-xl font-black text-amber-700 sm:text-2xl">
                            ?
                          </span>
                        )}
                        {filledToken?.label && (
                          <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                            {filledToken.label}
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
                    ? "Gambar apa yang cocok untuk kotak [ ? ]?"
                    : "Amati urutan pola yang berulang, lalu lengkapi bagian [?]!"}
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

                      <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                        {opt.items.map((item, i) => (
                          <div
                            key={i}
                            className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                          >
                            <span className="text-2xl font-black text-slate-800 sm:text-3xl">
                              {item.symbol}
                            </span>
                            {item.label && (
                              <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                                {item.label}
                              </span>
                            )}
                          </div>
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
