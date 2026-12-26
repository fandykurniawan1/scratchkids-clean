import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ArrowCell {
  angle: number; // 0=up, 45, 90=right, 135, 180=down, 225, 270=left, 315
  color: string;
}

interface ArrowOption {
  label: "a" | "b" | "c";
  cell: ArrowCell;
}

interface ArrowMatrixQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  grid: ArrowCell[]; // length 9 (3x3)
  missingIdx: number;
  answer: ArrowCell;
  options: ArrowOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface ArrowLogicCheck {
  label: string;
  passed: boolean;
}

interface ArrowLogicOption {
  label: "a" | "b" | "c";
  cell: ArrowCell;
  checks: ArrowLogicCheck[];
}

interface ArrowLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  caseCell?: ArrowCell;
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: ArrowLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function cellSig(c: ArrowCell): string {
  return `${normAngle(c.angle)}|${c.color}`;
}

function cellsEqual(a: ArrowCell, b: ArrowCell): boolean {
  return cellSig(a) === cellSig(b);
}

export const ArrowIcon: React.FC<{
  angle: number;
  color?: string;
  sizeClass?: string;
}> = ({ angle, color = "#38BDF8", sizeClass = "h-10 w-10 sm:h-12 sm:w-12" }) => {
  return (
    <svg
      viewBox="0 0 100 100"
      className={sizeClass}
      style={{ transform: `rotate(${angle}deg)` }}
      aria-label={`Panah ${angle} derajat`}
    >
      <path
        d="M50 10 L84 46 H64 V88 H36 V46 H16 Z"
        fill={color}
        stroke="#0369A1"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): ArrowMatrixQuestion {
  const angles = [0, 45, 90, 90, 135, 180, 180, 225, 270];
  const grid: ArrowCell[] = angles.map((angle) => ({
    angle,
    color: "#38BDF8",
  }));
  const answer = grid[5]; // 180°
  return {
    id: "mp-12-1",
    tier: "Mudah",
    grid,
    missingIdx: 5,
    answer,
    options: [
      { label: "a", cell: { angle: 270, color: "#38BDF8" } },
      { label: "b", cell: answer },
      { label: "c", cell: { angle: 90, color: "#38BDF8" } },
    ],
    correctLabel: "b",
    explanationText:
      "Setiap kolom berputar +45° ke kanan: baris 2 = 90° → 135° → 180° (↓)!",
    pythonToast: "(135 + 45) % 360 == 180°  # Panah menghadap bawah!",
  };
}

function generateArrowMatrixQuestions(
  grade: GradeLevel,
): ArrowMatrixQuestion[] {
  const list: ArrowMatrixQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 75044 : grade === "3-4" ? 85044 : 95044;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 9000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let grid: ArrowCell[] = [];
    let missingIdx = 5;
    let explanationText = "";
    let pythonToast = "";

    const baseStart = [0, 45, 90, 135, 180, 225, 270, 315][randInt(0, 7)];

    if (grade === "1-2") {
      if (tier === "Mudah") {
        const stepCol = rng() < 0.55 ? 45 : 90;
        const stepRow = rng() < 0.5 ? 90 : stepCol;
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * stepRow + c * stepCol),
            color: "#38BDF8",
          };
        });
        missingIdx = [2, 5, 8][randInt(0, 2)];
        const ans = grid[missingIdx];
        explanationText = `Setiap langkah ke kanan bertambah +${stepCol}°. Sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°  # putar kanan +${stepCol}°`;
      } else if (tier === "Sedang") {
        const stepCol = rng() < 0.55 ? -45 : -90;
        const stepRow = rng() < 0.5 ? -90 : stepCol;
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * stepRow + c * stepCol),
            color: "#38BDF8",
          };
        });
        missingIdx = [2, 5, 8][randInt(0, 2)];
        const ans = grid[missingIdx];
        explanationText = `Setiap langkah ke kanan berputar ke kiri (${stepCol}°). Sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°  # putar kiri ${stepCol}°`;
      } else {
        const stepCol = [45, -45, 90, -90][randInt(0, 3)];
        const stepRow = [45, 90, -45][randInt(0, 2)];
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * stepRow + c * stepCol),
            color: "#38BDF8",
          };
        });
        missingIdx = [0, 1, 3, 4, 6, 7][randInt(0, 5)];
        const ans = grid[missingIdx];
        explanationText = `Pola kolom ${stepCol > 0 ? `+${stepCol}°` : `${stepCol}°`}: sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°`;
      }
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        const stepCol = [45, -45, 90, -90][randInt(0, 3)];
        const stepRow = [45, -45, 90][randInt(0, 2)];
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * stepRow + c * stepCol),
            color: "#38BDF8",
          };
        });
        missingIdx = randInt(1, 8);
        const ans = grid[missingIdx];
        explanationText = `Pola ke kanan ${stepCol > 0 ? `+${stepCol}°` : `${stepCol}°`}: sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°`;
      } else if (tier === "Sedang") {
        // Vertical per column or zigzag
        const step = [45, -45, 90][randInt(0, 2)];
        const isZigzag = rng() < 0.45;
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          const seqIdx = isZigzag
            ? r % 2 === 0
              ? r * 3 + c
              : r * 3 + (2 - c)
            : c * 3 + r; // vertical column-major
          return {
            angle: normAngle(baseStart + seqIdx * step),
            color: "#38BDF8",
          };
        });
        missingIdx = randInt(2, 8);
        const ans = grid[missingIdx];
        explanationText = `${
          isZigzag ? "Pola zigzag" : "Pola vertikal per kolom"
        } (${step > 0 ? `+${step}°` : `${step}°`}): sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°`;
      } else {
        // Two-axis: col +45 and row +90 (or vice versa)
        const colStep = rng() < 0.5 ? 45 : 90;
        const rowStep = colStep === 45 ? 90 : 45;
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * rowStep + c * colStep),
            color: "#38BDF8",
          };
        });
        missingIdx = randInt(3, 8);
        const ans = grid[missingIdx];
        explanationText = `Kombinasi dua sumbu: kolom +${colStep}°, baris +${rowStep}° → sudut ? = ${ans.angle}°.`;
        pythonToast = `(awal + r*${rowStep} + c*${colStep}) % 360 == ${ans.angle}°`;
      }
    } else {
      // Kelas 5-6
      if (tier === "Mudah") {
        const stepCol = rng() < 0.5 ? 135 : -135;
        const stepRow = rng() < 0.5 ? 90 : -90;
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * stepRow + c * stepCol),
            color: "#38BDF8",
          };
        });
        missingIdx = randInt(2, 8);
        const ans = grid[missingIdx];
        explanationText = `Pola langkah ${stepCol > 0 ? `+${stepCol}°` : `${stepCol}°`}: sudut pada ? = ${ans.angle}°.`;
        pythonToast = `sudut == ${ans.angle}°  # langkah ${stepCol}°`;
      } else if (tier === "Sedang") {
        // Two attributes: angle + alternating color
        const stepCol = [45, 90, 135][randInt(0, 2)];
        const colors = ["#38BDF8", "#F59E0B"];
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          return {
            angle: normAngle(baseStart + r * 90 + c * stepCol),
            color: colors[(r + c) % 2],
          };
        });
        missingIdx = randInt(2, 8);
        const ans = grid[missingIdx];
        explanationText = `2 atribut: sudut = ${ans.angle}° dan warna bergantian (${
          ans.color === "#38BDF8" ? "Biru" : "Oranye"
        }).`;
        pythonToast = `sudut == ${ans.angle}°, warna == "${ans.color === "#38BDF8" ? "biru" : "oranye"}"`;
      } else {
        // Susah: alternating rules per row (odd row +45, even row -90)
        grid = Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3);
          const c = i % 3;
          const rowStep = r % 2 === 0 ? 45 : -90;
          const rowStart = normAngle(baseStart + r * 90);
          return {
            angle: normAngle(rowStart + c * rowStep),
            color: "#38BDF8",
          };
        });
        missingIdx = randInt(1, 8);
        const ans = grid[missingIdx];
        const rMissing = Math.floor(missingIdx / 3);
        explanationText = `Pola baris ${rMissing + 1} (${
          rMissing % 2 === 0 ? "+45°" : "-90°"
        } per kolom): sudut pada ? = ${ans.angle}°.`;
        pythonToast = `baris_${rMissing + 1} -> sudut == ${ans.angle}°`;
      }
    }

    const answer = grid[missingIdx];
    const sig = `${grade}|${grid.map(cellSig).join(",")}|${missingIdx}`;
    if (seen.has(sig)) continue;

    const d1: ArrowCell = {
      angle: normAngle(answer.angle + (rng() < 0.5 ? 45 : -45)),
      color: answer.color,
    };
    const d2: ArrowCell =
      grade === "5-6" && tier === "Sedang"
        ? {
            angle: answer.angle,
            color: answer.color === "#38BDF8" ? "#F59E0B" : "#38BDF8",
          }
        : {
            angle: normAngle(answer.angle + 90),
            color: answer.color,
          };

    if (cellsEqual(d1, answer) || cellsEqual(d2, answer) || cellsEqual(d1, d2)) {
      continue;
    }

    const rawChoices = shuffleDeterministic(
      [
        { cell: answer, isCorrect: true },
        { cell: d1, isCorrect: false },
        { cell: d2, isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: ArrowOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], cell: ch.cell };
    });

    seen.add(sig);
    list.push({
      id: `mp-${grade}-${list.length + 1}`,
      tier,
      grid,
      missingIdx,
      answer,
      options,
      correctLabel,
      explanationText,
      pythonToast,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, ArrowMatrixQuestion[]> = {
  "1-2": generateArrowMatrixQuestions("1-2"),
  "3-4": generateArrowMatrixQuestions("3-4"),
  "5-6": generateArrowMatrixQuestions("5-6"),
};

function buildStage2ArrowQuestions(grade: GradeLevel): ArrowLogicQuestion[] {
  if (grade === "1-2") {
    return [
      {
        id: "mp-12-logic-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih panah yang arahnya miring (diagonal) " },
          { text: "DAN", badge: "DAN" },
          { text: " mengarah ke sebelah kanan (↗ atau ↘)." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 90, color: "#38BDF8" },
            checks: [
              { label: "Arah miring/diagonal (90° itu lurus)", passed: false },
              { label: "Mengarah ke kanan", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 135, color: "#38BDF8" },
            checks: [
              { label: "Arah miring/diagonal (135°)", passed: true },
              { label: "Mengarah ke kanan (↘)", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 225, color: "#38BDF8" },
            checks: [
              { label: "Arah miring/diagonal (225°)", passed: true },
              { label: "Mengarah ke kanan (ini ke kiri ↙)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "DAN butuh KEDUANYA benar: miring (diagonal) DAN mengarah ke kanan!",
        pythonToast: "(sudut in [45, 135])  # 135° miring ke kanan!",
      },
      {
        id: "mp-12-logic-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih panah yang BUKAN arah lurus (0°/90°/180°/270°) " },
          { text: "DAN", badge: "DAN" },
          { text: " mengarah ke atas." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 0, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (0° itu lurus)", passed: false },
              { label: "Mengarah ke atas", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 315, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (315° diagonal)", passed: true },
              { label: "Mengarah ke atas (↖)", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 135, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (135°)", passed: true },
              { label: "Mengarah ke atas (ini ke bawah ↘)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Cari panah miring (bukan lurus) DAN mengarah ke atas (↖)!",
        pythonToast: "(sudut % 90 != 0) and (sudut in [45, 315])  # 315°!",
      },
      {
        id: "mp-12-logic-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih panah yang mengarah tepat ke bawah (↓) " },
          { text: "ATAU", badge: "ATAU" },
          { text: " mengarah tepat ke kiri (←)." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 45, color: "#38BDF8" },
            checks: [
              { label: "Tepat ke bawah (180°)", passed: false },
              { label: "Tepat ke kiri (270°)", passed: false },
            ],
          },
          {
            label: "b",
            cell: { angle: 90, color: "#38BDF8" },
            checks: [
              { label: "Tepat ke bawah (180°)", passed: false },
              { label: "Tepat ke kiri (270°)", passed: false },
            ],
          },
          {
            label: "c",
            cell: { angle: 270, color: "#38BDF8" },
            checks: [
              { label: "Tepat ke bawah (180°)", passed: false },
              { label: "Tepat ke kiri (270° — cukup 1 syarat!)", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "ATAU cukup salah satu benar! Panah c mengarah tepat ke kiri (270°).",
        pythonToast: "(sudut == 180) or (sudut == 270)  # True (270°)!",
      },
      {
        id: "mp-12-logic-4",
        keyword: "JANJI",
        caseCell: { angle: 135, color: "#38BDF8" },
        ruleText:
          "JIKA panah sebelumnya miring (diagonal), MAKA putar ke KANAN sebesar +45°. JIKA lurus, MAKA putar ke KANAN sebesar +90°.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", hasil putaran panah di atas adalah?" },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 180, color: "#38BDF8" },
            checks: [
              { label: "135° miring → putar kanan +45° = 180° (↓)", passed: true },
              { label: "Pilihan a = 180°", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 225, color: "#38BDF8" },
            checks: [
              { label: "135° miring → putar kanan +45° = 180°", passed: true },
              { label: "Pilihan b = 225° (salah cabang +90°)", passed: false },
            ],
          },
          {
            label: "c",
            cell: { angle: 90, color: "#38BDF8" },
            checks: [
              { label: "135° miring → putar kanan +45° = 180°", passed: true },
              { label: "Pilihan c = 90° (salah arah)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "135° adalah arah miring → putar kanan +45° menjadi 180° (↓)!",
        pythonToast: "if 135 % 90 != 0: next = (135 + 45) % 360  # 180°!",
      },
      {
        id: "mp-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        caseCell: { angle: 180, color: "#38BDF8" },
        ruleText:
          "JIKA panah sebelumnya mengarah ke bawah DAN lurus (↓), MAKA pilih ← (270°). JIKA tidak, pilih ↗ (45°).",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", panah mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 225, color: "#38BDF8" },
            checks: [
              { label: "180° ke bawah & lurus → pilih 270° (←)", passed: true },
              { label: "Pilihan a = 225° (↙)", passed: false },
            ],
          },
          {
            label: "b",
            cell: { angle: 270, color: "#38BDF8" },
            checks: [
              { label: "180° ke bawah & lurus → pilih 270° (←)", passed: true },
              { label: "Pilihan b = 270° (←)", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 45, color: "#38BDF8" },
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya 270° (←)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Panah sebelumnya ↓ (180°) mengarah ke bawah DAN lurus, jadi pilih ← (270°)!",
        pythonToast: "if sudut == 180: pilih = 270  # ← True!",
      },
    ];
  }

  if (grade === "3-4") {
    return [
      {
        id: "mp-34-logic-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih panah yang arahnya miring (diagonal) " },
          { text: "DAN", badge: "DAN" },
          { text: " berwarna Oranye." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 90, color: "#F59E0B" },
            checks: [
              { label: "Arah miring/diagonal (90° lurus)", passed: false },
              { label: "Berwarna Oranye", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 45, color: "#F59E0B" },
            checks: [
              { label: "Arah miring/diagonal (45°)", passed: true },
              { label: "Berwarna Oranye", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 45, color: "#38BDF8" },
            checks: [
              { label: "Arah miring/diagonal (45°)", passed: true },
              { label: "Berwarna Oranye (ini Biru)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "DAN butuh KEDUANYA benar: miring (45°) DAN berwarna Oranye!",
        pythonToast: '(sudut % 90 != 0) and (warna == "oranye")  # 45° Oranye!',
      },
      {
        id: "mp-34-logic-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih panah yang BUKAN arah lurus " },
          { text: "DAN", badge: "DAN" },
          { text: " mengarah ke bawah." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 180, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (180° lurus)", passed: false },
              { label: "Mengarah ke bawah", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 225, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (225° diagonal)", passed: true },
              { label: "Mengarah ke bawah (↙)", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 315, color: "#38BDF8" },
            checks: [
              { label: "Bukan arah lurus (315°)", passed: true },
              { label: "Mengarah ke bawah (ini ke atas ↖)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Cari panah miring (225°) DAN mengarah ke bawah!",
        pythonToast: "(sudut % 90 != 0) and (sudut in [135, 225])  # 225°!",
      },
      {
        id: "mp-34-logic-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih panah yang berwarna Oranye " },
          { text: "ATAU", badge: "ATAU" },
          { text: " mengarah tepat ke kiri (←)." },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 45, color: "#38BDF8" },
            checks: [
              { label: "Berwarna Oranye", passed: false },
              { label: "Tepat ke kiri (270°)", passed: false },
            ],
          },
          {
            label: "b",
            cell: { angle: 90, color: "#38BDF8" },
            checks: [
              { label: "Berwarna Oranye", passed: false },
              { label: "Tepat ke kiri (270°)", passed: false },
            ],
          },
          {
            label: "c",
            cell: { angle: 270, color: "#38BDF8" },
            checks: [
              { label: "Berwarna Oranye", passed: false },
              { label: "Tepat ke kiri (270° — cukup 1 syarat!)", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "ATAU cukup salah satu benar! Panah c mengarah tepat ke kiri (270°).",
        pythonToast: '(warna == "oranye") or (sudut == 270)  # True!',
      },
      {
        id: "mp-34-logic-4",
        keyword: "JANJI",
        caseCell: { angle: 45, color: "#38BDF8" },
        ruleText:
          "JIKA panah sebelumnya miring, MAKA putar ke KANAN +90°. JIKA lurus, MAKA putar ke KANAN +45°.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", hasil putaran dari 45° adalah?" },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 135, color: "#38BDF8" },
            checks: [
              { label: "45° miring → putar kanan +90° = 135° (↘)", passed: true },
              { label: "Pilihan a = 135°", passed: true },
            ],
          },
          {
            label: "b",
            cell: { angle: 90, color: "#38BDF8" },
            checks: [
              { label: "45° miring → putar kanan +90° = 135°", passed: true },
              { label: "Pilihan b = 90° (salah cabang +45°)", passed: false },
            ],
          },
          {
            label: "c",
            cell: { angle: 180, color: "#38BDF8" },
            checks: [
              { label: "45° miring → putar kanan +90° = 135°", passed: true },
              { label: "Pilihan c = 180°", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "45° adalah miring → putar kanan +90° menjadi 135° (↘)!",
        pythonToast: "if 45 % 90 != 0: next = (45 + 90) % 360  # 135°!",
      },
      {
        id: "mp-34-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        caseCell: { angle: 90, color: "#F59E0B" },
        ruleText:
          "JIKA panah sebelumnya berwarna Oranye DAN lurus (→ 90°), MAKA pilih ↙ (225°). JIKA tidak, pilih ↑ (0°).",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", panah mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            cell: { angle: 180, color: "#F59E0B" },
            checks: [
              { label: "Oranye & lurus → target 225° (↙)", passed: true },
              { label: "Pilihan a = 180°", passed: false },
            ],
          },
          {
            label: "b",
            cell: { angle: 225, color: "#F59E0B" },
            checks: [
              { label: "Oranye & lurus → target 225° (↙)", passed: true },
              { label: "Pilihan b = 225° (↙)", passed: true },
            ],
          },
          {
            label: "c",
            cell: { angle: 0, color: "#F59E0B" },
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya 225°", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Panah sebelumnya Oranye DAN lurus (90°), jadi pilih ↙ (225°)!",
        pythonToast: 'if warna == "oranye" and sudut == 90: pilih = 225  # True!',
      },
    ];
  }

  // Kelas 5-6
  return [
    {
      id: "mp-56-logic-1",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih panah miring ke kiri atas (↖) " },
        { text: "DAN", badge: "DAN" },
        { text: " berwarna Biru." },
      ],
      options: [
        {
          label: "a",
          cell: { angle: 270, color: "#38BDF8" },
          checks: [
            { label: "Miring ke kiri atas 315° (ini 270° lurus)", passed: false },
            { label: "Berwarna Biru", passed: true },
          ],
        },
        {
          label: "b",
          cell: { angle: 315, color: "#38BDF8" },
          checks: [
            { label: "Miring ke kiri atas (315° ↖)", passed: true },
            { label: "Berwarna Biru", passed: true },
          ],
        },
        {
          label: "c",
          cell: { angle: 315, color: "#F59E0B" },
          checks: [
            { label: "Miring ke kiri atas (315°)", passed: true },
            { label: "Berwarna Biru (ini Oranye)", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "DAN butuh KEDUANYA benar: 315° (↖) DAN berwarna Biru!",
      pythonToast: '(sudut == 315) and (warna == "biru")  # True!',
    },
    {
      id: "mp-56-logic-2",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih panah yang BUKAN lurus " },
        { text: "DAN", badge: "DAN" },
        { text: " berwarna Oranye mengarah ke kanan." },
      ],
      options: [
        {
          label: "a",
          cell: { angle: 90, color: "#F59E0B" },
          checks: [
            { label: "Bukan lurus (90° lurus)", passed: false },
            { label: "Oranye ke kanan", passed: true },
          ],
        },
        {
          label: "b",
          cell: { angle: 135, color: "#F59E0B" },
          checks: [
            { label: "Bukan lurus (135° diagonal)", passed: true },
            { label: "Oranye ke kanan (↘)", passed: true },
          ],
        },
        {
          label: "c",
          cell: { angle: 225, color: "#F59E0B" },
          checks: [
            { label: "Bukan lurus (225°)", passed: true },
            { label: "Oranye ke kanan (ini ke kiri ↙)", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Cari panah miring (135°) DAN berwarna Oranye ke kanan!",
      pythonToast: '(sudut == 135) and (warna == "oranye")  # True!',
    },
    {
      id: "mp-56-logic-3",
      keyword: "ATAU",
      questionParts: [
        { text: "Pilih panah bersudut >= 270° " },
        { text: "ATAU", badge: "ATAU" },
        { text: " berwarna Oranye." },
      ],
      options: [
        {
          label: "a",
          cell: { angle: 45, color: "#38BDF8" },
          checks: [
            { label: "Sudut >= 270° (ini 45°)", passed: false },
            { label: "Berwarna Oranye", passed: false },
          ],
        },
        {
          label: "b",
          cell: { angle: 135, color: "#38BDF8" },
          checks: [
            { label: "Sudut >= 270° (ini 135°)", passed: false },
            { label: "Berwarna Oranye", passed: false },
          ],
        },
        {
          label: "c",
          cell: { angle: 180, color: "#F59E0B" },
          checks: [
            { label: "Sudut >= 270° (ini 180°)", passed: false },
            { label: "Berwarna Oranye (cukup 1 syarat!)", passed: true },
          ],
        },
      ],
      correctLabel: "c",
      wrongHint: "ATAU cukup salah satu benar! Panah c berwarna Oranye.",
      pythonToast: '(sudut >= 270) or (warna == "oranye")  # True!',
    },
    {
      id: "mp-56-logic-4",
      keyword: "JANJI",
      caseCell: { angle: 45, color: "#38BDF8" },
      ruleText:
        "JIKA panah sebelumnya miring, MAKA putar ke KANAN +135°. JIKA lurus, MAKA putar ke KANAN +90°.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", hasil putaran dari 45° adalah?" },
      ],
      options: [
        {
          label: "a",
          cell: { angle: 180, color: "#38BDF8" },
          checks: [
            { label: "45° miring → putar kanan +135° = 180° (↓)", passed: true },
            { label: "Pilihan a = 180°", passed: true },
          ],
        },
        {
          label: "b",
          cell: { angle: 135, color: "#38BDF8" },
          checks: [
            { label: "45° miring → putar kanan +135° = 180°", passed: true },
            { label: "Pilihan b = 135° (salah cabang +90°)", passed: false },
          ],
        },
        {
          label: "c",
          cell: { angle: 225, color: "#38BDF8" },
          checks: [
            { label: "45° miring → putar kanan +135° = 180°", passed: true },
            { label: "Pilihan c = 225°", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "45° adalah miring → putar kanan +135° menjadi 180° (↓)!",
      pythonToast: "if 45 % 90 != 0: next = (45 + 135) % 360  # 180°!",
    },
    {
      id: "mp-56-logic-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      caseCell: { angle: 225, color: "#38BDF8" },
      ruleText:
        "JIKA panah sebelumnya berwarna Biru DAN bersudut 225° (↙), MAKA putar +135° menjadi ↑ (0°). JIKA tidak, pilih → (90°).",
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", panah mana yang tepat?" },
      ],
      options: [
        {
          label: "a",
          cell: { angle: 315, color: "#38BDF8" },
          checks: [
            { label: "Biru & 225° → putar +135° = 0° (↑)", passed: true },
            { label: "Pilihan a = 315°", passed: false },
          ],
        },
        {
          label: "b",
          cell: { angle: 0, color: "#38BDF8" },
          checks: [
            { label: "Biru & 225° → putar +135° = 0° (↑)", passed: true },
            { label: "Pilihan b = 0° (↑)", passed: true },
          ],
        },
        {
          label: "c",
          cell: { angle: 90, color: "#38BDF8" },
          checks: [
            { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
            { label: "Seharusnya 0° (↑)", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Panah sebelumnya Biru DAN 225° (↙), jadi putar +135° menjadi ↑ (0°)!",
      pythonToast: 'if warna == "biru" and sudut == 225: next = 0  # ↑ True!',
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, ArrowLogicQuestion[]> = {
  "1-2": buildStage2ArrowQuestions("1-2"),
  "3-4": buildStage2ArrowQuestions("3-4"),
  "5-6": buildStage2ArrowQuestions("5-6"),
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

interface MatriksPanahMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const MatriksPanahMission: React.FC<MatriksPanahMissionProps> = ({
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
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["matriks-panah"] ?? 0;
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
    setFeedbackMsg(null);
    setToastMsg(null);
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

  if (!currentQ && !currentLogicQ) return null;

  const handleSelectOption = (opt: ArrowOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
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
        `Pilihan ${opt.label.toUpperCase()} menghadap ${opt.cell.angle}°. Amati arah putaran antar panah di baris & kolom!`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: ArrowLogicOption) => {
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
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("matriks-panah", score);
      try {
        window.localStorage.setItem(
          `nalarkode:matriks-panah:stage2:${gradeLevel}`,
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
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  const jumpToStage = (targetStep: number) => {
    setCompletedAll(false);
    setStepIdx(targetStep);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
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
          Tahap 1: Matriks Panah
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
      <div className="rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-cyan-50/70 to-amber-50 p-3 shadow-sm">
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
                key={`mp-dot-${qIdx + 1}`}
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
            🧭
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Matriks Panah Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca rotasi panah 45° &amp; 90° dengan{" "}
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

            {currentLogicQ.caseCell && (
              <div className="mb-3 flex justify-center">
                <div className="flex flex-col items-center gap-1 rounded-2xl border-2 border-blue-700 bg-white px-5 py-2.5 shadow-xs">
                  <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">
                    Panah Sebelumnya
                  </span>
                  <ArrowIcon
                    angle={currentLogicQ.caseCell.angle}
                    color={currentLogicQ.caseCell.color}
                  />
                  <span className="text-xs font-black text-slate-600">
                    {currentLogicQ.caseCell.angle}°
                  </span>
                </div>
              </div>
            )}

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

          {/* 3 SVG Arrow Option Cards */}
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
                  className={`group flex min-h-[100px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex flex-col items-center justify-center py-1">
                    <ArrowIcon
                      angle={opt.cell.angle}
                      color={opt.cell.color}
                      sizeClass="h-12 w-12 sm:h-14 sm:w-14"
                    />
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
                    Pemeriksaan pilihan {chosenOpt.label.toUpperCase()} (
                    {chosenOpt.cell.angle}°):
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
          {/* 3x3 Matrix Grid Card (NO angle labels before answering!) */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Matriks Panah (3×3)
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

            <div className="flex justify-center">
              <div className="overflow-hidden rounded-2xl border-2 border-blue-700 bg-white shadow-sm">
                <div className="grid grid-cols-3 divide-x-2 divide-y-2 divide-blue-700">
                  {currentQ.grid.map((cell, cIdx) => {
                    const isMissing = cIdx === currentQ.missingIdx;
                    if (isMissing) {
                      return (
                        <div
                          key={`mp-${cIdx}`}
                          className={`flex h-20 w-20 flex-col items-center justify-center transition-all sm:h-24 sm:w-24 ${
                            isSolvedStep
                              ? "animate-pop-in bg-emerald-50"
                              : "bg-rose-50/60"
                          }`}
                        >
                          {isSolvedStep ? (
                            <>
                              <ArrowIcon
                                angle={currentQ.answer.angle}
                                color={currentQ.answer.color}
                              />
                              <span className="mt-0.5 text-[10px] font-black text-emerald-700">
                                {currentQ.answer.angle}°
                              </span>
                            </>
                          ) : (
                            <span className="animate-pulse text-3xl font-black text-rose-600">
                              ?
                            </span>
                          )}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={`mp-${cIdx}`}
                        className="flex h-20 w-20 flex-col items-center justify-center bg-white sm:h-24 sm:w-24"
                      >
                        <ArrowIcon angle={cell.angle} color={cell.color} />
                        {isSolvedStep && (
                          <span className="mt-0.5 text-[10px] font-bold text-slate-500">
                            {cell.angle}°
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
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

          {/* 3 SVG Arrow Option Cards */}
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
                  className={`group flex min-h-[100px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex flex-col items-center justify-center py-1">
                    <ArrowIcon
                      angle={opt.cell.angle}
                      color={opt.cell.color}
                      sizeClass="h-12 w-12 sm:h-14 sm:w-14"
                    />
                    {isSolvedStep && (
                      <span className="mt-1 text-xs font-black text-slate-600">
                        {opt.cell.angle}°
                      </span>
                    )}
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
