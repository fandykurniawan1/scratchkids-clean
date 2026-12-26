import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type FruitId = "orange" | "watermelon" | "apple" | "banana" | "pineapple" | "grape";

interface FruitMeta {
  id: FruitId;
  name: string;
  emoji: string;
}

const FRUITS: Record<FruitId, FruitMeta> = {
  orange: { id: "orange", name: "Jeruk", emoji: "🍊" },
  watermelon: { id: "watermelon", name: "Semangka", emoji: "🍉" },
  apple: { id: "apple", name: "Apel", emoji: "🍎" },
  banana: { id: "banana", name: "Pisang", emoji: "🍌" },
  pineapple: { id: "pineapple", name: "Nanas", emoji: "🍍" },
  grape: { id: "grape", name: "Anggur", emoji: "🍇" },
};

const NON_BASE_FRUITS: FruitId[] = [
  "watermelon",
  "apple",
  "banana",
  "pineapple",
  "grape",
];

interface FruitStack {
  fruit: FruitId;
  count: number;
}

interface ScaleClue {
  left: FruitStack[];
  right: FruitStack[];
}

interface FruitOption {
  label: "a" | "b" | "c";
  items: FruitStack[];
  totalUnits: number;
}

interface FruitBalanceQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  values: Partial<Record<FruitId, number>>; // in orange units (orange = 1)
  clues: ScaleClue[];
  questionLeft: FruitStack[];
  questionRightKnown: FruitStack[]; // empty unless 2-sided balance (5-6 Susah)
  targetUnits: number;
  options: FruitOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface FruitLogicCheck {
  label: string;
  passed: boolean;
}

interface FruitLogicOption {
  label: "a" | "b" | "c";
  items: FruitStack[];
  totalUnits: number;
  checks: FruitLogicCheck[];
}

interface FruitLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  values: Partial<Record<FruitId, number>>;
  clues: ScaleClue[];
  caseLeft?: FruitStack[];
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: FruitLogicOption[];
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

function sumStacks(
  stacks: FruitStack[],
  values: Partial<Record<FruitId, number>>,
): number {
  return stacks.reduce((acc, st) => acc + (values[st.fruit] ?? 0) * st.count, 0);
}

function formatStacksText(stacks: FruitStack[]): string {
  return stacks.map((s) => `${s.count} ${FRUITS[s.fruit].emoji}`).join(" + ");
}

function stackSignature(stacks: FruitStack[]): string {
  return [...stacks]
    .sort((a, b) => a.fruit.localeCompare(b.fruit))
    .map((s) => `${s.fruit}:${s.count}`)
    .join(",");
}

function buildComboForUnits(
  target: number,
  f1: FruitId,
  v1: number,
  f2: FruitId,
  v2: number,
  requireMixed: boolean,
  rng: () => number,
): FruitStack[] | null {
  const candidates: FruitStack[][] = [];

  for (let c1 = 0; c1 <= 4; c1 += 1) {
    for (let c2 = 0; c2 <= 4; c2 += 1) {
      const rem = target - c1 * v1 - c2 * v2;
      if (rem < 0 || rem > 6) continue;
      const stacks: FruitStack[] = [];
      if (c1 > 0) stacks.push({ fruit: f1, count: c1 });
      if (c2 > 0) stacks.push({ fruit: f2, count: c2 });
      if (rem > 0) stacks.push({ fruit: "orange", count: rem });
      if (stacks.length === 0) continue;
      if (requireMixed && stacks.length < 2) continue;
      if (!requireMixed && stacks.length === 1 && stacks[0].fruit === "orange" && target > 5) {
        continue;
      }
      candidates.push(stacks);
    }
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)];
}

function buildWorksheetQ1(): FruitBalanceQuestion {
  const values: Partial<Record<FruitId, number>> = {
    orange: 1,
    watermelon: 2,
    apple: 3,
  };
  const optA: FruitStack[] = [
    { fruit: "orange", count: 3 },
    { fruit: "watermelon", count: 1 },
  ];
  const optB: FruitStack[] = [
    { fruit: "watermelon", count: 1 },
    { fruit: "orange", count: 2 },
  ];
  const optC: FruitStack[] = [
    { fruit: "watermelon", count: 2 },
    { fruit: "orange", count: 2 },
  ];

  return {
    id: "tbz2-12-1",
    tier: "Mudah",
    values,
    clues: [
      {
        left: [{ fruit: "watermelon", count: 1 }],
        right: [{ fruit: "orange", count: 2 }],
      },
      {
        left: [{ fruit: "apple", count: 1 }],
        right: [{ fruit: "orange", count: 3 }],
      },
    ],
    questionLeft: [{ fruit: "apple", count: 2 }],
    questionRightKnown: [],
    targetUnits: 6,
    options: [
      { label: "a", items: optA, totalUnits: 5 },
      { label: "b", items: optB, totalUnits: 4 },
      { label: "c", items: optC, totalUnits: 6 },
    ],
    correctLabel: "c",
    explanationText:
      "2 🍎 = 3 + 3 = 6 🍊. Pilihan c: 2 🍉 (4) + 2 🍊 (2) = 6 🍊!",
    pythonToast: "2 * apel == 2 * semangka + 2 * jeruk  # 6 == 6 True!",
  };
}

function generateFruitBalanceQuestions(grade: GradeLevel): FruitBalanceQuestion[] {
  const list: FruitBalanceQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 42091 : grade === "3-4" ? 62091 : 82091;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 9000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    const pickedFruits = shuffleDeterministic(
      NON_BASE_FRUITS,
      guard + idx * 7,
    ).slice(0, 3);
    const [f1, f2, f3] = pickedFruits;

    const values: Partial<Record<FruitId, number>> = { orange: 1 };
    let clues: ScaleClue[] = [];
    let questionLeft: FruitStack[] = [];
    let questionRightKnown: FruitStack[] = [];
    let requireMixed = false;

    if (grade === "1-2") {
      const maxVal = tier === "Mudah" ? 3 : 4;
      const v1 = randInt(2, maxVal);
      const v2 = randInt(2, maxVal);
      if (v1 === v2) continue;
      values[f1] = v1;
      values[f2] = v2;

      clues = [
        {
          left: [{ fruit: f1, count: 1 }],
          right: [{ fruit: "orange", count: v1 }],
        },
        {
          left: [{ fruit: f2, count: 1 }],
          right: [{ fruit: "orange", count: v2 }],
        },
      ];

      if (tier === "Mudah") {
        const useF1 = rng() < 0.5;
        const cnt = randInt(1, 2);
        questionLeft = [{ fruit: useF1 ? f1 : f2, count: cnt }];
      } else {
        if (rng() < 0.55) {
          questionLeft = [
            { fruit: f1, count: 1 },
            { fruit: f2, count: 1 },
          ];
        } else {
          questionLeft = [{ fruit: f1, count: randInt(2, 3) }];
        }
      }
      requireMixed = tier === "Susah";
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        const v1 = randInt(2, 5);
        const v2 = randInt(2, 5);
        if (v1 === v2) continue;
        values[f1] = v1;
        values[f2] = v2;
        clues = [
          {
            left: [{ fruit: f1, count: 1 }],
            right: [{ fruit: "orange", count: v1 }],
          },
          {
            left: [{ fruit: f2, count: 1 }],
            right: [{ fruit: "orange", count: v2 }],
          },
        ];
        questionLeft = [
          { fruit: f1, count: randInt(1, 2) },
          { fruit: f2, count: 1 },
        ];
      } else if (tier === "Sedang") {
        // Chained substitution: 1 f1 = v1 orange, 1 f2 = 2 f1, 1 f3 = v3 orange
        const v1 = randInt(2, 3);
        const v2 = v1 * 2;
        const v3 = randInt(3, 5);
        values[f1] = v1;
        values[f2] = v2;
        values[f3] = v3;
        clues = [
          {
            left: [{ fruit: f1, count: 1 }],
            right: [{ fruit: "orange", count: v1 }],
          },
          {
            left: [{ fruit: f2, count: 1 }],
            right: [{ fruit: f1, count: 2 }],
          },
          {
            left: [{ fruit: f3, count: 1 }],
            right: [{ fruit: "orange", count: v3 }],
          },
        ];
        questionLeft = [
          { fruit: f2, count: 1 },
          { fruit: f1, count: 1 },
        ];
      } else {
        const v1 = randInt(2, 4);
        const v2 = randInt(3, 5);
        const v3 = randInt(2, 6);
        if (v1 === v2) continue;
        values[f1] = v1;
        values[f2] = v2;
        values[f3] = v3;
        clues = [
          {
            left: [{ fruit: f1, count: 1 }],
            right: [{ fruit: "orange", count: v1 }],
          },
          {
            left: [{ fruit: f2, count: 1 }],
            right: [{ fruit: "orange", count: v2 }],
          },
          {
            left: [{ fruit: f3, count: 1 }],
            right: [{ fruit: "orange", count: v3 }],
          },
        ];
        questionLeft = [
          { fruit: f1, count: 1 },
          { fruit: f2, count: 1 },
          { fruit: f3, count: 1 },
        ];
        requireMixed = true;
      }
    } else {
      // Kelas 5-6
      if (tier === "Mudah") {
        const v1 = randInt(2, 4);
        const v2 = v1 * 2;
        const v3 = randInt(3, 6);
        values[f1] = v1;
        values[f2] = v2;
        values[f3] = v3;
        clues = [
          {
            left: [{ fruit: f1, count: 1 }],
            right: [{ fruit: "orange", count: v1 }],
          },
          {
            left: [{ fruit: f2, count: 1 }],
            right: [{ fruit: f1, count: 2 }],
          },
          {
            left: [{ fruit: f3, count: 1 }],
            right: [{ fruit: "orange", count: v3 }],
          },
        ];
        questionLeft = [
          { fruit: f2, count: 1 },
          { fruit: f3, count: randInt(1, 2) },
        ];
      } else if (tier === "Sedang") {
        // Multiples clue: 2 f1 = 2*v1 orange
        const v1 = randInt(2, 5);
        const v2 = randInt(3, 6);
        if (v1 === v2) continue;
        values[f1] = v1;
        values[f2] = v2;
        clues = [
          {
            left: [{ fruit: f1, count: 2 }],
            right: [{ fruit: "orange", count: v1 * 2 }],
          },
          {
            left: [{ fruit: f2, count: 2 }],
            right: [{ fruit: "orange", count: v2 * 2 }],
          },
        ];
        questionLeft = [
          { fruit: f1, count: randInt(1, 2) },
          { fruit: f2, count: randInt(1, 2) },
        ];
        requireMixed = true;
      } else {
        // Two-sided balance: 2 f2 = 1 f1 + ?
        const v1 = randInt(2, 5);
        const v2 = randInt(4, 8);
        if (v2 * 2 <= v1 + 3) continue;
        values[f1] = v1;
        values[f2] = v2;
        clues = [
          {
            left: [{ fruit: f1, count: 1 }],
            right: [{ fruit: "orange", count: v1 }],
          },
          {
            left: [{ fruit: f2, count: 1 }],
            right: [{ fruit: "orange", count: v2 }],
          },
        ];
        questionLeft = [{ fruit: f2, count: 2 }];
        questionRightKnown = [{ fruit: f1, count: 1 }];
        requireMixed = true;
      }
    }

    const leftUnits = sumStacks(questionLeft, values);
    const rightKnownUnits = sumStacks(questionRightKnown, values);
    const targetUnits = leftUnits - rightKnownUnits;
    if (targetUnits < 3 || targetUnits > 24) continue;
    if (grade === "1-2" && tier === "Mudah" && (targetUnits < 4 || targetUnits > 6)) {
      continue;
    }
    if (grade === "1-2" && tier === "Sedang" && (targetUnits < 6 || targetUnits > 10)) {
      continue;
    }

    const optFruitA = f1;
    const optFruitB = f2;
    const vA = values[optFruitA] ?? 2;
    const vB = values[optFruitB] ?? 3;

    const correctCombo = buildComboForUnits(
      targetUnits,
      optFruitA,
      vA,
      optFruitB,
      vB,
      requireMixed,
      rng,
    );
    if (!correctCombo) continue;

    const deltas = shuffleDeterministic([-2, -1, 1, 2], guard + idx);
    let wrong1: FruitStack[] | null = null;
    let w1Units = 0;
    for (const d of deltas) {
      if (targetUnits + d < 2) continue;
      const cand = buildComboForUnits(
        targetUnits + d,
        optFruitA,
        vA,
        optFruitB,
        vB,
        requireMixed,
        rng,
      );
      if (cand) {
        wrong1 = cand;
        w1Units = targetUnits + d;
        break;
      }
    }
    if (!wrong1) continue;

    let wrong2: FruitStack[] | null = null;
    let w2Units = 0;
    for (const d of deltas) {
      if (targetUnits + d < 2 || targetUnits + d === w1Units) continue;
      const cand = buildComboForUnits(
        targetUnits + d,
        optFruitA,
        vA,
        optFruitB,
        vB,
        requireMixed,
        rng,
      );
      if (cand) {
        wrong2 = cand;
        w2Units = targetUnits + d;
        break;
      }
    }
    if (!wrong2) continue;

    const sig = `${grade}|${stackSignature(questionLeft)}|${stackSignature(
      questionRightKnown,
    )}|${vA},${vB}|${targetUnits}`;
    if (seen.has(sig)) continue;

    const rawChoices = shuffleDeterministic(
      [
        { items: correctCombo, totalUnits: targetUnits, isCorrect: true },
        { items: wrong1, totalUnits: w1Units, isCorrect: false },
        { items: wrong2, totalUnits: w2Units, isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: FruitOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], items: ch.items, totalUnits: ch.totalUnits };
    });

    const leftText = formatStacksText(questionLeft);
    const rightKnownText =
      questionRightKnown.length > 0
        ? ` - ${formatStacksText(questionRightKnown)} (${rightKnownUnits})`
        : "";
    const explanationText = `${leftText} = ${leftUnits} 🍊${rightKnownText} → target = ${targetUnits} 🍊 (${formatStacksText(correctCombo)}).`;

    seen.add(sig);
    list.push({
      id: `tbz2-${grade}-${list.length + 1}`,
      tier,
      values,
      clues,
      questionLeft,
      questionRightKnown,
      targetUnits,
      options,
      correctLabel,
      explanationText,
      pythonToast: `target == ${targetUnits}  # ${formatStacksText(correctCombo)} == ${targetUnits} 🍊`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, FruitBalanceQuestion[]> = {
  "1-2": generateFruitBalanceQuestions("1-2"),
  "3-4": generateFruitBalanceQuestions("3-4"),
  "5-6": generateFruitBalanceQuestions("5-6"),
};

function countFruits(stacks: FruitStack[]): number {
  return stacks.reduce((acc, s) => acc + s.count, 0);
}

function countSpecificFruit(stacks: FruitStack[], fruit: FruitId): number {
  return stacks
    .filter((s) => s.fruit === fruit)
    .reduce((acc, s) => acc + s.count, 0);
}

function buildStage2FruitQuestions(grade: GradeLevel): FruitLogicQuestion[] {
  if (grade === "1-2") {
    const values: Partial<Record<FruitId, number>> = {
      orange: 1,
      watermelon: 2,
      apple: 3,
    };
    const clues: ScaleClue[] = [
      {
        left: [{ fruit: "watermelon", count: 1 }],
        right: [{ fruit: "orange", count: 2 }],
      },
      {
        left: [{ fruit: "apple", count: 1 }],
        right: [{ fruit: "orange", count: 3 }],
      },
    ];

    const q1a: FruitStack[] = [{ fruit: "apple", count: 2 }];
    const q1b: FruitStack[] = [
      { fruit: "watermelon", count: 2 },
      { fruit: "orange", count: 2 },
    ];
    const q1c: FruitStack[] = [
      { fruit: "watermelon", count: 1 },
      { fruit: "orange", count: 3 },
    ];

    const q2a: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "watermelon", count: 2 },
    ];
    const q2b: FruitStack[] = [
      { fruit: "watermelon", count: 2 },
      { fruit: "orange", count: 2 },
    ];
    const q2c: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "orange", count: 2 },
    ];

    const q3a: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "watermelon", count: 1 },
      { fruit: "orange", count: 1 },
    ];
    const q3b: FruitStack[] = [{ fruit: "apple", count: 2 }];
    const q3c: FruitStack[] = [
      { fruit: "watermelon", count: 3 },
      { fruit: "orange", count: 1 },
    ];

    const q4Left: FruitStack[] = [
      { fruit: "watermelon", count: 2 },
      { fruit: "orange", count: 2 },
    ];
    const q4a: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "watermelon", count: 2 },
    ];
    const q4b: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "watermelon", count: 1 },
    ];
    const q4c: FruitStack[] = [{ fruit: "apple", count: 2 }];

    const q5Left: FruitStack[] = [
      { fruit: "apple", count: 1 },
      { fruit: "watermelon", count: 1 },
    ];
    const q5a: FruitStack[] = [{ fruit: "apple", count: 2 }];
    const q5b: FruitStack[] = [
      { fruit: "watermelon", count: 1 },
      { fruit: "orange", count: 3 },
    ];
    const q5c: FruitStack[] = [
      { fruit: "watermelon", count: 2 },
      { fruit: "apple", count: 1 },
    ];

    const mkQ1 = (items: FruitStack[]): FruitLogicCheck[] => {
      const u = sumStacks(items, values);
      const wm = countSpecificFruit(items, "watermelon");
      return [
        { label: `Berat = ${u} jeruk (== 6)`, passed: u === 6 },
        { label: `Ada semangka (${wm} buah >= 1)`, passed: wm >= 1 },
      ];
    };
    const mkQ2 = (items: FruitStack[]): FruitLogicCheck[] => {
      const u = sumStacks(items, values);
      const cnt = countFruits(items);
      return [
        { label: `Berat = ${u} jeruk (> 5)`, passed: u > 5 },
        { label: `Jumlah buah = ${cnt} buah (== 3)`, passed: cnt === 3 },
      ];
    };
    const mkQ3 = (items: FruitStack[]): FruitLogicCheck[] => {
      const u = sumStacks(items, values);
      const ap = countSpecificFruit(items, "apple");
      return [
        { label: `Berat = ${u} jeruk (== 8)`, passed: u === 8 },
        { label: `Memiliki ${ap} apel (== 2)`, passed: ap === 2 },
      ];
    };

    return [
      {
        id: "tbz2-12-logic-1",
        keyword: "DAN",
        values,
        clues,
        questionParts: [
          { text: "Pilih piringan buah yang nilainya sama dengan 6 jeruk " },
          { text: "DAN", badge: "DAN" },
          { text: " memiliki setidaknya 1 semangka." },
        ],
        options: [
          { label: "a", items: q1a, totalUnits: 6, checks: mkQ1(q1a) },
          { label: "b", items: q1b, totalUnits: 6, checks: mkQ1(q1b) },
          { label: "c", items: q1c, totalUnits: 5, checks: mkQ1(q1c) },
        ],
        correctLabel: "b",
        wrongHint: "DAN butuh KEDUANYA benar: berat == 6 jeruk DAN ada semangka!",
        pythonToast: '(berat == 6) and ("🍉" in piringan)  # True!',
      },
      {
        id: "tbz2-12-logic-2",
        keyword: "DAN",
        values,
        clues,
        questionParts: [
          { text: "Pilih piringan buah yang nilainya lebih dari 5 jeruk " },
          { text: "DAN", badge: "DAN" },
          { text: " jumlah total buah di piringan tepat 3 buah." },
        ],
        options: [
          { label: "a", items: q2a, totalUnits: 7, checks: mkQ2(q2a) },
          { label: "b", items: q2b, totalUnits: 6, checks: mkQ2(q2b) },
          { label: "c", items: q2c, totalUnits: 5, checks: mkQ2(q2c) },
        ],
        correctLabel: "a",
        wrongHint: "Pastikan berat > 5 jeruk DAN jumlah buah di piringan tepat 3 buah!",
        pythonToast: "(berat > 5) and (len(buah) == 3)  # 7 > 5 & 3 buah!",
      },
      {
        id: "tbz2-12-logic-3",
        keyword: "ATAU",
        values,
        clues,
        questionParts: [
          { text: "Pilih piringan buah yang nilainya sama dengan 8 jeruk " },
          { text: "ATAU", badge: "ATAU" },
          { text: " memiliki 2 buah apel." },
        ],
        options: [
          { label: "a", items: q3a, totalUnits: 6, checks: mkQ3(q3a) },
          { label: "b", items: q3b, totalUnits: 6, checks: mkQ3(q3b) },
          { label: "c", items: q3c, totalUnits: 7, checks: mkQ3(q3c) },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! 2 apel memenuhi syarat kedua.",
        pythonToast: "(berat == 8) or (apel == 2)  # True!",
      },
      {
        id: "tbz2-12-logic-4",
        keyword: "JANJI",
        values,
        clues,
        caseLeft: q4Left,
        ruleText:
          "JIKA berat piringan kiri lebih dari 5 jeruk, MAKA pilih piringan kanan yang bernilai 7 jeruk. JIKA tidak, pilih yang bernilai 5 jeruk.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", piringan kanan mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            items: q4a,
            totalUnits: 7,
            checks: [
              { label: "Piringan kiri = 6 jeruk (> 5) → target 7 jeruk", passed: true },
              { label: "Berat pilihan a = 7 jeruk", passed: true },
            ],
          },
          {
            label: "b",
            items: q4b,
            totalUnits: 5,
            checks: [
              { label: "Piringan kiri = 6 jeruk (> 5) → target 7 jeruk", passed: true },
              { label: "Berat pilihan b = 5 jeruk (seharusnya 7)", passed: false },
            ],
          },
          {
            label: "c",
            items: q4c,
            totalUnits: 6,
            checks: [
              { label: "Piringan kiri = 6 jeruk (> 5) → target 7 jeruk", passed: true },
              { label: "Berat pilihan c = 6 jeruk (seharusnya 7)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Piringan kiri = 6 jeruk (> 5), jadi pilih piringan kanan bernilai 7 jeruk!",
        pythonToast: "if kiri > 5: kanan = 7  # 1 apel + 2 semangka = 7!",
      },
      {
        id: "tbz2-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        values,
        clues,
        caseLeft: q5Left,
        ruleText:
          "JIKA di piringan kiri ada apel DAN total beratnya kurang dari 6 jeruk, MAKA pilih piringan kanan bernilai 6 jeruk. JIKA tidak, pilih yang bernilai 8 jeruk.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", piringan kanan mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            items: q5a,
            totalUnits: 6,
            checks: [
              { label: "Kiri ada apel & berat 5 (< 6) → target 6 jeruk", passed: true },
              { label: "Berat pilihan a = 6 jeruk", passed: true },
            ],
          },
          {
            label: "b",
            items: q5b,
            totalUnits: 5,
            checks: [
              { label: "Kiri ada apel & berat 5 (< 6) → target 6 jeruk", passed: true },
              { label: "Berat pilihan b = 5 jeruk (seharusnya 6)", passed: false },
            ],
          },
          {
            label: "c",
            items: q5c,
            totalUnits: 7,
            checks: [
              { label: "Kiri ada apel & berat 5 (< 6) → target 6 jeruk", passed: true },
              { label: "Berat pilihan c = 7 jeruk (seharusnya 6)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Piringan kiri ada apel DAN beratnya 5 (< 6), jadi target kanan = 6 jeruk!",
        pythonToast: 'if ("🍎" in kiri) and kiri < 6: kanan = 6  # True!',
      },
    ];
  }

  // Kelas 3-4 & 5-6: 3 chained clue scales with larger fruit values
  const wmVal = grade === "3-4" ? 2 : 3;
  const apVal = wmVal * 2;
  const pnVal = grade === "3-4" ? 5 : 7;
  const values: Partial<Record<FruitId, number>> = {
    orange: 1,
    watermelon: wmVal,
    apple: apVal,
    pineapple: pnVal,
  };
  const clues: ScaleClue[] = [
    {
      left: [{ fruit: "watermelon", count: 1 }],
      right: [{ fruit: "orange", count: wmVal }],
    },
    {
      left: [{ fruit: "apple", count: 1 }],
      right: [{ fruit: "watermelon", count: 2 }],
    },
    {
      left: [{ fruit: "pineapple", count: 1 }],
      right: [{ fruit: "orange", count: pnVal }],
    },
  ];

  const q1Target = grade === "3-4" ? 10 : 14;
  const q1a: FruitStack[] =
    grade === "3-4"
      ? [
          { fruit: "apple", count: 2 },
          { fruit: "watermelon", count: 1 },
        ]
      : [
          { fruit: "apple", count: 2 },
          { fruit: "orange", count: 2 },
        ];
  const q1b: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
    { fruit: "orange", count: 1 },
  ];
  const q1c: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "watermelon", count: 2 },
  ];

  const q2Min = grade === "3-4" ? 9 : 13;
  const q2a: FruitStack[] = [
    { fruit: "pineapple", count: 2 },
    { fruit: "watermelon", count: 1 },
  ];
  const q2b: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
    { fruit: "orange", count: 2 },
  ];
  const q2c: FruitStack[] = [
    { fruit: "apple", count: 1 },
    { fruit: "watermelon", count: 2 },
    { fruit: "orange", count: 1 },
  ];

  const q3Target = grade === "3-4" ? 14 : 20;
  const q3a: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
    { fruit: "watermelon", count: 1 },
  ];
  const q3b: FruitStack[] = [{ fruit: "pineapple", count: 2 }];
  const q3c: FruitStack[] = [{ fruit: "apple", count: 3 }];

  const q4Threshold = grade === "3-4" ? 8 : 11;
  const q4TrueTarget = grade === "3-4" ? 11 : 16;
  const q4FalseTarget = grade === "3-4" ? 8 : 12;
  const q4Left: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
  ];
  const q4a: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
    { fruit: "watermelon", count: 1 },
  ];
  const q4b: FruitStack[] = [{ fruit: "apple", count: 2 }];
  const q4c: FruitStack[] = [{ fruit: "pineapple", count: 2 }];

  const q5Limit = grade === "3-4" ? 8 : 12;
  const q5TrueTarget = grade === "3-4" ? 10 : 14;
  const q5FalseTarget = grade === "3-4" ? 12 : 18;
  const q5Left: FruitStack[] = [
    { fruit: "apple", count: 1 },
    { fruit: "watermelon", count: 1 },
  ];
  const q5a: FruitStack[] = [{ fruit: "pineapple", count: 2 }];
  const q5b: FruitStack[] = [
    { fruit: "pineapple", count: 1 },
    { fruit: "apple", count: 1 },
  ];
  const q5c: FruitStack[] = [{ fruit: "apple", count: 3 }];

  return [
    {
      id: `tbz2-${grade}-logic-1`,
      keyword: "DAN",
      values,
      clues,
      questionParts: [
        {
          text: `Pilih piringan buah yang nilainya sama dengan ${q1Target} jeruk `,
        },
        { text: "DAN", badge: "DAN" },
        { text: " memiliki setidaknya 1 nanas." },
      ],
      options: [q1a, q1b, q1c].map((items, idx) => {
        const u = sumStacks(items, values);
        const pn = countSpecificFruit(items, "pineapple");
        return {
          label: (["a", "b", "c"] as const)[idx],
          items,
          totalUnits: u,
          checks: [
            { label: `Berat = ${u} jeruk (== ${q1Target})`, passed: u === q1Target },
            { label: `Ada nanas (${pn} buah >= 1)`, passed: pn >= 1 },
          ],
        };
      }),
      correctLabel: "b",
      wrongHint: `DAN butuh KEDUANYA benar: berat == ${q1Target} jeruk DAN ada nanas!`,
      pythonToast: `(berat == ${q1Target}) and ("🍍" in piringan)  # True!`,
    },
    {
      id: `tbz2-${grade}-logic-2`,
      keyword: "DAN",
      values,
      clues,
      questionParts: [
        {
          text: `Pilih piringan buah yang nilainya lebih dari ${q2Min} jeruk `,
        },
        { text: "DAN", badge: "DAN" },
        { text: " jumlah total buah di piringan tepat 3 buah." },
      ],
      options: [q2a, q2b, q2c].map((items, idx) => {
        const u = sumStacks(items, values);
        const cnt = countFruits(items);
        return {
          label: (["a", "b", "c"] as const)[idx],
          items,
          totalUnits: u,
          checks: [
            { label: `Berat = ${u} jeruk (> ${q2Min})`, passed: u > q2Min },
            { label: `Jumlah buah = ${cnt} buah (== 3)`, passed: cnt === 3 },
          ],
        };
      }),
      correctLabel: "a",
      wrongHint: `Pastikan berat > ${q2Min} jeruk DAN jumlah buah tepat 3 buah!`,
      pythonToast: `(berat > ${q2Min}) and (len(buah) == 3)  # True!`,
    },
    {
      id: `tbz2-${grade}-logic-3`,
      keyword: "ATAU",
      values,
      clues,
      questionParts: [
        {
          text: `Pilih piringan buah yang nilainya sama dengan ${q3Target} jeruk `,
        },
        { text: "ATAU", badge: "ATAU" },
        { text: " memiliki 2 buah nanas." },
      ],
      options: [q3a, q3b, q3c].map((items, idx) => {
        const u = sumStacks(items, values);
        const pn = countSpecificFruit(items, "pineapple");
        return {
          label: (["a", "b", "c"] as const)[idx],
          items,
          totalUnits: u,
          checks: [
            { label: `Berat = ${u} jeruk (== ${q3Target})`, passed: u === q3Target },
            { label: `Memiliki ${pn} nanas (== 2)`, passed: pn === 2 },
          ],
        };
      }),
      correctLabel: "b",
      wrongHint: "ATAU cukup salah satu benar! 2 nanas memenuhi syarat kedua.",
      pythonToast: `(berat == ${q3Target}) or (nanas == 2)  # True!`,
    },
    {
      id: `tbz2-${grade}-logic-4`,
      keyword: "JANJI",
      values,
      clues,
      caseLeft: q4Left,
      ruleText: `JIKA berat piringan kiri lebih dari ${q4Threshold} jeruk, MAKA pilih piringan kanan yang bernilai ${q4TrueTarget} jeruk. JIKA tidak, pilih yang bernilai ${q4FalseTarget} jeruk.`,
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", piringan kanan mana yang tepat?" },
      ],
      options: [q4a, q4b, q4c].map((items, idx) => {
        const u = sumStacks(items, values);
        const leftU = sumStacks(q4Left, values);
        return {
          label: (["a", "b", "c"] as const)[idx],
          items,
          totalUnits: u,
          checks: [
            {
              label: `Piringan kiri = ${leftU} jeruk (> ${q4Threshold}) → target ${q4TrueTarget} jeruk`,
              passed: true,
            },
            {
              label: `Berat pilihan = ${u} jeruk`,
              passed: u === q4TrueTarget,
            },
          ],
        };
      }),
      correctLabel: "a",
      wrongHint: `Piringan kiri > ${q4Threshold} jeruk, jadi pilih piringan kanan bernilai ${q4TrueTarget} jeruk!`,
      pythonToast: `if kiri > ${q4Threshold}: kanan = ${q4TrueTarget}  # True!`,
    },
    {
      id: `tbz2-${grade}-logic-5`,
      keyword: "JANJI",
      extraKeyword: "DAN",
      values,
      clues,
      caseLeft: q5Left,
      ruleText: `JIKA di piringan kiri ada apel DAN total beratnya kurang dari ${q5Limit} jeruk, MAKA pilih piringan kanan bernilai ${q5TrueTarget} jeruk. JIKA tidak, pilih yang bernilai ${q5FalseTarget} jeruk.`,
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", piringan kanan mana yang tepat?" },
      ],
      options: [q5a, q5b, q5c].map((items, idx) => {
        const u = sumStacks(items, values);
        const leftU = sumStacks(q5Left, values);
        return {
          label: (["a", "b", "c"] as const)[idx],
          items,
          totalUnits: u,
          checks: [
            {
              label: `Kiri ada apel & berat ${leftU} (< ${q5Limit}) → target ${q5TrueTarget} jeruk`,
              passed: true,
            },
            {
              label: `Berat pilihan = ${u} jeruk`,
              passed: u === q5TrueTarget,
            },
          ],
        };
      }),
      correctLabel: "a",
      wrongHint: `Piringan kiri ada apel DAN beratnya < ${q5Limit} jeruk, jadi target kanan = ${q5TrueTarget} jeruk!`,
      pythonToast: `if ("🍎" in kiri) and kiri < ${q5Limit}: kanan = ${q5TrueTarget}  # True!`,
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, FruitLogicQuestion[]> = {
  "1-2": buildStage2FruitQuestions("1-2"),
  "3-4": buildStage2FruitQuestions("3-4"),
  "5-6": buildStage2FruitQuestions("5-6"),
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

const FruitCluster: React.FC<{ stacks: FruitStack[]; compact?: boolean }> = ({
  stacks,
  compact = false,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-center gap-0.5">
      {stacks.map((st, sIdx) =>
        Array.from({ length: st.count }, (_, i) => (
          <span
            key={`${st.fruit}-${sIdx}-${i}`}
            className={
              compact
                ? "text-lg leading-none sm:text-xl"
                : "text-xl leading-none sm:text-2xl"
            }
            aria-label={FRUITS[st.fruit].name}
          >
            {FRUITS[st.fruit].emoji}
          </span>
        )),
      )}
    </div>
  );
};

interface BalanceScaleProps {
  leftContent: React.ReactNode;
  rightContent: React.ReactNode;
  compact?: boolean;
  highlight?: boolean;
}

export const BalanceScale: React.FC<BalanceScaleProps> = ({
  leftContent,
  rightContent,
  compact = false,
  highlight = false,
}) => {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border-2 px-3 py-2.5 transition-all ${
        highlight
          ? "border-emerald-400 bg-emerald-50/90 ring-2 ring-emerald-200"
          : "border-sky-200 bg-white/95"
      }`}
    >
      {/* Pans sitting on beam */}
      <div className="flex w-full items-end justify-between gap-2">
        <div
          className={`flex flex-1 flex-col items-center justify-end rounded-xl border-2 border-amber-400 bg-[#FCD34D]/25 px-2 py-1.5 ${
            compact ? "min-h-[42px]" : "min-h-[54px]"
          }`}
        >
          {leftContent}
        </div>
        <span className="pb-2 text-base font-black text-[#1E3A5F]">=</span>
        <div
          className={`flex flex-1 flex-col items-center justify-end rounded-xl border-2 border-amber-400 bg-[#FCD34D]/25 px-2 py-1.5 ${
            compact ? "min-h-[42px]" : "min-h-[54px]"
          }`}
        >
          {rightContent}
        </div>
      </div>

      {/* Inline SVG Balanced Scale Stand */}
      <svg
        viewBox="0 0 220 34"
        className={compact ? "h-6 w-40" : "h-8 w-52"}
        aria-hidden="true"
      >
        {/* Golden pan supports */}
        <rect x="26" y="0" width="48" height="4" rx="2" fill="#FCD34D" />
        <rect x="146" y="0" width="48" height="4" rx="2" fill="#FCD34D" />
        {/* Balanced horizontal beam */}
        <rect x="22" y="5" width="176" height="5" rx="2.5" fill="#1E3A5F" />
        {/* Fulcrum triangle + dark blue stand */}
        <polygon points="110,8 96,28 124,28" fill="#1E3A5F" />
        <rect x="78" y="27" width="64" height="5" rx="2.5" fill="#1E3A5F" />
      </svg>
    </div>
  );
};

interface TimbanganBuahZ2MissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TimbanganBuahZ2Mission: React.FC<TimbanganBuahZ2MissionProps> = ({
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
    return scores["timbangan-buah-z2"] ?? 0;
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

  const handleSelectOption = (opt: FruitOption) => {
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
        `Pilihan ${opt.label.toUpperCase()} (${formatStacksText(opt.items)}) bernilai ${opt.totalUnits} 🍊, belum seimbang dengan ${currentQ.targetUnits} 🍊!`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: FruitLogicOption) => {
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
      saveGameBestScore("timbangan-buah-z2", score);
      try {
        window.localStorage.setItem(
          `nalarkode:timbangan-buah-z2:stage2:${gradeLevel}`,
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

  const solvedOpt =
    isSolvedStep && currentQ
      ? currentQ.options.find((o) => o.label === currentQ.correctLabel)
      : null;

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
              ? "border-amber-400 bg-amber-100 text-amber-950 shadow-xs ring-2 ring-amber-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Timbangan Buah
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
      <div className="rounded-2xl border-2 border-amber-100 bg-gradient-to-r from-amber-50 via-sky-50/70 to-emerald-50 p-3 shadow-sm">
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
                key={`tbz2-dot-${qIdx + 1}`}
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
                        : "bg-amber-500 text-white ring-2 ring-amber-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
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
            ⚖️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Timbangan Buah Seimbang!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menukar &amp; menyamakan nilai buah dengan{" "}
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

            <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-slate-600">
              Timbangan Acuan
            </p>
            <div
              className={`mb-3 grid gap-2.5 ${
                currentLogicQ.clues.length === 3
                  ? "grid-cols-1 sm:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {currentLogicQ.clues.map((clue, cIdx) => (
                <BalanceScale
                  key={`logic-clue-${cIdx}`}
                  compact
                  leftContent={<FruitCluster stacks={clue.left} compact />}
                  rightContent={<FruitCluster stacks={clue.right} compact />}
                />
              ))}
            </div>

            {currentLogicQ.caseLeft && (
              <div className="mb-3">
                <p className="mb-1.5 text-center text-[11px] font-black uppercase tracking-wide text-amber-800">
                  Timbangan Kasus
                </p>
                <div className="mx-auto max-w-md">
                  <BalanceScale
                    highlight={isSolvedStep}
                    leftContent={<FruitCluster stacks={currentLogicQ.caseLeft} />}
                    rightContent={
                      isSolvedStep ? (
                        (() => {
                          const solved = currentLogicQ.options.find(
                            (o) => o.label === currentLogicQ.correctLabel,
                          );
                          return solved ? (
                            <FruitCluster stacks={solved.items} />
                          ) : null;
                        })()
                      ) : (
                        <span className="inline-flex h-9 w-9 animate-pulse items-center justify-center rounded-xl border-2 border-slate-800 bg-amber-200 text-xl font-black text-amber-950">
                          ?
                        </span>
                      )
                    }
                  />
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

          {/* 3 Fruit Combination Cards */}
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
                  className={`group flex min-h-[88px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex items-center justify-center py-1">
                    <FruitCluster stacks={opt.items} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Per-condition ✓ / ✗ breakdown + orange unit conversion */}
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
                    Konversi pilihan {chosenOpt.label.toUpperCase()}:{" "}
                    {formatStacksText(chosenOpt.items)} = {chosenOpt.totalUnits} 🍊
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
          {/* Clue Scales */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Timbangan Buah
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

            <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-slate-600">
              Timbangan Petunjuk
            </p>
            <div
              className={`grid gap-2.5 ${
                currentQ.clues.length === 3
                  ? "grid-cols-1 sm:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {currentQ.clues.map((clue, cIdx) => (
                <BalanceScale
                  key={`clue-${cIdx}`}
                  compact
                  leftContent={<FruitCluster stacks={clue.left} compact />}
                  rightContent={<FruitCluster stacks={clue.right} compact />}
                />
              ))}
            </div>

            {/* Question Scale */}
            <div className="mt-4">
              <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-amber-800">
                Timbangan Pertanyaan
              </p>
              <div className="mx-auto max-w-md">
                <BalanceScale
                  highlight={isSolvedStep}
                  leftContent={<FruitCluster stacks={currentQ.questionLeft} />}
                  rightContent={
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {currentQ.questionRightKnown.length > 0 && (
                        <>
                          <FruitCluster stacks={currentQ.questionRightKnown} />
                          <span className="text-lg font-black text-slate-700">
                            +
                          </span>
                        </>
                      )}
                      {isSolvedStep && solvedOpt ? (
                        <FruitCluster stacks={solvedOpt.items} />
                      ) : (
                        <span className="inline-flex h-9 w-9 animate-pulse items-center justify-center rounded-xl border-2 border-slate-800 bg-amber-200 text-xl font-black text-amber-950">
                          ?
                        </span>
                      )}
                    </div>
                  }
                />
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

          {/* 3 Fruit Combination Cards (no counting text before answering!) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-amber-300 hover:bg-amber-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-amber-400 border-b-4 bg-amber-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[88px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-amber-100 text-amber-900 group-hover:bg-amber-200"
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

                  <div className="flex items-center justify-center py-1">
                    <FruitCluster stacks={opt.items} />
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
