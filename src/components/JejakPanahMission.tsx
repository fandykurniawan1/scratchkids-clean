import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type Dir = "U" | "D" | "L" | "R";

const DIR_SYMBOL: Record<Dir, string> = {
  U: "↑",
  D: "↓",
  L: "←",
  R: "→",
};

const DIR_NAME: Record<Dir, string> = {
  U: "Atas",
  D: "Bawah",
  L: "Kiri",
  R: "Kanan",
};

const DIR_DELTA: Record<Dir, [number, number]> = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};

const ALL_DIRS: Dir[] = ["U", "D", "L", "R"];

interface StepToken {
  dir: Dir;
  repeat?: number; // 1 or 2
}

interface TrailOption {
  label: "a" | "b" | "c";
  dir: Dir;
}

interface ArrowTrailQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  rows: number;
  cols: number;
  start: [number, number];
  obstacles: Array<[number, number]>;
  cellNumbers: Record<string, number>; // "r,c" -> number
  tokens: StepToken[];
  missingIdx: number;
  targetNumber: number;
  pathCoords: Array<[number, number]>; // length = expanded steps + 1
  answer: Dir;
  options: TrailOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface TrailLogicCheck {
  label: string;
  passed: boolean;
}

interface TrailLogicOption {
  label: "a" | "b" | "c";
  dirs: Dir[];
  checks: TrailLogicCheck[];
}

interface TrailLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  rows: number;
  cols: number;
  cellNumbers: Record<string, number>;
  runnerPos: [number, number];
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: TrailLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function keyOf(r: number, c: number): string {
  return `${r},${c}`;
}

function simulateTokens(
  start: [number, number],
  tokens: StepToken[],
  rows: number,
  cols: number,
  obstacleSet: Set<string>,
): Array<[number, number]> | null {
  const path: Array<[number, number]> = [start];
  let [r, c] = start;
  for (const tok of tokens) {
    const rep = tok.repeat ?? 1;
    const [dr, dc] = DIR_DELTA[tok.dir];
    for (let i = 0; i < rep; i += 1) {
      r += dr;
      c += dc;
      if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
      if (obstacleSet.has(keyOf(r, c))) return null;
      path.push([r, c]);
    }
  }
  return path;
}

function buildWorksheetQ1(): ArrowTrailQuestion {
  // Grid 3x3: [Anak, 5, 6] / [4, 1, 3] / [8, 2, 7]
  // Sequence: ↓ → ↑ → ↓ ↓ ← ? 8
  const cellNumbers: Record<string, number> = {
    "0,1": 5,
    "0,2": 6,
    "1,0": 4,
    "1,1": 1,
    "1,2": 3,
    "2,0": 8,
    "2,1": 2,
    "2,2": 7,
  };
  const dirs: Dir[] = ["D", "R", "U", "R", "D", "D", "L", "L"];
  const tokens: StepToken[] = dirs.map((dir) => ({ dir, repeat: 1 }));
  const pathCoords = simulateTokens([0, 0], tokens, 3, 3, new Set())!;
  return {
    id: "jp-12-1",
    tier: "Mudah",
    rows: 3,
    cols: 3,
    start: [0, 0],
    obstacles: [],
    cellNumbers,
    tokens,
    missingIdx: 7,
    targetNumber: 8,
    pathCoords,
    answer: "L",
    options: [
      { label: "a", dir: "D" },
      { label: "b", dir: "L" },
      { label: "c", dir: "U" },
    ],
    correctLabel: "b",
    explanationText:
      "Dari kotak 2, untuk menuju angka tujuan 8 di sebelah kiri, langkah terakhir adalah ← (Kiri)!",
    pythonToast: 'langkah[7] == "←"  # Mendarat tepat di kotak 8!',
  };
}

function compressRepeats(dirs: Dir[]): StepToken[] {
  const out: StepToken[] = [];
  let i = 0;
  while (i < dirs.length) {
    if (i + 1 < dirs.length && dirs[i] === dirs[i + 1]) {
      out.push({ dir: dirs[i], repeat: 2 });
      i += 2;
    } else {
      out.push({ dir: dirs[i], repeat: 1 });
      i += 1;
    }
  }
  return out;
}

function generateTrailQuestions(grade: GradeLevel): ArrowTrailQuestion[] {
  const list: ArrowTrailQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 77066 : grade === "3-4" ? 87066 : 97066;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 12000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let rows = 3;
    let cols = 3;
    let stepTarget = 4;
    let obstacleCount = 0;
    let useRepeats = false;

    if (grade === "1-2") {
      if (tier === "Mudah") {
        rows = rng() < 0.5 ? 2 : 3;
        cols = 3;
        stepTarget = randInt(3, 5);
      } else if (tier === "Sedang") {
        rows = 3;
        cols = 3;
        stepTarget = randInt(5, 7);
      } else {
        rows = 3;
        cols = 3;
        stepTarget = randInt(7, 8);
      }
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        rows = 3;
        cols = 3;
        stepTarget = randInt(6, 8);
      } else if (tier === "Sedang") {
        rows = rng() < 0.5 ? 3 : 4;
        cols = 4;
        stepTarget = randInt(7, 9);
        obstacleCount = randInt(1, 2);
      } else {
        rows = 4;
        cols = 4;
        stepTarget = randInt(8, 10);
        obstacleCount = 2;
      }
    } else {
      // Kelas 5-6
      rows = 4;
      cols = 4;
      if (tier === "Mudah") {
        stepTarget = randInt(8, 10);
      } else if (tier === "Sedang") {
        stepTarget = randInt(8, 10);
        obstacleCount = 1;
        useRepeats = true;
      } else {
        stepTarget = randInt(10, 12);
        obstacleCount = 2;
      }
    }

    const start: [number, number] = [
      randInt(0, rows - 1),
      randInt(0, cols - 1),
    ];

    // Generate obstacles not on start
    const obstacles: Array<[number, number]> = [];
    const obsSet = new Set<string>();
    for (let o = 0; o < obstacleCount; o += 1) {
      for (let t = 0; t < 20; t += 1) {
        const or = randInt(0, rows - 1);
        const oc = randInt(0, cols - 1);
        const k = keyOf(or, oc);
        if (k !== keyOf(start[0], start[1]) && !obsSet.has(k)) {
          obstacles.push([or, oc]);
          obsSet.add(k);
          break;
        }
      }
    }

    // Build self-avoiding random walk
    const visited = new Set<string>([keyOf(start[0], start[1])]);
    const dirs: Dir[] = [];
    let [curR, curC] = start;
    let stuck = false;
    for (let s = 0; s < stepTarget; s += 1) {
      const cands = shuffleDeterministic(ALL_DIRS, guard * 17 + s * 5).filter(
        (d) => {
          const [dr, dc] = DIR_DELTA[d];
          const nr = curR + dr;
          const nc = curC + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return false;
          const k = keyOf(nr, nc);
          return !obsSet.has(k) && !visited.has(k);
        },
      );
      if (cands.length === 0) {
        stuck = true;
        break;
      }
      const chosen = cands[0];
      const [dr, dc] = DIR_DELTA[chosen];
      curR += dr;
      curC += dc;
      visited.add(keyOf(curR, curC));
      dirs.push(chosen);
    }
    if (stuck || dirs.length < stepTarget) continue;

    const tokens: StepToken[] = useRepeats
      ? compressRepeats(dirs)
      : dirs.map((dir) => ({ dir, repeat: 1 }));

    // Pick missingIdx
    let missingIdx = tokens.length - 1;
    if (grade === "1-2" && tier === "Susah") {
      missingIdx = rng() < 0.5 ? tokens.length - 1 : tokens.length - 2;
    } else if (grade === "3-4" && tier === "Mudah") {
      missingIdx = randInt(Math.floor(tokens.length / 2), tokens.length - 1);
    } else if (grade === "3-4" && tier === "Susah") {
      missingIdx = randInt(0, Math.min(3, tokens.length - 1));
    } else if (grade === "5-6") {
      missingIdx = randInt(1, Math.max(1, tokens.length - 2));
    }
    if ((tokens[missingIdx].repeat ?? 1) > 1) continue;

    const pathCoords = simulateTokens(start, tokens, rows, cols, obsSet);
    if (!pathCoords) continue;

    // Assign unique numbers 1..N to all non-start, non-obstacle cells
    const nonStartCells: Array<[number, number]> = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = keyOf(r, c);
        if (k !== keyOf(start[0], start[1]) && !obsSet.has(k)) {
          nonStartCells.push([r, c]);
        }
      }
    }
    const numPool = shuffleDeterministic(
      Array.from({ length: nonStartCells.length }, (_, i) => i + 1),
      guard * 13 + idx,
    );
    const cellNumbers: Record<string, number> = {};
    nonStartCells.forEach(([r, c], i) => {
      cellNumbers[keyOf(r, c)] = numPool[i];
    });

    const endCoord = pathCoords[pathCoords.length - 1];
    const targetNumber = cellNumbers[keyOf(endCoord[0], endCoord[1])];
    if (!targetNumber) continue;

    const answer = tokens[missingIdx].dir;

    // Verify uniqueness: NO other direction at missingIdx lands on targetNumber!
    const validWrongDirs: Dir[] = [];
    let ambiguous = false;
    for (const candDir of ALL_DIRS) {
      if (candDir === answer) continue;
      const altTokens = tokens.map((t, i) =>
        i === missingIdx ? { dir: candDir, repeat: 1 } : t,
      );
      const altPath = simulateTokens(start, altTokens, rows, cols, obsSet);
      if (altPath) {
        const altEnd = altPath[altPath.length - 1];
        if (keyOf(altEnd[0], altEnd[1]) === keyOf(endCoord[0], endCoord[1])) {
          ambiguous = true;
          break;
        }
      }
      validWrongDirs.push(candDir);
    }
    if (ambiguous || validWrongDirs.length < 2) continue;

    const sig = `${grade}|${start.join(",")}|${dirs.join("")}|${missingIdx}`;
    if (seen.has(sig)) continue;

    const pickedWrong = shuffleDeterministic(validWrongDirs, guard + idx).slice(
      0,
      2,
    );
    const rawChoices = shuffleDeterministic(
      [
        { dir: answer, isCorrect: true },
        { dir: pickedWrong[0], isCorrect: false },
        { dir: pickedWrong[1], isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: TrailOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], dir: ch.dir };
    });

    seen.add(sig);
    list.push({
      id: `jp-${grade}-${list.length + 1}`,
      tier,
      rows,
      cols,
      start,
      obstacles,
      cellNumbers,
      tokens,
      missingIdx,
      targetNumber,
      pathCoords,
      answer,
      options,
      correctLabel,
      explanationText: `Langkah ke-${missingIdx + 1} adalah ${DIR_SYMBOL[answer]} (${DIR_NAME[answer]}) agar tiba di angka ${targetNumber}!`,
      pythonToast: `langkah[${missingIdx}] == "${DIR_SYMBOL[answer]}"  # Sampai di ${targetNumber}!`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, ArrowTrailQuestion[]> = {
  "1-2": generateTrailQuestions("1-2"),
  "3-4": generateTrailQuestions("3-4"),
  "5-6": generateTrailQuestions("5-6"),
};

function buildStage2TrailQuestions(grade: GradeLevel): TrailLogicQuestion[] {
  if (grade === "1-2") {
    const cellNumbers: Record<string, number> = {
      "0,1": 5,
      "0,2": 6,
      "1,0": 4,
      "1,1": 1,
      "1,2": 3,
      "2,0": 8,
      "2,1": 2,
      "2,2": 7,
    };
    return [
      {
        id: "jp-12-logic-1",
        keyword: "DAN",
        rows: 3,
        cols: 3,
        cellNumbers,
        runnerPos: [1, 1],
        questionParts: [
          {
            text: "Anak berada di kotak 1 (tengah). Pilih 1 langkah panah menuju kotak bernilai lebih dari 3 ",
          },
          { text: "DAN", badge: "DAN" },
          { text: " bernilai genap." },
        ],
        options: [
          {
            label: "a",
            dirs: ["U"],
            checks: [
              { label: "Menuju kotak 5 (> 3)", passed: true },
              { label: "Bernilai genap (5 ganjil)", passed: false },
            ],
          },
          {
            label: "b",
            dirs: ["L"],
            checks: [
              { label: "Menuju kotak 4 (> 3)", passed: true },
              { label: "Bernilai genap (4 genap)", passed: true },
            ],
          },
          {
            label: "c",
            dirs: ["D"],
            checks: [
              { label: "Menuju kotak 2 (tidak > 3)", passed: false },
              { label: "Bernilai genap (2 genap)", passed: true },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "DAN butuh KEDUANYA benar: menuju angka > 3 DAN genap!",
        pythonToast: "(kotak > 3) and (kotak % 2 == 0)  # ← menuju 4!",
      },
      {
        id: "jp-12-logic-2",
        keyword: "DAN",
        rows: 3,
        cols: 3,
        cellNumbers,
        runnerPos: [0, 1],
        questionParts: [
          {
            text: "Anak berada di kotak 5 (baris 1 tengah). Pilih 1 langkah panah menuju kotak bernilai genap ",
          },
          { text: "DAN", badge: "DAN" },
          { text: " berada di pojok kanan atas." },
        ],
        options: [
          {
            label: "a",
            dirs: ["R"],
            checks: [
              { label: "Menuju kotak 6 (genap)", passed: true },
              { label: "Berada di pojok kanan atas", passed: true },
            ],
          },
          {
            label: "b",
            dirs: ["D"],
            checks: [
              { label: "Menuju kotak 1 (ganjil)", passed: false },
              { label: "Pojok kanan atas", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["L"],
            checks: [
              { label: "Kembali ke kotak awal (🏃)", passed: false },
              { label: "Pojok kanan atas", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Dari kotak 5, melangkah ke kanan (→) menuju kotak 6 di pojok kanan atas!",
        pythonToast: "(kotak % 2 == 0) and (pojok_kanan_atas)  # → ke 6!",
      },
      {
        id: "jp-12-logic-3",
        keyword: "ATAU",
        rows: 3,
        cols: 3,
        cellNumbers,
        runnerPos: [2, 1],
        questionParts: [
          {
            text: "Anak berada di kotak 2 (baris 3 tengah). Pilih 1 langkah panah menuju kotak bernilai lebih dari 7 ",
          },
          { text: "ATAU", badge: "ATAU" },
          { text: " sama dengan 1." },
        ],
        options: [
          {
            label: "a",
            dirs: ["D"],
            checks: [
              { label: "Keluar dari grid", passed: false },
              { label: "Sama dengan 1", passed: false },
            ],
          },
          {
            label: "b",
            dirs: ["L"],
            checks: [
              { label: "Menuju kotak 8 (> 7 — cukup 1 syarat!)", passed: true },
              { label: "Sama dengan 1", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["R"],
            checks: [
              { label: "Menuju kotak 7 (tidak > 7)", passed: false },
              { label: "Sama dengan 1", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Melangkah ke kiri (←) menuju kotak 8 (> 7).",
        pythonToast: "(kotak > 7) or (kotak == 1)  # ← menuju 8!",
      },
      {
        id: "jp-12-logic-4",
        keyword: "JANJI",
        rows: 3,
        cols: 3,
        cellNumbers,
        runnerPos: [1, 0],
        ruleText:
          "JIKA angka yang sedang diinjak genap, MAKA melangkah ke KANAN (→). JIKA ganjil, MAKA melangkah ke ATAS (↑).",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", anak sedang menginjak kotak 4. Langkah berikutnya?" },
        ],
        options: [
          {
            label: "a",
            dirs: ["U"],
            checks: [
              { label: "4 bernilai genap → melangkah ke KANAN (→)", passed: true },
              { label: "Pilihan a = ↑ (cabang ganjil)", passed: false },
            ],
          },
          {
            label: "b",
            dirs: ["D"],
            checks: [
              { label: "4 bernilai genap → melangkah ke KANAN (→)", passed: true },
              { label: "Pilihan b = ↓", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["R"],
            checks: [
              { label: "4 bernilai genap → melangkah ke KANAN (→)", passed: true },
              { label: "Mendarat di kotak 1", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "4 adalah angka genap → melangkah ke KANAN (→) menuju kotak 1!",
        pythonToast: 'if 4 % 2 == 0: langkah = "→"  # ke kotak 1!',
      },
      {
        id: "jp-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        rows: 3,
        cols: 3,
        cellNumbers,
        runnerPos: [2, 1],
        ruleText:
          "JIKA anak berada di baris bawah DAN menginjak angka genap, MAKA melangkah ke KIRI (←). JIKA tidak, melangkah ke ATAS (↑).",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", anak sedang di kotak 2. Langkah berikutnya?" },
        ],
        options: [
          {
            label: "a",
            dirs: ["L"],
            checks: [
              { label: "Baris bawah & angka 2 genap → ke KIRI (←)", passed: true },
              { label: "Mendarat di kotak 8", passed: true },
            ],
          },
          {
            label: "b",
            dirs: ["U"],
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya ←", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["R"],
            checks: [
              { label: "Bukan arah yang tepat", passed: false },
              { label: "Seharusnya ←", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Kotak 2 ada di baris bawah DAN genap, jadi melangkah ke KIRI (←) menuju 8!",
        pythonToast: 'if baris_bawah and 2 % 2 == 0: langkah = "←"  # ke 8!',
      },
    ];
  }

  if (grade === "3-4") {
    const cellNumbers: Record<string, number> = {
      "0,1": 5,
      "0,2": 6,
      "0,3": 9,
      "1,0": 4,
      "1,1": 1,
      "1,2": 3,
      "1,3": 10,
      "2,0": 8,
      "2,1": 2,
      "2,2": 7,
      "2,3": 11,
    };
    return [
      {
        id: "jp-34-logic-1",
        keyword: "DAN",
        rows: 3,
        cols: 4,
        cellNumbers,
        runnerPos: [1, 1],
        questionParts: [
          { text: "Dari kotak 1, pilih 2 langkah menuju kotak bernilai > 9 " },
          { text: "DAN", badge: "DAN" },
          { text: " genap." },
        ],
        options: [
          {
            label: "a",
            dirs: ["U", "R"],
            checks: [
              { label: "Mendarat di kotak 6 (tidak > 9)", passed: false },
              { label: "Bernilai genap", passed: true },
            ],
          },
          {
            label: "b",
            dirs: ["R", "R"],
            checks: [
              { label: "Mendarat di kotak 10 (> 9)", passed: true },
              { label: "Bernilai genap (10)", passed: true },
            ],
          },
          {
            label: "c",
            dirs: ["D", "R"],
            checks: [
              { label: "Mendarat di kotak 7 (tidak > 9)", passed: false },
              { label: "Bernilai genap (7 ganjil)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Dari kotak 1, langkah → → mendarat di kotak 10 (> 9 DAN genap)!",
        pythonToast: "(kotak > 9) and (kotak % 2 == 0)  # → → ke 10!",
      },
      {
        id: "jp-34-logic-2",
        keyword: "DAN",
        rows: 3,
        cols: 4,
        cellNumbers,
        runnerPos: [1, 2],
        questionParts: [
          { text: "Dari kotak 3, pilih 2 langkah menuju kotak ganjil " },
          { text: "DAN", badge: "DAN" },
          { text: " berada di pojok kanan bawah." },
        ],
        options: [
          {
            label: "a",
            dirs: ["R", "D"],
            checks: [
              { label: "Mendarat di kotak 11 (ganjil)", passed: true },
              { label: "Pojok kanan bawah", passed: true },
            ],
          },
          {
            label: "b",
            dirs: ["D", "L"],
            checks: [
              { label: "Mendarat di kotak 2 (genap)", passed: false },
              { label: "Pojok kanan bawah", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["U", "R"],
            checks: [
              { label: "Mendarat di kotak 9 (ganjil)", passed: true },
              { label: "Pojok kanan atas (bukan bawah)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Dari kotak 3, langkah → ↓ mendarat di kotak 11 di pojok kanan bawah!",
        pythonToast: "(kotak % 2 == 1) and pojok_kanan_bawah  # → ↓ ke 11!",
      },
      {
        id: "jp-34-logic-3",
        keyword: "ATAU",
        rows: 3,
        cols: 4,
        cellNumbers,
        runnerPos: [2, 1],
        questionParts: [
          { text: "Dari kotak 2, pilih 2 langkah menuju kotak > 10 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " sama dengan 5." },
        ],
        options: [
          {
            label: "a",
            dirs: ["U", "L"],
            checks: [
              { label: "Mendarat di kotak 4 (tidak > 10)", passed: false },
              { label: "Sama dengan 5", passed: false },
            ],
          },
          {
            label: "b",
            dirs: ["R", "R"],
            checks: [
              { label: "Mendarat di kotak 11 (> 10 — cukup 1 syarat!)", passed: true },
              { label: "Sama dengan 5", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["U", "R"],
            checks: [
              { label: "Mendarat di kotak 3 (tidak > 10)", passed: false },
              { label: "Sama dengan 5", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Dari kotak 2, → → menuju kotak 11 (> 10).",
        pythonToast: "(kotak > 10) or (kotak == 5)  # → → ke 11!",
      },
      {
        id: "jp-34-logic-4",
        keyword: "JANJI",
        rows: 3,
        cols: 4,
        cellNumbers,
        runnerPos: [1, 0],
        ruleText:
          "JIKA angka yang sedang diinjak genap, MAKA melangkah → ↓. JIKA ganjil, MAKA melangkah ↑ ←.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", anak di kotak 4. Langkah 2 arah berikutnya?" },
        ],
        options: [
          {
            label: "a",
            dirs: ["U", "R"],
            checks: [
              { label: "4 genap → melangkah → ↓", passed: true },
              { label: "Pilihan a = ↑ →", passed: false },
            ],
          },
          {
            label: "b",
            dirs: ["D", "R"],
            checks: [
              { label: "4 genap → melangkah → ↓", passed: true },
              { label: "Pilihan b = ↓ →", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["R", "D"],
            checks: [
              { label: "4 genap → melangkah → ↓", passed: true },
              { label: "Mendarat di kotak 2", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "4 adalah angka genap → melangkah → ↓ menuju kotak 2!",
        pythonToast: 'if 4 % 2 == 0: langkah = ["→", "↓"]  # ke 2!',
      },
      {
        id: "jp-34-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        rows: 3,
        cols: 4,
        cellNumbers,
        runnerPos: [2, 1],
        ruleText:
          "JIKA anak di baris bawah DAN menginjak angka genap, MAKA melangkah ← ↑. JIKA tidak, melangkah ↑ →.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", anak di kotak 2. Langkah 2 arah berikutnya?" },
        ],
        options: [
          {
            label: "a",
            dirs: ["L", "U"],
            checks: [
              { label: "Baris bawah & 2 genap → ← ↑", passed: true },
              { label: "Mendarat di kotak 4", passed: true },
            ],
          },
          {
            label: "b",
            dirs: ["U", "R"],
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya ← ↑", passed: false },
            ],
          },
          {
            label: "c",
            dirs: ["R", "U"],
            checks: [
              { label: "Bukan arah yang tepat", passed: false },
              { label: "Seharusnya ← ↑", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Kotak 2 di baris bawah DAN genap, jadi melangkah ← ↑ menuju kotak 4!",
        pythonToast: 'if baris_bawah and 2 % 2 == 0: langkah = ["←", "↑"]  # ke 4!',
      },
    ];
  }

  // Kelas 5-6 (4x4 grid)
  const cellNumbers: Record<string, number> = {
    "0,1": 5,
    "0,2": 6,
    "0,3": 9,
    "1,0": 4,
    "1,1": 1,
    "1,2": 3,
    "1,3": 10,
    "2,0": 8,
    "2,1": 2,
    "2,2": 7,
    "2,3": 11,
    "3,0": 12,
    "3,1": 13,
    "3,2": 14,
    "3,3": 15,
  };
  return [
    {
      id: "jp-56-logic-1",
      keyword: "DAN",
      rows: 4,
      cols: 4,
      cellNumbers,
      runnerPos: [1, 2],
      questionParts: [
        { text: "Dari kotak 3, pilih 2 langkah menuju kotak > 12 " },
        { text: "DAN", badge: "DAN" },
        { text: " genap." },
      ],
      options: [
        {
          label: "a",
          dirs: ["D", "L"],
          checks: [
            { label: "Mendarat di kotak 2 (tidak > 12)", passed: false },
            { label: "Bernilai genap", passed: true },
          ],
        },
        {
          label: "b",
          dirs: ["D", "D"],
          checks: [
            { label: "Mendarat di kotak 14 (> 12)", passed: true },
            { label: "Bernilai genap (14)", passed: true },
          ],
        },
        {
          label: "c",
          dirs: ["D", "R"],
          checks: [
            { label: "Mendarat di kotak 11 (tidak > 12)", passed: false },
            { label: "Bernilai genap (11 ganjil)", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Dari kotak 3, langkah ↓ ↓ mendarat di kotak 14 (> 12 DAN genap)!",
      pythonToast: "(kotak > 12) and (kotak % 2 == 0)  # ↓ ↓ ke 14!",
    },
    {
      id: "jp-56-logic-2",
      keyword: "DAN",
      rows: 4,
      cols: 4,
      cellNumbers,
      runnerPos: [2, 2],
      questionParts: [
        { text: "Dari kotak 7, pilih 2 langkah menuju kotak ganjil " },
        { text: "DAN", badge: "DAN" },
        { text: " pojok kanan bawah." },
      ],
      options: [
        {
          label: "a",
          dirs: ["R", "D"],
          checks: [
            { label: "Mendarat di kotak 15 (ganjil)", passed: true },
            { label: "Pojok kanan bawah", passed: true },
          ],
        },
        {
          label: "b",
          dirs: ["D", "L"],
          checks: [
            { label: "Mendarat di kotak 13 (ganjil)", passed: true },
            { label: "Pojok kanan bawah (bukan pojok)", passed: false },
          ],
        },
        {
          label: "c",
          dirs: ["U", "R"],
          checks: [
            { label: "Mendarat di kotak 10 (genap)", passed: false },
            { label: "Pojok kanan bawah", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "Dari kotak 7, langkah → ↓ mendarat di kotak 15 di pojok kanan bawah!",
      pythonToast: "(kotak % 2 == 1) and pojok_kanan_bawah  # → ↓ ke 15!",
    },
    {
      id: "jp-56-logic-3",
      keyword: "ATAU",
      rows: 4,
      cols: 4,
      cellNumbers,
      runnerPos: [2, 1],
      questionParts: [
        { text: "Dari kotak 2, pilih 2 langkah menuju kotak >= 15 " },
        { text: "ATAU", badge: "ATAU" },
        { text: " sama dengan 4." },
      ],
      options: [
        {
          label: "a",
          dirs: ["U", "R"],
          checks: [
            { label: "Mendarat di kotak 3 (< 15)", passed: false },
            { label: "Sama dengan 4", passed: false },
          ],
        },
        {
          label: "b",
          dirs: ["L", "U"],
          checks: [
            { label: "Mendarat di kotak 4 (< 15)", passed: false },
            { label: "Sama dengan 4 (cukup 1 syarat!)", passed: true },
          ],
        },
        {
          label: "c",
          dirs: ["D", "R"],
          checks: [
            { label: "Mendarat di kotak 14 (< 15)", passed: false },
            { label: "Sama dengan 4", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "ATAU cukup salah satu benar! Dari kotak 2, ← ↑ menuju kotak 4.",
      pythonToast: "(kotak >= 15) or (kotak == 4)  # ← ↑ ke 4!",
    },
    {
      id: "jp-56-logic-4",
      keyword: "JANJI",
      rows: 4,
      cols: 4,
      cellNumbers,
      runnerPos: [1, 0],
      ruleText:
        "JIKA angka yang sedang diinjak genap, MAKA melangkah → ↓. JIKA ganjil, MAKA melangkah ↑ ←.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", anak di kotak 4. Langkah 2 arah berikutnya?" },
      ],
      options: [
        {
          label: "a",
          dirs: ["U", "R"],
          checks: [
            { label: "4 genap → melangkah → ↓", passed: true },
            { label: "Pilihan a = ↑ →", passed: false },
          ],
        },
        {
          label: "b",
          dirs: ["D", "R"],
          checks: [
            { label: "4 genap → melangkah → ↓", passed: true },
            { label: "Pilihan b = ↓ →", passed: false },
          ],
        },
        {
          label: "c",
          dirs: ["R", "D"],
          checks: [
            { label: "4 genap → melangkah → ↓", passed: true },
            { label: "Mendarat di kotak 2", passed: true },
          ],
        },
      ],
      correctLabel: "c",
      wrongHint: "4 adalah angka genap → melangkah → ↓ menuju kotak 2!",
      pythonToast: 'if 4 % 2 == 0: langkah = ["→", "↓"]  # ke 2!',
    },
    {
      id: "jp-56-logic-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      rows: 4,
      cols: 4,
      cellNumbers,
      runnerPos: [2, 1],
      ruleText:
        "JIKA anak di baris ke-3 DAN menginjak angka genap, MAKA melangkah ↓ ←. JIKA tidak, melangkah ↑ →.",
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", anak di kotak 2. Langkah 2 arah berikutnya?" },
      ],
      options: [
        {
          label: "a",
          dirs: ["D", "L"],
          checks: [
            { label: "Baris ke-3 & 2 genap → ↓ ←", passed: true },
            { label: "Mendarat di kotak 12", passed: true },
          ],
        },
        {
          label: "b",
          dirs: ["U", "R"],
          checks: [
            { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
            { label: "Seharusnya ↓ ←", passed: false },
          ],
        },
        {
          label: "c",
          dirs: ["R", "D"],
          checks: [
            { label: "Bukan arah yang tepat", passed: false },
            { label: "Seharusnya ↓ ←", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "Kotak 2 di baris ke-3 DAN genap, jadi melangkah ↓ ← menuju kotak 12!",
      pythonToast: 'if baris3 and 2 % 2 == 0: langkah = ["↓", "←"]  # ke 12!',
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, TrailLogicQuestion[]> = {
  "1-2": buildStage2TrailQuestions("1-2"),
  "3-4": buildStage2TrailQuestions("3-4"),
  "5-6": buildStage2TrailQuestions("5-6"),
};

function renderKeywordBadge(keyword: LogicKeyword) {
  if (keyword === "DAN") {
    return (
      <span className="mx-1 inline-flex items-center rounded-lg bg-blue-600 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
        DAN
      </span>
    );
  }
  if (keyword === "ATAU") {
    return (
      <span className="mx-1 inline-flex items-center rounded-lg bg-purple-600 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
        ATAU
      </span>
    );
  }
  return (
    <span className="mx-1 inline-flex items-center rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
      JIKA... MAKA...
    </span>
  );
}

interface JejakPanahMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const JejakPanahMission: React.FC<JejakPanahMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [revealedSteps, setRevealedSteps] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["jejak-panah"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage2Questions = STAGE2_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? stage2Questions[stepIdx - stage1Count]
    : null;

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
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setRevealedSteps(0);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  // Step-by-step animated red trail after solving
  useEffect(() => {
    if (!isSolvedStep) return;
    const totalSegs = currentQ
      ? currentQ.pathCoords.length - 1
      : currentLogicQ
        ? currentLogicQ.options.find(
            (o) => o.label === currentLogicQ.correctLabel,
          )?.dirs.length ?? 0
        : 0;
    if (totalSegs <= 0) return;
    setRevealedSteps(0);
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setRevealedSteps(step);
      if (step >= totalSegs) {
        window.clearInterval(timer);
      }
    }, 180);
    return () => window.clearInterval(timer);
  }, [isSolvedStep, currentQ, currentLogicQ]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ && !currentLogicQ) return null;

  const handleSelectOption = (opt: TrailOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.dir === currentQ.answer) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        `Arah ${DIR_SYMBOL[opt.dir]} (${DIR_NAME[opt.dir]}) tidak berakhir di angka ${currentQ.targetNumber}. Telusuri langkah demi langkah dari 🏃!`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: TrailLogicOption) => {
    if (!currentLogicQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentLogicQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentLogicQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(currentLogicQ.wrongHint);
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
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setRevealedSteps(0);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("jejak-panah", score);
      try {
        window.localStorage.setItem(
          `nalarkode:jejak-panah:stage2:${gradeLevel}`,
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
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setRevealedSteps(0);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  const obstacleSet = currentQ
    ? new Set(currentQ.obstacles.map(([r, c]) => keyOf(r, c)))
    : new Set<string>();
  const endCoord = currentQ
    ? currentQ.pathCoords[currentQ.pathCoords.length - 1]
    : ([0, 0] as [number, number]);

  const jumpToStage = (targetStep: number) => {
    setCompletedAll(false);
    setStepIdx(targetStep);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setRevealedSteps(0);
    setFeedbackMsg(null);
    setToastMsg(null);
  };

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Stage Stepper (Bebas Pilih / Unlocked) */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <button
          type="button"
          onClick={() => jumpToStage(0)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            !isStage2 && !completedAll
              ? "border-sky-400 bg-sky-100 text-sky-900 shadow-xs ring-2 ring-sky-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Jejak Panah
        </button>
        <span className="text-slate-400">→</span>
        <button
          type="button"
          onClick={() => jumpToStage(stage1Count)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            completedAll
              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
              : isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
          }`}
        >
          {completedAll && <Check className="h-3.5 w-3.5" />}
          Tahap 2: Aturan DAN, ATAU &amp; Janji
        </button>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-blue-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-sky-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-10 gap-1">
          {Array.from({ length: totalSteps }, (_, qIdx) => {
            const done =
              completedAll ||
              qIdx < stepIdx ||
              (qIdx === stepIdx && isSolvedStep);
            const current = !completedAll && qIdx === stepIdx;
            const isLogicDot = qIdx >= stage1Count;
            return (
              <span
                key={`jp-dot-${qIdx + 1}`}
                title={
                  isLogicDot
                    ? `Tahap 2 • Soal ${qIdx - stage1Count + 1}`
                    : `Tahap 1 • Soal ${qIdx + 1}`
                }
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? isLogicDot
                        ? "bg-purple-600 text-white ring-2 ring-purple-300"
                        : "bg-sky-600 text-white ring-2 ring-sky-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-sky-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-sky-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-sky-200 bg-sky-100 text-3xl shadow-inner">
            🏃
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Jejak Panah Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago melacak rute &amp; mencari langkah yang hilang dengan{" "}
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
      ) : isStage2 && currentLogicQ ? (
        <div key={currentLogicQ.id} className="animate-slide-fade-in space-y-4">
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {stage2Questions.length}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {renderKeywordBadge(currentLogicQ.keyword)}
                {currentLogicQ.extraKeyword &&
                  renderKeywordBadge(currentLogicQ.extraKeyword)}
              </div>
            </div>

            {/* Grid with Runner + Post-solve Red Trail */}
            <div className="mb-3 flex justify-center">
              <div className="relative overflow-hidden rounded-2xl border-2 border-blue-800 bg-white shadow-sm">
                <div
                  className="grid divide-x-2 divide-y-2 divide-blue-800"
                  style={{
                    gridTemplateColumns: `repeat(${currentLogicQ.cols}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from(
                    { length: currentLogicQ.rows * currentLogicQ.cols },
                    (_, i) => {
                      const r = Math.floor(i / currentLogicQ.cols);
                      const c = i % currentLogicQ.cols;
                      const k = keyOf(r, c);
                      const isRunner =
                        r === currentLogicQ.runnerPos[0] &&
                        c === currentLogicQ.runnerPos[1];
                      const isStartZero = r === 0 && c === 0;
                      const num = currentLogicQ.cellNumbers[k];
                      const cellSize =
                        currentLogicQ.cols === 4
                          ? "h-12 w-12 sm:h-14 sm:w-14"
                          : "h-14 w-14 sm:h-16 sm:w-16";

                      return (
                        <div
                          key={`lg-${k}`}
                          className={`flex items-center justify-center font-black ${cellSize} ${
                            isRunner
                              ? "bg-amber-100 text-amber-950 ring-2 ring-inset ring-amber-400"
                              : isStartZero
                                ? "bg-sky-50 text-sky-900"
                                : "bg-white text-slate-900"
                          }`}
                        >
                          {isRunner ? (
                            <span className="text-sm sm:text-base">
                              🏃{num ?? ""}
                            </span>
                          ) : isStartZero ? (
                            "🏃"
                          ) : (
                            <span className="text-lg sm:text-xl">{num}</span>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>

                {isSolvedStep &&
                  revealedSteps > 0 &&
                  (() => {
                    const solvedOpt = currentLogicQ.options.find(
                      (o) => o.label === currentLogicQ.correctLabel,
                    );
                    if (!solvedOpt) return null;
                    const coords: Array<[number, number]> = [
                      currentLogicQ.runnerPos,
                    ];
                    let [cr, cc] = currentLogicQ.runnerPos;
                    for (const d of solvedOpt.dirs) {
                      const [dr, dc] = DIR_DELTA[d];
                      cr += dr;
                      cc += dc;
                      coords.push([cr, cc]);
                    }
                    return (
                      <svg
                        viewBox={`0 0 ${currentLogicQ.cols * 100} ${currentLogicQ.rows * 100}`}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden="true"
                      >
                        <defs>
                          <marker
                            id="jp-red-arrow-t2"
                            markerWidth="6"
                            markerHeight="6"
                            refX="4"
                            refY="3"
                            orient="auto"
                          >
                            <path d="M0,0 L6,3 L0,6 Z" fill="#EF4444" />
                          </marker>
                        </defs>
                        {coords.slice(0, revealedSteps).map(([r1, c1], sIdx) => {
                          const [r2, c2] = coords[sIdx + 1];
                          return (
                            <line
                              key={`lseg-${sIdx}`}
                              x1={c1 * 100 + 50}
                              y1={r1 * 100 + 50}
                              x2={c2 * 100 + 50}
                              y2={r2 * 100 + 50}
                              stroke="#EF4444"
                              strokeWidth="6"
                              strokeLinecap="round"
                              markerEnd="url(#jp-red-arrow-t2)"
                              opacity="0.85"
                            />
                          );
                        })}
                      </svg>
                    );
                  })()}
              </div>
            </div>

            {currentLogicQ.ruleText && (
              <div className="mb-3 rounded-2xl border-2 border-amber-200 bg-amber-50/90 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs">
                <span className="mr-1.5 inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                  ATURAN JANJI
                </span>
                {currentLogicQ.ruleText}
              </div>
            )}

            <p className="text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
              {currentLogicQ.questionParts.map((part, pIdx) =>
                part.badge ? (
                  <React.Fragment key={pIdx}>
                    {renderKeywordBadge(part.badge)}
                  </React.Fragment>
                ) : (
                  <span key={pIdx}>{part.text}</span>
                ),
              )}
            </p>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Direction Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentLogicQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentLogicQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-purple-300 hover:bg-purple-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-purple-400 border-b-4 bg-purple-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectLogicOption(opt)}
                  className={`group flex min-h-[82px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-purple-100 text-purple-800 group-hover:bg-purple-200"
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

                  <div className="text-2xl font-black tracking-wide text-slate-900 sm:text-3xl">
                    {opt.dirs.map((d) => DIR_SYMBOL[d]).join(" ")}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Per-condition ✓ / ✗ breakdown */}
          {selectedLabel &&
            (() => {
              const chosenOpt = currentLogicQ.options.find(
                (o) => o.label === selectedLabel,
              );
              if (!chosenOpt) return null;
              return (
                <div
                  className={`animate-pop-in rounded-2xl border-2 p-3 text-xs font-bold shadow-xs sm:text-sm ${
                    isSolvedStep
                      ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
                      : "border-amber-200 bg-amber-50/90 text-amber-950"
                  }`}
                >
                  <p className="mb-1.5 font-black">
                    Pemeriksaan langkah{" "}
                    {chosenOpt.dirs.map((d) => DIR_SYMBOL[d]).join(" ")}:
                  </p>
                  <ul className="space-y-1">
                    {chosenOpt.checks.map((chk, cIdx) => (
                      <li key={cIdx} className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white ${
                            chk.passed ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        >
                          {chk.passed ? "✓" : "✗"}
                        </span>
                        <span>{chk.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}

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
      ) : currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Grid + Arrow Sequence Card */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Jejak Panah ({currentQ.rows}×{currentQ.cols})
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

            {/* Grid with optional post-solve red arrow trail overlay */}
            <div className="flex justify-center">
              <div className="relative overflow-hidden rounded-2xl border-2 border-blue-800 bg-white shadow-sm">
                <div
                  className="grid divide-x-2 divide-y-2 divide-blue-800"
                  style={{
                    gridTemplateColumns: `repeat(${currentQ.cols}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from(
                    { length: currentQ.rows * currentQ.cols },
                    (_, i) => {
                      const r = Math.floor(i / currentQ.cols);
                      const c = i % currentQ.cols;
                      const k = keyOf(r, c);
                      const isStart =
                        r === currentQ.start[0] && c === currentQ.start[1];
                      const isObs = obstacleSet.has(k);
                      const isGoal =
                        isSolvedStep &&
                        r === endCoord[0] &&
                        c === endCoord[1];
                      const num = currentQ.cellNumbers[k];
                      const cellSize =
                        currentQ.cols === 4
                          ? "h-14 w-14 sm:h-16 sm:w-16"
                          : "h-16 w-16 sm:h-20 sm:w-20";

                      return (
                        <div
                          key={k}
                          className={`flex items-center justify-center font-black transition-colors ${cellSize} ${
                            isStart
                              ? "bg-sky-50 text-2xl sm:text-3xl"
                              : isObs
                                ? "bg-slate-200 text-xl"
                                : isGoal
                                  ? "bg-emerald-100 text-emerald-900 text-xl sm:text-2xl"
                                  : "bg-white text-slate-900 text-xl sm:text-2xl"
                          }`}
                        >
                          {isStart ? "🏃" : isObs ? "🪨" : num}
                        </div>
                      );
                    },
                  )}
                </div>

                {/* Red Arrow Trail Overlay (ONLY shown after answering correctly) */}
                {isSolvedStep && revealedSteps > 0 && (
                  <svg
                    viewBox={`0 0 ${currentQ.cols * 100} ${currentQ.rows * 100}`}
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    <defs>
                      <marker
                        id="jp-red-arrow"
                        markerWidth="6"
                        markerHeight="6"
                        refX="4"
                        refY="3"
                        orient="auto"
                      >
                        <path d="M0,0 L6,3 L0,6 Z" fill="#EF4444" />
                      </marker>
                    </defs>
                    {currentQ.pathCoords
                      .slice(0, revealedSteps)
                      .map(([r1, c1], sIdx) => {
                        const [r2, c2] = currentQ.pathCoords[sIdx + 1];
                        const x1 = c1 * 100 + 50;
                        const y1 = r1 * 100 + 50;
                        const x2 = c2 * 100 + 50;
                        const y2 = r2 * 100 + 50;
                        return (
                          <line
                            key={`seg-${sIdx}`}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="#EF4444"
                            strokeWidth="6"
                            strokeLinecap="round"
                            markerEnd="url(#jp-red-arrow)"
                            opacity="0.82"
                          />
                        );
                      })}
                  </svg>
                )}
              </div>
            </div>

            {/* Arrow Instruction Circles + Target Number */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-3">
              {currentQ.tokens.map((tok, tIdx) => {
                const isMissing = tIdx === currentQ.missingIdx;
                if (isMissing) {
                  return (
                    <span
                      key={`tok-${tIdx}`}
                      className={`inline-flex h-10 min-w-[40px] items-center justify-center rounded-full border-2 px-2 text-lg font-black transition-all ${
                        isSolvedStep
                          ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                          : "animate-pulse border-rose-500 bg-rose-100 text-rose-700"
                      }`}
                    >
                      {isSolvedStep ? DIR_SYMBOL[currentQ.answer] : "?"}
                    </span>
                  );
                }
                return (
                  <span
                    key={`tok-${tIdx}`}
                    className="inline-flex h-10 min-w-[40px] items-center justify-center rounded-full border-2 border-sky-300 bg-white px-2 text-base font-black text-sky-900 shadow-xs"
                  >
                    {DIR_SYMBOL[tok.dir]}
                    {(tok.repeat ?? 1) > 1 && (
                      <span className="ml-0.5 text-[11px] text-amber-700">
                        ×{tok.repeat}
                      </span>
                    )}
                  </span>
                );
              })}

              <span className="mx-1 text-lg font-black text-slate-500">→</span>

              <span className="inline-flex h-10 min-w-[44px] items-center justify-center rounded-full border-2 border-amber-400 bg-amber-100 px-2.5 text-lg font-black text-amber-950 shadow-xs">
                {currentQ.targetNumber}
              </span>
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <div className="flex items-center gap-1.5">
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{currentQ.explanationText}</span>
              </div>
              <code className="font-mono text-[11px] text-emerald-700 break-all">
                {toastMsg}
              </code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Direction Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-sky-300 hover:bg-sky-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-sky-400 border-b-4 bg-sky-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[82px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-sky-100 text-sky-800 group-hover:bg-sky-200"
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

                  <div className="text-3xl font-black text-slate-900">
                    {DIR_SYMBOL[opt.dir]}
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
                  ? stepIdx + 1 === stage1Count
                    ? "Lanjut ke Tahap 2: Logika ➡️"
                    : "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
