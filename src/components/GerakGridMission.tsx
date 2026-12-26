import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type BeachEmoji = "🌴" | "☀️" | "🏰" | "⭐" | "🦀" | "⛵";

const ALL_BEACH_EMOJIS: BeachEmoji[] = ["🌴", "☀️", "🏰", "⭐", "🦀", "⛵"];

interface MovingObjectSpec {
  emoji: BeachEmoji;
  startR: number;
  startC: number;
  dr: number;
  dc: number;
  ruleLabel: string;
}

interface FrameCellItem {
  emoji: BeachEmoji;
  r: number;
  c: number;
}

interface MotionOption {
  label: "a" | "b" | "c";
  items: FrameCellItem[];
}

interface GridMotionQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  size: 3 | 4;
  frames: FrameCellItem[][]; // 4 frames
  missingIdx: number; // 2 or 3
  answer: FrameCellItem[];
  options: MotionOption[];
  correctLabel: "a" | "b" | "c";
  ruleSummaries: string[];
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface GridLogicCheck {
  label: string;
  passed: boolean;
}

interface GridLogicOption {
  label: "a" | "b" | "c";
  items: FrameCellItem[];
  checks: GridLogicCheck[];
}

interface GridLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  ruleText?: string;
  caseFrame?: FrameCellItem[];
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  highlightCols?: number[]; // 0-indexed columns to highlight
  highlightRows?: number[]; // 0-indexed rows to highlight
  options: GridLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function frameSig(items: FrameCellItem[]): string {
  return [...items]
    .sort((a, b) => a.emoji.localeCompare(b.emoji))
    .map((it) => `${it.emoji}:${it.r},${it.c}`)
    .join("|");
}

function framesEqual(a: FrameCellItem[], b: FrameCellItem[]): boolean {
  return frameSig(a) === frameSig(b);
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): GridMotionQuestion {
  const specs: MovingObjectSpec[] = [
    { emoji: "🌴", startR: 0, startC: 0, dr: 0, dc: 1, ruleLabel: "🌴: +1 kanan (→)" },
    { emoji: "☀️", startR: 1, startC: 2, dr: 0, dc: 0, ruleLabel: "☀️: diam (•)" },
    { emoji: "🏰", startR: 2, startC: 1, dr: 0, dc: -1, ruleLabel: "🏰: -1 kiri wrap (←)" },
    { emoji: "⭐", startR: 3, startC: 2, dr: 0, dc: 1, ruleLabel: "⭐: +1 kanan wrap (→)" },
  ];
  const frames: FrameCellItem[][] = Array.from({ length: 4 }, (_, f) =>
    specs.map((sp) => ({
      emoji: sp.emoji,
      r: mod(sp.startR + f * sp.dr, 4),
      c: mod(sp.startC + f * sp.dc, 4),
    })),
  );
  const answer = frames[3];
  const optA = answer.map((it) =>
    it.emoji === "⭐" ? { ...it, c: mod(it.c + 1, 4) } : it,
  );
  const optB = answer.map((it) =>
    it.emoji === "🌴" ? { ...it, c: mod(it.c - 1, 4) } : it,
  );

  return {
    id: "gg-12-1",
    tier: "Mudah",
    size: 4,
    frames,
    missingIdx: 3,
    answer,
    options: [
      { label: "a", items: optA },
      { label: "b", items: optB },
      { label: "c", items: answer },
    ],
    correctLabel: "c",
    ruleSummaries: specs.map((s) => s.ruleLabel),
    pythonToast: "kolom = (awal + 3 * geser) % 4  # Semua objek tepat!",
  };
}

function describeMove(emoji: BeachEmoji, dr: number, dc: number): string {
  if (dr === 0 && dc === 0) return `${emoji}: diam (•)`;
  const parts: string[] = [];
  if (dc !== 0) parts.push(`${dc > 0 ? `+${dc} kanan →` : `${dc} kiri ←`}`);
  if (dr !== 0) parts.push(`${dr > 0 ? `+${dr} bawah ↓` : `${dr} atas ↑`}`);
  return `${emoji}: ${parts.join(" & ")}`;
}

function generateGridMotionQuestions(
  grade: GradeLevel,
): GridMotionQuestion[] {
  const list: GridMotionQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 78077 : grade === "3-4" ? 88077 : 98077;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 12000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let size: 3 | 4 = 4;
    let objCount = 4;
    let missingIdx = 3;

    if (grade === "1-2") {
      if (tier === "Mudah") {
        size = rng() < 0.5 ? 3 : 4;
        objCount = rng() < 0.5 ? 2 : 3;
      } else if (tier === "Sedang") {
        size = 4;
        objCount = rng() < 0.5 ? 3 : 4;
      } else {
        size = 4;
        objCount = 4;
      }
    } else if (grade === "3-4") {
      size = 4;
      objCount = 4;
    } else {
      size = 4;
      objCount = 4;
      if (tier === "Sedang") {
        missingIdx = 2; // middle Frame 3
      }
    }

    const emojis = shuffleDeterministic(ALL_BEACH_EMOJIS, guard + idx * 7).slice(
      0,
      objCount,
    );
    const specs: MovingObjectSpec[] = [];
    let wrapCount = 0;

    for (let i = 0; i < objCount; i += 1) {
      const emoji = emojis[i];
      let startR = i % size;
      let startC = randInt(0, size - 1);
      let dr = 0;
      let dc = 0;

      if (grade === "1-2") {
        if (tier === "Mudah") {
          // No wrap-around: stay inside [0..size-1] over 3 steps
          const mode = randInt(0, 2);
          if (mode === 0) {
            dc = 1;
            startC = 0;
          } else if (mode === 1) {
            dc = -1;
            startC = size - 1;
          } else {
            dc = 0;
          }
        } else {
          dc = [1, -1, 0][randInt(0, 2)];
          if (dc !== 0) {
            const rawEnd = startC + 3 * dc;
            if (rawEnd < 0 || rawEnd >= size) wrapCount += 1;
          }
        }
      } else if (grade === "3-4") {
        if (tier === "Mudah") {
          dc = [1, -1, 0][randInt(0, 2)];
        } else if (tier === "Sedang") {
          if (rng() < 0.45) {
            dr = rng() < 0.5 ? 1 : -1;
            startR = randInt(0, size - 1);
          } else {
            dc = [1, -1, 0][randInt(0, 2)];
          }
        } else {
          if (i === 0) {
            dc = rng() < 0.5 ? 2 : -2;
          } else {
            dc = [1, -1, 0][randInt(0, 2)];
          }
        }
      } else {
        // Kelas 5-6
        if (tier === "Mudah" || tier === "Sedang") {
          if (i === 0) {
            dc = 2;
          } else if (rng() < 0.45) {
            dr = rng() < 0.5 ? 1 : -1;
            startR = randInt(0, size - 1);
          } else {
            dc = [1, -1, 0][randInt(0, 2)];
          }
        } else {
          // Diagonal movement!
          if (i < 2) {
            dr = rng() < 0.5 ? 1 : -1;
            dc = rng() < 0.5 ? 1 : -1;
            startR = randInt(0, size - 1);
          } else {
            dc = [1, -1, 0][randInt(0, 2)];
          }
        }
      }

      specs.push({
        emoji,
        startR,
        startC,
        dr,
        dc,
        ruleLabel: describeMove(emoji, dr, dc),
      });
    }

    if (grade === "1-2" && tier === "Sedang" && wrapCount < 1) continue;
    if (grade === "1-2" && tier === "Susah" && wrapCount < 2) continue;
    if (specs.every((s) => s.dr === 0 && s.dc === 0)) continue;

    // Build 4 frames and ensure NO cell collisions in any frame
    const frames: FrameCellItem[][] = [];
    let collision = false;
    for (let f = 0; f < 4; f += 1) {
      const cellMap = new Set<string>();
      const frame: FrameCellItem[] = [];
      for (const sp of specs) {
        const r = mod(sp.startR + f * sp.dr, size);
        const c = mod(sp.startC + f * sp.dc, size);
        const k = `${r},${c}`;
        if (cellMap.has(k)) {
          collision = true;
          break;
        }
        cellMap.add(k);
        frame.push({ emoji: sp.emoji, r, c });
      }
      if (collision) break;
      frames.push(frame);
    }
    if (collision) continue;

    const answer = frames[missingIdx];
    const sig = `${grade}|${size}|${specs.map((s) => `${s.emoji}:${s.startR},${s.startC}:${s.dr},${s.dc}`).join(";")}`;
    if (seen.has(sig)) continue;

    // Build 2 distractors differing by 1 object / 1 cell (without colliding inside the distractor!)
    const makeDistractor = (objIdx: number, delta: number): FrameCellItem[] | null => {
      const occupied = new Set(
        answer
          .filter((_, i) => i !== objIdx)
          .map((it) => `${it.r},${it.c}`),
      );
      const target = answer[objIdx];
      const nc = mod(target.c + delta, size);
      if (!occupied.has(`${target.r},${nc}`)) {
        return answer.map((it, i) => (i === objIdx ? { ...it, c: nc } : it));
      }
      const nr = mod(target.r + delta, size);
      if (!occupied.has(`${nr},${target.c}`)) {
        return answer.map((it, i) => (i === objIdx ? { ...it, r: nr } : it));
      }
      return null;
    };

    const d1 = makeDistractor(0, 1) ?? makeDistractor(0, -1);
    const d2 =
      makeDistractor(objCount > 1 ? 1 : 0, -1) ??
      makeDistractor(objCount > 1 ? 1 : 0, 1);
    if (!d1 || !d2 || framesEqual(d1, answer) || framesEqual(d2, answer) || framesEqual(d1, d2)) {
      continue;
    }

    const rawChoices = shuffleDeterministic(
      [
        { items: answer, isCorrect: true },
        { items: d1, isCorrect: false },
        { items: d2, isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: MotionOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], items: ch.items };
    });

    seen.add(sig);
    list.push({
      id: `gg-${grade}-${list.length + 1}`,
      tier,
      size,
      frames,
      missingIdx,
      answer,
      options,
      correctLabel,
      ruleSummaries: specs.map((s) => s.ruleLabel),
      pythonToast: `frame[${missingIdx}] == (pos + geser) % ${size}  # Tepat!`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, GridMotionQuestion[]> = {
  "1-2": generateGridMotionQuestions("1-2"),
  "3-4": generateGridMotionQuestions("3-4"),
  "5-6": generateGridMotionQuestions("5-6"),
};

function buildStage2GridQuestions(grade: GradeLevel): GridLogicQuestion[] {
  if (grade === "1-2") {
    return [
      {
        id: "gg-s2-12-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Pohon Kelapa (🌴) di kolom 4 " },
          { text: "DAN", badge: "DAN" },
          { text: " Bintang Laut (⭐) di kolom 2." },
        ],
        highlightCols: [1, 3],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🌴", r: 0, c: 3 },
              { emoji: "⭐", r: 2, c: 3 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: true },
              { label: "⭐ di kolom 2", passed: false },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🌴", r: 0, c: 1 },
              { emoji: "⭐", r: 2, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: false },
              { label: "⭐ di kolom 2", passed: true },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🌴", r: 0, c: 3 },
              { emoji: "⭐", r: 2, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: true },
              { label: "⭐ di kolom 2", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint:
          "Aturan DAN mewajibkan kedua posisi benar: 🌴 di kolom 4 DAN ⭐ di kolom 2.",
        pythonToast: "(kelapa_col == 4) and (bintang_col == 2)  # True!",
      },
      {
        id: "gg-s2-12-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Matahari (☀️) di kolom 3 " },
          { text: "DAN", badge: "DAN" },
          { text: " Istana Pasir (🏰) tepat di bawah Matahari (kolom 3)." },
        ],
        highlightCols: [2],
        options: [
          {
            label: "a",
            items: [
              { emoji: "☀️", r: 1, c: 2 },
              { emoji: "🏰", r: 2, c: 2 },
            ],
            checks: [
              { label: "☀️ di kolom 3", passed: true },
              { label: "🏰 tepat di bawah ☀️ (kolom 3)", passed: true },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "☀️", r: 1, c: 2 },
              { emoji: "🏰", r: 2, c: 1 },
            ],
            checks: [
              { label: "☀️ di kolom 3", passed: true },
              { label: "🏰 tepat di bawah ☀️ (kolom 3)", passed: false },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "☀️", r: 1, c: 1 },
              { emoji: "🏰", r: 2, c: 2 },
            ],
            checks: [
              { label: "☀️ di kolom 3", passed: false },
              { label: "🏰 tepat di bawah ☀️ (kolom 3)", passed: true },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "Pastikan ☀️ ada di kolom 3 DAN 🏰 tepat di bawahnya pada kolom 3.",
        pythonToast: "(matahari_col == 3) and (istana_col == 3)  # True!",
      },
      {
        id: "gg-s2-12-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Pohon Kelapa (🌴) di kolom 1 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " Bintang Laut (⭐) di kolom 1." },
        ],
        highlightCols: [0],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🌴", r: 0, c: 1 },
              { emoji: "⭐", r: 2, c: 2 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di kolom 1", passed: false },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🌴", r: 0, c: 3 },
              { emoji: "⭐", r: 2, c: 0 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di kolom 1", passed: true },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🌴", r: 0, c: 2 },
              { emoji: "⭐", r: 2, c: 3 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di kolom 1", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Aturan ATAU cukup salah satu syarat terpenuhi: 🌴 di kolom 1 atau ⭐ di kolom 1.",
        pythonToast: "(kelapa_col == 1) or (bintang_col == 1)  # True!",
      },
      {
        id: "gg-s2-12-4",
        keyword: "JANJI",
        ruleText:
          "JIKA 🌴 berada di tepi kanan (kolom 4), MAKA pada frame berikutnya 🌴 pindah ke kolom 1 (wrap-around). JIKA tidak, geser +1 ke kanan.",
        caseFrame: [{ emoji: "🌴", r: 1, c: 3 }],
        questionParts: [
          { text: "Frame awal: 🌴 berada di kolom 4. Sesuai aturan " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", bagaimana posisi frame berikutnya?" },
        ],
        highlightCols: [0, 3],
        options: [
          {
            label: "a",
            items: [{ emoji: "🌴", r: 1, c: 0 }],
            checks: [
              { label: "🌴 di tepi kanan (kolom 4)", passed: true },
              { label: "Wrap-around ke kolom 1", passed: true },
            ],
          },
          {
            label: "b",
            items: [{ emoji: "🌴", r: 1, c: 2 }],
            checks: [
              { label: "🌴 di tepi kanan (kolom 4)", passed: true },
              { label: "Wrap-around ke kolom 1", passed: false },
            ],
          },
          {
            label: "c",
            items: [{ emoji: "🌴", r: 1, c: 3 }],
            checks: [
              { label: "🌴 di tepi kanan (kolom 4)", passed: true },
              { label: "Wrap-around ke kolom 1", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "Karena 🌴 di kolom 4 (tepi kanan), aturan JIKA terpenuhi sehingga 🌴 pindah ke kolom 1.",
        pythonToast: "if col == 4: col = 1  # Wrap-around tepi kanan!",
      },
      {
        id: "gg-s2-12-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        ruleText:
          "JIKA 🏰 di kolom 1 DAN ⭐ di kolom 4, MAKA tukar arah keduanya (🏰 ke kolom 4, ⭐ ke kolom 1). JIKA tidak, biarkan tetap.",
        caseFrame: [
          { emoji: "🏰", r: 1, c: 0 },
          { emoji: "⭐", r: 2, c: 3 },
        ],
        questionParts: [
          { text: "Frame awal: 🏰 di kolom 1 " },
          { text: "DAN", badge: "DAN" },
          { text: " ⭐ di kolom 4. Sesuai janji " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", bagaimana frame berikutnya?" },
        ],
        highlightCols: [0, 3],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🏰", r: 1, c: 0 },
              { emoji: "⭐", r: 2, c: 3 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 4", passed: true },
              { label: "Tukar posisi (🏰→4, ⭐→1)", passed: false },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🏰", r: 1, c: 3 },
              { emoji: "⭐", r: 2, c: 0 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 4", passed: true },
              { label: "Tukar posisi (🏰→4, ⭐→1)", passed: true },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🏰", r: 1, c: 1 },
              { emoji: "⭐", r: 2, c: 2 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 4", passed: true },
              { label: "Tukar posisi (🏰→4, ⭐→1)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Keduanya memenuhi syarat (🏰 di kolom 1 DAN ⭐ di kolom 4), maka 🏰 pindah ke kolom 4 dan ⭐ ke kolom 1.",
        pythonToast: "if istana == 1 and bintang == 4: istana, bintang = 4, 1",
      },
    ];
  }

  if (grade === "3-4") {
    return [
      {
        id: "gg-s2-34-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Pohon Kelapa (🌴) di kolom 4 " },
          { text: "DAN", badge: "DAN" },
          { text: " Bintang Laut (⭐) di baris paling bawah (baris 4, kolom 2)." },
        ],
        highlightCols: [1, 3],
        highlightRows: [3],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🌴", r: 1, c: 3 },
              { emoji: "⭐", r: 2, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: true },
              { label: "⭐ di baris 4, kolom 2", passed: false },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🌴", r: 1, c: 3 },
              { emoji: "⭐", r: 3, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: true },
              { label: "⭐ di baris 4, kolom 2", passed: true },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🌴", r: 1, c: 2 },
              { emoji: "⭐", r: 3, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 4", passed: false },
              { label: "⭐ di baris 4, kolom 2", passed: true },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Periksa kolom 4 untuk 🌴 dan baris paling bawah (baris 4) kolom 2 untuk ⭐.",
        pythonToast: "(kelapa_col == 4) and (bintang_row == 4 and bintang_col == 2)",
      },
      {
        id: "gg-s2-34-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Matahari (☀️) di kolom 2 " },
          { text: "DAN", badge: "DAN" },
          { text: " Istana Pasir (🏰) berada +2 baris di bawahnya (kolom 2)." },
        ],
        highlightCols: [1],
        options: [
          {
            label: "a",
            items: [
              { emoji: "☀️", r: 0, c: 1 },
              { emoji: "🏰", r: 2, c: 1 },
            ],
            checks: [
              { label: "☀️ di kolom 2", passed: true },
              { label: "🏰 +2 baris di bawah ☀️ (kolom 2)", passed: true },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "☀️", r: 0, c: 1 },
              { emoji: "🏰", r: 1, c: 1 },
            ],
            checks: [
              { label: "☀️ di kolom 2", passed: true },
              { label: "🏰 +2 baris di bawah ☀️ (kolom 2)", passed: false },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "☀️", r: 0, c: 2 },
              { emoji: "🏰", r: 2, c: 2 },
            ],
            checks: [
              { label: "☀️ di kolom 2", passed: false },
              { label: "🏰 +2 baris di bawah ☀️ (kolom 2)", passed: true },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "☀️ harus di kolom 2, dan 🏰 lompat +2 baris ke bawah pada kolom 2.",
        pythonToast: "(matahari_col == 2) and (istana_row == matahari_row + 2)",
      },
      {
        id: "gg-s2-34-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih grid 4×4 di mana Pohon Kelapa (🌴) di kolom 1 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " Bintang Laut (⭐) di baris paling bawah (baris 4)." },
        ],
        highlightCols: [0],
        highlightRows: [3],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🌴", r: 0, c: 2 },
              { emoji: "⭐", r: 1, c: 3 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di baris 4", passed: false },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🌴", r: 1, c: 3 },
              { emoji: "⭐", r: 2, c: 1 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di baris 4", passed: false },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🌴", r: 1, c: 3 },
              { emoji: "⭐", r: 3, c: 2 },
            ],
            checks: [
              { label: "🌴 di kolom 1", passed: false },
              { label: "⭐ di baris 4", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint:
          "Aturan ATAU bernilai benar jika minimal satu syarat terpenuhi.",
        pythonToast: "(kelapa_col == 1) or (bintang_row == 4)  # True!",
      },
      {
        id: "gg-s2-34-4",
        keyword: "JANJI",
        ruleText:
          "JIKA 🌴 berada di tepi bawah (baris 4), MAKA pada frame berikutnya 🌴 pindah ke baris 1 (wrap-around vertikal). JIKA tidak, geser +1 ke bawah.",
        caseFrame: [{ emoji: "🌴", r: 3, c: 1 }],
        questionParts: [
          { text: "Frame awal: 🌴 di baris 4, kolom 2. Sesuai aturan " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", di mana posisi frame berikutnya?" },
        ],
        highlightCols: [1],
        highlightRows: [0, 3],
        options: [
          {
            label: "a",
            items: [{ emoji: "🌴", r: 2, c: 1 }],
            checks: [
              { label: "🌴 di baris 4", passed: true },
              { label: "Wrap-around vertikal ke baris 1", passed: false },
            ],
          },
          {
            label: "b",
            items: [{ emoji: "🌴", r: 0, c: 1 }],
            checks: [
              { label: "🌴 di baris 4", passed: true },
              { label: "Wrap-around vertikal ke baris 1", passed: true },
            ],
          },
          {
            label: "c",
            items: [{ emoji: "🌴", r: 0, c: 3 }],
            checks: [
              { label: "🌴 di baris 4", passed: true },
              { label: "Tetap di kolom 2 & baris 1", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Karena 🌴 di baris 4 (tepi bawah), gerakan vertikal wrap-around memindahkannya ke baris 1 di kolom yang sama.",
        pythonToast: "if row == 4: row = 1  # Wrap-around vertikal!",
      },
      {
        id: "gg-s2-34-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        ruleText:
          "JIKA 🏰 di kolom 1 DAN ⭐ di kolom 3, MAKA keduanya lompat +2 ke kanan (wrap-around). JIKA tidak, biarkan tetap.",
        caseFrame: [
          { emoji: "🏰", r: 2, c: 0 },
          { emoji: "⭐", r: 1, c: 2 },
        ],
        questionParts: [
          { text: "Frame awal: 🏰 di kolom 1 " },
          { text: "DAN", badge: "DAN" },
          { text: " ⭐ di kolom 3. Sesuai janji " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", bagaimana frame berikutnya?" },
        ],
        highlightCols: [0, 2],
        options: [
          {
            label: "a",
            items: [
              { emoji: "🏰", r: 2, c: 2 },
              { emoji: "⭐", r: 1, c: 0 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 3", passed: true },
              { label: "Lompat +2 kanan (🏰→3, ⭐→1)", passed: true },
            ],
          },
          {
            label: "b",
            items: [
              { emoji: "🏰", r: 2, c: 1 },
              { emoji: "⭐", r: 1, c: 3 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 3", passed: true },
              { label: "Lompat +2 kanan (🏰→3, ⭐→1)", passed: false },
            ],
          },
          {
            label: "c",
            items: [
              { emoji: "🏰", r: 2, c: 0 },
              { emoji: "⭐", r: 1, c: 2 },
            ],
            checks: [
              { label: "🏰 di kolom 1 DAN ⭐ di kolom 3", passed: true },
              { label: "Lompat +2 kanan (🏰→3, ⭐→1)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "🏰 (kolom 1) + 2 → kolom 3, dan ⭐ (kolom 3) + 2 wrap-around → kolom 1.",
        pythonToast: "col = (col + 2) % 4  # 🏰→3, ⭐→1",
      },
    ];
  }

  // Kelas 5-6 (Tantangan)
  return [
    {
      id: "gg-s2-56-1",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih grid 4×4 di mana 🌴 di kolom 4 " },
        { text: "DAN", badge: "DAN" },
        { text: " ⭐ di kolom 1 " },
        { text: "DAN", badge: "DAN" },
        { text: " ☀️ di baris 1 kolom 2." },
      ],
      highlightCols: [0, 1, 3],
      options: [
        {
          label: "a",
          items: [
            { emoji: "🌴", r: 2, c: 3 },
            { emoji: "⭐", r: 3, c: 0 },
            { emoji: "☀️", r: 1, c: 1 },
          ],
          checks: [
            { label: "🌴 di kolom 4", passed: true },
            { label: "⭐ di kolom 1", passed: true },
            { label: "☀️ di baris 1 kolom 2", passed: false },
          ],
        },
        {
          label: "b",
          items: [
            { emoji: "🌴", r: 2, c: 3 },
            { emoji: "⭐", r: 3, c: 1 },
            { emoji: "☀️", r: 0, c: 1 },
          ],
          checks: [
            { label: "🌴 di kolom 4", passed: true },
            { label: "⭐ di kolom 1", passed: false },
            { label: "☀️ di baris 1 kolom 2", passed: true },
          ],
        },
        {
          label: "c",
          items: [
            { emoji: "🌴", r: 2, c: 3 },
            { emoji: "⭐", r: 3, c: 0 },
            { emoji: "☀️", r: 0, c: 1 },
          ],
          checks: [
            { label: "🌴 di kolom 4", passed: true },
            { label: "⭐ di kolom 1", passed: true },
            { label: "☀️ di baris 1 kolom 2", passed: true },
          ],
        },
      ],
      correctLabel: "c",
      wrongHint:
        "Ketiga syarat DAN harus terpenuhi bersama: 🌴 kolom 4, ⭐ kolom 1, dan ☀️ baris 1 kolom 2.",
      pythonToast: "(kelapa_c == 4) and (bintang_c == 1) and (matahari == (1, 2))",
    },
    {
      id: "gg-s2-56-2",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih grid 4×4 di mana ☀️ di kolom 3 baris 2 " },
        { text: "DAN", badge: "DAN" },
        { text: " 🏰 bergeser diagonal (+1 kanan, +1 bawah) dari ☀️." },
      ],
      highlightCols: [2, 3],
      options: [
        {
          label: "a",
          items: [
            { emoji: "☀️", r: 1, c: 2 },
            { emoji: "🏰", r: 2, c: 3 },
          ],
          checks: [
            { label: "☀️ di baris 2, kolom 3", passed: true },
            { label: "🏰 diagonal +1 kanan & +1 bawah (baris 3, kolom 4)", passed: true },
          ],
        },
        {
          label: "b",
          items: [
            { emoji: "☀️", r: 1, c: 2 },
            { emoji: "🏰", r: 2, c: 2 },
          ],
          checks: [
            { label: "☀️ di baris 2, kolom 3", passed: true },
            { label: "🏰 diagonal +1 kanan & +1 bawah (baris 3, kolom 4)", passed: false },
          ],
        },
        {
          label: "c",
          items: [
            { emoji: "☀️", r: 1, c: 2 },
            { emoji: "🏰", r: 1, c: 3 },
          ],
          checks: [
            { label: "☀️ di baris 2, kolom 3", passed: true },
            { label: "🏰 diagonal +1 kanan & +1 bawah (baris 3, kolom 4)", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint:
        "Dari ☀️ (baris 2, kolom 3), geser diagonal +1 kanan dan +1 bawah menuju baris 3, kolom 4.",
      pythonToast: "istana == (matahari_r + 1, matahari_c + 1)  # (3, 4)",
    },
    {
      id: "gg-s2-56-3",
      keyword: "ATAU",
      questionParts: [
        { text: "Pilih grid 4×4 di mana Pohon Kelapa (🌴) di kolom 1 " },
        { text: "ATAU", badge: "ATAU" },
        { text: " Bintang Laut (⭐) di kolom 4." },
      ],
      highlightCols: [0, 3],
      options: [
        {
          label: "a",
          items: [
            { emoji: "🌴", r: 1, c: 1 },
            { emoji: "⭐", r: 2, c: 2 },
          ],
          checks: [
            { label: "🌴 di kolom 1", passed: false },
            { label: "⭐ di kolom 4", passed: false },
          ],
        },
        {
          label: "b",
          items: [
            { emoji: "🌴", r: 1, c: 2 },
            { emoji: "⭐", r: 2, c: 3 },
          ],
          checks: [
            { label: "🌴 di kolom 1", passed: false },
            { label: "⭐ di kolom 4", passed: true },
          ],
        },
        {
          label: "c",
          items: [
            { emoji: "🌴", r: 0, c: 2 },
            { emoji: "⭐", r: 3, c: 1 },
          ],
          checks: [
            { label: "🌴 di kolom 1", passed: false },
            { label: "⭐ di kolom 4", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Aturan ATAU bernilai benar jika salah satu terpenuhi: 🌴 di kolom 1 atau ⭐ di kolom 4.",
      pythonToast: "(kelapa_col == 1) or (bintang_col == 4)  # True!",
    },
    {
      id: "gg-s2-56-4",
      keyword: "JANJI",
      ruleText:
        "JIKA 🌴 berada di kolom 3, MAKA pada frame berikutnya 🌴 lompat +2 ke kanan (wrap-around ke kolom 1). JIKA tidak, geser +1 ke kanan.",
      caseFrame: [{ emoji: "🌴", r: 1, c: 2 }],
      questionParts: [
        { text: "Frame awal: 🌴 di kolom 3. Sesuai aturan " },
        { text: "JIKA... MAKA...", badge: "JANJI" },
        { text: ", di mana posisi frame berikutnya?" },
      ],
      highlightCols: [0, 2],
      options: [
        {
          label: "a",
          items: [{ emoji: "🌴", r: 1, c: 3 }],
          checks: [
            { label: "🌴 di kolom 3", passed: true },
            { label: "Lompat +2 wrap-around ke kolom 1", passed: false },
          ],
        },
        {
          label: "b",
          items: [{ emoji: "🌴", r: 1, c: 0 }],
          checks: [
            { label: "🌴 di kolom 3", passed: true },
            { label: "Lompat +2 wrap-around ke kolom 1", passed: true },
          ],
        },
        {
          label: "c",
          items: [{ emoji: "🌴", r: 1, c: 1 }],
          checks: [
            { label: "🌴 di kolom 3", passed: true },
            { label: "Lompat +2 wrap-around ke kolom 1", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Karena 🌴 di kolom 3, lompat +2 ke kanan: kolom 3 → 4 → wrap-around ke kolom 1.",
      pythonToast: "if col == 3: col = ((3 - 1 + 2) % 4) + 1  # col = 1",
    },
    {
      id: "gg-s2-56-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      ruleText:
        "JIKA 🏰 di kolom 2 DAN ⭐ di baris 4, MAKA 🏰 lompat +2 ke kanan (kolom 4) DAN ⭐ pindah ke baris 1 (wrap-around vertikal). JIKA tidak, biarkan tetap.",
      caseFrame: [
        { emoji: "🏰", r: 1, c: 1 },
        { emoji: "⭐", r: 3, c: 2 },
      ],
      questionParts: [
        { text: "Frame awal: 🏰 di kolom 2 " },
        { text: "DAN", badge: "DAN" },
        { text: " ⭐ di baris 4. Sesuai janji " },
        { text: "JIKA... MAKA...", badge: "JANJI" },
        { text: ", bagaimana frame berikutnya?" },
      ],
      highlightCols: [1, 3],
      highlightRows: [0, 3],
      options: [
        {
          label: "a",
          items: [
            { emoji: "🏰", r: 1, c: 3 },
            { emoji: "⭐", r: 0, c: 2 },
          ],
          checks: [
            { label: "🏰 di kolom 2 DAN ⭐ di baris 4", passed: true },
            { label: "🏰→kolom 4 & ⭐→baris 1", passed: true },
          ],
        },
        {
          label: "b",
          items: [
            { emoji: "🏰", r: 1, c: 2 },
            { emoji: "⭐", r: 0, c: 2 },
          ],
          checks: [
            { label: "🏰 di kolom 2 DAN ⭐ di baris 4", passed: true },
            { label: "🏰→kolom 4 & ⭐→baris 1", passed: false },
          ],
        },
        {
          label: "c",
          items: [
            { emoji: "🏰", r: 1, c: 1 },
            { emoji: "⭐", r: 3, c: 2 },
          ],
          checks: [
            { label: "🏰 di kolom 2 DAN ⭐ di baris 4", passed: true },
            { label: "🏰→kolom 4 & ⭐→baris 1", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint:
        "Keduanya memenuhi syarat: 🏰 lompat +2 ke kolom 4 dan ⭐ wrap-around dari baris 4 ke baris 1.",
      pythonToast: "if istana_c == 2 and bintang_r == 4: istana_c = 4; bintang_r = 1",
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, GridLogicQuestion[]> = {
  "1-2": buildStage2GridQuestions("1-2"),
  "3-4": buildStage2GridQuestions("3-4"),
  "5-6": buildStage2GridQuestions("5-6"),
};

function renderKeywordBadge(kw: LogicKeyword) {
  if (kw === "DAN") {
    return (
      <span className="inline-flex items-center rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-black text-sky-900 ring-1 ring-sky-300">
        DAN
      </span>
    );
  }
  if (kw === "ATAU") {
    return (
      <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-900 ring-1 ring-amber-300">
        ATAU
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-purple-100 px-2 py-0.5 text-[11px] font-black text-purple-900 ring-1 ring-purple-300">
      JIKA... MAKA...
    </span>
  );
}

const MiniGridView: React.FC<{
  size: 3 | 4;
  items: FrameCellItem[];
  compact?: boolean;
  showColNumbers?: boolean;
  highlightCols?: number[];
  highlightRows?: number[];
}> = ({
  size,
  items,
  compact = false,
  showColNumbers = false,
  highlightCols = [],
  highlightRows = [],
}) => {
  const map = new Map<string, BeachEmoji>();
  for (const it of items) {
    map.set(`${it.r},${it.c}`, it.emoji);
  }
  const cellCls = compact
    ? size === 4
      ? "h-7 w-7 text-sm"
      : "h-9 w-9 text-base"
    : size === 4
      ? "h-8 w-8 sm:h-9 sm:w-9 text-base sm:text-lg"
      : "h-10 w-10 sm:h-11 sm:w-11 text-lg sm:text-xl";

  return (
    <div className="inline-flex flex-col items-center gap-1">
      {showColNumbers && (
        <div
          className="grid w-full text-center text-[10px] font-black text-slate-500"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size }, (_, c) => {
            const isTargetCol = highlightCols.includes(c);
            return (
              <span
                key={`col-lbl-${c}`}
                className={
                  isTargetCol
                    ? "rounded bg-sky-100 text-sky-800"
                    : "text-slate-400"
                }
              >
                {c + 1}
              </span>
            );
          })}
        </div>
      )}
      <div className="overflow-hidden rounded-xl border-2 border-slate-700 bg-white shadow-xs">
        <div
          className="grid divide-x divide-y divide-slate-300"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }, (_, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const em = map.get(`${r},${c}`);
            const isHighlighted =
              highlightCols.includes(c) || highlightRows.includes(r);
            return (
              <div
                key={`${r}-${c}`}
                className={`flex items-center justify-center leading-none ${cellCls} ${
                  isHighlighted ? "bg-sky-50/90" : "bg-white"
                }`}
              >
                {em ?? ""}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface GerakGridMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const GerakGridMission: React.FC<GerakGridMissionProps> = ({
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
    return scores["gerak-grid"] ?? 0;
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
  const [checkedOption, setCheckedOption] = useState<GridLogicOption | null>(
    null,
  );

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
    setCheckedOption(null);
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

  const handleSelectOption = (opt: MotionOption) => {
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
        "Lacak setiap gambar satu per satu dari Frame 1 → 2 → 3! Ingat jika keluar tepi grid, gambar muncul di sisi seberang.",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: GridLogicOption) => {
    if (!currentLogicQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);
    setCheckedOption(opt);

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
      setCheckedOption(null);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("gerak-grid", score);
      try {
        window.localStorage.setItem(
          `nalarkode:gerak-grid:stage2:${gradeLevel}`,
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
    setCheckedOption(null);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const jumpToStage = (targetStep: number) => {
    setCompletedAll(false);
    setStepIdx(targetStep);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setCheckedOption(null);
    setFeedbackMsg(null);
    setToastMsg(null);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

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
          Tahap 1: Gerak Grid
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
      <div className="rounded-2xl border-2 border-amber-100 bg-gradient-to-r from-amber-50 via-sky-50/70 to-teal-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-amber-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-sky-500 to-emerald-500 transition-all duration-500"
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
            const isLogicDot = qIdx >= stage1Count;
            return (
              <span
                key={`gg-dot-${qIdx + 1}`}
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
                        ? "bg-purple-500 text-white ring-2 ring-purple-300"
                        : "bg-amber-500 text-white ring-2 ring-amber-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-500 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-amber-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-amber-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-200 bg-amber-100 text-3xl shadow-inner">
            🌴
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Gerak Grid Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago melacak pergeseran objek &amp; wrap-around dengan{" "}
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

            {currentLogicQ.ruleText && (
              <div className="mb-3 rounded-2xl border border-purple-200 bg-purple-50/80 px-3.5 py-2.5 text-xs font-bold text-purple-950 sm:text-sm">
                📜 <span className="font-black">Aturan:</span>{" "}
                {currentLogicQ.ruleText}
              </div>
            )}

            {currentLogicQ.caseFrame && (
              <div className="mb-3 flex flex-col items-center gap-1.5 rounded-2xl border border-sky-200 bg-white p-3 shadow-xs">
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-black text-sky-900">
                  Frame Awal (Kasus)
                </span>
                <MiniGridView
                  size={4}
                  items={currentLogicQ.caseFrame}
                  compact
                  showColNumbers
                  highlightCols={currentLogicQ.highlightCols}
                  highlightRows={currentLogicQ.highlightRows}
                />
              </div>
            )}

            <p className="text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
              {currentLogicQ.questionParts.map((part, pIdx) =>
                part.badge ? (
                  <span key={`p-${pIdx}`} className="mx-1 align-middle">
                    {renderKeywordBadge(part.badge)}
                  </span>
                ) : (
                  <span key={`p-${pIdx}`}>{part.text}</span>
                ),
              )}
            </p>
          </div>

          {checkedOption && (
            <div
              className={`animate-pop-in rounded-2xl border-2 px-4 py-3 text-xs font-bold shadow-sm sm:text-sm ${
                isSolvedStep
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-950"
              }`}
            >
              <div className="mb-1.5 font-black">
                {isSolvedStep
                  ? `✓ Pilihan ${checkedOption.label.toUpperCase()} Memenuhi Aturan!`
                  : `✗ Pilihan ${checkedOption.label.toUpperCase()} Belum Tepat:`}
              </div>
              <div className="flex flex-wrap gap-2">
                {checkedOption.checks.map((chk, cIdx) => (
                  <span
                    key={`chk-${cIdx}`}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      chk.passed
                        ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300"
                        : "bg-rose-100 text-rose-900 ring-1 ring-rose-300"
                    }`}
                  >
                    <span>{chk.passed ? "✓" : "✗"}</span>
                    <span>{chk.label}</span>
                  </span>
                ))}
              </div>
              {feedbackMsg && !isSolvedStep && (
                <p className="mt-2 text-xs font-bold text-amber-900">
                  💡 {feedbackMsg}
                </p>
              )}
              {toastMsg && isSolvedStep && (
                <code className="mt-2 block font-mono text-[11px] text-emerald-800 break-all">
                  {toastMsg}
                </code>
              )}
            </div>
          )}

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
                  className={`group flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <MiniGridView
                    size={4}
                    items={opt.items}
                    compact
                    showColNumbers
                    highlightCols={
                      isSolvedStep || isSelected
                        ? currentLogicQ.highlightCols
                        : []
                    }
                    highlightRows={
                      isSolvedStep || isSelected
                        ? currentLogicQ.highlightRows
                        : []
                    }
                  />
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
      ) : currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* 4-Frame Grid Card (NO rule hints before answering!) */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Gerak Grid ({currentQ.size}×{currentQ.size})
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

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {currentQ.frames.map((frameItems, fIdx) => {
                const isMissing = fIdx === currentQ.missingIdx;
                return (
                  <div
                    key={`frame-${fIdx}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-black text-slate-700">
                      Frame {fIdx + 1}
                    </span>
                    {isMissing ? (
                      isSolvedStep ? (
                        <div className="animate-pop-in rounded-xl ring-2 ring-emerald-400">
                          <MiniGridView
                            size={currentQ.size}
                            items={currentQ.answer}
                            compact
                          />
                        </div>
                      ) : (
                        <div
                          className={`flex items-center justify-center rounded-xl border-2 border-dashed border-rose-500 bg-amber-50 font-black text-rose-600 animate-pulse ${
                            currentQ.size === 4
                              ? "h-[116px] w-[116px]"
                              : "h-[112px] w-[112px]"
                          }`}
                        >
                          <span className="text-3xl">?</span>
                        </div>
                      )
                    ) : (
                      <MiniGridView
                        size={currentQ.size}
                        items={frameItems}
                        compact
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentQ.ruleSummaries.map((rule, rIdx) => (
                  <span
                    key={rIdx}
                    className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-emerald-900 ring-1 ring-emerald-200"
                  >
                    {rule}
                  </span>
                ))}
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

          {/* 3 Mini-Grid Choice Cards */}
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
                  className={`group flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <MiniGridView
                    size={currentQ.size}
                    items={opt.items}
                    compact
                  />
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
                    ? "Lanjut ke Tahap 2: Aturan DAN, ATAU & Janji ➡️"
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
