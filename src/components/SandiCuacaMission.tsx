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
import { adaptThreeOptions, shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

type WeatherSymbol = "bintang" | "awan" | "matahari" | "";
type ShapeSymbol = "●" | "▲" | "■" | "";

const QUESTIONS_PER_ROUND = 5;

interface WeatherOption {
  label: "a" | "b" | "c";
  grid: ShapeSymbol[][];
}

interface WeatherQuestion {
  id: number;
  title: string;
  sourceGrid: WeatherSymbol[][];
  options: WeatherOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  didYouKnow: string;
}

const WEATHER_TO_SHAPE: Record<Exclude<WeatherSymbol, "">, ShapeSymbol> = {
  bintang: "●",
  awan: "▲",
  matahari: "■",
};

const WEATHER_QUESTIONS: WeatherQuestion[] = [
  {
    id: 1,
    title: "Kotak Cuaca Cerah",
    sourceGrid: [
      ["matahari", "awan", ""],
      ["", "bintang", "matahari"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["■", "▲", ""],
          ["", "■", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["■", "▲", ""],
          ["", "●", "■"],
        ],
      },
      {
        label: "c",
        grid: [
          ["●", "▲", ""],
          ["", "●", "■"],
        ],
      },
    ],
    correctLabel: "b",
    toastCode: 'encode_grid(cuaca_1) == "b" ✓',
    didYouKnow: "Mengubah gambar menjadi kode bentuk seperti ini di komputer disebut encoding!",
  },
  {
    id: 2,
    title: "Langit Berbintang",
    sourceGrid: [
      ["bintang", "", "awan"],
      ["matahari", "awan", ""],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["●", "", "▲"],
          ["■", "▲", ""],
        ],
      },
      {
        label: "b",
        grid: [
          ["●", "", "■"],
          ["■", "▲", ""],
        ],
      },
      {
        label: "c",
        grid: [
          ["▲", "", "●"],
          ["■", "●", ""],
        ],
      },
    ],
    correctLabel: "a",
    toastCode: 'encode_grid(cuaca_2) == "a" ✓',
    didYouKnow: "Setiap simbol cuaca selalu punya pasangan bentuk yang tetap di kamus!",
  },
  {
    id: 3,
    title: "Sore Berawan",
    sourceGrid: [
      ["", "matahari", "bintang"],
      ["awan", "", "bintang"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["", "●", "■"],
          ["▲", "", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["", "■", "▲"],
          ["▲", "", "●"],
        ],
      },
      {
        label: "c",
        grid: [
          ["", "■", "●"],
          ["▲", "", "●"],
        ],
      },
    ],
    correctLabel: "c",
    toastCode: 'encode_grid(cuaca_3) == "c" ✓',
    didYouKnow: "Kotak yang kosong tetap dibiarkan kosong saat diterjemahkan!",
  },
  {
    id: 4,
    title: "Pagi Hangat",
    sourceGrid: [
      ["awan", "bintang", "matahari"],
      ["", "matahari", ""],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["▲", "■", "●"],
          ["", "■", ""],
        ],
      },
      {
        label: "b",
        grid: [
          ["▲", "●", "■"],
          ["", "■", ""],
        ],
      },
      {
        label: "c",
        grid: [
          ["●", "▲", "■"],
          ["", "▲", ""],
        ],
      },
    ],
    correctLabel: "b",
    toastCode: 'encode_grid(cuaca_4) == "b" ✓',
    didYouKnow: "Di Python, kamus pasangan simbol seperti ini disimpan dalam dictionary (dict)!",
  },
  {
    id: 5,
    title: "Malam & Siang",
    sourceGrid: [
      ["matahari", "matahari", ""],
      ["bintang", "awan", "bintang"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["■", "●", ""],
          ["●", "▲", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["■", "■", ""],
          ["▲", "●", "▲"],
        ],
      },
      {
        label: "c",
        grid: [
          ["■", "■", ""],
          ["●", "▲", "●"],
        ],
      },
    ],
    correctLabel: "c",
    toastCode: 'encode_grid(cuaca_5) == "c" ✓',
    didYouKnow: "Komputer membaca kotak satu per satu dari baris atas lalu baris bawah!",
  },
];

function WeatherIconSvg({
  symbol,
  size = "md",
}: {
  symbol: WeatherSymbol;
  size?: "sm" | "md";
}) {
  if (!symbol) return null;
  const cls = size === "sm" ? "h-8 w-8 max-w-full" : "h-10 w-10 max-w-full sm:h-12 sm:w-12";

  if (symbol === "bintang") {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-label="Bintang pastel">
        <path
          d="M24 5 L29.2 16.5 L41.8 18 L32.4 26.7 L35 39.2 L24 33 L13 39.2 L15.6 26.7 L6.2 18 L18.8 16.5 Z"
          fill="#ffe066"
          stroke="#e59934"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="20.5" cy="22" r="1.6" fill="#7c4a03" />
        <circle cx="27.5" cy="22" r="1.6" fill="#7c4a03" />
        <path
          d="M21.5 26 Q24 28.5 26.5 26"
          fill="none"
          stroke="#7c4a03"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (symbol === "awan") {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-label="Awan biru muda">
        <path
          d="M14 35 H35 C39.5 35 42.5 31.8 42.5 27.6 C42.5 23.7 39.7 20.6 35.9 20.1 C34.8 14.3 29.8 10.2 23.8 10.2 C17.2 10.2 12 15.2 11.7 21.6 C8.1 22.3 5.5 25.4 5.5 29 C5.5 32.5 8.5 35 14 35 Z"
          fill="#a5d8ff"
          stroke="#4dabf7"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="24" r="1.5" fill="#1864ab" />
        <circle cx="28" cy="24" r="1.5" fill="#1864ab" />
        <path
          d="M21.5 27.5 Q24 29.8 26.5 27.5"
          fill="none"
          stroke="#1864ab"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={cls} aria-label="Matahari kuning">
      <g stroke="#f59f00" strokeWidth="2.8" strokeLinecap="round">
        <line x1="24" y1="4" x2="24" y2="8.5" />
        <line x1="24" y1="39.5" x2="24" y2="44" />
        <line x1="4" y1="24" x2="8.5" y2="24" />
        <line x1="39.5" y1="24" x2="44" y2="24" />
        <line x1="9.8" y1="9.8" x2="13" y2="13" />
        <line x1="35" y1="35" x2="38.2" y2="38.2" />
        <line x1="38.2" y1="9.8" x2="35" y2="13" />
        <line x1="13" y1="35" x2="9.8" y2="38.2" />
      </g>
      <circle
        cx="24"
        cy="24"
        r="11.5"
        fill="#ffd43b"
        stroke="#f59f00"
        strokeWidth="2.5"
      />
      <circle cx="20.5" cy="22.5" r="1.5" fill="#7c4a03" />
      <circle cx="27.5" cy="22.5" r="1.5" fill="#7c4a03" />
      <path
        d="M21 26.5 Q24 29.2 27 26.5"
        fill="none"
        stroke="#7c4a03"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShapeIconSvg({
  shape,
  size = "md",
}: {
  shape: ShapeSymbol;
  size?: "sm" | "md";
}) {
  if (!shape) return null;
  const cls =
    size === "sm" ? "h-5 w-5 max-w-full sm:h-6 sm:w-6" : "h-9 w-9 max-w-full sm:h-11 sm:w-11";

  if (shape === "●") {
    return (
      <svg viewBox="0 0 40 40" className={cls} aria-label="Lingkaran">
        <circle cx="20" cy="20" r="14" fill="#222052" />
      </svg>
    );
  }
  if (shape === "▲") {
    return (
      <svg viewBox="0 0 40 40" className={cls} aria-label="Segitiga">
        <polygon points="20,6 35,34 5,34" fill="#222052" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={cls} aria-label="Persegi">
      <rect x="7" y="7" width="26" height="26" rx="3" fill="#222052" />
    </svg>
  );
}

interface SandiCuacaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function gridSig(g: (WeatherSymbol | ShapeSymbol)[][]): string {
  return g.map((r) => r.map((c) => c || "_").join(",")).join("/");
}

function build50WeatherQuestions(grade: GradeLevel): WeatherQuestion[] {
  const seed = grade === "1-2" ? 19101 : grade === "3-4" ? 19301 : 19501;
  const rng = createSeededRng(seed);
  const nonEmptySyms: Exclude<WeatherSymbol, "">[] = ["bintang", "awan", "matahari"];
  const seen = new Set<string>();
  const list: WeatherQuestion[] = [];

  const pushUnique = (q: WeatherQuestion): boolean => {
    const sig = gridSig(q.sourceGrid);
    if (seen.has(sig)) return false;
    seen.add(sig);
    list.push(q);
    return true;
  };

  for (const w of WEATHER_QUESTIONS) {
    pushUnique(w);
  }

  let guard = 0;
  while (list.length < 50 && guard < 4000) {
    guard++;
    const qNum = list.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    let minFilled = 3;
    let maxFilled = 4;
    if (grade === "1-2") {
      if (isEasy) {
        minFilled = 2;
        maxFilled = 3;
      } else if (isMedium) {
        minFilled = 3;
        maxFilled = 4;
      } else {
        minFilled = 4;
        maxFilled = 6;
      }
    } else if (grade === "3-4") {
      if (isEasy) {
        minFilled = 3;
        maxFilled = 4;
      } else if (isMedium) {
        minFilled = 4;
        maxFilled = 5;
      } else {
        minFilled = 5;
        maxFilled = 6;
      }
    } else {
      if (isEasy) {
        minFilled = 4;
        maxFilled = 5;
      } else {
        minFilled = 5;
        maxFilled = 6;
      }
    }

    const filledCount = minFilled + Math.floor(rng() * (maxFilled - minFilled + 1));
    const positions = shuffleDeterministic([0, 1, 2, 3, 4, 5], seed + guard * 17);
    const activeSet = new Set(positions.slice(0, filledCount));

    const sourceGrid: WeatherSymbol[][] = [
      ["", "", ""],
      ["", "", ""],
    ];
    const filledCoords: [number, number][] = [];
    for (let idx = 0; idx < 6; idx++) {
      const r = Math.floor(idx / 3);
      const c = idx % 3;
      if (activeSet.has(idx)) {
        sourceGrid[r][c] = nonEmptySyms[Math.floor(rng() * nonEmptySyms.length)];
        filledCoords.push([r, c]);
      }
    }
    if (filledCoords.length === 0) continue;

    const targetShape: ShapeSymbol[][] = sourceGrid.map((r) =>
      r.map((c) => (c === "" ? "" : WEATHER_TO_SHAPE[c])),
    );

    const flipShape = (v: ShapeSymbol): ShapeSymbol =>
      v === "●" ? "■" : v === "▲" ? "●" : "▲";

    const mutateCells = (coords: [number, number][]): ShapeSymbol[][] => {
      const copy = targetShape.map((r) => [...r]);
      for (const [mr, mc] of coords) {
        if (copy[mr][mc]) {
          copy[mr][mc] = flipShape(copy[mr][mc]);
        }
      }
      return copy;
    };

    const c0 = filledCoords[0];
    const c1 = filledCoords[1] ?? filledCoords[0];
    const cLast = filledCoords[filledCoords.length - 1];

    const d1 =
      grade === "1-2" && isEasy
        ? mutateCells([c0, c1])
        : mutateCells([c0]);
    const d2 =
      grade === "1-2" && isEasy
        ? mutateCells([cLast, c1])
        : mutateCells([cLast !== c0 ? cLast : c1]);

    if (gridSig(d1) === gridSig(targetShape) || gridSig(d2) === gridSig(targetShape) || gridSig(d1) === gridSig(d2)) {
      continue;
    }

    pushUnique({
      id: qNum,
      title: `Sandi Cuaca #${qNum}`,
      sourceGrid,
      options: [
        { label: "a", grid: targetShape },
        { label: "b", grid: d1 },
        { label: "c", grid: d2 },
      ],
      correctLabel: "a",
      toastCode: `encode_grid(cuaca_${qNum}) == "a" ✓`,
      didYouKnow:
        "Setiap simbol cuaca diterjemahkan sesuai kamus: Bintang = ●, Awan = ▲, Matahari = ■!",
    });
  }

  return list;
}

interface WeatherStage2Question {
  id: string;
  tag: string;
  prompt: string;
  highlightWeather?: Exclude<WeatherSymbol, "">;
  choices: Array<{
    id: string;
    label: string;
    shape?: ShapeSymbol;
    weather?: Exclude<WeatherSymbol, "">;
  }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildWeatherStage2Questions(grade: GradeLevel): WeatherStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "sc-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Di kamus, Bintang berubah menjadi Lingkaran (●)?"
        : "Cek Fakta: Pada kamus cuaca, simbol Bintang berubah menjadi Lingkaran (●).",
      highlightWeather: "bintang",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Bintang berubah menjadi Lingkaran (●).",
      didYouKnow: "Di Python, pasangan kamus ditulis {'bintang': '●'}!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sc-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Awan jadi Segitiga (▲) DAN Matahari jadi Persegi (■)?"
        : "Cek Fakta Ganda: Awan berubah menjadi Segitiga (▲) DAN Matahari menjadi Persegi (■).",
      highlightWeather: "awan",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Keduanya sesuai kamus kode cuaca.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua pasangan sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sc-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana gambar yang BUKAN berubah menjadi Persegi (■)?"
        : "Pilih simbol yang BUKAN berubah menjadi Persegi (■)!",
      highlightWeather: "matahari",
      choices: [
        { id: "a", label: "Matahari", weather: "matahari" },
        { id: "b", label: "Awan", weather: "awan" },
        { id: "c", label: "Kode ■", shape: "■" },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Awan berubah menjadi Segitiga (▲), jadi BUKAN Persegi (■).",
      didYouKnow: "Kata BUKAN dalam koding ditulis != (tidak sama dengan)!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sc-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Bintang TIDAK berubah menjadi Segitiga (▲)?"
        : "Pernyataan: Simbol Bintang TIDAK berubah menjadi Segitiga (▲).",
      highlightWeather: "bintang",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Bintang berubah menjadi ●, jadi memang TIDAK menjadi ▲.",
      didYouKnow: 'Pernyataan "TIDAK menjadi ▲" ditulis kode["bintang"] != "▲" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "sc-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana bentuk yang BUKAN Lingkaran (●), tapi hasil dari Awan?"
        : "Pilih bentuk kode yang BUKAN Lingkaran (●), TETAPI merupakan hasil dari Awan!",
      highlightWeather: "awan",
      choices: [
        { id: "a", label: "Lingkaran (●)", shape: "●" },
        { id: "b", label: "Segitiga (▲)", shape: "▲" },
        { id: "c", label: "Persegi (■)", shape: "■" },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Segitiga (▲) bukan ● dan merupakan kode dari Awan!",
      didYouKnow: "Kita baru saja memakai syarat gabungan != dan == untuk memilih bentuk tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Sandi Cuaca Kilat! ☀️ (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface WeatherBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  targetWeather?: Exclude<WeatherSymbol, "">;
  sourceGrid?: WeatherSymbol[][];
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    shape?: ShapeSymbol;
    grid?: ShapeSymbol[][];
    isCorrect: boolean;
  }>;
}

function buildWeatherBonusChallenges(): WeatherBonusChallenge[] {
  const challenges: WeatherBonusChallenge[] = [];
  const weathers: Exclude<WeatherSymbol, "">[] = ["bintang", "awan", "matahari"];
  const weatherNames: Record<Exclude<WeatherSymbol, "">, string> = {
    bintang: "Bintang",
    awan: "Awan",
    matahari: "Matahari",
  };

  // Ronde 1 (5 soal): Cocok Cepat — ketuk bentuk kode yang cocok dengan simbol cuaca
  for (let i = 0; i < 5; i++) {
    const w = weathers[i % 3];
    const correctShape = WEATHER_TO_SHAPE[w];
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-0`, label: "Lingkaran (●)", shape: "●" as ShapeSymbol, isCorrect: correctShape === "●" },
        { id: `r1-${i}-1`, label: "Segitiga (▲)", shape: "▲" as ShapeSymbol, isCorrect: correctShape === "▲" },
        { id: `r1-${i}-2`, label: "Persegi (■)", shape: "■" as ShapeSymbol, isCorrect: correctShape === "■" },
      ],
      13100 + i * 19,
    );
    challenges.push({
      id: `scg-1-${i + 1}`,
      round: 1,
      prompt: `Ketuk bentuk kode yang cocok untuk ${weatherNames[w]}!`,
      targetWeather: w,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  const facts: Array<{ w: Exclude<WeatherSymbol, "">; claimed: ShapeSymbol; isTrue: boolean }> = [
    { w: "bintang", claimed: "●", isTrue: true },
    { w: "awan", claimed: "■", isTrue: false },
    { w: "matahari", claimed: "■", isTrue: true },
    { w: "bintang", claimed: "▲", isTrue: false },
    { w: "awan", claimed: "▲", isTrue: true },
  ];
  for (let i = 0; i < 5; i++) {
    const f = facts[i];
    const shapeName = f.claimed === "●" ? "Lingkaran (●)" : f.claimed === "▲" ? "Segitiga (▲)" : "Persegi (■)";
    challenges.push({
      id: `scg-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: ${weatherNames[f.w]} berubah menjadi ${shapeName}?`,
      targetWeather: f.w,
      options: [
        { id: "true", label: "BENAR", isCorrect: f.isTrue },
        { id: "false", label: "SALAH", isCorrect: !f.isTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu grid kode + Petunjuk 💡
  for (let i = 0; i < 5; i++) {
    const q = WEATHER_QUESTIONS[i];
    const correctGrid = q.options.find((o) => o.label === q.correctLabel)!.grid;
    const wrongOpts = q.options.filter((o) => o.label !== q.correctLabel);
    const extraWrong: ShapeSymbol[][] = [
      ["▲", "●", "■"],
      ["■", "▲", "●"],
    ];
    const opts = shuffleDeterministic(
      [
        { id: `r3-${i}-0`, label: "Kode 1", grid: correctGrid, isCorrect: true },
        { id: `r3-${i}-1`, label: "Kode 2", grid: wrongOpts[0].grid, isCorrect: false },
        { id: `r3-${i}-2`, label: "Kode 3", grid: wrongOpts[1].grid, isCorrect: false },
        { id: `r3-${i}-3`, label: "Kode 4", grid: extraWrong, isCorrect: false },
      ],
      13300 + i * 29,
    );
    challenges.push({
      id: `scg-3-${i + 1}`,
      round: 3,
      prompt: "Pilih kotak kode yang cocok dengan gambar cuaca di atas!",
      sourceGrid: q.sourceGrid,
      hintText: "Cocokkan baris atas dulu dari kiri ke kanan: Bintang = ●, Awan = ▲, Matahari = ■!",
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

function SandiCuacaBonusGame({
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
  const challenges = useMemo(() => buildWeatherBonusChallenges(), []);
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
      saveGameBestScore("sandi-cuaca", finalScore);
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
              key={`scg-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Sandi Cuaca Selesai! 🎮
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
            Kamus: Bintang = ●, Awan = ▲, Matahari = ■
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

        {ch.targetWeather && (
          <div className="mx-auto flex size-20 items-center justify-center rounded-2xl border-2 border-sky-300 bg-white shadow-sm">
            <WeatherIconSvg symbol={ch.targetWeather} size="md" />
          </div>
        )}

        {ch.sourceGrid && (
          <div className="mx-auto grid max-w-[220px] grid-cols-3 gap-1.5 rounded-2xl border-2 border-slate-700 bg-slate-100 p-1.5">
            {ch.sourceGrid.flatMap((row, rIdx) =>
              row.map((cell, cIdx) => (
                <div
                  key={`scg-src-${rIdx}-${cIdx}`}
                  className="flex aspect-square items-center justify-center rounded-lg border border-slate-300 bg-white"
                >
                  <WeatherIconSvg symbol={cell} size="sm" />
                </div>
              )),
            )}
          </div>
        )}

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
              {opt.shape && <ShapeIconSvg shape={opt.shape} size="md" />}
              {opt.grid && (
                <div className="grid w-full max-w-[116px] grid-cols-3 gap-1 rounded-lg border border-slate-300 bg-slate-50 p-1">
                  {opt.grid.flatMap((row, rIdx) =>
                    row.map((shape, cIdx) => (
                      <div
                        key={`scg-opt-${rIdx}-${cIdx}`}
                        className="flex aspect-square items-center justify-center rounded border border-slate-200 bg-white"
                      >
                        <ShapeIconSvg shape={shape} size="sm" />
                      </div>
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

export const SandiCuacaMission: React.FC<SandiCuacaMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50WeatherQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildWeatherStage2Questions(gradeLevel), [gradeLevel]);

  const activeQuestions = useMemo(
    () =>
      stage1Questions.map((item, qIdx) => {
        const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 1);
        return {
          ...item,
          options: adapted.options,
          correctLabel: adapted.correctLabel,
          toastCode: `encode_grid(cuaca_${item.id}) == "${adapted.correctLabel}" ✓`,
        };
      }),
    [stage1Questions, gradeLevel],
  );

  const totalSteps = activeQuestions.length;
  const totalRounds = Math.ceil(totalSteps / QUESTIONS_PER_ROUND);

  const [stepIndex, setStepIndex] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [showBonusTab, setShowBonusTab] = useState(false);

  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [s2Shaking, setS2Shaking] = useState<string | null>(null);

  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [isTransforming, setIsTransforming] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [refCollapsed, setRefCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:sandi-cuaca:solved:${gradeLevel}`);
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
    return scores["sandi-cuaca"] ?? 0;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:sandi-cuaca:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const currentQ = activeQuestions[stepIndex];
  if (!currentQ) return null;

  const isLastS1 = stepIndex === totalSteps - 1;
  const currentRound = Math.floor(stepIndex / QUESTIONS_PER_ROUND) + 1;
  const roundStart = (currentRound - 1) * QUESTIONS_PER_ROUND + 1;
  const roundEnd = Math.min(currentRound * QUESTIONS_PER_ROUND, totalSteps);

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
      const saved = saveGameBestScore("sandi-cuaca", nextScore);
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
      setIsTransforming(true);
      setIsSolvedStep(true);
      registerCorrect(`sc-${currentQ.id}`, isLastS1, true);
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
    if (stepIndex + 1 < totalSteps) {
      setStepIndex((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setIsTransforming(false);
    } else {
      const saved = saveGameBestScore("sandi-cuaca", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    }
  };

  const progressPct = Math.round(((stepIndex + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);
  const q2 = stage2Questions[s2Idx];
  const isLastS2 = s2Idx === stage2Questions.length - 1;
  const s2ProgressPct = Math.round(
    ((s2Idx + (s2Status === "correct" ? 1 : 0)) / stage2Questions.length) * 100,
  );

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
                ? "border-sky-400 bg-sky-100 text-sky-900 ring-2 ring-sky-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Cuaca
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
          <SandiCuacaBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstTrigger((k) => k + 1)}
            onCelebrate={() => setCelebrateTrigger((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["sandi-cuaca"] ?? 0);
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
                  Lihat kamus kode cuaca di bawah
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

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { weather: "bintang", shape: "●", label: "Bintang → ●" },
                    { weather: "awan", shape: "▲", label: "Awan → ▲" },
                    { weather: "matahari", shape: "■", label: "Matahari → ■" },
                  ] as const
                ).map((item) => {
                  const isHighlighted = showHint && q2.highlightWeather === item.weather;
                  return (
                    <div
                      key={item.weather}
                      className={`flex flex-col items-center rounded-2xl border-2 bg-white p-2 shadow-xs transition-all ${
                        isHighlighted
                          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                          : "border-sky-100"
                      }`}
                    >
                      <WeatherIconSvg symbol={item.weather} size="sm" />
                      <span className="my-0.5 text-[10px] font-black text-slate-400">↓</span>
                      <ShapeIconSvg shape={item.shape} size="sm" />
                      <span className="mt-1 text-[10px] font-bold text-slate-700">{item.label}</span>
                    </div>
                  );
                })}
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
                    {ch.weather && <WeatherIconSvg symbol={ch.weather} size="sm" />}
                    {ch.shape && <ShapeIconSvg shape={ch.shape} size="sm" />}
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
                        const saved = saveGameBestScore("sandi-cuaca", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:sandi-cuaca:stage2:${gradeLevel}`,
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
                  {stepIndex + 1}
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
                  roundQuestions.every((rq) => solvedS1Ids.includes(`sc-${rq.id}`));
                return (
                  <button
                    key={`round-pill-${roundNum}`}
                    type="button"
                    onClick={() => {
                      setStepIndex(rIdx * QUESTIONS_PER_ROUND);
                      setSelectedLabel(null);
                      setWrongLabel(null);
                      setIsSolvedStep(false);
                      setIsTransforming(false);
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
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-emerald-400 transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div key={currentQ.id} className="animate-slide-fade-in space-y-3.5">
              {/* Collapsible Compact Kamus Kode Cuaca */}
              <div
                className={`w-full min-w-0 rounded-2xl border-2 bg-gradient-to-b from-sky-50/90 to-white p-2 shadow-sm transition-all sm:p-3 ${
                  showHint ? "border-amber-400 ring-2 ring-amber-200" : "border-sky-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-sky-800 sm:text-xs">
                    🔍 Kamus Kode Cuaca
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!isBasic && (
                      <span className="hidden rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 sm:inline">
                        encode(simbol)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setRefCollapsed((v) => !v)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                    >
                      {refCollapsed ? "Lihat Acuan ▾" : "Sembunyikan ▴"}
                      {refCollapsed ? (
                        <ChevronDown className="hidden size-3.5 sm:inline" />
                      ) : (
                        <ChevronUp className="hidden size-3.5 sm:inline" />
                      )}
                    </button>
                  </div>
                </div>
                {!refCollapsed && (
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:gap-2">
                    {(
                      [
                        { weather: "bintang", shape: "●", label: "Bintang → ●" },
                        { weather: "awan", shape: "▲", label: "Awan → ▲" },
                        { weather: "matahari", shape: "■", label: "Matahari → ■" },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.weather}
                        className="flex flex-col items-center rounded-xl border border-sky-100 bg-white p-1.5 shadow-xs sm:rounded-2xl sm:p-2"
                      >
                        <div className="flex items-center gap-1">
                          <WeatherIconSvg symbol={item.weather} size="sm" />
                          <span className="text-xs font-black text-slate-400">→</span>
                          <ShapeIconSvg shape={item.shape} size="sm" />
                        </div>
                        <span className="mt-0.5 text-center text-[10px] font-bold leading-tight text-slate-600 sm:text-[11px]">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Main 2x3 Source Grid */}
              <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-3.5 shadow-sm sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {currentQ.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isTransforming && (
                      <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        <Check className="h-3.5 w-3.5" />
                        Berubah!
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

                <div
                  className={`mx-auto grid max-w-[280px] grid-cols-3 gap-2 rounded-2xl border-2 border-slate-700 bg-slate-100 p-2 shadow-inner ${
                    !isSolvedStep && !prefersReducedMotion ? "animate-target-pulse-glow" : ""
                  }`}
                >
                  {currentQ.sourceGrid.flatMap((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      const transformedShape =
                        cell && isTransforming ? WEATHER_TO_SHAPE[cell] : "";
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`flex aspect-square items-center justify-center rounded-xl border-2 transition-all duration-300 ${
                            transformedShape
                              ? "scale-105 border-emerald-400 bg-emerald-50 shadow-sm"
                              : showHint && rIdx === 0
                                ? "border-amber-400 bg-amber-50"
                                : "border-slate-300 bg-white"
                          }`}
                        >
                          {transformedShape ? (
                            <div className="animate-pop-in">
                              <ShapeIconSvg shape={transformedShape} size="md" />
                            </div>
                          ) : (
                            <WeatherIconSvg symbol={cell} size="md" />
                          )}
                        </div>
                      );
                    }),
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {isBasic
                    ? "Kotak kode mana yang cocok dengan gambar cuaca di atas?"
                    : "Terjemahkan simbol cuaca pada kotak 2×3 menjadi ●, ▲, atau ■!"}
                </p>
              </div>

              {/* 3 Multiple-Choice Cards (a, b, c) */}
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

                      <div className="grid w-full max-w-[140px] grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-slate-50 p-1.5">
                        {opt.grid.flatMap((row, rIdx) =>
                          row.map((shape, cIdx) => (
                            <div
                              key={`${rIdx}-${cIdx}`}
                              className="flex aspect-square items-center justify-center rounded-md border border-slate-200 bg-white"
                            >
                              <ShapeIconSvg shape={shape} size="sm" />
                            </div>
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
                    Hebat! Jawabanmu tepat sekali! Semua simbol cocok!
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
                    {stepIndex + 1 < totalSteps ? (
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
