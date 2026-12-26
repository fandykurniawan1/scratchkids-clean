import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type SpaceEmoji =
  | "🚀"
  | "✈️"
  | "🚁"
  | "🛸"
  | "⭐"
  | "🏠"
  | "⛵"
  | "🚗"
  | "🌳"
  | "🛰️"
  | "🪐"
  | "☄️"
  | "🎈"
  | "🚂"
  | "🛵"
  | "🏝️";

const ALL_GRID_EMOJIS: SpaceEmoji[] = [
  "🚀",
  "✈️",
  "🚁",
  "🛸",
  "⭐",
  "🏠",
  "⛵",
  "🚗",
  "🌳",
  "🛰️",
  "🪐",
  "☄️",
  "🎈",
  "🚂",
  "🛵",
  "🏝️",
];

type ViewMode = "dual" | "visual" | "python";

interface RadarOption {
  label: "a" | "b" | "c";
  display: string;
  isCode?: boolean;
}

interface RadarPythonQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  rows: number;
  cols: number;
  grid: SpaceEmoji[][];
  codeLines: string[]; // lines after grid = [...]
  promptText: string;
  targetCells: Array<[number, number]>; // highlighted in green after solving
  options: RadarOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  wrongHint: string;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildGrid(
  rows: number,
  cols: number,
  seed: number,
): SpaceEmoji[][] {
  const pool = shuffleDeterministic(ALL_GRID_EMOJIS, seed);
  const grid: SpaceEmoji[][] = [];
  let k = 0;
  for (let r = 0; r < rows; r += 1) {
    const row: SpaceEmoji[] = [];
    for (let c = 0; c < cols; c += 1) {
      row.push(pool[k % pool.length]);
      k += 1;
    }
    grid.push(row);
  }
  return grid;
}

function generateRadarPythonQuestions(
  grade: GradeLevel,
): RadarPythonQuestion[] {
  const list: RadarPythonQuestion[] = [];
  const seed = grade === "1-2" ? 13011 : grade === "3-4" ? 23011 : 33011;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
    isCode = false,
  ): { options: RadarOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 41,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    return {
      options: raw.map((item, i) => ({
        label: labels[i],
        display: item.display,
        isCode,
      })),
      correctLabel: labels[raw.findIndex((item) => item.ok)],
    };
  };

  for (let i = 0; i < 20; i += 1) {
    const tier: "Mudah" | "Sedang" | "Susah" =
      i < 7 ? "Mudah" : i < 14 ? "Sedang" : "Susah";

    if (grade === "1-2") {
      const rows = tier === "Susah" ? (i % 2 === 0 ? 3 : 4) : 3;
      const cols = tier === "Susah" ? 4 : 3;
      const grid = buildGrid(rows, cols, seed + i * 73);
      let r = randInt(0, rows - 1);
      let c = randInt(0, cols - 1);
      if (r === c && rows > 1 && cols > 1) {
        c = (c + 1) % cols;
      }
      const target = grid[r][c];
      const flat = grid.flat();

      if (tier === "Mudah") {
        // Read output of grid[r][c]
        const swapped = c < rows && r < cols ? grid[c][r] : flat[(flat.indexOf(target) + 1) % flat.length];
        const otherPool = flat.filter((e) => e !== target && e !== swapped);
        const d2 = otherPool[0] ?? flat[0];
        const { options, correctLabel } = makeOptions(target, swapped, d2, i);

        list.push({
          id: `rp-12-${i + 1}`,
          tier,
          rows,
          cols,
          grid,
          codeLines: [`print(grid[${r}][${c}])  # Apa output-nya?`],
          promptText: `Apa hasil output dari grid[${r}][${c}]?`,
          targetCells: [[r, c]],
          options,
          correctLabel,
          explanationText: `Indeks dimulai dari 0: baris ${r} (baris ke-${r + 1}), kolom ${c} (kolom ke-${c + 1}) → ${target}`,
          wrongHint: `Ingat, indeks pertama adalah baris (${r}) dan indeks kedua adalah kolom (${c}), dihitung mulai dari 0!`,
        });
      } else if (tier === "Sedang") {
        // Reverse: given target emoji, pick grid[r][c]
        const correctCode = `grid[${r}][${c}]`;
        const d1 = `grid[${c}][${r}]`;
        const altR = (r + 1) % rows;
        const d2 = `grid[${altR}][${c}]`;
        const { options, correctLabel } = makeOptions(
          correctCode,
          d1,
          d2,
          i,
          true,
        );

        list.push({
          id: `rp-12-${i + 1}`,
          tier,
          rows,
          cols,
          grid,
          codeLines: [`# Cari kode koordinat untuk ${target}`],
          promptText: `Kode Python mana yang menunjuk ke ${target}?`,
          targetCells: [[r, c]],
          options,
          correctLabel,
          explanationText: `${target} berada di baris indeks ${r} dan kolom indeks ${c}, jadi kodenya ${correctCode}!`,
          wrongHint: `Cari ${target} di grid, lalu baca indeks baris (kiri) terlebih dahulu sebelum indeks kolom (atas).`,
        });
      } else {
        // Susah: 3x4 or 4x4 mix
        if (i % 2 === 0) {
          const swapped =
            c < rows && r < cols
              ? grid[c][r]
              : flat[(flat.indexOf(target) + 2) % flat.length];
          const otherPool = flat.filter((e) => e !== target && e !== swapped);
          const d2 = otherPool[0] ?? flat[1];
          const { options, correctLabel } = makeOptions(target, swapped, d2, i);

          list.push({
            id: `rp-12-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`print(grid[${r}][${c}])  # Apa output-nya?`],
            promptText: `Apa hasil output dari grid[${r}][${c}]?`,
            targetCells: [[r, c]],
            options,
            correctLabel,
            explanationText: `Indeks dimulai dari 0: baris ${r}, kolom ${c} menghasilkan ${target}!`,
            wrongHint: `Hati-hati jangan tertukar! Baris adalah ${r} (ke bawah) dan kolom adalah ${c} (ke kanan).`,
          });
        } else {
          const correctCode = `grid[${r}][${c}]`;
          const d1 = c < rows && r < cols ? `grid[${c}][${r}]` : `grid[${r}][${(c + 1) % cols}]`;
          const d2 = `grid[${(r + 1) % rows}][${c}]`;
          const { options, correctLabel } = makeOptions(
            correctCode,
            d1,
            d2,
            i,
            true,
          );

          list.push({
            id: `rp-12-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`# Pilih ekspresi untuk mendapatkan ${target}`],
            promptText: `Kode Python mana yang menghasilkan ${target}?`,
            targetCells: [[r, c]],
            options,
            correctLabel,
            explanationText: `${target} ada di baris ${r} dan kolom ${c} → ${correctCode}!`,
            wrongHint: `Jangan tertukar [baris][kolom] dengan [kolom][baris].`,
          });
        }
      }
    } else if (grade === "3-4") {
      const rows = 4;
      const cols = 4;
      const grid = buildGrid(rows, cols, seed + i * 79);
      const flat = grid.flat();

      if (tier === "Mudah") {
        let r = randInt(0, 3);
        let c = randInt(0, 3);
        if (r === c) c = (c + 1) % 4;
        const target = grid[r][c];
        if (i % 2 === 0) {
          const swapped = grid[c][r];
          const d2 = flat.find((e) => e !== target && e !== swapped) ?? flat[0];
          const { options, correctLabel } = makeOptions(target, swapped, d2, i);
          list.push({
            id: `rp-34-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`print(grid[${r}][${c}])`],
            promptText: `Apa output dari grid[${r}][${c}]?`,
            targetCells: [[r, c]],
            options,
            correctLabel,
            explanationText: `Baris indeks ${r} dan kolom indeks ${c} berisi ${target}!`,
            wrongHint: `Cek baris ke-${r + 1} (indeks ${r}) dan kolom ke-${c + 1} (indeks ${c}).`,
          });
        } else {
          const correctCode = `grid[${r}][${c}]`;
          const d1 = `grid[${c}][${r}]`;
          const d2 = `grid[${(r + 1) % 4}][${c}]`;
          const { options, correctLabel } = makeOptions(
            correctCode,
            d1,
            d2,
            i,
            true,
          );
          list.push({
            id: `rp-34-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`# Target: ${target}`],
            promptText: `Kode Python mana yang menunjuk ke ${target}?`,
            targetCells: [[r, c]],
            options,
            correctLabel,
            explanationText: `${target} terletak di baris ${r}, kolom ${c} → ${correctCode}!`,
            wrongHint: `Ingat format Python: grid[baris][kolom].`,
          });
        }
      } else if (tier === "Sedang") {
        // Variables r, c and r+1 / c+1
        const r = randInt(0, 2);
        const c = randInt(0, 2);
        const addCol = i % 2 === 0;
        const tr = addCol ? r : r + 1;
        const tc = addCol ? c + 1 : c;
        const target = grid[tr][tc];
        const wrongOrig = grid[r][c];
        const wrongSwap = grid[tc][tr] !== target ? grid[tc][tr] : flat.find((e) => e !== target && e !== wrongOrig)!;
        const expr = addCol ? "grid[r][c + 1]" : "grid[r + 1][c]";
        const { options, correctLabel } = makeOptions(
          target,
          wrongOrig,
          wrongSwap,
          i,
        );

        list.push({
          id: `rp-34-${i + 1}`,
          tier,
          rows,
          cols,
          grid,
          codeLines: [
            `r = ${r}`,
            `c = ${c}`,
            `print(${expr})`,
          ],
          promptText: `Jika r = ${r} dan c = ${c}, apa output ${expr}?`,
          targetCells: [[tr, tc]],
          options,
          correctLabel,
          explanationText: `${expr} menjadi grid[${tr}][${tc}] → ${target}!`,
          wrongHint: `Hitung nilai indeksnya dulu: ${addCol ? `c + 1 = ${c} + 1 = ${tc}` : `r + 1 = ${r} + 1 = ${tr}`}!`,
        });
      } else {
        // Susah: negative indexing
        const negPatterns: Array<{
          rExpr: string;
          cExpr: string;
          tr: number;
          tc: number;
        }> = [
          { rExpr: "-1", cExpr: "0", tr: 3, tc: 0 },
          { rExpr: "0", cExpr: "-1", tr: 0, tc: 3 },
          { rExpr: "-1", cExpr: "-1", tr: 3, tc: 3 },
          { rExpr: "-2", cExpr: "1", tr: 2, tc: 1 },
          { rExpr: "1", cExpr: "-2", tr: 1, tc: 2 },
          { rExpr: "-1", cExpr: "2", tr: 3, tc: 2 },
        ];
        const pat = negPatterns[(i - 14) % negPatterns.length];
        const target = grid[pat.tr][pat.tc];
        const swapped =
          grid[pat.tc][pat.tr] !== target
            ? grid[pat.tc][pat.tr]
            : flat.find((e) => e !== target)!;
        const d2 = flat.find((e) => e !== target && e !== swapped) ?? flat[0];
        const { options, correctLabel } = makeOptions(target, swapped, d2, i);

        list.push({
          id: `rp-34-${i + 1}`,
          tier,
          rows,
          cols,
          grid,
          codeLines: [`print(grid[${pat.rExpr}][${pat.cExpr}])`],
          promptText: `Indeks negatif! Apa output dari grid[${pat.rExpr}][${pat.cExpr}]?`,
          targetCells: [[pat.tr, pat.tc]],
          options,
          correctLabel,
          explanationText: `Indeks -1 berarti elemen terakhir (indeks 3), sehingga grid[${pat.rExpr}][${pat.cExpr}] = grid[${pat.tr}][${pat.tc}] → ${target}!`,
          wrongHint: `Di Python, indeks -1 adalah baris/kolom paling akhir (indeks 3), dan -2 adalah satu langkah sebelumnya (indeks 2).`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      const rows = 4;
      const cols = 4;
      const grid = buildGrid(rows, cols, seed + i * 83);
      const flat = grid.flat();

      if (tier === "Mudah") {
        const r = randInt(1, 2);
        const c = randInt(1, 2);
        const useNeg = i % 2 === 1;
        if (useNeg) {
          const target = grid[3][c - 1];
          const d1 = grid[0][c - 1];
          const d2 = grid[3][c];
          const { options, correctLabel } = makeOptions(target, d1, d2, i);
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`c = ${c}`, `print(grid[-1][c - 1])`],
            promptText: `Dengan c = ${c}, apa output dari grid[-1][c - 1]?`,
            targetCells: [[3, c - 1]],
            options,
            correctLabel,
            explanationText: `Baris -1 adalah baris terakhir (indeks 3) dan c - 1 = ${c - 1} → ${target}!`,
            wrongHint: `Baris -1 artinya baris paling bawah (indeks 3), dan kolomnya c - 1 = ${c - 1}.`,
          });
        } else {
          const target = grid[r + 1][c - 1];
          const d1 = grid[r][c];
          const d2 = grid[r - 1][c + 1];
          const { options, correctLabel } = makeOptions(target, d1, d2, i);
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`r = ${r}`, `c = ${c}`, `print(grid[r + 1][c - 1])`],
            promptText: `Jika r = ${r}, c = ${c}, apa output grid[r + 1][c - 1]?`,
            targetCells: [[r + 1, c - 1]],
            options,
            correctLabel,
            explanationText: `r + 1 = ${r + 1} dan c - 1 = ${c - 1}, jadi grid[${r + 1}][${c - 1}] → ${target}!`,
            wrongHint: `Hitung r + 1 terlebih dahulu, lalu c - 1.`,
          });
        }
      } else if (tier === "Sedang") {
        // Slicing or len() or if condition
        if (i % 3 === 0) {
          const r = randInt(0, 3);
          const correctSlice = `["${grid[r][0]}", "${grid[r][1]}"]`;
          const d1 = `["${grid[r][1]}", "${grid[r][2]}"]`;
          const d2 = `["${grid[0][r]}", "${grid[1][r]}"]`;
          const { options, correctLabel } = makeOptions(
            correctSlice,
            d1,
            d2,
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`print(grid[${r}][:2])  # Slicing baris`],
            promptText: `Apa hasil slicing grid[${r}][:2]?`,
            targetCells: [
              [r, 0],
              [r, 1],
            ],
            options,
            correctLabel,
            explanationText: `Slicing [:2] mengambil 2 elemen pertama (indeks 0 dan 1) dari baris ${r}!`,
            wrongHint: `grid[${r}][:2] mengambil elemen dari indeks 0 sampai sebelum indeks 2 (yaitu indeks 0 dan 1).`,
          });
        } else if (i % 3 === 1) {
          const r = randInt(0, 3);
          const c = randInt(0, 3);
          const target = grid[r][c];
          const isMatch = i % 2 === 0;
          const checkEmoji = isMatch
            ? target
            : flat.find((e) => e !== target)!;
          const correctAns = isMatch ? "Ketemu!" : "Kosong";
          const d1 = isMatch ? "Kosong" : "Ketemu!";
          const d2 = "Error";
          const { options, correctLabel } = makeOptions(
            correctAns,
            d1,
            d2,
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [
              `if grid[${r}][${c}] == "${checkEmoji}":`,
              `    print("Ketemu!")`,
              `else:`,
              `    print("Kosong")`,
            ],
            promptText: `Apa yang dicetak oleh kondisi if di atas?`,
            targetCells: [[r, c]],
            options,
            correctLabel,
            explanationText: `grid[${r}][${c}] berisi ${target}, sehingga perbandingan == "${checkEmoji}" bernilai ${isMatch ? "True → Ketemu!" : "False → Kosong"}!`,
            wrongHint: `Periksa isi grid[${r}][${c}], apakah sama dengan "${checkEmoji}"?`,
          });
        } else {
          const correctAns = "4";
          const { options, correctLabel } = makeOptions(
            correctAns,
            "3",
            "16",
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [`print(len(grid[0]))  # Panjang baris pertama`],
            promptText: `Apa output dari len(grid[0])?`,
            targetCells: [
              [0, 0],
              [0, 1],
              [0, 2],
              [0, 3],
            ],
            options,
            correctLabel,
            explanationText: `Baris pertama grid[0] memiliki 4 kolom/elemen, jadi len(grid[0]) == 4!`,
            wrongHint: `len(grid[0]) menghitung jumlah elemen pada baris indeks 0.`,
          });
        }
      } else {
        // Susah: and / or / not across two coordinates
        const r1 = randInt(0, 1);
        const c1 = randInt(0, 3);
        const r2 = randInt(2, 3);
        const c2 = randInt(0, 3);
        const e1 = grid[r1][c1];
        const e2 = grid[r2][c2];
        const wrongEmoji = flat.find((e) => e !== e1 && e !== e2) ?? "🌳";

        const opType = i % 3;
        if (opType === 0) {
          // and with !=
          const cond1Ok = true;
          const cond2Ok = i % 2 === 0;
          const check2 = cond2Ok ? wrongEmoji : e2;
          const correctAns = cond1Ok && cond2Ok ? "True" : "False";
          const d1 = correctAns === "True" ? "False" : "True";
          const { options, correctLabel } = makeOptions(
            correctAns,
            d1,
            "SyntaxError",
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [
              `hasil = (grid[${r1}][${c1}] == "${e1}") and (grid[${r2}][${c2}] != "${check2}")`,
              `print(hasil)`,
            ],
            promptText: `Apakah hasil ekspresi and di atas bernilai True atau False?`,
            targetCells: [
              [r1, c1],
              [r2, c2],
            ],
            options,
            correctLabel,
            explanationText: `grid[${r1}][${c1}] == "${e1}" (True) and grid[${r2}][${c2}] (${e2}) != "${check2}" (${cond2Ok ? "True" : "False"}) → ${correctAns}!`,
            wrongHint: `Operator and hanya bernilai True jika kedua sisi bernilai True.`,
          });
        } else if (opType === 1) {
          // or
          const cond1Ok = false;
          const cond2Ok = true;
          const correctAns = cond1Ok || cond2Ok ? "True" : "False";
          const { options, correctLabel } = makeOptions(
            correctAns,
            "False",
            "None",
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [
              `hasil = (grid[${r1}][${c1}] == "${wrongEmoji}") or (grid[${r2}][${c2}] == "${e2}")`,
              `print(hasil)`,
            ],
            promptText: `Apakah hasil ekspresi or di atas bernilai True atau False?`,
            targetCells: [
              [r1, c1],
              [r2, c2],
            ],
            options,
            correctLabel,
            explanationText: `Sisi kiri False, tetapi sisi kanan grid[${r2}][${c2}] == "${e2}" bernilai True. Pada or, cukup satu True → True!`,
            wrongHint: `Pada operator or, jika salah satu kondisi True maka hasilnya True.`,
          });
        } else {
          // not
          const isSame = i % 2 === 0;
          const checked = isSame ? e1 : wrongEmoji;
          const correctAns = isSame ? "False" : "True";
          const d1 = correctAns === "True" ? "False" : "True";
          const { options, correctLabel } = makeOptions(
            correctAns,
            d1,
            "Error",
            i,
            true,
          );
          list.push({
            id: `rp-56-${i + 1}`,
            tier,
            rows,
            cols,
            grid,
            codeLines: [
              `hasil = not (grid[${r1}][${c1}] == "${checked}")`,
              `print(hasil)`,
            ],
            promptText: `Apa output dari operator not di atas?`,
            targetCells: [[r1, c1]],
            options,
            correctLabel,
            explanationText: `grid[${r1}][${c1}] == "${checked}" bernilai ${isSame ? "True" : "False"}, lalu dibalik oleh not → ${correctAns}!`,
            wrongHint: `Operator not membalikkan nilai kebenaran: not True = False, not False = True.`,
          });
        }
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, RadarPythonQuestion[]> = {
  "1-2": generateRadarPythonQuestions("1-2"),
  "3-4": generateRadarPythonQuestions("3-4"),
  "5-6": generateRadarPythonQuestions("5-6"),
};

interface RadarKoordinatPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const RadarKoordinatPythonMission: React.FC<
  RadarKoordinatPythonMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("dual");
  const [inspectedCell, setInspectedCell] = useState<[number, number] | null>(
    null,
  );
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["radar-koordinat-python"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const totalSteps = activeQuestions.length;
  const currentQ = activeQuestions[stepIdx];

  const playTone = useCallback(
    (type: "good" | "bad" | "win") => {
      if (soundMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playNote = (
          freq: number,
          start: number,
          duration: number,
          wave: OscillatorType = "triangle",
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + duration + 0.02);
        };

        if (type === "good") {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.18);
          playNote(783.99, now + 0.2, 0.22);
        } else if (type === "bad") {
          playNote(240, now, 0.15, "sawtooth");
          playNote(195, now + 0.12, 0.18, "sawtooth");
        } else {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.14);
          playNote(783.99, now + 0.2, 0.16);
          playNote(1046.5, now + 0.32, 0.32);
        }
      } catch {
        // Ignore WebAudio failures
      }
    },
    [soundMuted],
  );

  useEffect(() => {
    setStepIdx(0);
    setInspectedCell(null);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ) return null;

  const handleSelectOption = (opt: RadarOption) => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(currentQ.explanationText);
      setIsSolvedStep(true);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(currentQ.wrongHint);
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setInspectedCell(null);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("radar-koordinat-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:radar-koordinat-python:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      setBestScore((prev) => Math.max(prev, score));
      setCompletedAll(true);
      setCelebrateTrigger((c) => c + 1);
      playTone("win");
    }
  };

  const handleReplay = () => {
    setStepIdx(0);
    setInspectedCell(null);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  const isTargetCell = (r: number, c: number) =>
    isSolvedStep &&
    currentQ.targetCells.some(([tr, tc]) => tr === r && tc === c);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-violet-50/80 to-sky-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-indigo-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1 sm:grid-cols-10">
          {Array.from({ length: totalSteps }, (_, qIdx) => {
            const done =
              completedAll ||
              qIdx < stepIdx ||
              (qIdx === stepIdx && isSolvedStep);
            const current = !completedAll && qIdx === stepIdx;
            return (
              <span
                key={`rp-dot-${qIdx + 1}`}
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : "bg-white/80 text-slate-400 ring-1 ring-indigo-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-100 text-3xl shadow-inner">
            🛸
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Menguasai Radar grid[r][c]!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu berhasil membaca indeks list 2D Python dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0
                ? "sempurna tanpa salah!"
                : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>
          {gradeLevel === "5-6" && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-4 py-1.5 text-xs font-black text-amber-900 shadow-xs">
              <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
              Bonus Bintang Tantangan (+150 Skor)!
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50 active:translate-y-1"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={() => onAllSolved?.()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-105 active:translate-y-1"
            >
              <Check className="h-5 w-5" />
              Selesai &amp; Ambil Bintang!
            </button>
          </div>
        </div>
      ) : (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Dual-View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {stepIdx + 1} • Grid {currentQ.rows}×{currentQ.cols}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                  currentQ.tier === "Mudah"
                    ? "bg-emerald-100 text-emerald-800"
                    : currentQ.tier === "Sedang"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-purple-100 text-purple-800"
                }`}
              >
                {currentQ.tier}
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-indigo-200 bg-white p-0.5 text-xs font-extrabold shadow-xs">
              {(
                [
                  { id: "visual", label: "Mode Visual", icon: Eye },
                  { id: "dual", label: "Mode Dual-View", icon: Layers },
                  { id: "python", label: "Fokus Python", icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                    viewMode === id
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-indigo-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">
                    {id === "dual" ? "Dual" : id === "visual" ? "Visual" : "Python"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Question Prompt */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 text-center text-sm font-extrabold text-slate-800 shadow-xs sm:text-base">
            {currentQ.promptText}
          </div>

          {/* Dual-View Panels */}
          <div
            className={`grid gap-4 ${
              viewMode === "dual" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {/* Left Panel: Visual Grid */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                <div className="mb-2 text-[11px] font-bold text-slate-500">
                  Ketuk/sorot sel untuk melihat koordinat{" "}
                  <code className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-indigo-800">
                    grid[r][c]
                  </code>
                </div>

                <div className="inline-block">
                  {/* Column Headers */}
                  <div className="mb-1 flex items-center pl-8">
                    {Array.from({ length: currentQ.cols }, (_, c) => {
                      const colActive =
                        inspectedCell?.[1] === c ||
                        (isSolvedStep &&
                          currentQ.targetCells.some(([, tc]) => tc === c));
                      return (
                        <div
                          key={`ch-${c}`}
                          className={`mx-0.5 flex h-6 w-12 items-center justify-center rounded-md text-xs font-black sm:w-14 ${
                            colActive
                              ? "bg-indigo-600 text-white"
                              : "bg-indigo-100/80 text-indigo-800"
                          }`}
                        >
                          c={c}
                        </div>
                      );
                    })}
                  </div>

                  {/* Rows */}
                  <div className="space-y-1">
                    {currentQ.grid.map((row, r) => {
                      const rowActive =
                        inspectedCell?.[0] === r ||
                        (isSolvedStep &&
                          currentQ.targetCells.some(([tr]) => tr === r));
                      return (
                        <div key={`row-${r}`} className="flex items-center">
                          <div
                            className={`mr-1.5 flex h-12 w-7 items-center justify-center rounded-md text-xs font-black sm:h-14 ${
                              rowActive
                                ? "bg-indigo-600 text-white"
                                : "bg-indigo-100/80 text-indigo-800"
                            }`}
                          >
                            r={r}
                          </div>
                          {row.map((emoji, c) => {
                            const isExactInspected =
                              inspectedCell?.[0] === r &&
                              inspectedCell?.[1] === c;
                            const inInspectedLine =
                              inspectedCell?.[0] === r ||
                              inspectedCell?.[1] === c;
                            const targetHit = isTargetCell(r, c);

                            return (
                              <button
                                key={`cell-${r}-${c}`}
                                type="button"
                                onMouseEnter={() => setInspectedCell([r, c])}
                                onClick={() => setInspectedCell([r, c])}
                                className={`mx-0.5 flex h-12 w-12 items-center justify-center rounded-xl border-2 text-2xl transition-all sm:h-14 sm:w-14 sm:text-3xl ${
                                  targetHit
                                    ? "border-emerald-500 bg-emerald-100 ring-4 ring-emerald-300"
                                    : isExactInspected
                                      ? "border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300"
                                      : inInspectedLine
                                        ? "border-indigo-300 bg-indigo-50"
                                        : "border-slate-300 bg-white hover:border-indigo-300"
                                }`}
                              >
                                {emoji}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Right Panel: Dark Python Code Box */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>radar_koordinat.py</span>
                    {inspectedCell && (
                      <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                        grid[{inspectedCell[0]}][{inspectedCell[1]}] == &quot;
                        {currentQ.grid[inspectedCell[0]][inspectedCell[1]]}&quot;
                      </span>
                    )}
                  </div>
                  <div className="text-sky-300">grid = [</div>
                  {currentQ.grid.map((row, r) => {
                    const isRowHighlighted =
                      inspectedCell?.[0] === r ||
                      (isSolvedStep &&
                        currentQ.targetCells.some(([tr]) => tr === r));
                    return (
                      <div
                        key={`py-r-${r}`}
                        className={`rounded px-2 py-0.5 transition-colors ${
                          isRowHighlighted ? "bg-indigo-500/25" : ""
                        }`}
                      >
                        <span className="mr-2 select-none text-[10px] text-slate-500">
                          #{r}
                        </span>
                        <span className="text-slate-300">[</span>
                        {row.map((em, c) => {
                          const isCellLit =
                            (inspectedCell?.[0] === r &&
                              inspectedCell?.[1] === c) ||
                            isTargetCell(r, c);
                          return (
                            <span
                              key={`py-c-${r}-${c}`}
                              className={
                                isCellLit
                                  ? "rounded bg-emerald-500/30 px-1 text-emerald-200 ring-1 ring-emerald-400"
                                  : ""
                              }
                            >
                              &quot;{em}&quot;
                              {c < row.length - 1 ? ", " : ""}
                            </span>
                          );
                        })}
                        <span className="text-slate-300">],</span>
                      </div>
                    );
                  })}
                  <div className="text-sky-300">]</div>
                  <div className="mt-2 border-t border-slate-800 pt-2 text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`cl-${lIdx}`}>{line}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Feedback */}
          {isSolvedStep && feedbackMsg && (
            <div className="animate-pop-in rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-900 shadow-sm sm:text-sm">
              ✓ {feedbackMsg}
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3.5 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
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
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div
                    className={`py-1 text-center font-black ${
                      opt.isCode
                        ? "rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300 sm:text-sm"
                        : "text-3xl leading-none"
                    }`}
                  >
                    {opt.display}
                  </div>
                </button>
              );
            })}
          </div>

          {isSolvedStep && (
            <div className="sticky bottom-0 z-10 pt-1">
              <button
                type="button"
                onClick={handleNextStep}
                className="animate-pop-in flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:translate-y-1"
                style={{ touchAction: "manipulation" }}
              >
                {stepIdx + 1 < totalSteps
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
