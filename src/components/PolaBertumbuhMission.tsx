import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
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

interface PolaBertumbuhMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

type PatternSpec =
  | { kind: "inv-circles"; rows: number[] }
  | { kind: "inv-v" }
  | { kind: "stairs"; heights: number[] }
  | { kind: "stars"; count: number }
  | { kind: "tower"; floors: number }
  | { kind: "dot-grid"; rows: number; cols: number };

const TOWER_COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#06b6d4"];

function PatternVisualSvg({
  spec,
  sizeClass = "size-16 sm:size-20",
}: {
  spec: PatternSpec;
  sizeClass?: string;
}) {
  if (spec.kind === "inv-circles") {
    const r = 6.5;
    const gapX = 16;
    const gapY = 15;
    const totalRows = spec.rows.length;
    const startY = 50 - ((totalRows - 1) * gapY) / 2;

    return (
      <svg
        viewBox="0 0 84 84"
        className={`${sizeClass} h-auto max-w-full shrink-0`}
        aria-label="Segitiga lingkaran"
      >
        {spec.rows.map((cnt, rIdx) => {
          const y = startY + rIdx * gapY;
          const startX = 42 - ((cnt - 1) * gapX) / 2;
          return Array.from({ length: cnt }, (_, cIdx) => (
            <circle
              key={`${rIdx}-${cIdx}`}
              cx={startX + cIdx * gapX}
              cy={y}
              r={r}
              fill="#d9a363"
              stroke="#78350f"
              strokeWidth="1.5"
            />
          ));
        })}
      </svg>
    );
  }

  if (spec.kind === "inv-v") {
    const pts: [number, number][] = [
      [18, 20],
      [66, 20],
      [26, 36],
      [58, 36],
      [34, 52],
      [50, 52],
      [42, 68],
    ];
    return (
      <svg
        viewBox="0 0 84 84"
        className={`${sizeClass} h-auto max-w-full shrink-0`}
        aria-label="Pola V berlubang"
      >
        {pts.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={6.5}
            fill="#d9a363"
            stroke="#78350f"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    );
  }

  if (spec.kind === "stairs") {
    const cell = 12;
    const gap = 2;
    const cols = spec.heights.length;
    const startX = 42 - (cols * (cell + gap) - gap) / 2;
    const baseY = 74;

    return (
      <svg
        viewBox="0 0 84 84"
        className={`${sizeClass} h-auto max-w-full shrink-0`}
        aria-label="Tangga kotak"
      >
        {spec.heights.map((h, cIdx) =>
          Array.from({ length: h }, (_, rIdx) => (
            <rect
              key={`${cIdx}-${rIdx}`}
              x={startX + cIdx * (cell + gap)}
              y={baseY - (rIdx + 1) * (cell + gap)}
              width={cell}
              height={cell}
              rx="2.5"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.5"
            />
          )),
        )}
      </svg>
    );
  }

  if (spec.kind === "stars") {
    const perRow = 4;
    return (
      <svg
        viewBox="0 0 84 84"
        className={`${sizeClass} h-auto max-w-full shrink-0`}
        aria-label={`${spec.count} bintang`}
      >
        {Array.from({ length: spec.count }, (_, idx) => {
          const row = Math.floor(idx / perRow);
          const col = idx % perRow;
          const cx = 16 + col * 17;
          const cy = spec.count > 8 ? 22 + row * 19 : spec.count > 4 ? 30 + row * 24 : 42;
          return (
            <polygon
              key={idx}
              transform={`translate(${cx} ${cy})`}
              points="0,-7 2,-2 7,-2 3,1 4.5,6 0,3 -4.5,6 -3,1 -7,-2 -2,-2"
              fill="#facc15"
              stroke="#b45309"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    );
  }

  if (spec.kind === "tower") {
    const h = 10;
    const gap = 2;
    const baseY = 76;
    return (
      <svg
        viewBox="0 0 84 84"
        className={`${sizeClass} h-auto max-w-full shrink-0`}
        aria-label={`Menara ${spec.floors} lantai`}
      >
        {Array.from({ length: spec.floors }, (_, i) => (
          <rect
            key={i}
            x="24"
            y={baseY - (i + 1) * (h + gap)}
            width="36"
            height={h}
            rx="3"
            fill={TOWER_COLORS[i % TOWER_COLORS.length]}
            stroke="#1e293b"
            strokeWidth="1.4"
          />
        ))}
      </svg>
    );
  }

  // dot-grid
  const gap = 13;
  const startX = 42 - ((spec.cols - 1) * gap) / 2;
  const startY = 42 - ((spec.rows - 1) * gap) / 2;
  return (
    <svg
      viewBox="0 0 84 84"
      className={`${sizeClass} h-auto max-w-full shrink-0`}
      aria-label={`Grid ${spec.rows} kali ${spec.cols}`}
    >
      {Array.from({ length: spec.rows }, (_, r) =>
        Array.from({ length: spec.cols }, (_, c) => (
          <circle
            key={`${r}-${c}`}
            cx={startX + c * gap}
            cy={startY + r * gap}
            r="4.6"
            fill="#8b5cf6"
            stroke="#4c1d95"
            strokeWidth="1.3"
          />
        )),
      )}
    </svg>
  );
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

interface PatternOption {
  id: "a" | "b" | "c";
  spec?: PatternSpec;
  label?: string;
}

interface Stage1PatternQuestion {
  id: string;
  tierLabel: string;
  title: string;
  steps: Array<PatternSpec | null>; // null means [?] slot
  winningSpec: PatternSpec;
  prompt: string;
  options: PatternOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
}

function makeNumericOptions(correct: number, spread: number, seed: number): {
  options: PatternOption[];
  correctOptionId: "a" | "b" | "c";
} {
  const d1 = correct - spread >= 1 ? correct - spread : correct + spread + 1;
  const d2 = correct + spread;
  const raw = shuffleDeterministic(
    [
      { label: String(correct), isCorrect: true },
      { label: String(d1), isCorrect: false },
      { label: String(d2 === d1 ? d2 + 1 : d2), isCorrect: false },
    ],
    seed,
  );
  const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
  let correctOptionId: "a" | "b" | "c" = "a";
  const options = raw.map((o, i) => {
    const id = ids[i];
    if (o.isCorrect) correctOptionId = id;
    return { id, label: o.label };
  });
  return { options, correctOptionId };
}

function build50PatternQuestions(grade: GradeLevel): Stage1PatternQuestion[] {
  const baseSeed = grade === "1-2" ? 1121 : grade === "3-4" ? 3124 : 5126;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1PatternQuestion[] = [];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1600) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 19;
    const family = index % 5;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): Pola +1 atau +2, pengecoh jelas berbeda
        const start = seededInt(rng, 1, 2);
        if (family === 0) {
          const s1: PatternSpec = { kind: "tower", floors: start };
          const s2: PatternSpec = { kind: "tower", floors: start + 1 };
          const s3: PatternSpec = { kind: "tower", floors: start + 2 };
          const ans: PatternSpec = { kind: "tower", floors: start + 3 };
          const sig = `12-easy-tower-${start}-${index}`;
          if (seen.has(sig)) continue;
          const raw = shuffleDeterministic(
            [
              { spec: ans, ok: true },
              { spec: { kind: "tower", floors: start } as PatternSpec, ok: false },
              { spec: { kind: "tower", floors: start + 4 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Mudah",
            title: "Menara Blok (+1 Lantai)",
            steps: [s1, s2, s3, null],
            winningSpec: ans,
            prompt: "Gambar ke-4 setelah ini yang mana ya?",
            options,
            correctOptionId,
            hintText: "Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!",
            okFeedback: `Hebat! Jawabanmu tepat sekali! Menara bertambah 1 lantai menjadi ${start + 3}.`,
            didYouKnow: "Pola yang bertambah +1 setiap langkah di komputer memakai perulangan (for)!",
            pythonToast: `menara = range(${start}, ${start + 4}) ✓`,
          });
        } else if (family === 1) {
          const step = index % 2 === 0 ? 1 : 2;
          const c1 = start;
          const c2 = start + step;
          const c3 = start + step * 2;
          const c4 = start + step * 3;
          const sig = `12-easy-stars-${c1}-${step}-${index}`;
          if (seen.has(sig)) continue;
          const raw = shuffleDeterministic(
            [
              { spec: { kind: "stars", count: c4 } as PatternSpec, ok: true },
              { spec: { kind: "stars", count: c2 } as PatternSpec, ok: false },
              { spec: { kind: "stars", count: c4 + 2 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Mudah",
            title: `Baris Bintang (+${step})`,
            steps: [
              { kind: "stars", count: c1 },
              { kind: "stars", count: c2 },
              { kind: "stars", count: c3 },
              null,
            ],
            winningSpec: { kind: "stars", count: c4 },
            prompt: "Gambar ke-4 setelah ini yang mana ya?",
            options,
            correctOptionId,
            hintText: `Hitung bintangnya: ${c1} → ${c2} → ${c3} → tambah +${step} lagi!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Jumlah bintang ke-4 adalah ${c4}.`,
            didYouKnow: `Bertambah +${step} di setiap langkah membentuk barisan [${c1}, ${c2}, ${c3}, ${c4}]!`,
            pythonToast: `bintang = [${c1}, ${c2}, ${c3}, ${c4}] ✓`,
          });
        } else if (family === 2) {
          const sig = `12-easy-stairs-${index}`;
          if (seen.has(sig)) continue;
          const ans: PatternSpec = { kind: "stairs", heights: [1, 2, 3, 4] };
          const raw = shuffleDeterministic(
            [
              { spec: ans, ok: true },
              { spec: { kind: "stairs", heights: [1, 2] } as PatternSpec, ok: false },
              { spec: { kind: "stairs", heights: [2, 2, 2] } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Mudah",
            title: "Tangga Kotak (+1 Kolom)",
            steps: [
              { kind: "stairs", heights: [1] },
              { kind: "stairs", heights: [1, 2] },
              { kind: "stairs", heights: [1, 2, 3] },
              null,
            ],
            winningSpec: ans,
            prompt: "Gambar ke-4 setelah ini yang mana ya?",
            options,
            correctOptionId,
            hintText: "Setiap langkah tangga bertambah 1 kolom lebih tinggi di sebelah kanan!",
            okFeedback: "Hebat! Jawabanmu tepat sekali! Tangga ke-4 punya tinggi [1, 2, 3, 4].",
            didYouKnow: "Daftar tinggi tangga ditulis [1, 2, 3, 4]!",
            pythonToast: "tangga = [1, 2, 3, 4] ✓",
          });
        } else if (family === 3) {
          const sig = `12-easy-circles-${index}`;
          if (seen.has(sig)) continue;
          const ans: PatternSpec = { kind: "inv-circles", rows: [4, 3, 2, 1] };
          const raw = shuffleDeterministic(
            [
              { spec: ans, ok: true },
              { spec: { kind: "inv-circles", rows: [2, 1] } as PatternSpec, ok: false },
              { spec: { kind: "inv-v" } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Mudah",
            title: "Segitiga Lingkaran Terbalik",
            steps: [
              { kind: "inv-circles", rows: [1] },
              { kind: "inv-circles", rows: [2, 1] },
              { kind: "inv-circles", rows: [3, 2, 1] },
              null,
            ],
            winningSpec: ans,
            prompt: "Gambar ke-4 setelah ini yang mana ya?",
            options,
            correctOptionId,
            hintText: "Baris paling atas bertambah 1 lingkaran dan penuh tanpa lubang!",
            okFeedback: "Hebat! Jawabanmu tepat sekali!",
            didYouKnow: "Pola segitiga bertambah 1 baris di atasnya: [4, 3, 2, 1].",
            pythonToast: "pola_4 = [4, 3, 2, 1] ✓",
          });
        } else {
          const sig = `12-easy-grid-${index}`;
          if (seen.has(sig)) continue;
          const ans: PatternSpec = { kind: "dot-grid", rows: 4, cols: 4 };
          const raw = shuffleDeterministic(
            [
              { spec: ans, ok: true },
              { spec: { kind: "dot-grid", rows: 2, cols: 2 } as PatternSpec, ok: false },
              { spec: { kind: "dot-grid", rows: 1, cols: 4 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Mudah",
            title: "Persegi Titik (1×1 → 4×4)",
            steps: [
              { kind: "dot-grid", rows: 1, cols: 1 },
              { kind: "dot-grid", rows: 2, cols: 2 },
              { kind: "dot-grid", rows: 3, cols: 3 },
              null,
            ],
            winningSpec: ans,
            prompt: "Gambar ke-4 setelah ini yang mana ya?",
            options,
            correctOptionId,
            hintText: "Setiap langkah membentuk kotak sama sisi: 1×1, 2×2, 3×3, lalu 4×4!",
            okFeedback: "Hebat! Jawabanmu tepat sekali! Kotak ke-4 berukuran 4×4.",
            didYouKnow: "4 baris × 4 kolom = 16 titik!",
            pythonToast: "persegi = 4 * 4 ✓",
          });
        }
      } else if (index < 35) {
        // Soal 16-35 (Sedang): pengecoh lebih dekat (±1)
        const start = seededInt(rng, 2, 4);
        const step = seededInt(rng, 1, 2);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const c4 = start + step * 3;
        const sig = `12-med-${family}-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        if (family % 2 === 0 && c4 <= 10) {
          const raw = shuffleDeterministic(
            [
              { spec: { kind: "stars", count: c4 } as PatternSpec, ok: true },
              { spec: { kind: "stars", count: c4 - 1 } as PatternSpec, ok: false },
              { spec: { kind: "stars", count: c4 + 1 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Sedang",
            title: `Pola Bintang (+${step})`,
            steps: [
              { kind: "stars", count: c1 },
              { kind: "stars", count: c2 },
              { kind: "stars", count: c3 },
              null,
            ],
            winningSpec: { kind: "stars", count: c4 },
            prompt: "Hitung teliti! Gambar bintang ke-4 yang mana?",
            options,
            correctOptionId,
            hintText: `Dari ${c3}, tambah +${step} bintang lagi!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${c4} bintang.`,
            didYouKnow: `${c3} + ${step} = ${c4}!`,
            pythonToast: `bintang_4 == ${c4} ✓`,
          });
        } else {
          const f1 = seededInt(rng, 1, 2);
          const f4 = f1 + 3;
          const raw = shuffleDeterministic(
            [
              { spec: { kind: "tower", floors: f4 } as PatternSpec, ok: true },
              { spec: { kind: "tower", floors: f4 - 1 } as PatternSpec, ok: false },
              { spec: { kind: "tower", floors: f4 + 1 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Sedang",
            title: "Menara Blok (+1 Lantai)",
            steps: [
              { kind: "tower", floors: f1 },
              { kind: "tower", floors: f1 + 1 },
              { kind: "tower", floors: f1 + 2 },
              null,
            ],
            winningSpec: { kind: "tower", floors: f4 },
            prompt: "Hitung lantainya! Menara ke-4 yang mana?",
            options,
            correctOptionId,
            hintText: `Langkah 3 punya ${f1 + 2} lantai, jadi langkah 4 punya ${f4} lantai!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Menara ke-4 punya ${f4} lantai.`,
            didYouKnow: `Setiap langkah menambah +1 lantai ke menara.`,
            pythonToast: `lantai_4 == ${f4} ✓`,
          });
        }
      } else {
        // Soal 36-50 (Susah): Posisi target (?) di tengah atau tebak angka langkah ke-4
        const start = seededInt(rng, 1, 3);
        const step = seededInt(rng, 2, 3);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const c4 = start + step * 3;
        const askMiddle = index % 2 === 0;
        const sig = `12-hard-${askMiddle ? "mid" : "num"}-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        if (askMiddle && c4 <= 12) {
          const raw = shuffleDeterministic(
            [
              { spec: { kind: "stars", count: c3 } as PatternSpec, ok: true },
              { spec: { kind: "stars", count: c3 - 1 } as PatternSpec, ok: false },
              { spec: { kind: "stars", count: c3 + 1 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Tantangan • Isi Tengah",
            title: "Lengkapi Langkah ke-3!",
            steps: [
              { kind: "stars", count: c1 },
              { kind: "stars", count: c2 },
              null,
              { kind: "stars", count: c4 },
            ],
            winningSpec: { kind: "stars", count: c3 },
            prompt: "Kotak ke-3 yang hilang isinya berapa bintang ya?",
            options,
            correctOptionId,
            hintText: `Pola bertambah +${step}: ${c1} → ${c2} → [?] → ${c4}.`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Di tengah ada ${c3} bintang.`,
            didYouKnow: `Menebak bagian tengah pola membantu kita mengecek urutan data!`,
            pythonToast: `langkah_3 == ${c3} ✓`,
          });
        } else {
          const { options, correctOptionId } = makeNumericOptions(c4, 1, qSeed);
          seen.add(sig);
          list.push({
            id: `pb-12-${index + 1}`,
            tierLabel: "Tantangan • Hitung Cepat",
            title: `Pola Bintang (+${step})`,
            steps: [
              { kind: "stars", count: c1 },
              { kind: "stars", count: c2 },
              { kind: "stars", count: c3 },
              null,
            ],
            winningSpec: { kind: "stars", count: c4 },
            prompt: "Berapa jumlah bintang di langkah ke-4?",
            options,
            correctOptionId,
            hintText: `Tambahkan ${step} ke jumlah bintang langkah ke-3 (${c3} + ${step})!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! ${c3} + ${step} = ${c4}.`,
            didYouKnow: `Dalam Python: ${c1} + 3 * ${step} == ${c4}.`,
            pythonToast: `${c3} + ${step} == ${c4} ✓`,
          });
        }
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): Pola inti Misi 12
        const start = seededInt(rng, 1, 3);
        const step = seededInt(rng, 2, 3);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const c4 = start + step * 3;
        const sig = `34-easy-${family}-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        if (family % 2 === 0 && c4 <= 12) {
          const raw = shuffleDeterministic(
            [
              { spec: { kind: "stars", count: c4 } as PatternSpec, ok: true },
              { spec: { kind: "stars", count: c4 - 1 } as PatternSpec, ok: false },
              { spec: { kind: "stars", count: c4 + 1 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-34-${index + 1}`,
            tierLabel: "Mudah",
            title: `Pola Bintang (+${step})`,
            steps: [
              { kind: "stars", count: c1 },
              { kind: "stars", count: c2 },
              { kind: "stars", count: c3 },
              null,
            ],
            winningSpec: { kind: "stars", count: c4 },
            prompt: "Amati pola yang bertambah di setiap langkah, lalu pilih bentuk ke-4!",
            options,
            correctOptionId,
            hintText: `Setiap langkah bertambah +${step} bintang.`,
            okFeedback: `Hebat! Jawabanmu tepat sekali!`,
            didYouKnow: `bintang = [${c1}, ${c2}, ${c3}, ${c4}].`,
            pythonToast: `bintang = [${c1}, ${c2}, ${c3}, ${c4}] ✓`,
          });
        } else {
          const ans: PatternSpec = { kind: "dot-grid", rows: 4, cols: 4 };
          const raw = shuffleDeterministic(
            [
              { spec: ans, ok: true },
              { spec: { kind: "dot-grid", rows: 3, cols: 4 } as PatternSpec, ok: false },
              { spec: { kind: "dot-grid", rows: 4, cols: 3 } as PatternSpec, ok: false },
            ],
            qSeed,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            if (o.ok) correctOptionId = ids[i];
            return { id: ids[i], spec: o.spec };
          });
          seen.add(sig);
          list.push({
            id: `pb-34-${index + 1}`,
            tierLabel: "Mudah",
            title: "Persegi Titik (n × n)",
            steps: [
              { kind: "dot-grid", rows: 1, cols: 1 },
              { kind: "dot-grid", rows: 2, cols: 2 },
              { kind: "dot-grid", rows: 3, cols: 3 },
              null,
            ],
            winningSpec: ans,
            prompt: "Amati pola yang bertambah di setiap langkah, lalu pilih bentuk ke-4!",
            options,
            correctOptionId,
            hintText: "Baris dan kolomnya sama panjang: 1×1, 2×2, 3×3, lalu 4×4!",
            okFeedback: "Hebat! Jawabanmu tepat sekali!",
            didYouKnow: "persegi = 4 * 4 = 16 titik.",
            pythonToast: "persegi = 4 * 4 ✓",
          });
        }
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Total gabungan 3 langkah atau langkah ke-4 dalam angka
        const start = seededInt(rng, 1, 4);
        const step = seededInt(rng, 2, 4);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const total3 = c1 + c2 + c3;
        const sig = `34-med-sum-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        const { options, correctOptionId } = makeNumericOptions(total3, 2, qSeed);
        seen.add(sig);
        list.push({
          id: `pb-34-${index + 1}`,
          tierLabel: "Sedang • Hitung Total",
          title: `Total 3 Langkah (+${step})`,
          steps: [
            { kind: "stars", count: c1 },
            { kind: "stars", count: c2 },
            { kind: "stars", count: c3 },
            null,
          ],
          winningSpec: { kind: "stars", count: Math.min(12, c3 + step) },
          prompt: `Berapa TOTAL seluruh bintang dari langkah 1 + langkah 2 + langkah 3?`,
          options,
          correctOptionId,
          hintText: `Jumlahkan: ${c1} + ${c2} + ${c3}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${c1} + ${c2} + ${c3} = ${total3}.`,
          didYouKnow: `sum([${c1}, ${c2}, ${c3}]) == ${total3}.`,
          pythonToast: `sum([${c1}, ${c2}, ${c3}]) == ${total3} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Langkah ke-5 atau total titik grid
        const r1 = seededInt(rng, 1, 2);
        const r4 = r1 + 3;
        const dots4 = r4 * r4;
        const sig = `34-hard-dots-${r1}-${index}`;
        if (seen.has(sig)) continue;

        const { options, correctOptionId } = makeNumericOptions(dots4, 2, qSeed);
        seen.add(sig);
        list.push({
          id: `pb-34-${index + 1}`,
          tierLabel: "Tantangan • Grid Titik",
          title: "Jumlah Titik ke-4",
          steps: [
            { kind: "dot-grid", rows: r1, cols: r1 },
            { kind: "dot-grid", rows: r1 + 1, cols: r1 + 1 },
            { kind: "dot-grid", rows: r1 + 2, cols: r1 + 2 },
            null,
          ],
          winningSpec: { kind: "dot-grid", rows: r4, cols: r4 },
          prompt: `Ada berapa TOTAL titik pada gambar persegi langkah ke-4?`,
          options,
          correctOptionId,
          hintText: `Langkah ke-4 berukuran ${r4} × ${r4}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${r4} × ${r4} = ${dots4} titik.`,
          didYouKnow: `Bilangan kuadrat: ${r4} ** 2 == ${dots4}.`,
          pythonToast: `${r4} ** 2 == ${dots4} ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        const start = seededInt(rng, 2, 4);
        const step = seededInt(rng, 2, 3);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const c4 = start + step * 3;
        const sig = `56-easy-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        const { options, correctOptionId } = makeNumericOptions(c4, 1, qSeed);
        seen.add(sig);
        list.push({
          id: `pb-56-${index + 1}`,
          tierLabel: "Mudah • Ketelitian",
          title: `Barisan (+${step})`,
          steps: [
            { kind: "stars", count: c1 },
            { kind: "stars", count: c2 },
            { kind: "stars", count: c3 },
            null,
          ],
          winningSpec: { kind: "stars", count: Math.min(12, c4) },
          prompt: `Berapa nilai tepat pada langkah ke-4?`,
          options,
          correctOptionId,
          hintText: `Selisih antar langkah adalah +${step}.`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${c3} + ${step} = ${c4}.`,
          didYouKnow: `range(${c1}, ${c4 + 1}, ${step}) menghasilkan [${c1}, ${c2}, ${c3}, ${c4}].`,
          pythonToast: `langkah_4 == ${c4} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Prediksi langkah ke-5!
        const start = seededInt(rng, 1, 3);
        const step = seededInt(rng, 2, 4);
        const c1 = start;
        const c2 = start + step;
        const c3 = start + step * 2;
        const c5 = start + step * 4;
        const sig = `56-med-step5-${c1}-${step}-${index}`;
        if (seen.has(sig)) continue;

        const { options, correctOptionId } = makeNumericOptions(c5, step, qSeed);
        seen.add(sig);
        list.push({
          id: `pb-56-${index + 1}`,
          tierLabel: "Sedang • Lompat ke-5",
          title: `Prediksi Langkah ke-5 (+${step})`,
          steps: [
            { kind: "stars", count: c1 },
            { kind: "stars", count: c2 },
            { kind: "stars", count: c3 },
            null,
          ],
          winningSpec: { kind: "stars", count: Math.min(12, c3 + step) },
          prompt: `Jika pola terus bertambah +${step}, ada berapa bintang di langkah ke-5?`,
          options,
          correctOptionId,
          hintText: `Langkah 4 = ${c3 + step}, lalu tambah +${step} lagi untuk langkah 5!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! Langkah ke-5 berjumlah ${c5}.`,
          didYouKnow: `Rumus suku ke-n: ${c1} + (5 - 1) * ${step} == ${c5}.`,
          pythonToast: `${c1} + 4 * ${step} == ${c5} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Multi-langkah selisih kuadrat atau total 4 langkah segitiga
        const isDiff = index % 2 === 0;
        const sig = `56-hard-${isDiff ? "diff" : "tri"}-${index}`;
        if (seen.has(sig)) continue;

        if (isDiff) {
          const rA = seededInt(rng, 3, 5);
          const rB = rA - 2;
          const diff = rA * rA - rB * rB;
          const { options, correctOptionId } = makeNumericOptions(diff, 2, qSeed);
          seen.add(sig);
          list.push({
            id: `pb-56-${index + 1}`,
            tierLabel: "Tantangan • Multi-Langkah",
            title: "Selisih Persegi Titik",
            steps: [
              { kind: "dot-grid", rows: 1, cols: 1 },
              { kind: "dot-grid", rows: 2, cols: 2 },
              { kind: "dot-grid", rows: 3, cols: 3 },
              null,
            ],
            winningSpec: { kind: "dot-grid", rows: 4, cols: 4 },
            prompt: `Berapa selisih jumlah titik antara persegi ${rA}×${rA} dan persegi ${rB}×${rB}?`,
            options,
            correctOptionId,
            hintText: `Hitung (${rA} × ${rA}) dikurangi (${rB} × ${rB})!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! ${rA * rA} - ${rB * rB} = ${diff}.`,
            didYouKnow: `${rA}**2 - ${rB}**2 == ${diff}.`,
            pythonToast: `${rA}**2 - ${rB}**2 == ${diff} ✓`,
          });
        } else {
          const n = seededInt(rng, 4, 6);
          const triTotal = (n * (n + 1)) / 2;
          const { options, correctOptionId } = makeNumericOptions(triTotal, 2, qSeed);
          seen.add(sig);
          list.push({
            id: `pb-56-${index + 1}`,
            tierLabel: "Tantangan • Bilangan Segitiga",
            title: "Total Lingkaran Segitiga",
            steps: [
              { kind: "inv-circles", rows: [1] },
              { kind: "inv-circles", rows: [2, 1] },
              { kind: "inv-circles", rows: [3, 2, 1] },
              null,
            ],
            winningSpec: { kind: "inv-circles", rows: [4, 3, 2, 1] },
            prompt: `Jika pola berlanjut hingga ${n} baris, berapa TOTAL semua lingkarannya?`,
            options,
            correctOptionId,
            hintText: `Jumlahkan 1 + 2 + ... + ${n}!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Totalnya ${triTotal} lingkaran.`,
            didYouKnow: `sum(range(1, ${n + 1})) == ${triTotal}.`,
            pythonToast: `sum(range(1, ${n + 1})) == ${triTotal} ✓`,
          });
        }
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2: Cek Fakta & Negasi (5 Soal)
 * ========================================================================== */
interface PatternStage2Question {
  id: string;
  tag: string;
  prompt: string;
  steps: [PatternSpec, PatternSpec, PatternSpec];
  choices: Array<{ id: string; label: string; spec?: PatternSpec }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildPatternStage2Questions(grade: GradeLevel): PatternStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "pb-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Menara di langkah ke-3 punya 3 lantai?"
        : "Cek Fakta: Pada pola menara, langkah ke-3 memiliki 3 lantai.",
      steps: [
        { kind: "tower", floors: 1 },
        { kind: "tower", floors: 2 },
        { kind: "tower", floors: 3 },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Langkah ke-3 punya 3 lantai.",
      didYouKnow: "Di Python, daftar jumlah lantai menara bisa ditulis [1, 2, 3].",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "pb-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Bintang bertambah +2 tiap langkah DAN langkah ke-4 ada 8?"
        : "Cek Fakta Ganda: Bintang bertambah +2 tiap langkah DAN langkah ke-4 berjumlah 8.",
      steps: [
        { kind: "stars", count: 2 },
        { kind: "stars", count: 4 },
        { kind: "stars", count: 6 },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! 2 → 4 → 6 → 8 bintang.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua pernyataan sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "pb-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana gambar yang BUKAN hasil pola tangga (+1 kolom)?"
        : "Pilih gambar yang BUKAN kelanjutan pola tangga (+1 kolom)!",
      steps: [
        { kind: "stairs", heights: [1] },
        { kind: "stairs", heights: [1, 2] },
        { kind: "stairs", heights: [1, 2, 3] },
      ],
      choices: [
        { id: "a", label: "Pilihan A", spec: { kind: "stairs", heights: [1, 2, 3, 4] } },
        { id: "b", label: "Pilihan B", spec: { kind: "stairs", heights: [1, 2, 4] } },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Pilihan B melompat dari 2 ke 4 (tidak ada 3), jadi BUKAN polanya.",
      didYouKnow: "Mendeteksi data yang tidak sesuai pola adalah cara komputer menemukan error!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "pb-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Langkah ke-3 di pola menara TIDAK punya 5 lantai?"
        : "Pernyataan: Langkah ke-3 di pola menara TIDAK memiliki 5 lantai.",
      steps: [
        { kind: "tower", floors: 1 },
        { kind: "tower", floors: 2 },
        { kind: "tower", floors: 3 },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Langkah ke-3 punya 3 lantai (memang TIDAK 5 lantai).",
      didYouKnow: 'Syarat "TIDAK 5" dalam koding ditulis lantai != 5 (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "pb-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana gambar yang BUKAN berlubang di tengah, tapi penuh seperti segitiga?"
        : "Pilih pola ke-4 yang BUKAN berlubang (V), TETAPI penuh berisi lingkaran!",
      steps: [
        { kind: "inv-circles", rows: [1] },
        { kind: "inv-circles", rows: [2, 1] },
        { kind: "inv-circles", rows: [3, 2, 1] },
      ],
      choices: [
        { id: "a", label: "Pilihan A", spec: { kind: "inv-v" } },
        { id: "b", label: "Pilihan B", spec: { kind: "inv-circles", rows: [4, 3, 2, 1] } },
        { id: "c", label: "Pilihan C", spec: { kind: "inv-circles", rows: [3, 2, 1] } },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Pilihan B penuh membentuk [4, 3, 2, 1].",
      didYouKnow: "Kita baru saja menggabungkan dua syarat: bukan V-berlubang AND punya 4 baris!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Tumbuhkan Polanya! 🌱 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface PatternBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  steps: [PatternSpec, PatternSpec, PatternSpec];
  hintText?: string;
  options: Array<{ id: string; label: string; spec?: PatternSpec; isCorrect: boolean }>;
}

function buildPatternBonusChallenges(): PatternBonusChallenge[] {
  const challenges: PatternBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat (pilih gambar ke-4 yang cocok)
  const r1Specs: Array<{ steps: [PatternSpec, PatternSpec, PatternSpec]; ans: PatternSpec; d1: PatternSpec; d2: PatternSpec }> = [
    {
      steps: [{ kind: "tower", floors: 1 }, { kind: "tower", floors: 2 }, { kind: "tower", floors: 3 }],
      ans: { kind: "tower", floors: 4 },
      d1: { kind: "tower", floors: 2 },
      d2: { kind: "tower", floors: 6 },
    },
    {
      steps: [{ kind: "stars", count: 2 }, { kind: "stars", count: 4 }, { kind: "stars", count: 6 }],
      ans: { kind: "stars", count: 8 },
      d1: { kind: "stars", count: 5 },
      d2: { kind: "stars", count: 3 },
    },
    {
      steps: [{ kind: "stairs", heights: [1] }, { kind: "stairs", heights: [1, 2] }, { kind: "stairs", heights: [1, 2, 3] }],
      ans: { kind: "stairs", heights: [1, 2, 3, 4] },
      d1: { kind: "stairs", heights: [1, 2] },
      d2: { kind: "stairs", heights: [2, 2, 2] },
    },
    {
      steps: [{ kind: "dot-grid", rows: 1, cols: 1 }, { kind: "dot-grid", rows: 2, cols: 2 }, { kind: "dot-grid", rows: 3, cols: 3 }],
      ans: { kind: "dot-grid", rows: 4, cols: 4 },
      d1: { kind: "dot-grid", rows: 2, cols: 2 },
      d2: { kind: "dot-grid", rows: 1, cols: 4 },
    },
    {
      steps: [{ kind: "inv-circles", rows: [1] }, { kind: "inv-circles", rows: [2, 1] }, { kind: "inv-circles", rows: [3, 2, 1] }],
      ans: { kind: "inv-circles", rows: [4, 3, 2, 1] },
      d1: { kind: "inv-v" },
      d2: { kind: "inv-circles", rows: [2, 1] },
    },
  ];
  r1Specs.forEach((item, i) => {
    const options = shuffleDeterministic(
      [
        { id: `pb1-${i}-a`, label: "Cocok!", spec: item.ans, isCorrect: true },
        { id: `pb1-${i}-b`, label: "Salah", spec: item.d1, isCorrect: false },
        { id: `pb1-${i}-c`, label: "Salah", spec: item.d2, isCorrect: false },
      ],
      9100 + i,
    );
    challenges.push({
      id: `pbb-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk gambar ke-4 yang melanjutkan pola di atas!",
      steps: item.steps,
      options,
    });
  });

  // Ronde 2 (5 soal): Detektif Cepat (BENAR / SALAH)
  for (let i = 0; i < 5; i++) {
    const isTrue = i % 2 === 0;
    const floors = 1 + (i % 2);
    challenges.push({
      id: `pbb-2-${i + 1}`,
      round: 2,
      prompt: isTrue
        ? `Benar atau Salah: Langkah ke-4 menara ini punya ${floors + 3} lantai?`
        : `Benar atau Salah: Langkah ke-4 menara ini cuma punya ${floors} lantai?`,
      steps: [
        { kind: "tower", floors },
        { kind: "tower", floors: floors + 1 },
        { kind: "tower", floors: floors + 2 },
      ],
      options: [
        { id: "true", label: "BENAR", isCorrect: isTrue },
        { id: "false", label: "SALAH", isCorrect: !isTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur (1 dari 4 kartu + Petunjuk 💡)
  for (let i = 0; i < 5; i++) {
    const base = 1 + (i % 2);
    const ans = base + 3;
    const options = shuffleDeterministic(
      [
        { id: `pb3-${i}-0`, label: `${ans} Bintang`, spec: { kind: "stars", count: ans } as PatternSpec, isCorrect: true },
        { id: `pb3-${i}-1`, label: `${ans - 1} Bintang`, spec: { kind: "stars", count: ans - 1 } as PatternSpec, isCorrect: false },
        { id: `pb3-${i}-2`, label: `${ans + 1} Bintang`, spec: { kind: "stars", count: ans + 1 } as PatternSpec, isCorrect: false },
        { id: `pb3-${i}-3`, label: `${ans + 2} Bintang`, spec: { kind: "stars", count: ans + 2 } as PatternSpec, isCorrect: false },
      ],
      9300 + i,
    );
    challenges.push({
      id: `pbb-3-${i + 1}`,
      round: 3,
      prompt: "Pilih 1 dari 4 kartu yang melanjutkan pola bintang (+1)!",
      steps: [
        { kind: "stars", count: base },
        { kind: "stars", count: base + 1 },
        { kind: "stars", count: base + 2 },
      ],
      hintText: `Langkah ke-3 ada ${base + 2} bintang, tambah +1 menjadi ${ans}!`,
      options,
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

function PolaBertumbuhBonusGame({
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
  const challenges = useMemo(() => buildPatternBonusChallenges(), []);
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
      saveGameBestScore("pola-bertumbuh", finalScore);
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
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`pbb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-3xl shadow-xs">
            🌱
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Tumbuhkan Polanya Selesai!
          </h3>
          <p className="text-xs font-bold text-slate-600 sm:text-sm">
            Kamu menyelesaikan semua 3 ronde dengan skor{" "}
            <span className="font-black text-emerald-700">{score}</span>!
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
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
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-4 py-2 text-sm font-extrabold text-white"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onBackToMission}
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2 text-sm font-extrabold text-white"
            >
              Kembali ke Misi
            </button>
          </div>
        </div>
      </div>
    );
  }

  const roundTitle =
    ch.round === 1
      ? "Ronde 1 • Cocok Cepat"
      : ch.round === 2
        ? "Ronde 2 • Detektif Cepat"
        : "Ronde 3 • Tantangan Campur";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-emerald-600 px-3 py-1 text-white">{roundTitle}</span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-700 ring-1 ring-orange-200">
            <Flame className="mr-1 inline size-3.5" />
            {streak}
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-200">
            Skor {score}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {step + 1} / {challenges.length}
          </span>
        </div>
      </div>

      <div className="space-y-3 rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-black text-slate-900 sm:text-base">{ch.prompt}</p>
          {ch.hintText && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs font-extrabold text-amber-800 hover:bg-amber-50"
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              Petunjuk 💡
            </button>
          )}
        </div>

        {showHint && ch.hintText && (
          <div className="animate-slide-fade-in rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
            {ch.hintText}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {ch.steps.map((s, idx2) => (
            <div key={`pbb-s-${idx2}`} className="flex items-center gap-1.5">
              <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
                <PatternVisualSvg spec={s} sizeClass="size-12 sm:size-14" />
              </div>
              {idx2 < 2 && <ArrowRight className="size-3.5 shrink-0 text-slate-400" />}
            </div>
          ))}
        </div>

        <div
          className={`grid w-full min-w-0 gap-2.5 ${
            ch.round === 2
              ? "grid-cols-2"
              : ch.round === 3
                ? "grid-cols-2 sm:grid-cols-4"
                : "grid-cols-3"
          }`}
        >
          {ch.options.map((opt) => {
            const isPicked = pickedId === opt.id;
            const isWrong = wrongId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={solved}
                onClick={() => handleTapOption(opt)}
                className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-2 text-xs font-extrabold transition-all sm:text-sm ${
                  isPicked
                    ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                    : isWrong
                      ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                      : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-emerald-400 active:scale-95"
                }`}
              >
                {isPicked && !prefersReducedMotion && (
                  <span
                    aria-hidden="true"
                    className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                  />
                )}
                {opt.spec && <PatternVisualSvg spec={opt.spec} sizeClass="size-14 sm:size-16" />}
                {!opt.spec && <span>{opt.label}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {solved && (
        <div className="animate-slide-fade-in">
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
          >
            {step + 1 >= challenges.length ? "Lihat Hasil Pola Bertumbuh! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: PolaBertumbuhMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function PolaBertumbuhMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: PolaBertumbuhMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50PatternQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildPatternStage2Questions(gradeLevel), [gradeLevel]);
  const stage1Count = stage1Questions.length;
  const totalRounds = Math.ceil(stage1Count / QUESTIONS_PER_ROUND);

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
  const [showHint, setShowHint] = useState(false);
  const [stepsCollapsed, setStepsCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:pola-bertumbuh:solved:${gradeLevel}`);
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["pola-bertumbuh"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:pola-bertumbuh:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const registerCorrect = (questionId: string, isFinalCelebration: boolean, isStage1: boolean) => {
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
      const saved = saveGameBestScore("pola-bertumbuh", nextScore);
      setBestScore(saved.bestScore);
    } else {
      playStreakChimeSound(soundMuted, Math.max(1, streak));
    }

    if (isFinalCelebration) {
      setCelebrateKey((k) => k + 1);
    } else {
      setBurstKey((k) => k + 1);
    }
  };

  const jumpToRound = (roundIdx: number) => {
    setShowBonusTab(false);
    setStage2Mode(false);
    setIdx(roundIdx * QUESTIONS_PER_ROUND);
    setSelectedId(null);
    setStatus("idle");
    setShowHint(false);
  };

  const q = stage1Questions[idx];
  const currentRoundIdx = Math.floor(idx / QUESTIONS_PER_ROUND);
  const isLastS1 = idx === stage1Count - 1;
  const solvedCount = solvedS1Ids.length;
  const progressPct = Math.round((solvedCount / stage1Count) * 100);

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (!q || status === "correct") return;
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      setStatus("correct");
      registerCorrect(q.id, isLastS1, true);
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
    if (isLastS1) {
      const saved = saveGameBestScore("pola-bertumbuh", score);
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

  const q2 = stage2Questions[s2Idx];
  const isLastS2 = s2Idx === stage2Questions.length - 1;

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-0.5 sm:p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 w-full min-w-0 space-y-3.5 sm:space-y-4">
        {/* Stage & Bonus Game Stepper */}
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
          <PolaBertumbuhBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onCelebrate={() => setCelebrateKey((k) => k + 1)}
            onBackToMission={() => setShowBonusTab(false)}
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
                  style={{
                    width: `${Math.round(
                      ((s2Idx + (s2Status === "correct" ? 1 : 0)) / stage2Questions.length) * 100,
                    )}%`,
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-emerald-500 transition-all duration-500 ease-out"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">
                  Amati langkah 1, 2, dan 3 di bawah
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

              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                {q2.steps.map((stepSpec, sIdx) => (
                  <div key={`s2-step-${sIdx}`} className="flex items-center gap-1.5 sm:gap-2">
                    <div
                      className={`flex flex-col items-center gap-1 rounded-2xl border bg-white p-2 shadow-xs ${
                        showHint
                          ? "border-amber-400 ring-2 ring-amber-200"
                          : "border-slate-200"
                      }`}
                    >
                      <span className="text-[10px] font-extrabold text-slate-500">{sIdx + 1}</span>
                      <PatternVisualSvg spec={stepSpec} sizeClass="size-12 sm:size-16" />
                    </div>
                    {sIdx < 2 && <ArrowRight className="size-3.5 shrink-0 text-slate-400" />}
                  </div>
                ))}
              </div>

              <div key={q2.id} className="animate-slide-fade-in">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
              </div>
            </div>

            <div
              key={`${q2.id}-choices`}
              className={`animate-slide-fade-in grid gap-3 ${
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
                    {ch.spec && <PatternVisualSvg spec={ch.spec} sizeClass="size-16" />}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold sm:text-sm">{q2.okFeedback}</p>
                  {isLastS2 && (
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map((sIdx) => (
                        <span
                          key={`pb-s2-star-${sIdx}`}
                          style={{ animationDelay: `${sIdx * 0.16}s` }}
                          className="animate-star-reveal text-lg"
                        >
                          ⭐
                        </span>
                      ))}
                    </div>
                  )}
                </div>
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
                        const finalScore = Math.max(score, 500) + bonus;
                        const saved = saveGameBestScore("pola-bertumbuh", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:pola-bertumbuh:stage2:${gradeLevel}`,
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
        ) : q ? (
          <>
            {/* Round Switcher (10 Ronde × 5 Soal) */}
            <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">
                  Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                  {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                  {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-indigo-900 ring-1 ring-indigo-200">
                  {solvedCount} / {stage1Count} Selesai
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: totalRounds }, (_, r) => {
                  const rItems = stage1Questions.slice(
                    r * QUESTIONS_PER_ROUND,
                    (r + 1) * QUESTIONS_PER_ROUND,
                  );
                  const rDone = rItems.every((it) => solvedS1Ids.includes(it.id));
                  return (
                    <button
                      key={`pb-rnd-${r}`}
                      type="button"
                      onClick={() => jumpToRound(r)}
                      className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        currentRoundIdx === r
                          ? "bg-indigo-600 text-white shadow-xs"
                          : rDone
                            ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                            : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      R{r + 1} {rDone ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Progress & Score Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
                  {idx + 1}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
                  {q.tierLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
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

            {/* Gradient Progress Bar */}
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
              />
            </div>

            {/* Pattern Sequence Box */}
            <div className="space-y-2.5 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-white to-sky-50/40 p-2.5 shadow-sm sm:space-y-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-indigo-900 ring-1 ring-indigo-200">
                  {q.title}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStepsCollapsed((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 md:hidden"
                  >
                    {stepsCollapsed ? "Lihat Acuan ▾" : "Sembunyikan ▴"}
                  </button>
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
                  <span>{q.hintText}</span>
                </div>
              )}

              <div
                className={`flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 ${
                  stepsCollapsed ? "hidden md:flex" : "flex"
                }`}
              >
                {q.steps.map((stepSpec, sIdx) => (
                  <div key={`st-${sIdx}`} className="flex items-center gap-1.5 sm:gap-2">
                    {stepSpec ? (
                      <div
                        className={`flex flex-col items-center gap-1 rounded-2xl border bg-white p-1.5 shadow-xs transition sm:p-2 ${
                          showHint ? "border-amber-400 ring-2 ring-amber-200" : "border-slate-200"
                        }`}
                      >
                        <span className="text-[10px] font-extrabold text-slate-500">
                          {sIdx + 1}
                        </span>
                        <PatternVisualSvg spec={stepSpec} sizeClass="size-11 sm:size-16" />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-extrabold text-indigo-700">
                          {sIdx + 1}
                        </span>
                        <div
                          className={`flex size-14 items-center justify-center rounded-2xl border-2 transition sm:size-20 ${
                            status === "correct"
                              ? "animate-pop-in border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200"
                              : `border-dashed border-amber-500 bg-amber-50 ${
                                  prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                }`
                          }`}
                        >
                          {status === "correct" ? (
                            <PatternVisualSvg
                              spec={q.winningSpec}
                              sizeClass="size-11 sm:size-16"
                            />
                          ) : (
                            <span className="text-xl font-black text-amber-700">?</span>
                          )}
                        </div>
                      </div>
                    )}
                    {sIdx < q.steps.length - 1 && (
                      <ArrowRight className="size-3.5 shrink-0 text-slate-400" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div key={q.id} className="animate-slide-fade-in space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q.prompt}</p>
              </div>

              <div className="grid w-full min-w-0 grid-cols-3 gap-2.5 sm:gap-3">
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
                      className={`relative flex min-h-[88px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-[5px] px-1.5 py-2.5 shadow-sm transition-all duration-200 ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                          : isWrong
                            ? "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200"
                            : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-1 hover:border-indigo-400 hover:shadow-md active:scale-95 active:border-b-2"
                      } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                    >
                      {isCorrect && !prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                        />
                      )}

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-extrabold uppercase ${
                            isCorrect
                              ? "bg-emerald-500 text-white"
                              : isWrong
                                ? "bg-rose-500 text-white"
                                : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {opt.id}
                        </span>
                        {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                      </div>

                      {opt.spec ? (
                        <PatternVisualSvg spec={opt.spec} sizeClass="size-14 sm:size-20" />
                      ) : (
                        <span className="font-mono text-xl font-black text-slate-900">
                          {opt.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {status === "correct" && (
                <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                  <p className="text-xs font-extrabold sm:text-sm">{q.okFeedback}</p>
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
                <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900 sm:text-sm">
                  <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  <p>Hampir benar! Coba cek lagi pelan-pelan ya.</p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {status === "correct" ? (
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  {isLastS1 ? (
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
                  Pilih jawaban yang tepat (a, b, atau c) di atas ya!
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
