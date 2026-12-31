import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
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
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

interface AlgoritmaArahMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type DirArrow = "→" | "←" | "↑" | "↓";

interface GridCellItem {
  row: number;
  col: number;
  label: string;
  emoji: string;
  isStart?: boolean;
}

const QUESTIONS_PER_ROUND = 5;

const VEHICLE_GRID: GridCellItem[][] = [
  [
    { row: 0, col: 0, label: "START", emoji: "🚩", isStart: true },
    { row: 0, col: 1, label: "Pemadam", emoji: "🚒" },
    { row: 0, col: 2, label: "Skuter", emoji: "🛵" },
    { row: 0, col: 3, label: "Pesawat", emoji: "✈️" },
  ],
  [
    { row: 1, col: 0, label: "Kapal", emoji: "🚢" },
    { row: 1, col: 1, label: "Mobil Polisi", emoji: "🚓" },
    { row: 1, col: 2, label: "Truk Molen", emoji: "🚚" },
    { row: 1, col: 3, label: "Truk Paket", emoji: "📦" },
  ],
  [
    { row: 2, col: 0, label: "Ambulans", emoji: "🚑" },
    { row: 2, col: 1, label: "Truk Derek", emoji: "🛻" },
    { row: 2, col: 2, label: "Helikopter", emoji: "🚁" },
    { row: 2, col: 3, label: "Kereta Api", emoji: "🚂" },
  ],
];

const ALL_VEHICLES: GridCellItem[] = VEHICLE_GRID.flat().filter((c) => !c.isStart);

interface AlgoChoice {
  id: "a" | "b" | "c";
  label: string;
  emoji: string;
}

interface AlgoQuestion {
  id: string;
  arrows: DirArrow[];
  endRow: number;
  endCol: number;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  didYouKnow: string;
  options: AlgoChoice[];
}

const WARMUP_K12: AlgoQuestion[] = [
  {
    id: "aa-3",
    arrows: ["→", "→", "→", "↓"],
    endRow: 1,
    endCol: 3,
    correctOptionId: "b",
    pythonToast: 'jalankan(langkah) == "Truk Paket" ✓',
    didYouKnow: "Mengikuti urutan panah satu per satu adalah cara kerja algoritma di komputer!",
    options: [
      { id: "a", label: "Pesawat", emoji: "✈️" },
      { id: "b", label: "Truk Paket", emoji: "📦" },
      { id: "c", label: "Kereta Api", emoji: "🚂" },
    ],
  },
  {
    id: "aa-4",
    arrows: ["↓", "→", "↓", "←"],
    endRow: 2,
    endCol: 0,
    correctOptionId: "c",
    pythonToast: 'jalankan(langkah) == "Ambulans" ✓',
    didYouKnow: "Setiap panah memindahkan posisi kita tepat 1 kotak!",
    options: [
      { id: "a", label: "Truk Derek", emoji: "🛻" },
      { id: "b", label: "Kapal", emoji: "🚢" },
      { id: "c", label: "Ambulans", emoji: "🚑" },
    ],
  },
  {
    id: "aa-2",
    arrows: ["↓", "↓", "→", "→", "→"],
    endRow: 2,
    endCol: 3,
    correctOptionId: "a",
    pythonToast: 'jalankan(langkah) == "Kereta Api" ✓',
    didYouKnow: "Di Python, langkah berulang ke kanan ditulis dengan perulangan (loop)!",
    options: [
      { id: "a", label: "Kereta Api", emoji: "🚂" },
      { id: "b", label: "Helikopter", emoji: "🚁" },
      { id: "c", label: "Truk Paket", emoji: "📦" },
    ],
  },
  {
    id: "aa-1",
    arrows: ["→", "→", "↓", "←", "↓", "→"],
    endRow: 2,
    endCol: 2,
    correctOptionId: "c",
    pythonToast: 'jalankan(langkah) == "Helikopter" ✓',
    didYouKnow: "Mengikuti arah panah kanan, kiri, atas, bawah melatih ketelitian urutan instruksi!",
    options: [
      { id: "a", label: "Mobil Polisi", emoji: "🚓" },
      { id: "b", label: "Truk Derek", emoji: "🛻" },
      { id: "c", label: "Helikopter", emoji: "🚁" },
    ],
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

function computePathCoords(arrows: DirArrow[]): { row: number; col: number }[] {
  const path: { row: number; col: number }[] = [{ row: 0, col: 0 }];
  let r = 0;
  let c = 0;
  for (const a of arrows) {
    if (a === "→") c += 1;
    else if (a === "←") c -= 1;
    else if (a === "↓") r += 1;
    else if (a === "↑") r -= 1;
    path.push({ row: r, col: c });
  }
  return path;
}

function build50AlgoQuestions(grade: GradeLevel): AlgoQuestion[] {
  const baseSeed = grade === "1-2" ? 18101 : grade === "3-4" ? 18301 : 18501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const questions: AlgoQuestion[] = [];

  const pushUnique = (q: AlgoQuestion): boolean => {
    const sig = q.arrows.join("");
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
  while (questions.length < 50 && guard < 6000) {
    guard++;
    const qNum = questions.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    let minSteps = 3;
    let maxSteps = 4;
    let allowBackTurns = false;

    if (grade === "1-2") {
      if (isEasy) {
        minSteps = 2;
        maxSteps = 4;
        allowBackTurns = false;
      } else if (isMedium) {
        minSteps = 4;
        maxSteps = 5;
        allowBackTurns = true;
      } else {
        minSteps = 5;
        maxSteps = 6;
        allowBackTurns = true;
      }
    } else if (grade === "3-4") {
      if (isEasy) {
        minSteps = 4;
        maxSteps = 5;
        allowBackTurns = true;
      } else if (isMedium) {
        minSteps = 5;
        maxSteps = 6;
        allowBackTurns = true;
      } else {
        minSteps = 6;
        maxSteps = 8;
        allowBackTurns = true;
      }
    } else {
      if (isEasy) {
        minSteps = 5;
        maxSteps = 6;
        allowBackTurns = true;
      } else if (isMedium) {
        minSteps = 6;
        maxSteps = 8;
        allowBackTurns = true;
      } else {
        minSteps = 7;
        maxSteps = 9;
        allowBackTurns = true;
      }
    }

    const stepsCount = seededInt(rng, minSteps, maxSteps);
    let r = 0;
    let c = 0;
    const arrows: DirArrow[] = [];
    let prevArrow: DirArrow | null = null;

    const opposite: Record<DirArrow, DirArrow> = {
      "→": "←",
      "←": "→",
      "↓": "↑",
      "↑": "↓",
    };

    for (let s = 0; s < stepsCount; s++) {
      const validDirs: DirArrow[] = [];
      if (c < 3) validDirs.push("→");
      if (r < 2) validDirs.push("↓");
      if (allowBackTurns && c > 0) validDirs.push("←");
      if (allowBackTurns && r > 0) validDirs.push("↑");

      const prevOpp = prevArrow ? opposite[prevArrow] : null;
      const filtered: DirArrow[] = prevOpp
        ? validDirs.filter((d) => d !== prevOpp)
        : validDirs;
      const pool: DirArrow[] = filtered.length > 0 ? filtered : validDirs;
      if (pool.length === 0) break;

      const pick: DirArrow = pool[seededInt(rng, 0, pool.length - 1)];
      arrows.push(pick);
      prevArrow = pick;
      if (pick === "→") c += 1;
      else if (pick === "←") c -= 1;
      else if (pick === "↓") r += 1;
      else if (pick === "↑") r -= 1;
    }

    if (r === 0 && c === 0) continue; // must not end on START
    if (arrows.length < minSteps) continue;

    const targetCell = VEHICLE_GRID[r][c];
    if (!targetCell || targetCell.isStart) continue;

    // Pick 2 distractors (closer for harder tiers)
    const neighbors = ALL_VEHICLES.filter(
      (v) =>
        !(v.row === r && v.col === c) &&
        Math.abs(v.row - r) + Math.abs(v.col - c) <= (isEasy && grade === "1-2" ? 4 : 2),
    );
    const distractorPool = shuffleDeterministic(
      neighbors.length >= 2 ? neighbors : ALL_VEHICLES.filter((v) => !(v.row === r && v.col === c)),
      baseSeed + guard * 23,
    );
    const d1 = distractorPool[0];
    const d2 = distractorPool[1];
    if (!d1 || !d2) continue;

    const rawOpts = shuffleDeterministic(
      [
        { label: targetCell.label, emoji: targetCell.emoji, isCorrect: true },
        { label: d1.label, emoji: d1.emoji, isCorrect: false },
        { label: d2.label, emoji: d2.emoji, isCorrect: false },
      ],
      baseSeed + guard * 31,
    );
    const ids: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: AlgoChoice[] = rawOpts.map((o, idx) => ({
      id: ids[idx],
      label: o.label,
      emoji: o.emoji,
    }));
    const correctIdx = rawOpts.findIndex((o) => o.isCorrect);
    const correctOptionId = ids[correctIdx >= 0 ? correctIdx : 0];

    pushUnique({
      id: `aa-${grade}-${qNum}`,
      arrows,
      endRow: r,
      endCol: c,
      correctOptionId,
      pythonToast: `jalankan(langkah) == "${targetCell.label}" ✓`,
      didYouKnow:
        arrows.length <= 4
          ? "Setiap panah memindahkan posisi kita tepat 1 kotak dari START!"
          : `Jalur ${arrows.length} langkah ini melatih ketelitian mengikuti algoritma berurutan!`,
      options,
    });
  }

  return questions;
}

interface AlgoStage2Question {
  id: string;
  tag: string;
  prompt: string;
  highlightRow?: number;
  highlightCol?: number;
  choices: Array<{ id: string; label: string; emoji?: string }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildAlgoStage2Questions(grade: GradeLevel): AlgoStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "aa-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Dari START, 2 langkah ke kanan (→ →) sampai di Skuter (🛵)?"
        : "Cek Fakta: Dari START, langkah [→, →] berhenti tepat di Skuter (🛵).",
      highlightRow: 0,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Dua langkah ke kanan tiba di Skuter (🛵).",
      didYouKnow: "Di Python, posisi kanan bertambah +1 pada kolom!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "aa-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Helikopter (🚁) ada di baris bawah DAN di bawah Truk Molen (🚚)?"
        : "Cek Fakta Ganda: Helikopter (🚁) berada di baris paling bawah DAN tepat di bawah Truk Molen (🚚).",
      highlightCol: 2,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Helikopter memang ada di bawah Truk Molen.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua posisi sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "aa-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana kendaraan yang BUKAN berada di baris paling atas?"
        : "Pilih kendaraan yang BUKAN berada di baris paling atas!",
      highlightRow: 0,
      choices: [
        { id: "a", label: "Pemadam", emoji: "🚒" },
        { id: "b", label: "Pesawat", emoji: "✈️" },
        { id: "c", label: "Kapal", emoji: "🚢" },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Kapal (🚢) berada di baris tengah, jadi BUKAN baris atas.",
      didYouKnow: "Kata BUKAN dalam koding ditulis != (tidak sama dengan)!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "aa-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Ambulans (🚑) TIDAK berada di kolom paling kanan?"
        : "Pernyataan: Ambulans (🚑) TIDAK berada di kolom paling kanan.",
      highlightCol: 0,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Ambulans berada di kolom paling kiri, jadi memang TIDAK di kanan.",
      didYouKnow: 'Pernyataan "TIDAK di kolom kanan" ditulis col != 3 (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "aa-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana kendaraan yang BUKAN di baris bawah, tapi di kolom paling kanan?"
        : "Pilih kendaraan yang BUKAN di baris bawah, TETAPI berada di kolom paling kanan!",
      highlightCol: 3,
      choices: [
        { id: "a", label: "Kereta Api", emoji: "🚂" },
        { id: "b", label: "Pesawat", emoji: "✈️" },
        { id: "c", label: "Mobil Polisi", emoji: "🚓" },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Pesawat (✈️) ada di baris atas (bukan bawah) dan kolom paling kanan.",
      didYouKnow: "Kita baru saja memakai syarat gabungan != dan == untuk mencari posisi!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ==========================================================================
 * MINI-GAME BONUS: Rute Kendaraan Kilat! 🧭 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface AlgoBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  arrows?: DirArrow[];
  highlightRow?: number;
  highlightCol?: number;
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    emoji?: string;
    isCorrect: boolean;
  }>;
}

function buildAlgoBonusChallenges(): AlgoBonusChallenge[] {
  const challenges: AlgoBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ikuti 2–3 panah singkat dari START
  const quickRoutes: DirArrow[][] = [
    ["→"],
    ["↓"],
    ["→", "→"],
    ["↓", "→"],
    ["→", "↓"],
  ];
  for (let i = 0; i < 5; i++) {
    const arrows = quickRoutes[i];
    const path = computePathCoords(arrows);
    const end = path[path.length - 1];
    const target = VEHICLE_GRID[end.row][end.col];
    const others = shuffleDeterministic(
      ALL_VEHICLES.filter((v) => !(v.row === target.row && v.col === target.col)),
      12100 + i * 19,
    );
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-0`, label: target.label, emoji: target.emoji, isCorrect: true },
        { id: `r1-${i}-1`, label: others[0].label, emoji: others[0].emoji, isCorrect: false },
        { id: `r1-${i}-2`, label: others[1].label, emoji: others[1].emoji, isCorrect: false },
      ],
      12120 + i * 23,
    );
    challenges.push({
      id: `aag-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk kendaraan tujuan setelah mengikuti panah dari START!",
      arrows,
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  const facts: Array<{ prompt: string; isTrue: boolean; row?: number; col?: number }> = [
    { prompt: "Benar atau Salah: Di sebelah kanan 🚩 START adalah Pemadam (🚒)?", isTrue: true, row: 0 },
    { prompt: "Benar atau Salah: Di bawah 🚩 START adalah Ambulans (🚑)?", isTrue: false, col: 0 },
    { prompt: "Benar atau Salah: Kereta Api (🚂) ada di pojok kanan bawah?", isTrue: true, row: 2 },
    { prompt: "Benar atau Salah: Pesawat (✈️) ada di baris paling bawah?", isTrue: false, row: 0 },
    { prompt: "Benar atau Salah: Mobil Polisi (🚓) ada di baris tengah?", isTrue: true, row: 1 },
  ];
  for (let i = 0; i < 5; i++) {
    const f = facts[i];
    challenges.push({
      id: `aag-2-${i + 1}`,
      round: 2,
      prompt: f.prompt,
      highlightRow: f.row,
      highlightCol: f.col,
      options: [
        { id: "true", label: "BENAR", isCorrect: f.isTrue },
        { id: "false", label: "SALAH", isCorrect: !f.isTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu besar + Petunjuk 💡
  const round3Specs: Array<{
    prompt: string;
    winner: GridCellItem;
    hint: string;
    row?: number;
    col?: number;
  }> = [
    {
      prompt: "Pilih kendaraan yang ada di baris paling atas DAN paling kanan!",
      winner: VEHICLE_GRID[0][3],
      hint: "Lihat baris paling atas, lalu geser ke kotak paling kanan!",
      row: 0,
    },
    {
      prompt: "Pilih kendaraan yang ada di baris paling bawah DAN paling kiri!",
      winner: VEHICLE_GRID[2][0],
      hint: "Lihat baris paling bawah di pojok kiri!",
      row: 2,
    },
    {
      prompt: "Pilih kendaraan yang ada tepat di bawah Pemadam (🚒)!",
      winner: VEHICLE_GRID[1][1],
      hint: "Temukan Pemadam (🚒) di baris atas, lalu turun 1 kotak!",
      col: 1,
    },
    {
      prompt: "Pilih kendaraan yang ada di antara Kapal (🚢) dan Truk Molen (🚚)!",
      winner: VEHICLE_GRID[1][1],
      hint: "Lihat baris tengah di antara Kapal dan Truk Molen!",
      row: 1,
    },
    {
      prompt: "Pilih kendaraan yang ada di pojok kanan bawah!",
      winner: VEHICLE_GRID[2][3],
      hint: "Lihat baris paling bawah dan kolom paling kanan!",
      col: 3,
    },
  ];
  for (let i = 0; i < 5; i++) {
    const spec = round3Specs[i];
    const others = shuffleDeterministic(
      ALL_VEHICLES.filter(
        (v) => !(v.row === spec.winner.row && v.col === spec.winner.col),
      ),
      12300 + i * 29,
    );
    const opts = shuffleDeterministic(
      [
        {
          id: `r3-${i}-0`,
          label: spec.winner.label,
          emoji: spec.winner.emoji,
          isCorrect: true,
        },
        { id: `r3-${i}-1`, label: others[0].label, emoji: others[0].emoji, isCorrect: false },
        { id: `r3-${i}-2`, label: others[1].label, emoji: others[1].emoji, isCorrect: false },
        { id: `r3-${i}-3`, label: others[2].label, emoji: others[2].emoji, isCorrect: false },
      ],
      12350 + i * 31,
    );
    challenges.push({
      id: `aag-3-${i + 1}`,
      round: 3,
      prompt: spec.prompt,
      highlightRow: spec.row,
      highlightCol: spec.col,
      hintText: spec.hint,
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

function AlgoritmaArahBonusGame({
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
  const challenges = useMemo(() => buildAlgoBonusChallenges(), []);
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
      saveGameBestScore("algoritma-arah", finalScore);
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
              key={`aag-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Rute Kilat Selesai! 🎮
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
            Amati peta kendaraan di bawah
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

        <div className="mx-auto max-w-sm rounded-2xl border border-indigo-200 bg-white p-2 shadow-xs">
          <div className="grid grid-cols-4 gap-1">
            {VEHICLE_GRID.flatMap((row) =>
              row.map((cell) => {
                const isHighlighted =
                  showHint &&
                  ((ch.highlightRow !== undefined && cell.row === ch.highlightRow) ||
                    (ch.highlightCol !== undefined && cell.col === ch.highlightCol));
                return (
                  <div
                    key={`aag-${cell.row}-${cell.col}`}
                    className={`flex flex-col items-center justify-center rounded-xl border p-1 ${
                      isHighlighted
                        ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                        : cell.isStart
                          ? "border-amber-400 bg-amber-50/70"
                          : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    <span className="text-lg leading-none sm:text-xl">{cell.emoji}</span>
                    <span className="mt-0.5 max-w-full truncate text-[8px] font-bold text-slate-600 sm:text-[9px]">
                      {cell.label}
                    </span>
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {ch.arrows && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {ch.arrows.map((arrow, aIdx) => (
              <span
                key={`aag-arr-${aIdx}`}
                className="inline-flex size-8 items-center justify-center rounded-xl border-2 border-sky-300 bg-white text-base font-black text-sky-900 shadow-xs"
              >
                {arrow}
              </span>
            ))}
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
              {opt.emoji && <span className="text-3xl leading-none">{opt.emoji}</span>}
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

export function AlgoritmaArahMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: AlgoritmaArahMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50AlgoQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildAlgoStage2Questions(gradeLevel), [gradeLevel]);

  const activeQuestions = useMemo(
    () =>
      gradeLevel === "5-6"
        ? stage1Questions.map((item, qIdx) => {
            const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
            const shuffled = shuffleDeterministic(item.options, qIdx + 81);
            let nextCorrect = item.correctOptionId;
            const relabeled = shuffled.map((o, i) => {
              const nextId = labels[i] ?? o.id;
              if (o.id === item.correctOptionId) nextCorrect = nextId;
              return { ...o, id: nextId };
            });
            return { ...item, options: relabeled, correctOptionId: nextCorrect };
          })
        : stage1Questions,
    [stage1Questions, gradeLevel],
  );

  const totalSteps = activeQuestions.length;
  const totalRounds = Math.ceil(totalSteps / QUESTIONS_PER_ROUND);

  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [showBonusTab, setShowBonusTab] = useState(false);

  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [s2Shaking, setS2Shaking] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [runnerStep, setRunnerStep] = useState<number>(0);
  const [showHint, setShowHint] = useState(false);
  const [refCollapsed, setRefCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:algoritma-arah:solved:${gradeLevel}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const countedCorrectRef = useRef<Set<string>>(new Set());

  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["algoritma-arah"] ?? 0);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:algoritma-arah:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const q = activeQuestions[idx];
  if (!q) return null;

  const isLast = idx === totalSteps - 1;
  const currentRound = Math.floor(idx / QUESTIONS_PER_ROUND) + 1;
  const roundStart = (currentRound - 1) * QUESTIONS_PER_ROUND + 1;
  const roundEnd = Math.min(currentRound * QUESTIONS_PER_ROUND, totalSteps);
  const solvedCount = idx + (status === "correct" ? 1 : 0);
  const progressPct = Math.round((solvedCount / totalSteps) * 100);
  const pathCoords = computePathCoords(q.arrows);
  const runnerCoord = pathCoords[Math.min(runnerStep, pathCoords.length - 1)] ?? { row: 0, col: 0 };
  const finishedWalk = status === "correct" && runnerStep >= q.arrows.length;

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
      const saved = saveGameBestScore("algoritma-arah", nextScore);
      setBestScore(saved.bestScore);
    } else {
      playStreakChimeSound(soundMuted, Math.max(1, streak));
    }

    if (isFinalCelebration) {
      setCelebrateKey((k) => k + 1);
      playWinSound(soundMuted, false);
    } else {
      setBurstKey((k) => k + 1);
    }
  };

  const startAlgoWalk = (arrowsLen: number) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (prefersReducedMotion) {
      setRunnerStep(arrowsLen);
      return;
    }
    setRunnerStep(0);
    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      setRunnerStep(step);
      if (step >= arrowsLen) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, 220);
  };

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (status === "correct") return;
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      setStatus("correct");
      startAlgoWalk(q.arrows.length);
      registerCorrect(q.id, isLast, true);
    } else {
      playSoftBoopSound(soundMuted);
      setStatus("wrong");
      setStreak(0);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 320);
    }
  };

  const handleNextOrFinish = () => {
    setShowHint(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (isLast) {
      const saved = saveGameBestScore("algoritma-arah", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setRunnerStep(0);
    }
  };

  const q2 = stage2Questions[s2Idx];
  const isLastS2 = s2Idx === stage2Questions.length - 1;
  const s2ProgressPct = Math.round(
    ((s2Idx + (s2Status === "correct" ? 1 : 0)) / stage2Questions.length) * 100,
  );

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-0.5 sm:p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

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
            Tahap 1: 50 Soal Arah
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
          <AlgoritmaArahBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onCelebrate={() => setCelebrateKey((k) => k + 1)}
            onBackToMission={() => {
              setShowBonusTab(false);
              setBestScore(loadGameBestScores()["algoritma-arah"] ?? 0);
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
                  Amati peta kendaraan di bawah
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

              <div className="mx-auto max-w-sm rounded-2xl border border-purple-200 bg-white p-2.5 shadow-xs sm:p-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {VEHICLE_GRID.flatMap((row) =>
                    row.map((cell) => {
                      const isHighlighted =
                        showHint &&
                        ((q2.highlightRow !== undefined && cell.row === q2.highlightRow) ||
                          (q2.highlightCol !== undefined && cell.col === q2.highlightCol));
                      return (
                        <div
                          key={`s2v-${cell.row}-${cell.col}`}
                          className={`flex flex-col items-center justify-center rounded-xl border p-1.5 transition-all ${
                            isHighlighted
                              ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                              : cell.isStart
                                ? "border-amber-400 bg-amber-50/70"
                                : "border-slate-200 bg-slate-50/60"
                          }`}
                        >
                          <span className="text-xl leading-none">{cell.emoji}</span>
                          <span className="mt-0.5 max-w-full truncate text-[9px] font-bold text-slate-600">
                            {cell.label}
                          </span>
                        </div>
                      );
                    }),
                  )}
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
                        onWrongAttempt();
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
                    {ch.emoji && <span className="text-3xl leading-none">{ch.emoji}</span>}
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
                        const saved = saveGameBestScore("algoritma-arah", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:algoritma-arah:stage2:${gradeLevel}`,
                            JSON.stringify({ done: true, score: finalScore }),
                          );
                        } catch {
                          // Ignore storage errors
                        }
                        onAllSolved();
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
                  {idx + 1}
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
                      if (timerRef.current) window.clearInterval(timerRef.current);
                      setIdx(rIdx * QUESTIONS_PER_ROUND);
                      setSelectedId(null);
                      setStatus("idle");
                      setRunnerStep(0);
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

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-400 transition-all duration-500 ease-out"
              />
            </div>

            {/* Collapsible Compact Direction Reference Strip */}
            <div className="w-full min-w-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-xs sm:px-3 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-extrabold text-slate-700 sm:text-xs">
                  🔍 Acuan Arah Panah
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
                    → Kanan
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    ← Kiri
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    ↓ Bawah
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-0.5">
                    ↑ Atas
                  </span>
                </div>
              )}
            </div>

            {/* Grid & Arrow Sequence Card */}
            <div
              key={q.id}
              className="animate-slide-fade-in space-y-3 rounded-3xl border-2 border-slate-200 bg-gradient-to-b from-sky-50/70 via-white to-amber-50/40 p-3 shadow-sm sm:p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-extrabold text-sky-800">
                  <Compass className="size-3.5" />
                  <span>Mulai dari START (🚩)</span>
                </div>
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

              {showHint && (
                <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
                </div>
              )}

              {/* 3x4 Vehicle Grid */}
              <div className="mx-auto max-w-md rounded-2xl border-2 border-sky-200 bg-white p-2 shadow-inner sm:p-3">
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {VEHICLE_GRID.flatMap((row) =>
                    row.map((cell) => {
                      const isRunnerHere =
                        status === "correct" &&
                        runnerCoord.row === cell.row &&
                        runnerCoord.col === cell.col;
                      const isDestination =
                        finishedWalk && cell.row === q.endRow && cell.col === q.endCol;
                      const isOnHintPath =
                        showHint &&
                        pathCoords.some((p) => p.row === cell.row && p.col === cell.col);
                      const visitedIdx = pathCoords.findIndex(
                        (p, pIdx) => pIdx <= runnerStep && p.row === cell.row && p.col === cell.col,
                      );
                      const isVisited = status === "correct" && visitedIdx >= 0;

                      return (
                        <div
                          key={`${cell.row}-${cell.col}`}
                          className={`relative flex flex-col items-center justify-center rounded-xl border-2 p-1.5 transition-all duration-200 sm:p-2 ${
                            isDestination
                              ? "animate-pop-in border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200"
                              : isRunnerHere
                                ? "border-sky-500 bg-sky-100 ring-2 ring-sky-300"
                                : isVisited
                                  ? "border-emerald-300 bg-emerald-50/70"
                                  : isOnHintPath
                                    ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                                    : cell.isStart
                                      ? `border-amber-400 bg-amber-50/80 ${
                                          status !== "correct" && !prefersReducedMotion
                                            ? "animate-target-pulse-glow"
                                            : ""
                                        }`
                                      : "border-slate-200 bg-slate-50/60"
                          }`}
                        >
                          <span className="text-xl leading-none sm:text-2xl">{cell.emoji}</span>
                          <span className="mt-1 max-w-full truncate text-[9px] font-extrabold text-slate-700 sm:text-[10px]">
                            {cell.label}
                          </span>
                          {isRunnerHere && !isDestination && (
                            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-sky-600 text-[9px] font-black text-white shadow">
                              🤖
                            </span>
                          )}
                        </div>
                      );
                    }),
                  )}
                </div>
              </div>

              {/* Arrow Sequence Display */}
              <div className="space-y-1.5 text-center">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Urutan Langkah Panah
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {q.arrows.map((arrow, aIdx) => {
                    const isActiveArrow = status === "correct" && aIdx < runnerStep;
                    return (
                      <span
                        key={`${q.id}-a-${aIdx}`}
                        className={`inline-flex size-9 items-center justify-center rounded-xl border-2 text-lg font-black shadow-xs transition-all sm:size-10 sm:text-xl ${
                          isActiveArrow
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : showHint
                              ? "border-amber-400 bg-amber-50 text-amber-900"
                              : "border-sky-300 bg-white text-sky-900"
                        }`}
                      >
                        {arrow}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
              <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                {isBasic
                  ? "Ikuti panah dari START! Sampai di kendaraan apa?"
                  : "Ikuti urutan panah dari START untuk menemukan kendaraan tujuan!"}
              </p>
            </div>

            {/* 3 Option Cards */}
            <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                    className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-[5px] p-3 text-center transition-all duration-200 ${
                      isCorrect
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                        : isWrong
                          ? "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200"
                          : "border-slate-200 border-b-slate-300 bg-white hover:-translate-y-1 hover:border-sky-400 hover:bg-sky-50/40 active:scale-95"
                    } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                  >
                    {isCorrect && !prefersReducedMotion && (
                      <span
                        aria-hidden="true"
                        className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                      />
                    )}
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : isWrong
                              ? "bg-rose-500 text-white"
                              : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {opt.id}
                      </span>
                      {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                    </div>
                    <span className="text-3xl leading-none">{opt.emoji}</span>
                    <span className="text-sm font-extrabold text-slate-800">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Feedback */}
            {status === "correct" && (
              <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                <p className="text-xs font-extrabold sm:text-sm">
                  Hebat! Jawabanmu tepat sekali! Robot tiba di tujuan!
                </p>
                {isBasic ? (
                  <div className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                    <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                    {q.didYouKnow}
                  </div>
                ) : (
                  <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                    {q.pythonToast}
                  </p>
                )}
              </div>
            )}

            {status === "wrong" && (
              <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
                <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                <p>Hampir benar! Coba cek lagi pelan-pelan ya.</p>
              </div>
            )}

            {/* Action Button */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {status === "correct" ? (
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  {isLast ? (
                    <>
                      <Sparkles className="size-4" />
                      Lanjut ke Tahap 2!
                    </>
                  ) : (
                    <>
                      Lanjut Soal Berikutnya
                      <ChevronRight className="size-4" />
                    </>
                  )}
                </button>
              ) : (
                <p className="text-center text-xs font-semibold text-slate-500">
                  Ketuk pilihan kendaraan (a, b, atau c) yang benar di atas ya!
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
