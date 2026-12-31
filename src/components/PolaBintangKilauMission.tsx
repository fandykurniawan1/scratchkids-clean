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

type BadgeId = "A" | "B" | "C" | "D";

const ALL_BADGES: BadgeId[] = ["A", "B", "C", "D"];

const BADGE_NAMES: Record<BadgeId, string> = {
  A: "Bintang",
  B: "Kilau",
  C: "Bulan",
  D: "Hati",
};

const QUESTIONS_PER_ROUND = 5;

interface BadgeOption {
  label: "a" | "b" | "c";
  items: BadgeId[];
}

interface StarSparkleQuestion {
  id: string;
  title: string;
  cycleLength: number;
  sequence: (BadgeId | null)[];
  options: BadgeOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  didYouKnow: string;
}

const WARMUP_K12: StarSparkleQuestion[] = [
  {
    id: "ssp-12-2",
    title: "Langkah Bergantian",
    cycleLength: 2,
    sequence: ["A", "B", "A", "B", null],
    options: [
      { label: "a", items: ["B"] },
      { label: "b", items: ["A"] },
      { label: "c", items: ["C"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["A"] ✓',
    didYouKnow: "Pola bergantian Bintang lalu Kilau di komputer memakai perulangan!",
  },
  {
    id: "ssp-12-4",
    title: "Kilau Pembuka",
    cycleLength: 2,
    sequence: ["B", "A", "B", "A", null, null],
    options: [
      { label: "a", items: ["B", "A"] },
      { label: "b", items: ["A", "B"] },
      { label: "c", items: ["C", "C"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
    didYouKnow: "Setiap 2 lencana, urutannya kembali lagi ke Kilau lalu Bintang!",
  },
  {
    id: "ssp-12-3",
    title: "Dua Bintang Satu Kilau",
    cycleLength: 3,
    sequence: ["A", "A", "B", "A", "A", null],
    options: [
      { label: "a", items: ["A"] },
      { label: "b", items: ["B"] },
      { label: "c", items: ["C"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["B"] ✓',
    didYouKnow: "Polanya berulang tiap 3 lencana: Bintang, Bintang, Kilau!",
  },
  {
    id: "ssp-12-1",
    title: "Bintang & Kilau",
    cycleLength: 3,
    sequence: ["A", "B", "B", "A", "B", null, null],
    options: [
      { label: "a", items: ["B", "B"] },
      { label: "b", items: ["B", "A"] },
      { label: "c", items: ["A", "B"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
    didYouKnow: "Di Python, menebak lencana berikutnya dalam siklus memakai sisa bagi (%)!",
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

function badgesEqual(a: BadgeId[], b: BadgeId[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => item === b[idx]);
}

function build50StarSparkleQuestions(grade: GradeLevel): StarSparkleQuestion[] {
  const baseSeed = grade === "1-2" ? 14101 : grade === "3-4" ? 14301 : 14501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const questions: StarSparkleQuestion[] = [];

  const pushUnique = (q: StarSparkleQuestion): boolean => {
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
    const pool = shuffleDeterministic(ALL_BADGES, baseSeed + guard * 17);

    let cycle: BadgeId[] = [];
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
            ? [pool[0], pool[1], pool[2], pool[3]]
            : [pool[0], pool[1], pool[2], pool[1]];
        totalLen = seededInt(rng, 10, 12);
        const first = seededInt(rng, 2, totalLen - 4);
        missingIndices = [first, first + 2];
      } else {
        cycle =
          guard % 2 === 0
            ? [pool[0], pool[1], pool[2], pool[3]]
            : [pool[0], pool[1], pool[3], pool[2], pool[0]];
        totalLen = seededInt(rng, 11, 14);
        const first = seededInt(rng, 3, totalLen - 4);
        missingIndices = [first, first + 1, first + 3];
      }
    }

    const fullSeq: BadgeId[] = Array.from(
      { length: totalLen },
      (_, idx) => cycle[idx % cycle.length],
    );
    const missingSet = new Set(missingIndices);
    const sequence: (BadgeId | null)[] = fullSeq.map((b, idx) =>
      missingSet.has(idx) ? null : b,
    );
    const answerItems = missingIndices.map((idx) => fullSeq[idx]);

    const distractors: BadgeId[][] = [];
    for (let attempt = 0; attempt < 40 && distractors.length < 2; attempt++) {
      let cand: BadgeId[];
      if (answerItems.length === 1) {
        cand = [pool[(attempt + guard) % pool.length]];
      } else if (attempt === 0) {
        cand = [...answerItems].reverse();
      } else {
        cand = answerItems.map((_, idx) => pool[(idx + attempt + 1) % pool.length]);
      }
      if (
        !badgesEqual(cand, answerItems) &&
        !distractors.some((d) => badgesEqual(d, cand))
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
    const options: BadgeOption[] = rawOpts.map((o, idx) => ({
      label: labels[idx],
      items: o.items,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctLabel = labels[correctIdx >= 0 ? correctIdx : 0];
    const title = `${BADGE_NAMES[cycle[0]]} & ${BADGE_NAMES[cycle[1]]}`;

    pushUnique({
      id: `ssp-${grade}-${qNum}`,
      title,
      cycleLength: cycle.length,
      sequence,
      options,
      correctLabel,
      toastCode: `pola_berikutnya == [${answerItems.map((x) => `"${x}"`).join(", ")}] ✓`,
      didYouKnow:
        cycle.length === 2
          ? "Polanya bergantian setiap 2 lencana! Di Python, ini memakai sisa bagi i % 2."
          : `Polanya berulang setiap ${cycle.length} lencana! Di Python, mencari posisi siklus memakai i % ${cycle.length}.`,
    });
  }

  return questions;
}

function PastelBadgeSvg({
  badge,
  size = "md",
}: {
  badge: BadgeId;
  size?: "sm" | "md";
}) {
  const cls = size === "sm" ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14";

  return (
    <div
      className={`flex items-center justify-center rounded-full border border-slate-700 bg-white shadow-xs ${cls}`}
      aria-label={`Lencana ${BADGE_NAMES[badge]}`}
    >
      {badge === "A" && (
        <svg viewBox="0 0 48 48" className="h-auto w-4/5 max-w-full">
          <path
            d="M17 11 L19.6 16.5 L25.6 17.3 L21.2 21.5 L22.3 27.4 L17 24.5 L11.7 27.4 L12.8 21.5 L8.4 17.3 L14.4 16.5 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M33 21 L34.7 24.6 L38.6 25.1 L35.8 27.8 L36.5 31.7 L33 29.8 L29.5 31.7 L30.2 27.8 L27.4 25.1 L31.3 24.6 Z"
            fill="#a9a6d9"
            stroke="#7e79b8"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M20 31 L21.2 33.4 L23.8 33.8 L21.9 35.6 L22.4 38.2 L20 36.9 L17.6 38.2 L18.1 35.6 L16.2 33.8 L18.8 33.4 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {badge === "B" && (
        <svg viewBox="0 0 48 48" className="h-auto w-4/5 max-w-full">
          <path
            d="M17 9 Q18.4 17.6 27 19 Q18.4 20.4 17 29 Q15.6 20.4 7 19 Q15.6 17.6 17 9 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M33 19 Q34 25 40 26 Q34 27 33 33 Q32 27 26 26 Q32 25 33 19 Z"
            fill="#a9a6d9"
            stroke="#7e79b8"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M21 30 Q21.7 34.3 26 35 Q21.7 35.7 21 40 Q20.3 35.7 16 35 Q20.3 34.3 21 30 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {badge === "C" && (
        <svg viewBox="0 0 48 48" className="h-auto w-4/5 max-w-full">
          <path
            d="M28 11 C20 11 14 17 14 25 C14 33 20 38 28 38 C22.5 35.5 20.5 30.5 20.5 25 C20.5 19.5 22.5 13.8 28 11 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="33" cy="18" r="2.6" fill="#7dd3fc" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="35" cy="28" r="2" fill="#7dd3fc" stroke="#38bdf8" strokeWidth="1" />
        </svg>
      )}

      {badge === "D" && (
        <svg viewBox="0 0 48 48" className="h-auto w-4/5 max-w-full">
          <path
            d="M17 22 C17 19.5 14 18 12.2 19.8 C10.6 21.4 12.5 24.5 17 27.8 C21.5 24.5 23.4 21.4 21.8 19.8 C20 18 17 19.5 17 22 Z"
            fill="#6ee7b7"
            stroke="#10b981"
            strokeWidth="1.1"
          />
          <path
            d="M32 18 C32 15.8 29.3 14.5 27.7 16.1 C26.2 17.6 28 20.3 32 23.2 C36 20.3 37.8 17.6 36.3 16.1 C34.7 14.5 32 15.8 32 18 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.1"
          />
          <path
            d="M27 31 C27 28.8 24.3 27.5 22.7 29.1 C21.2 30.6 23 33.3 27 36.2 C31 33.3 32.8 30.6 31.3 29.1 C29.7 27.5 27 28.8 27 31 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1.1"
          />
        </svg>
      )}
    </div>
  );
}

interface BadgeStage2Question {
  id: string;
  tag: string;
  prompt: string;
  cycleLength: number;
  sequence: BadgeId[];
  choices: Array<{ id: string; label: string; items?: BadgeId[] }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildBadgeStage2Questions(grade: GradeLevel): BadgeStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "ssp-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Setelah lencana Bintang, berikutnya adalah Kilau?"
        : "Cek Fakta: Pada pola Bintang → Kilau, setelah Bintang selalu muncul Kilau.",
      cycleLength: 2,
      sequence: ["A", "B", "A", "B"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Urutannya selalu Bintang lalu Kilau.",
      didYouKnow: "Di Python, pola bergantian 2 lencana memakai i % 2!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ssp-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Pola di atas berulang tiap 3 gambar DAN urutannya Bintang, Kilau, Kilau?"
        : "Cek Fakta Ganda: Pola berulang tiap 3 lencana DAN urutannya Bintang, Kilau, Kilau.",
      cycleLength: 3,
      sequence: ["A", "B", "B", "A", "B", "B"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Siklusnya 3 lencana: Bintang, Kilau, Kilau.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua pernyataan sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ssp-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana lencana yang BUKAN bagian dari pola Bintang → Kilau?"
        : "Pilih lencana yang BUKAN bagian dari pola Bintang → Kilau!",
      cycleLength: 2,
      sequence: ["A", "B", "A", "B"],
      choices: [
        { id: "a", label: "Bintang", items: ["A"] },
        { id: "b", label: "Kilau", items: ["B"] },
        { id: "c", label: "Bulan", items: ["C"] },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Bulan tidak ada di pola Bintang → Kilau, jadi BUKAN bagiannya.",
      didYouKnow: "Kata BUKAN dalam koding ditulis != atau not in!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ssp-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Lencana ke-4 di pola atas TIDAK berbentuk Bintang?"
        : "Pernyataan: Elemen ke-4 pada pola Bintang → Kilau → Bintang → ... TIDAK berbentuk Bintang.",
      cycleLength: 2,
      sequence: ["A", "B", "A", "B"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Lencana ke-4 berbentuk Kilau, jadi memang TIDAK berbentuk Bintang.",
      didYouKnow: 'Pernyataan "TIDAK Bintang" ditulis pola[3] != "A" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ssp-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana pasangan yang BUKAN Kilau-Kilau, tapi Kilau-Bintang?"
        : "Pilih pasangan yang BUKAN [Kilau, Kilau], TETAPI [Kilau, Bintang] untuk melengkapi pola!",
      cycleLength: 3,
      sequence: ["A", "B", "B", "A", "B"],
      choices: [
        { id: "a", label: "Pilihan A", items: ["B", "B"] },
        { id: "b", label: "Pilihan B", items: ["B", "A"] },
        { id: "c", label: "Pilihan C", items: ["A", "A"] },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Pilihan B melengkapi siklus dengan pas.",
      didYouKnow: "Kita baru saja memakai syarat gabungan != dan == untuk memilih pasangan tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Lencana Bintang Kilat! ✨ (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface BadgeBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  cycleLength: number;
  sequence: (BadgeId | null)[];
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    items?: BadgeId[];
    isCorrect: boolean;
  }>;
}

function buildBadgeBonusChallenges(): BadgeBonusChallenge[] {
  const challenges: BadgeBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk lencana yang pas untuk [ ? ]
  for (let i = 0; i < 5; i++) {
    const pair = shuffleDeterministic(ALL_BADGES, 9100 + i * 17);
    const a = pair[0];
    const b = pair[1];
    const c = pair[2];
    const isFirstSlot = i % 2 === 0;
    const seq: (BadgeId | null)[] = isFirstSlot
      ? [a, b, a, b, null, b]
      : [a, b, a, null, a, b];
    const correct = isFirstSlot ? a : b;
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-a`, label: BADGE_NAMES[a], items: [a], isCorrect: correct === a },
        { id: `r1-${i}-b`, label: BADGE_NAMES[b], items: [b], isCorrect: correct === b },
        { id: `r1-${i}-c`, label: BADGE_NAMES[c], items: [c], isCorrect: false },
      ],
      9120 + i * 19,
    );
    challenges.push({
      id: `sbg-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk lencana yang paling cocok untuk kotak [ ? ]!",
      cycleLength: 2,
      sequence: seq,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const badges = shuffleDeterministic(ALL_BADGES, 9200 + i * 21);
    const a = badges[0];
    const b = badges[1];
    const c = badges[2];
    const cycle = i % 2 === 0 ? [a, b] : [a, b, c];
    const seq: BadgeId[] = Array.from({ length: 6 }, (_, idx) => cycle[idx % cycle.length]);
    const isFactTrue = i % 2 === 0;
    const actualBadge = seq[4];
    const claimedBadge = isFactTrue ? actualBadge : cycle[(4 + 1) % cycle.length];

    challenges.push({
      id: `sbg-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Lencana ke-5 di atas adalah ${BADGE_NAMES[claimedBadge]}?`,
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
    const badges = shuffleDeterministic(ALL_BADGES, 9300 + i * 23);
    const a = badges[0];
    const b = badges[1];
    const c = badges[2];
    const d = badges[3];
    const seq: BadgeId[] = [a, b, c, a, b, c];
    const askNotInPattern = i % 2 === 0;

    const opts = askNotInPattern
      ? shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: BADGE_NAMES[a], items: [a], isCorrect: false },
            { id: `r3-${i}-1`, label: BADGE_NAMES[b], items: [b], isCorrect: false },
            { id: `r3-${i}-2`, label: BADGE_NAMES[c], items: [c], isCorrect: false },
            { id: `r3-${i}-3`, label: BADGE_NAMES[d], items: [d], isCorrect: true },
          ],
          9320 + i * 23,
        )
      : shuffleDeterministic(
          [
            { id: `r3-${i}-0`, label: "Pasangan 1", items: [a, b], isCorrect: true },
            { id: `r3-${i}-1`, label: "Pasangan 2", items: [b, c], isCorrect: false },
            { id: `r3-${i}-2`, label: "Pasangan 3", items: [c, a], isCorrect: false },
            { id: `r3-${i}-3`, label: "Pasangan 4", items: [a, c], isCorrect: false },
          ],
          9360 + i * 29,
        );

    challenges.push({
      id: `sbg-3-${i + 1}`,
      round: 3,
      prompt: askNotInPattern
        ? "Pilih lencana yang BUKAN bagian dari pola di atas!"
        : "Pilih pasangan 2 lencana berikutnya setelah pola di atas!",
      cycleLength: 3,
      sequence: seq,
      hintText: askNotInPattern
        ? "Lihat 3 lencana yang berulang di atas, lalu cari lencana yang tidak pernah muncul!"
        : `Pola berulang tiap 3 lencana (${BADGE_NAMES[a]} → ${BADGE_NAMES[b]} → ${BADGE_NAMES[c]}). Setelah ${BADGE_NAMES[c]}, mulai lagi dari ${BADGE_NAMES[a]}!`,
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

function PolaBintangKilauBonusGame({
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
  const challenges = useMemo(() => buildBadgeBonusChallenges(), []);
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
      saveGameBestScore("pola-bintang-kilau", finalScore);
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
              key={`sbg-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Lencana Selesai! 🎮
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
            Amati deretan lencana di bawah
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
          {ch.sequence.map((badge, i) => (
            <div
              key={`sbg-seq-${i}`}
              className={`p-1 transition-all ${
                showHint && i < ch.cycleLength
                  ? "rounded-2xl bg-amber-50 ring-2 ring-amber-400"
                  : ""
              }`}
            >
              {badge ? (
                <PastelBadgeSvg badge={badge} size="md" />
              ) : (
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-amber-500 bg-amber-50 text-xl font-black text-amber-700 sm:h-14 sm:w-14 ${
                    prefersReducedMotion ? "" : "animate-target-pulse-glow"
                  }`}
                >
                  ?
                </div>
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
                  {opt.items.map((badge, idx2) => (
                    <PastelBadgeSvg key={idx2} badge={badge} size="sm" />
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
  "ring-2 ring-emerald-300 bg-emerald-50/70 rounded-2xl",
  "ring-2 ring-sky-300 bg-sky-50/70 rounded-2xl",
  "ring-2 ring-violet-300 bg-violet-50/70 rounded-2xl",
];

interface PolaBintangKilauMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBintangKilauMission: React.FC<PolaBintangKilauMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50StarSparkleQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildBadgeStage2Questions(gradeLevel), [gradeLevel]);

  const activeQuestions = useMemo(
    () =>
      stage1Questions.map((item, qIdx) => {
        const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 53);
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
      const raw = window.localStorage.getItem(
        `nalarkode:pola-bintang-kilau:solved:${gradeLevel}`,
      );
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
    return scores["pola-bintang-kilau"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:pola-bintang-kilau:solved:${gradeLevel}`,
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
      const saved = saveGameBestScore("pola-bintang-kilau", nextScore);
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
      const saved = saveGameBestScore("pola-bintang-kilau", score);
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
            Tahap 1: 50 Soal Lencana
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
          <PolaBintangKilauBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["pola-bintang-kilau"] ?? 0);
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
                  Amati deretan lencana di bawah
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
                {q2.sequence.map((badge, i) => (
                  <div
                    key={`s2-badge-${i}`}
                    className={`p-1 transition-all ${
                      showHint && i < q2.cycleLength
                        ? "rounded-2xl bg-amber-50 ring-2 ring-amber-400"
                        : ""
                    }`}
                  >
                    <PastelBadgeSvg badge={badge} size="md" />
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
                        {ch.items.map((badge, idx3) => (
                          <PastelBadgeSvg key={idx3} badge={badge} size="sm" />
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
                        const saved = saveGameBestScore("pola-bintang-kilau", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:pola-bintang-kilau:stage2:${gradeLevel}`,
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
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-400 to-indigo-500 transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Collapsible Compact Badge Cycle Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan Siklus ({currentQ.cycleLength} Lencana)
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
                    const badge =
                      currentQ.sequence[i] ??
                      currentQ.sequence[i + currentQ.cycleLength] ??
                      null;
                    return (
                      <div
                        key={`ref-badge-${i}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-xs font-bold text-slate-800"
                      >
                        {badge ? (
                          <>
                            <PastelBadgeSvg badge={badge} size="sm" />
                            <span className="hidden text-[11px] sm:inline">
                              {BADGE_NAMES[badge]}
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
              {/* Badge Sequence Card */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSolvedStep && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Siklus {currentQ.cycleLength} Lencana!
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
                  {currentQ.sequence.map((badge, idx) => {
                    const isMissing = badge === null;
                    const filledBadge =
                      isMissing && isSolvedStep
                        ? winningItems[missingCounter++]
                        : badge;
                    const cycleIdx = Math.floor(idx / currentQ.cycleLength);
                    const isFirstCycleHint = showHint && idx < currentQ.cycleLength;
                    const cycleClass = isSolvedStep
                      ? CYCLE_RING_CLASSES[cycleIdx % CYCLE_RING_CLASSES.length]
                      : isFirstCycleHint
                        ? "rounded-2xl bg-amber-50 ring-2 ring-amber-400"
                        : "";

                    return (
                      <div key={idx} className={`p-1 transition-all ${cycleClass}`}>
                        {filledBadge ? (
                          <div className={isMissing && isSolvedStep ? "animate-pop-in" : ""}>
                            <PastelBadgeSvg badge={filledBadge} size="md" />
                          </div>
                        ) : (
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-amber-500 bg-amber-50 text-xl font-black text-amber-700 sm:h-14 sm:w-14 ${
                              prefersReducedMotion ? "" : "animate-target-pulse-glow"
                            }`}
                          >
                            ?
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {isBasic
                    ? "Lencana apa yang cocok untuk kotak [ ? ]?"
                    : "Bandingkan lencana bintang dan kilau dari awal deretan, lalu lengkapi [?]!"}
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
                        {opt.items.map((badge, i) => (
                          <PastelBadgeSvg key={i} badge={badge} size="sm" />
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
