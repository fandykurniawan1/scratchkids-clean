import { useEffect, useMemo, useRef, useState } from "react";
import {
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

interface GabungGridMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type PixelGrid = number[][];

interface GridOrQuestion {
  id: string;
  title: string;
  tierLabel: "Mudah" | "Sedang" | "Susah";
  gridA: PixelGrid;
  gridB: PixelGrid;
  gridC?: PixelGrid;
  targetResultGrid?: PixelGrid; // When missingMiddle is true: gridA + [ ? ] = targetResultGrid
  missingMiddle?: boolean;
  isXor?: boolean;
  rotate90A?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; grid: PixelGrid }[];
}

const GRID_CONFETTI_COLORS = [
  "#10b981",
  "#fbbf24",
  "#6366f1",
  "#f472b6",
  "#38bdf8",
  "#fb923c",
];
const QUESTIONS_PER_ROUND = 5;

function PixelGridBox({
  grid,
  cellClass = "w-full aspect-square",
  containerClass = "w-full max-w-[116px] sm:max-w-[160px] aspect-square",
  primaryColor = "#111111",
  secondaryColor = "#2563eb",
  onToggleCell,
  disabled = false,
}: {
  grid: PixelGrid;
  cellClass?: string;
  containerClass?: string;
  primaryColor?: string;
  secondaryColor?: string;
  onToggleCell?: (r: number, c: number) => void;
  disabled?: boolean;
}) {
  const cols = grid[0]?.length ?? 2;

  return (
    <div
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      className={`grid gap-0.5 rounded-xl border-2 border-slate-700 bg-slate-700 p-0.5 shadow-xs ${containerClass}`}
    >
      {grid.flatMap((row, rIdx) =>
        row.map((val, cIdx) => {
          const bg =
            val === 2 ? secondaryColor : val === 1 ? primaryColor : "#ffffff";
          if (onToggleCell) {
            return (
              <button
                key={`${rIdx}-${cIdx}`}
                type="button"
                disabled={disabled}
                onClick={() => onToggleCell(rIdx, cIdx)}
                style={{ backgroundColor: bg }}
                aria-label={`Sel baris ${rIdx + 1} kolom ${cIdx + 1}`}
                className={`${cellClass} cursor-pointer rounded-[4px] transition-all duration-150 hover:scale-105 active:scale-90`}
              />
            );
          }
          return (
            <span
              key={`${rIdx}-${cIdx}`}
              style={{ backgroundColor: bg }}
              className={`${cellClass} rounded-[4px] transition-colors`}
            />
          );
        }),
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

function gridSig(g: PixelGrid): string {
  return g.map((r) => r.join("")).join("/");
}

function rotateGrid90CW(g: PixelGrid): PixelGrid {
  const n = g.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => g[n - 1 - c][r]),
  );
}

function mergeOr(a: PixelGrid, b: PixelGrid): PixelGrid {
  return a.map((row, r) => row.map((v, c) => (v !== 0 ? v : b[r][c])));
}

function mergeXor(a: PixelGrid, b: PixelGrid): PixelGrid {
  return a.map((row, r) =>
    row.map((v, c) => ((v !== 0) !== (b[r][c] !== 0) ? 1 : 0)),
  );
}

function countFilled(g: PixelGrid): number {
  return g.flat().filter((v) => v !== 0).length;
}

function flipCell(g: PixelGrid, r: number, c: number, fillVal = 1): PixelGrid {
  return g.map((row, ri) =>
    row.map((v, ci) => (ri === r && ci === c ? (v !== 0 ? 0 : fillVal) : v)),
  );
}

function build50GridQuestions(grade: GradeLevel): GridOrQuestion[] {
  const seed = grade === "1-2" ? 6101 : grade === "3-4" ? 7101 : 8101;
  const rng = createSeededRng(seed);
  const list: GridOrQuestion[] = [];
  const seen = new Set<string>();

  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeExactGrid = (size: number, count: number, fillVal = 1): PixelGrid => {
    const g: PixelGrid = Array.from({ length: size }, () => Array(size).fill(0));
    const coords = shuffleDeterministic(
      Array.from({ length: size * size }, (_, idx) => [
        Math.floor(idx / size),
        idx % size,
      ]),
      seed + Math.floor(rng() * 10000),
    );
    for (let i = 0; i < Math.min(count, coords.length); i += 1) {
      const [r, c] = coords[i];
      g[r][c] = fillVal;
    }
    return g;
  };

  let guard = 0;
  while (list.length < 50 && guard < 4000) {
    guard += 1;
    const i = list.length;
    const tierLabel: "Mudah" | "Sedang" | "Susah" =
      i < 15 ? "Mudah" : i < 35 ? "Sedang" : "Susah";

    if (grade === "1-2") {
      if (tierLabel === "Mudah") {
        const size = i < 8 ? 2 : 3;
        const gridA = makeExactGrid(size, randInt(1, 2));
        const gridB = makeExactGrid(size, randInt(1, 2));
        const merged = mergeOr(gridA, gridB);
        const sig = `12-m-${gridSig(gridA)}+${gridSig(gridB)}`;
        if (seen.has(sig)) continue;
        // Pengecoh jelas berbeda (2 sel diubah)
        const d1 = flipCell(
          flipCell(merged, randInt(0, size - 1), randInt(0, size - 1)),
          randInt(0, size - 1),
          randInt(0, size - 1),
        );
        const d2 = flipCell(
          flipCell(merged, randInt(0, size - 1), randInt(0, size - 1)),
          randInt(0, size - 1),
          randInt(0, size - 1),
        );
        if (
          gridSig(d1) === gridSig(merged) ||
          gridSig(d2) === gridSig(merged) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: merged, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 29,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-12-${i + 1}`,
          title: `Tumpuk Kotak ${size}×${size}`,
          tierLabel,
          gridA,
          gridB,
          primaryColor: "#2563eb",
          correctOptionId,
          pythonToast: `grid_1 | grid_2 == "${correctOptionId}" ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      } else if (tierLabel === "Sedang") {
        const size = 3;
        const gridA = makeExactGrid(size, randInt(2, 3));
        const gridB = makeExactGrid(size, randInt(2, 3));
        const merged = mergeOr(gridA, gridB);
        const sig = `12-s-${gridSig(gridA)}+${gridSig(gridB)}`;
        if (seen.has(sig)) continue;
        const d1 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        if (
          gridSig(d1) === gridSig(merged) ||
          gridSig(d2) === gridSig(merged) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: merged, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 31,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-12-${i + 1}`,
          title: `Tumpuk Kotak 3×3`,
          tierLabel,
          gridA,
          gridB,
          primaryColor: "#059669",
          correctOptionId,
          pythonToast: `grid_1 | grid_2 == "${correctOptionId}" ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      } else {
        // Susah Kelas 1-2: posisi ? di tengah (Kotak 1 + [?] = Hasil)
        const size = i < 43 ? 3 : 4;
        const gridA = makeExactGrid(size, randInt(2, 3));
        const gridB = makeExactGrid(size, randInt(2, 3));
        // Ensure gridB has at least 1 cell not in gridA so answer is meaningful
        const targetResult = mergeOr(gridA, gridB);
        if (gridSig(targetResult) === gridSig(gridA)) continue;
        const sig = `12-h-${gridSig(gridA)}+${gridSig(gridB)}`;
        if (seen.has(sig)) continue;
        const d1 = flipCell(gridB, randInt(0, size - 1), randInt(0, size - 1));
        const d2 = flipCell(gridB, randInt(0, size - 1), randInt(0, size - 1));
        // Ensure distractors don't also produce targetResult when OR'd with gridA!
        if (
          gridSig(mergeOr(gridA, d1)) === gridSig(targetResult) ||
          gridSig(mergeOr(gridA, d2)) === gridSig(targetResult) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: gridB, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 37,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-12-${i + 1}`,
          title: `Cari Kotak Tengah ${size}×${size}`,
          tierLabel,
          gridA,
          gridB,
          targetResultGrid: targetResult,
          missingMiddle: true,
          primaryColor: "#111111",
          correctOptionId,
          pythonToast: `grid_1 | "${correctOptionId}" == hasil ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      }
      continue;
    }

    if (grade === "3-4") {
      if (tierLabel === "Mudah") {
        const size = 3;
        const gridA = makeExactGrid(size, randInt(3, 4));
        const gridB = makeExactGrid(size, randInt(3, 4));
        const merged = mergeOr(gridA, gridB);
        const sig = `34-m-${gridSig(gridA)}+${gridSig(gridB)}`;
        if (seen.has(sig)) continue;
        const d1 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        if (
          gridSig(d1) === gridSig(merged) ||
          gridSig(d2) === gridSig(merged) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: merged, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 29,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-34-${i + 1}`,
          title: `Tantangan Grid 3×3`,
          tierLabel,
          gridA,
          gridB,
          correctOptionId,
          pythonToast: `grid_A | grid_B == "${correctOptionId}" ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      } else if (tierLabel === "Sedang") {
        const size = 4;
        const gridA = makeExactGrid(size, randInt(3, 5));
        const gridB = makeExactGrid(size, randInt(3, 5));
        const merged = mergeOr(gridA, gridB);
        const sig = `34-s-${gridSig(gridA)}+${gridSig(gridB)}`;
        if (seen.has(sig)) continue;
        const d1 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        if (
          gridSig(d1) === gridSig(merged) ||
          gridSig(d2) === gridSig(merged) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: merged, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 31,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-34-${i + 1}`,
          title: `Tantangan Grid 4×4`,
          tierLabel,
          gridA,
          gridB,
          correctOptionId,
          pythonToast: `grid_A | grid_B == "${correctOptionId}" ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      } else {
        // Susah Kelas 3-4: 3 grid berurutan (Grid 1 + Grid 2 + Grid 3 = ?)
        const size = 3;
        const gridA = makeExactGrid(size, randInt(2, 3));
        const gridB = makeExactGrid(size, randInt(2, 3));
        const gridC = makeExactGrid(size, randInt(1, 2));
        const merged = mergeOr(mergeOr(gridA, gridB), gridC);
        const sig = `34-h-${gridSig(gridA)}+${gridSig(gridB)}+${gridSig(gridC)}`;
        if (seen.has(sig)) continue;
        const d1 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
        if (
          gridSig(d1) === gridSig(merged) ||
          gridSig(d2) === gridSig(merged) ||
          gridSig(d1) === gridSig(d2)
        ) {
          continue;
        }
        seen.add(sig);
        const raw = shuffleDeterministic(
          [
            { grid: merged, ok: true },
            { grid: d1, ok: false },
            { grid: d2, ok: false },
          ],
          seed + i * 41,
        );
        const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
        const correctOptionId = labels[raw.findIndex((o) => o.ok)];
        list.push({
          id: `go-34-${i + 1}`,
          title: `Gabung 3 Grid 3×3`,
          tierLabel,
          gridA,
          gridB,
          gridC,
          correctOptionId,
          pythonToast: `grid_A | grid_B | grid_C == "${correctOptionId}" ✓`,
          options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
        });
      }
      continue;
    }

    // Kelas 5-6 (Tantangan)
    if (tierLabel === "Mudah") {
      // Grid 4x4 dengan 2 warna berbeda (1 = hitam/gelap, 2 = biru)
      const size = 4;
      const gridA = makeExactGrid(size, randInt(3, 4), 1);
      const gridB = makeExactGrid(size, randInt(3, 4), 2);
      const merged = mergeOr(gridA, gridB);
      const sig = `56-m-${gridSig(gridA)}+${gridSig(gridB)}`;
      if (seen.has(sig)) continue;
      const d1 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1), 1);
      const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1), 2);
      if (
        gridSig(d1) === gridSig(merged) ||
        gridSig(d2) === gridSig(merged) ||
        gridSig(d1) === gridSig(d2)
      ) {
        continue;
      }
      seen.add(sig);
      const raw = shuffleDeterministic(
        [
          { grid: merged, ok: true },
          { grid: d1, ok: false },
          { grid: d2, ok: false },
        ],
        seed + i * 29,
      );
      const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
      const correctOptionId = labels[raw.findIndex((o) => o.ok)];
      list.push({
        id: `go-56-${i + 1}`,
        title: `Grid 2 Warna 4×4`,
        tierLabel,
        gridA,
        gridB,
        primaryColor: "#111111",
        secondaryColor: "#2563eb",
        correctOptionId,
        pythonToast: `grid_A | grid_B == "${correctOptionId}" ✓`,
        options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
      });
    } else if (tierLabel === "Sedang") {
      // Kombinasi OR & NOT (XOR): terisi di salah satu grid, BUKAN di keduanya
      const size = 3;
      const gridA = makeExactGrid(size, randInt(3, 5));
      const gridB = makeExactGrid(size, randInt(3, 5));
      const xored = mergeXor(gridA, gridB);
      if (countFilled(xored) === 0) continue;
      const sig = `56-xor-${gridSig(gridA)}+${gridSig(gridB)}`;
      if (seen.has(sig)) continue;
      const d1 = mergeOr(gridA, gridB); // common mistake: using OR instead of XOR
      const d2 = flipCell(xored, randInt(0, size - 1), randInt(0, size - 1));
      if (
        gridSig(d1) === gridSig(xored) ||
        gridSig(d2) === gridSig(xored) ||
        gridSig(d1) === gridSig(d2)
      ) {
        continue;
      }
      seen.add(sig);
      const raw = shuffleDeterministic(
        [
          { grid: xored, ok: true },
          { grid: d1, ok: false },
          { grid: d2, ok: false },
        ],
        seed + i * 37,
      );
      const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
      const correctOptionId = labels[raw.findIndex((o) => o.ok)];
      list.push({
        id: `go-56-${i + 1}`,
        title: `Aturan XOR (Salah Satu Saja) 3×3`,
        tierLabel,
        gridA,
        gridB,
        isXor: true,
        correctOptionId,
        pythonToast: `grid_A ^ grid_B == "${correctOptionId}" ✓`,
        options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
      });
    } else {
      // Susah: Putar Grid A 90° searah jarum jam, lalu gabung OR dengan Grid B!
      const size = 3;
      const gridA = makeExactGrid(size, randInt(2, 4));
      const rotatedA = rotateGrid90CW(gridA);
      if (gridSig(rotatedA) === gridSig(gridA)) continue;
      const gridB = makeExactGrid(size, randInt(2, 3));
      const merged = mergeOr(rotatedA, gridB);
      const sig = `56-rot-${gridSig(gridA)}+${gridSig(gridB)}`;
      if (seen.has(sig)) continue;
      const d1 = mergeOr(gridA, gridB); // common mistake: forgot to rotate!
      const d2 = flipCell(merged, randInt(0, size - 1), randInt(0, size - 1));
      if (
        gridSig(d1) === gridSig(merged) ||
        gridSig(d2) === gridSig(merged) ||
        gridSig(d1) === gridSig(d2)
      ) {
        continue;
      }
      seen.add(sig);
      const raw = shuffleDeterministic(
        [
          { grid: merged, ok: true },
          { grid: d1, ok: false },
          { grid: d2, ok: false },
        ],
        seed + i * 43,
      );
      const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
      const correctOptionId = labels[raw.findIndex((o) => o.ok)];
      list.push({
        id: `go-56-${i + 1}`,
        title: `Putar 90° + Gabung OR`,
        tierLabel,
        gridA,
        gridB,
        rotate90A: true,
        correctOptionId,
        pythonToast: `rotate90(grid_A) | grid_B == "${correctOptionId}" ✓`,
        options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
      });
    }
  }

  return list.slice(0, 50);
}

interface GridStage2Question {
  id: string;
  tag: string;
  prompt: string;
  previewGrids: Array<{ label: string; grid: PixelGrid }>;
  choices: Array<{ id: string; label: string; grid?: PixelGrid }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildGridStage2Questions(grade: GradeLevel): GridStage2Question[] {
  if (grade === "1-2") {
    return [
      {
        id: "go-s2-1",
        tag: "Cek Fakta • Soal 1",
        prompt: "Benar atau Salah: Kotak kiri atas berwarna hitam?",
        previewGrids: [
          {
            label: "Kotak 1",
            grid: [
              [1, 0],
              [0, 0],
            ],
          },
        ],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Pintar! Kotak kiri atas berwarna hitam!",
        badFeedback: "Hampir pas! Coba lihat pojok kiri atas kotak ya.",
      },
      {
        id: "go-s2-2",
        tag: "Cek Fakta • Soal 2",
        prompt: "Benar atau Salah: Saat ditumpuk, ada 2 kotak hitam di baris atas?",
        previewGrids: [
          {
            label: "Kotak 1",
            grid: [
              [1, 0],
              [0, 0],
            ],
          },
          {
            label: "Kotak 2",
            grid: [
              [0, 1],
              [0, 0],
            ],
          },
        ],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Pintar! Saat ditumpuk, baris atas terisi 2 kotak hitam!",
        badFeedback:
          "Hampir pas! Ingat ya, kalau salah satu kotak ada isinya, hasil akhirnya ikut terisi.",
      },
      {
        id: "go-s2-3",
        tag: "Negasi (BUKAN) • Soal 3",
        prompt: "Mana yang BUKAN punya 2 kotak hitam?",
        previewGrids: [],
        choices: [
          {
            id: "a",
            label: "a",
            grid: [
              [1, 1],
              [0, 0],
            ],
          },
          {
            id: "b",
            label: "b",
            grid: [
              [1, 0],
              [1, 1],
            ],
          },
          {
            id: "c",
            label: "c",
            grid: [
              [1, 0],
              [0, 1],
            ],
          },
        ],
        correctId: "b",
        okFeedback: "Pintar! Kotak b punya 3 kotak hitam, jadi BUKAN 2 kotak hitam!",
        badFeedback: "Hampir pas! Coba hitung jumlah kotak hitam satu per satu ya.",
      },
      {
        id: "go-s2-4",
        tag: "Negasi (BUKAN) • Soal 4",
        prompt: "Benar atau Salah: Kotak ini TIDAK punya bagian putih?",
        previewGrids: [
          {
            label: "Kotak",
            grid: [
              [1, 1],
              [1, 1],
            ],
          },
        ],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Pintar! Semua kotak hitam, jadi memang TIDAK ada bagian putih!",
        badFeedback: "Hampir pas! Coba lihat apakah ada kotak putih di gambar atas.",
      },
      {
        id: "go-s2-5",
        tag: "Negasi (BUKAN) • Soal 5",
        prompt: "Mana yang BUKAN penuh hitam, tapi kanan bawahnya hitam?",
        previewGrids: [],
        choices: [
          {
            id: "a",
            label: "a",
            grid: [
              [1, 1],
              [1, 1],
            ],
          },
          {
            id: "b",
            label: "b",
            grid: [
              [1, 1],
              [1, 0],
            ],
          },
          {
            id: "c",
            label: "c",
            grid: [
              [0, 1],
              [0, 1],
            ],
          },
        ],
        correctId: "c",
        okFeedback: "Pintar! Kotak c tidak penuh hitam dan kanan bawahnya hitam!",
        badFeedback: "Hampir pas! Cari yang tidak penuh hitam dan pojok kanan bawahnya hitam.",
      },
    ];
  }

  return [
    {
      id: "go-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: "Cek Fakta: Pada Grid A, kotak kiri atas berwarna hitam (1).",
      previewGrids: [
        {
          label: "Grid A",
          grid: [
            [1, 0],
            [0, 0],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Kotak kiri atas pada Grid A memang berwarna hitam.",
      badFeedback: "✗ Lihat pojok kiri atas Grid A: warnanya hitam (1).",
    },
    {
      id: "go-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt:
        "Cek Fakta Ganda: Hasil gabung OR memiliki 2 kotak hitam DAN keduanya berada di baris atas.",
      previewGrids: [
        {
          label: "Grid A",
          grid: [
            [1, 0],
            [0, 0],
          ],
        },
        {
          label: "Grid B",
          grid: [
            [0, 1],
            [0, 0],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Baris atas menjadi [1, 1] (2 kotak hitam di baris atas).",
      badFeedback: "✗ Gabungkan baris atas: [1, 0] | [0, 1] = [1, 1] (2 kotak hitam di atas).",
    },
    {
      id: "go-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih grid yang BUKAN memiliki 2 kotak hitam!",
      previewGrids: [],
      choices: [
        {
          id: "a",
          label: "a",
          grid: [
            [1, 1],
            [0, 0],
          ],
        },
        {
          id: "b",
          label: "b",
          grid: [
            [1, 0],
            [1, 1],
          ],
        },
        {
          id: "c",
          label: "c",
          grid: [
            [1, 0],
            [0, 1],
          ],
        },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Grid b memiliki 3 kotak hitam, jadi BUKAN 2 kotak hitam.",
      badFeedback: "✗ Grid a dan c memiliki 2 kotak hitam; cari yang jumlahnya BUKAN 2.",
    },
    {
      id: "go-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Grid [[1, 1], [1, 1]] TIDAK memiliki kotak putih sama sekali.",
      previewGrids: [
        {
          label: "Grid",
          grid: [
            [1, 1],
            [1, 1],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Keempat kotak berwarna hitam, jadi tidak ada kotak putih.",
      badFeedback: "✗ Semua 4 kotak berwarna hitam, sehingga pernyataan bernilai BENAR.",
    },
    {
      id: "go-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih grid yang BUKAN penuh hitam, TETAPI kotak kanan bawahnya berwarna hitam!",
      previewGrids: [],
      choices: [
        {
          id: "a",
          label: "a",
          grid: [
            [1, 1],
            [1, 1],
          ],
        },
        {
          id: "b",
          label: "b",
          grid: [
            [1, 1],
            [1, 0],
          ],
        },
        {
          id: "c",
          label: "c",
          grid: [
            [0, 1],
            [0, 1],
          ],
        },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Grid c tidak penuh hitam DAN kotak kanan bawahnya hitam.",
      badFeedback: "✗ Grid a penuh hitam, sedangkan Grid b kanan bawahnya putih.",
    },
  ];
}

type RakitGridChallenge =
  | { round: 1; gridA: PixelGrid; gridB: PixelGrid; expected: PixelGrid }
  | {
      round: 2;
      gridA: PixelGrid;
      gridB: PixelGrid;
      options: { id: string; grid: PixelGrid }[];
      correctId: string;
    }
  | { round: 3; gridA: PixelGrid; target: PixelGrid };

function build15RakitChallenges(): RakitGridChallenge[] {
  const out: RakitGridChallenge[] = [];
  // Ronde 1 (5 tantangan): Ketuk Hasil Tumpukan
  const r1: Array<[PixelGrid, PixelGrid]> = [
    [
      [
        [1, 0],
        [0, 0],
      ],
      [
        [0, 1],
        [0, 0],
      ],
    ],
    [
      [
        [1, 0],
        [0, 1],
      ],
      [
        [0, 0],
        [1, 0],
      ],
    ],
    [
      [
        [0, 1],
        [0, 0],
      ],
      [
        [1, 0],
        [0, 1],
      ],
    ],
    [
      [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      [
        [0, 0, 1],
        [0, 0, 0],
        [0, 1, 0],
      ],
    ],
    [
      [
        [0, 1, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      [
        [0, 0, 0],
        [1, 0, 1],
        [0, 1, 0],
      ],
    ],
  ];
  r1.forEach(([gridA, gridB]) => out.push({ round: 1, gridA, gridB, expected: mergeOr(gridA, gridB) }));

  // Ronde 2 (5 tantangan): Cepat Pilih
  const r2: Array<[PixelGrid, PixelGrid]> = [
    [
      [
        [1, 1],
        [0, 0],
      ],
      [
        [0, 0],
        [1, 0],
      ],
    ],
    [
      [
        [0, 1],
        [1, 0],
      ],
      [
        [0, 0],
        [0, 1],
      ],
    ],
    [
      [
        [1, 0],
        [1, 0],
      ],
      [
        [0, 1],
        [0, 0],
      ],
    ],
    [
      [
        [0, 0],
        [1, 1],
      ],
      [
        [1, 0],
        [0, 0],
      ],
    ],
    [
      [
        [1, 0],
        [0, 1],
      ],
      [
        [0, 1],
        [1, 0],
      ],
    ],
  ];
  r2.forEach(([gridA, gridB], i) => {
    const merged = mergeOr(gridA, gridB);
    const d1 = flipCell(merged, 0, i % 2);
    const d2 = flipCell(merged, 1, (i + 1) % 2);
    const raw = shuffleDeterministic(
      [
        { grid: merged, ok: true },
        { grid: gridSig(d1) === gridSig(merged) ? flipCell(merged, 1, 1) : d1, ok: false },
        { grid: gridSig(d2) === gridSig(merged) ? flipCell(merged, 0, 0) : d2, ok: false },
      ],
      910 + i * 17,
    );
    const labels = ["a", "b", "c"];
    const correctId = labels[raw.findIndex((o) => o.ok)];
    out.push({
      round: 2,
      gridA,
      gridB,
      options: raw.map((o, idx) => ({ id: labels[idx], grid: o.grid })),
      correctId,
    });
  });

  // Ronde 3 (5 tantangan): Lengkapi yang Hilang (Ketuk sel Grid 2 agar Grid 1 | Grid 2 == Hasil Akhir)
  const r3: Array<[PixelGrid, PixelGrid]> = [
    [
      [
        [1, 0],
        [0, 0],
      ],
      [
        [1, 1],
        [0, 1],
      ],
    ],
    [
      [
        [0, 1],
        [0, 0],
      ],
      [
        [1, 1],
        [1, 0],
      ],
    ],
    [
      [
        [0, 0],
        [1, 0],
      ],
      [
        [0, 1],
        [1, 1],
      ],
    ],
    [
      [
        [1, 0],
        [1, 0],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    ],
    [
      [
        [0, 1],
        [1, 0],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    ],
  ];
  r3.forEach(([gridA, target]) => out.push({ round: 3, gridA, target }));

  return out;
}

function RakitTumpukanGridBonusGame({
  soundMuted,
  onBurst,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onBackToMission: () => void;
}) {
  const challenges = useMemo(() => build15RakitChallenges(), []);
  const [idx, setIdx] = useState(0);
  const c = challenges[idx];
  const initSize = c ? (c.round === 1 ? c.gridA.length : c.round === 3 ? c.gridA.length : 2) : 2;
  const [paintGrid, setPaintGrid] = useState<PixelGrid>(() =>
    Array.from({ length: initSize }, () => Array(initSize).fill(0)),
  );
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["gabung-grid"] ?? 0);

  useEffect(() => {
    const ch = challenges[idx];
    if (!ch) return;
    const sz = ch.round === 1 ? ch.gridA.length : ch.round === 3 ? ch.gridA.length : 2;
    setPaintGrid(Array.from({ length: sz }, () => Array(sz).fill(0)));
    setPickedOption(null);
    setStatus("idle");
  }, [idx, challenges]);

  const progressPct = Math.round(((idx + (status === "correct" ? 1 : 0)) / challenges.length) * 100);

  const handleSuccess = () => {
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    setStatus("correct");
    setScore((s) => s + 100 + Math.min(nextStreak, 5) * 20);
    onBurst();
    playStreakChimeSound(soundMuted, nextStreak);
  };

  const handleFail = () => {
    playSoftBoopSound(soundMuted);
    setStreak(0);
    setStatus("wrong");
  };

  const handleCheckPainted = () => {
    if (!c || status === "correct") return;
    if (c.round === 1) {
      if (gridSig(paintGrid) === gridSig(c.expected)) handleSuccess();
      else handleFail();
    } else if (c.round === 3) {
      if (gridSig(mergeOr(c.gridA, paintGrid)) === gridSig(c.target)) handleSuccess();
      else handleFail();
    }
  };

  const handleNext = () => {
    if (idx + 1 < challenges.length) {
      setIdx((i) => i + 1);
    } else {
      const saved = saveGameBestScore("gabung-grid", Math.max(score, 500));
      setBestScore(saved.bestScore);
      playWinSound(soundMuted, true);
      setDone(true);
    }
  };

  if (done) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-sm">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {GRID_CONFETTI_COLORS.map((color, cIdx) => (
            <span
              key={`rg-conf-${cIdx}`}
              style={{
                left: `${10 + cIdx * 15}%`,
                backgroundColor: color,
                animationDelay: `${cIdx * 0.08}s`,
              }}
              className="animate-confetti-fall absolute top-0 h-3 w-2.5 rounded-xs"
            />
          ))}
        </div>
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-center gap-2">
            {[0, 1, 2].map((sIdx) => (
              <span
                key={`rg-s-${sIdx}`}
                style={{ animationDelay: `${sIdx * 0.16}s` }}
                className="animate-star-reveal text-3xl"
              >
                ⭐
              </span>
            ))}
          </div>
          <h3 className="text-xl font-extrabold text-slate-900">
            Yeay! Kamu Jago Rakit Tumpukan Grid! 🧱
          </h3>
          <p className="text-sm font-semibold text-slate-600">
            Skor: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
            <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setScore(0);
                setStreak(0);
                setDone(false);
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onBackToMission}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700"
            >
              Kembali ke Misi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!c) return null;

  return (
    <div className="space-y-4 rounded-3xl border border-indigo-200 bg-white/95 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-100 px-3 py-1 font-black text-indigo-900">
          🧱 Ronde {c.round} • Tantangan {idx + 1}/{challenges.length}
        </span>
        <div className="flex items-center gap-1.5">
          {streak >= 2 && (
            <span className="animate-pop-in rounded-full bg-orange-500 px-2.5 py-0.5 text-white">
              🔥 Streak x{streak}
            </span>
          )}
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
            {score} ⭐
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
          style={{ width: `${Math.max(6, progressPct)}%` }}
        />
      </div>

      <div key={idx} className="animate-slide-fade-in space-y-4">
        {c.round === 1 && (
          <div className="space-y-3 text-center">
            <p className="text-sm font-extrabold text-slate-900">
              Ketuk kotak kosong di bawah agar sama dengan hasil tumpukan!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <div className="flex flex-col items-center gap-1">
                <PixelGridBox grid={c.gridA} cellClass="size-6 sm:size-7" primaryColor="#2563eb" />
                <span className="text-[10px] font-bold text-slate-500">Kotak 1</span>
              </div>
              <span className="text-xl font-black text-slate-500">+</span>
              <div className="flex flex-col items-center gap-1">
                <PixelGridBox grid={c.gridB} cellClass="size-6 sm:size-7" primaryColor="#2563eb" />
                <span className="text-[10px] font-bold text-slate-500">Kotak 2</span>
              </div>
            </div>
            <div
              className={`mx-auto inline-flex flex-col items-center gap-2 rounded-2xl border-2 p-3 ${
                status === "correct"
                  ? "animate-pop-in border-emerald-500 bg-emerald-50"
                  : status === "wrong"
                    ? "animate-gentle-shake border-rose-400 bg-rose-50"
                    : "border-indigo-200 bg-indigo-50/40"
              }`}
            >
              <PixelGridBox
                grid={paintGrid}
                containerClass="w-full max-w-[240px] mx-auto aspect-square"
                cellClass="w-full min-h-[44px] aspect-square"
                primaryColor="#2563eb"
                disabled={status === "correct"}
                onToggleCell={(r, col) => {
                  playNodeClickSound(soundMuted);
                  setStatus("idle");
                  setPaintGrid((prev) => flipCell(prev, r, col));
                }}
              />
              {status !== "correct" && (
                <button
                  type="button"
                  onClick={handleCheckPainted}
                  className="min-h-[42px] cursor-pointer rounded-xl bg-indigo-600 px-5 py-1.5 text-xs font-extrabold text-white shadow hover:bg-indigo-700"
                >
                  Cek Tumpukan!
                </button>
              )}
            </div>
          </div>
        )}

        {c.round === 2 && (
          <div className="space-y-3 text-center">
            <p className="text-sm font-extrabold text-slate-900">
              Cepat pilih hasil tumpukan yang benar!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <PixelGridBox grid={c.gridA} cellClass="size-6 sm:size-7" />
              <span className="text-xl font-black text-slate-500">+</span>
              <PixelGridBox grid={c.gridB} cellClass="size-6 sm:size-7" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {c.options.map((opt) => {
                const ok = status === "correct" && opt.id === c.correctId;
                const bad = status === "wrong" && pickedOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setPickedOption(opt.id);
                      if (opt.id === c.correctId) handleSuccess();
                      else handleFail();
                    }}
                    className={`flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 p-2 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                      ok
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                        : bad
                          ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                          : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                    }`}
                  >
                    <PixelGridBox grid={opt.grid} cellClass="size-5 sm:size-6" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {c.round === 3 && (
          <div className="space-y-3 text-center">
            <p className="text-sm font-extrabold text-slate-900">
              Ketuk sel di Kotak 2 agar hasil tumpukannya sama dengan Hasil Akhir!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <div className="flex flex-col items-center gap-1">
                <PixelGridBox grid={c.gridA} cellClass="size-6 sm:size-7" primaryColor="#059669" />
                <span className="text-[10px] font-bold text-slate-500">Kotak 1</span>
              </div>
              <span className="text-xl font-black text-slate-500">+</span>
              <div className="flex flex-col items-center gap-1">
                <PixelGridBox
                  grid={paintGrid}
                  containerClass="w-full max-w-[240px] mx-auto aspect-square"
                  cellClass="w-full min-h-[44px] aspect-square"
                  primaryColor="#059669"
                  disabled={status === "correct"}
                  onToggleCell={(r, col) => {
                    playNodeClickSound(soundMuted);
                    setStatus("idle");
                    setPaintGrid((prev) => flipCell(prev, r, col));
                  }}
                />
                <span className="text-[10px] font-bold text-slate-500">Kotak 2 (Ketuk!)</span>
              </div>
              <span className="text-xl font-black text-slate-500">=</span>
              <div className="flex flex-col items-center gap-1">
                <PixelGridBox grid={c.target} cellClass="size-6 sm:size-7" primaryColor="#059669" />
                <span className="text-[10px] font-bold text-slate-500">Hasil Akhir</span>
              </div>
            </div>
            {status !== "correct" && (
              <button
                type="button"
                onClick={handleCheckPainted}
                className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-600 px-5 py-1.5 text-xs font-extrabold text-white shadow hover:bg-emerald-700"
              >
                Cek Kotak 2!
              </button>
            )}
          </div>
        )}
      </div>

      {status === "correct" && (
        <div className="animate-pop-in flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-extrabold text-emerald-900">
          <span>Pintar! Hasil tumpukannya pas sekali!</span>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-white hover:bg-emerald-700"
          >
            {idx + 1 < challenges.length ? "Lanjut" : "Lihat Hasil"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
      {status === "wrong" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-bold text-rose-800">
          Hampir pas! Ingat ya, kalau salah satu kotak ada isinya, hasil akhirnya ikut terisi.
        </div>
      )}
    </div>
  );
}

export function GabungGridMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: GabungGridMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const storageKey = `nalarkode:gabung-grid:solved:${gradeLevel}`;
  const [showBonusTab, setShowBonusTab] = useState(false);
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<string | null>(null);
  const [showStackHint, setShowStackHint] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [streak, setStreak] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["gabung-grid"] ?? 0);
  const countedCorrectRef = useRef<Set<string>>(new Set());

  const activeQuestions = useMemo(() => build50GridQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildGridStage2Questions(gradeLevel), [gradeLevel]);
  const stage1Count = activeQuestions.length;
  const totalRounds = Math.ceil(stage1Count / QUESTIONS_PER_ROUND);
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = idx >= stage1Count;
  const currentRoundIdx = !isStage2 ? Math.floor(idx / QUESTIONS_PER_ROUND) : totalRounds - 1;

  useEffect(() => {
    setShowBonusTab(false);
    setIdx(0);
    setSelectedId(null);
    setStatus("idle");
    setShowStackHint(false);
    setScore(0);
    setCombo(1);
    setStreak(0);
    countedCorrectRef.current.clear();
    try {
      const raw = window.localStorage.getItem(`nalarkode:gabung-grid:solved:${gradeLevel}`);
      setSolvedS1Ids(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setSolvedS1Ids([]);
    }
  }, [gradeLevel]);

  const q = !isStage2 ? activeQuestions[idx] : null;
  const q2 = isStage2 ? stage2Questions[idx - stage1Count] : null;
  if (!q && !q2) return null;

  const isLast = idx === totalSteps - 1;
  const isStageEndCelebrate = status === "correct" && (idx + 1 === stage1Count || isLast);
  const solvedCount = idx + (status === "correct" ? 1 : 0);
  const progressPct = Math.round((solvedCount / totalSteps) * 100);

  const mergedGrid = q
    ? q.options.find((o) => o.id === q.correctOptionId)?.grid ?? q.gridA
    : null;

  const handleChoose = (optId: string) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    const stepKey = isStage2 ? q2!.id : q!.id;
    const targetId = isStage2 ? q2!.correctId : q!.correctOptionId;
    setSelectedId(optId);
    if (optId === targetId) {
      setStatus("correct");
      if (!isStage2 && q) {
        setSolvedS1Ids((prev) => {
          if (prev.includes(q.id)) return prev;
          const next = [...prev, q.id];
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
          return next;
        });
      }
      if (!countedCorrectRef.current.has(stepKey)) {
        countedCorrectRef.current.add(stepKey);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        if (idx + 1 === stage1Count || isLast) {
          playWinSound(soundMuted, isLast);
        } else {
          playStreakChimeSound(soundMuted, nextStreak);
        }
      }
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLast) {
        setCelebrateKey((k) => k + 1);
      } else {
        setBurstKey((k) => k + 1);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStatus("wrong");
      setCombo(1);
      setStreak(0);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 350);
    }
  };

  const handleNextOrFinish = () => {
    if (isLast) {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const finalScore = Math.max(score, 400) + bonus;
      const saved = saveGameBestScore("gabung-grid", finalScore);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:gabung-grid:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score: finalScore }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
      setShowStackHint(false);
    }
  };

  const jumpToStage = (targetIdx: number) => {
    setShowBonusTab(false);
    setIdx(targetIdx);
    setSelectedId(null);
    setStatus("idle");
    setShowStackHint(false);
  };

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 w-full min-w-0 space-y-4">
        {/* Stage Stepper (Unlocked / Bebas Pilih) */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => jumpToStage(0)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !showBonusTab && !isStage2
                ? "border-amber-400 bg-amber-100 text-amber-900 shadow-xs ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {isStage2 && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Gabung Grid
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => jumpToStage(stage1Count)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !showBonusTab && isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => setShowBonusTab(true)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              showBonusTab
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 shadow-xs ring-2 ring-indigo-200"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            🎮 Game Bonus
          </button>
        </div>

        {showBonusTab ? (
          <RakitTumpukanGridBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onBackToMission={() => setShowBonusTab(false)}
          />
        ) : (
          <>
            {/* Round Switcher in Tahap 1 */}
            {!isStage2 && (
              <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">
                    Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                    {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                    {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
                    {solvedS1Ids.length} / {stage1Count} Selesai
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: totalRounds }, (_, r) => {
                    const rItems = activeQuestions.slice(
                      r * QUESTIONS_PER_ROUND,
                      (r + 1) * QUESTIONS_PER_ROUND,
                    );
                    const rDone = rItems.every((it) => solvedS1Ids.includes(it.id));
                    return (
                      <button
                        key={`go-rnd-${r}`}
                        type="button"
                        onClick={() => jumpToStage(r * QUESTIONS_PER_ROUND)}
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
            )}

            {/* Progress & Score Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
                  {idx + 1}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
                  {isStage2
                    ? `Tahap 2 • ${idx - stage1Count + 1} / ${stage2Questions.length}`
                    : `${solvedCount} / ${stage1Count} Soal`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {streak >= 2 && (
                  <span
                    key={`go-streak-${streak}`}
                    className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-1 text-white"
                  >
                    🔥 Streak x{streak}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowStackHint((v) => !v)}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
                >
                  <Lightbulb className="size-3.5 text-amber-600" />
                  Petunjuk 💡
                </button>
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
                style={{ width: `${Math.max(4, progressPct)}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
              />
            </div>

            {!isStage2 && q ? (
              <div key={q.id} className="animate-slide-fade-in space-y-4">
                <div
                  className={`animate-target-pulse-glow flex flex-col items-center rounded-3xl border-2 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-3.5 text-center shadow-sm sm:p-4 ${
                    status === "correct"
                      ? "border-emerald-400 ring-4 ring-emerald-200"
                      : "border-amber-200/90"
                  }`}
                >
                  <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-amber-900 shadow-xs ring-1 ring-amber-200">
                    <Sparkles className="size-3.5 text-amber-500" />
                    {gradeLevel === "1-2" && !q.missingMiddle
                      ? `Tumpuk Kotak ${q.gridA.length}×${q.gridA.length}`
                      : q.title}
                  </span>

                  <div
                    className={`w-full min-w-0 items-center justify-center gap-1.5 sm:gap-3 ${
                      q.gridC ? "flex flex-wrap gap-2" : "flex"
                    }`}
                  >
                    <div
                      className={`flex min-w-0 flex-1 max-w-[104px] flex-col items-center gap-1 transition-transform duration-500 sm:max-w-[152px] ${
                        (status === "correct" || showStackHint) && !prefersReducedMotion
                          ? "translate-x-1.5"
                          : ""
                      }`}
                    >
                      <PixelGridBox
                        grid={q.gridA}
                        containerClass="w-full max-w-[104px] sm:max-w-[152px] aspect-square"
                        cellClass="w-full aspect-square"
                        primaryColor={q.primaryColor}
                        secondaryColor={q.secondaryColor}
                      />
                      <span className="text-[10px] font-extrabold text-slate-500">
                        {gradeLevel === "1-2" ? "Kotak 1" : "Grid A"}
                        {q.rotate90A ? " (↻ 90°)" : ""}
                      </span>
                    </div>

                    <span className="shrink-0 text-lg font-bold text-slate-600 sm:text-2xl">
                      {q.isXor ? "⊕" : "+"}
                    </span>

                    {q.missingMiddle ? (
                      <div className="flex min-w-0 flex-1 max-w-[104px] flex-col items-center gap-1 sm:max-w-[152px]">
                        {status === "correct" ? (
                          <div className="animate-pop-in w-full rounded-2xl bg-emerald-100 p-1 ring-2 ring-emerald-400">
                            <PixelGridBox
                              grid={q.gridB}
                              containerClass="w-full aspect-square"
                              cellClass="w-full aspect-square"
                            />
                          </div>
                        ) : (
                          <span className="inline-flex aspect-square w-full max-w-[76px] items-center justify-center rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 text-2xl font-black text-amber-700 sm:max-w-[104px]">
                            ?
                          </span>
                        )}
                        <span className="text-[10px] font-extrabold text-slate-500">Kotak 2</span>
                      </div>
                    ) : (
                      <div
                        className={`flex min-w-0 flex-1 max-w-[104px] flex-col items-center gap-1 transition-transform duration-500 sm:max-w-[152px] ${
                          (status === "correct" || showStackHint) && !prefersReducedMotion
                            ? "-translate-x-1.5"
                            : ""
                        }`}
                      >
                        <PixelGridBox
                          grid={q.gridB}
                          containerClass="w-full max-w-[104px] sm:max-w-[152px] aspect-square"
                          cellClass="w-full aspect-square"
                          primaryColor={q.primaryColor}
                          secondaryColor={q.secondaryColor}
                        />
                        <span className="text-[10px] font-extrabold text-slate-500">
                          {gradeLevel === "1-2" ? "Kotak 2" : "Grid B"}
                        </span>
                      </div>
                    )}

                    {q.gridC && (
                      <>
                        <span className="shrink-0 text-lg font-bold text-slate-600 sm:text-2xl">
                          +
                        </span>
                        <div className="flex min-w-0 flex-1 max-w-[104px] flex-col items-center gap-1 sm:max-w-[152px]">
                          <PixelGridBox
                            grid={q.gridC}
                            containerClass="w-full max-w-[104px] sm:max-w-[152px] aspect-square"
                            cellClass="w-full aspect-square"
                            primaryColor={q.primaryColor}
                            secondaryColor={q.secondaryColor}
                          />
                          <span className="text-[10px] font-extrabold text-slate-500">Grid C</span>
                        </div>
                      </>
                    )}

                    <span className="shrink-0 text-lg font-bold text-slate-600 sm:text-2xl">
                      =
                    </span>

                    {q.missingMiddle && q.targetResultGrid ? (
                      <div className="flex min-w-0 flex-1 max-w-[104px] flex-col items-center gap-1 sm:max-w-[152px]">
                        <PixelGridBox
                          grid={q.targetResultGrid}
                          containerClass="w-full max-w-[104px] sm:max-w-[152px] aspect-square"
                          cellClass="w-full aspect-square"
                        />
                        <span className="text-[10px] font-extrabold text-slate-500">Hasil</span>
                      </div>
                    ) : (
                      <div className="flex min-w-0 flex-1 max-w-[84px] flex-col items-center gap-1 sm:max-w-[120px]">
                        {(status === "correct" || showStackHint) && mergedGrid ? (
                          <div
                            className={`animate-pop-in w-full rounded-2xl p-1 ring-2 ${
                              status === "correct"
                                ? "bg-emerald-100 ring-emerald-400"
                                : "bg-amber-100/90 ring-amber-400"
                            }`}
                          >
                            <PixelGridBox
                              grid={mergedGrid}
                              containerClass="w-full aspect-square"
                              cellClass="w-full aspect-square"
                              primaryColor={q.primaryColor}
                              secondaryColor={q.secondaryColor}
                            />
                          </div>
                        ) : (
                          <span className="inline-flex aspect-square w-full max-w-[72px] items-center justify-center rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 text-2xl font-black text-amber-700 sm:max-w-[104px]">
                            ?
                          </span>
                        )}
                        <span className="text-[10px] font-extrabold text-slate-500">Hasil</span>
                      </div>
                    )}
                  </div>

                  {showStackHint && (
                    <p className="animate-slide-fade-in mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950">
                      {q.isXor
                        ? "💡 Aturan XOR: hanya kotak yang terisi di SALAH SATU grid (bukan keduanya)!"
                        : q.rotate90A
                          ? "💡 Putar Grid A 90° searah jarum jam dulu, lalu tumpuk dengan Grid B!"
                          : "💡 Lihat: Kotak 1 meluncur menumpuk di atas Kotak 2 — sel yang terisi ikut terwarnai!"}
                    </p>
                  )}
                </div>

                {/* 3 Squishy Choice Cards */}
                <div className="grid w-full min-w-0 grid-cols-3 gap-2 sm:gap-3">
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
                        className={`relative flex min-h-[84px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-[5px] p-2 shadow-sm transition-all duration-200 hover:-translate-y-1 active:scale-95 sm:min-h-[104px] sm:p-2.5 ${
                          isCorrect
                            ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                            : isWrong
                              ? "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200"
                              : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:border-indigo-400 hover:shadow-md"
                        } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                      >
                        {isCorrect && (
                          <span
                            aria-hidden="true"
                            className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                          />
                        )}
                        <div className="flex w-full items-center justify-between px-1">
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

                        <PixelGridBox
                          grid={opt.grid}
                          containerClass="w-full max-w-[84px] sm:max-w-[112px] aspect-square"
                          cellClass="w-full aspect-square"
                          primaryColor={q.primaryColor}
                          secondaryColor={q.secondaryColor}
                        />
                      </button>
                    );
                  })}
                </div>

                {status === "correct" && (
                  <div className="animate-pop-in relative space-y-2 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                    {isStageEndCelebrate && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                      >
                        {GRID_CONFETTI_COLORS.map((color, cIdx) => (
                          <span
                            key={`go-conf-${cIdx}`}
                            style={{
                              left: `${10 + cIdx * 15}%`,
                              backgroundColor: color,
                              animationDelay: `${cIdx * 0.08}s`,
                            }}
                            className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                          />
                        ))}
                      </div>
                    )}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold sm:text-sm">
                        Pintar! Hasil tumpukannya pas sekali!
                      </p>
                      {isStageEndCelebrate && (
                        <div className="flex items-center gap-1">
                          {[0, 1, 2].map((sIdx) => (
                            <span
                              key={`go-star-${sIdx}`}
                              style={{ animationDelay: `${sIdx * 0.16}s` }}
                              className="animate-star-reveal text-lg"
                            >
                              ⭐
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {gradeLevel === "1-2" ? (
                      <p className="relative z-10 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
                        💡 <strong>Tahukah Kamu?</strong> Di dunia komputer, aturan{" "}
                        <strong>kalau salah satu ada isinya, ikut terisi</strong> disebut{" "}
                        <strong>OR (ATAU)</strong>!
                      </p>
                    ) : (
                      <p className="relative z-10 rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                        {q.pythonToast}
                      </p>
                    )}
                  </div>
                )}

                {status === "wrong" && (
                  <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900 sm:text-sm">
                    <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                    <p>
                      Hampir pas! Ingat ya, kalau <strong>salah satu</strong> kotak ada isinya,
                      hasil akhirnya ikut terisi.
                    </p>
                  </div>
                )}
              </div>
            ) : q2 ? (
              <div key={q2.id} className="animate-slide-fade-in space-y-4">
                <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 text-center shadow-sm">
                  <span className="mb-2 inline-block rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                    {q2.tag}
                  </span>
                  {q2.previewGrids.length > 0 && (
                    <div className="my-3 flex flex-wrap items-center justify-center gap-4">
                      {q2.previewGrids.map((pg, pIdx) => (
                        <div key={`pg-${pIdx}`} className="flex flex-col items-center gap-1">
                          <PixelGridBox grid={pg.grid} cellClass="size-6 sm:size-7" />
                          <span className="text-[10px] font-extrabold text-slate-600">
                            {pg.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
                </div>

                <div
                  className={`grid gap-3 ${
                    q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-3"
                  }`}
                >
                  {q2.choices.map((ch) => {
                    const isSelected = selectedId === ch.id;
                    const isCorrect = status === "correct" && ch.id === q2.correctId;
                    const isWrong = status === "wrong" && isSelected;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={status === "correct"}
                        onClick={() => handleChoose(ch.id)}
                        className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                          isCorrect
                            ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                            : isWrong
                              ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                              : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                        }`}
                      >
                        {ch.grid && <PixelGridBox grid={ch.grid} cellClass="size-5 sm:size-6" />}
                        <div className="flex items-center gap-1.5 text-sm">
                          {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                          {ch.id === "false" && <X className="size-4 text-rose-600" />}
                          <span>{ch.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {status === "correct" && (
                  <div className="animate-pop-in relative overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
                    {isStageEndCelebrate && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                      >
                        {GRID_CONFETTI_COLORS.map((color, cIdx) => (
                          <span
                            key={`go-s2-conf-${cIdx}`}
                            style={{
                              left: `${10 + cIdx * 15}%`,
                              backgroundColor: color,
                              animationDelay: `${cIdx * 0.08}s`,
                            }}
                            className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                          />
                        ))}
                      </div>
                    )}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <span>{q2.okFeedback}</span>
                      {isStageEndCelebrate && (
                        <div className="flex items-center gap-1">
                          {[0, 1, 2].map((sIdx) => (
                            <span
                              key={`go-s2-star-${sIdx}`}
                              style={{ animationDelay: `${sIdx * 0.16}s` }}
                              className="animate-star-reveal text-lg"
                            >
                              ⭐
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {status === "wrong" && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
                    {q2.badFeedback}
                  </div>
                )}
              </div>
            ) : null}

            {/* Inline Bottom CTA */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {status === "correct" ? (
                isLast ? (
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
                      onClick={handleNextOrFinish}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      Lanjut ➡️
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextOrFinish}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                  >
                    {idx + 1 === stage1Count ? (
                      <>
                        Lanjut ke Tahap 2: Cek Fakta &amp; Negasi
                        <ChevronRight className="size-4" />
                      </>
                    ) : (
                      <>
                        Lanjut Soal Berikutnya
                        <ChevronRight className="size-4" />
                      </>
                    )}
                  </button>
                )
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
                  Ketuk salah satu pilihan di atas ya!
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
