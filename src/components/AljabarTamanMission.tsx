import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type GardenIconId =
  | "flower"
  | "ladybug"
  | "watering"
  | "butterfly"
  | "leaf"
  | "mushroom"
  | "bee";

const ALL_GARDEN_ICONS: GardenIconId[] = [
  "flower",
  "ladybug",
  "watering",
  "butterfly",
  "leaf",
  "mushroom",
  "bee",
];

const GARDEN_NAMES: Record<GardenIconId, string> = {
  flower: "Bunga",
  ladybug: "Kepik",
  watering: "Penyiram",
  butterfly: "Kupu-kupu",
  leaf: "Daun",
  mushroom: "Jamur",
  bee: "Lebah",
};

const GardenIconView: React.FC<{ icon: GardenIconId; sizeClass?: string }> = ({
  icon,
  sizeClass = "h-7 w-7 sm:h-8 sm:w-8",
}) => {
  if (icon === "watering") {
    return (
      <svg
        viewBox="0 0 48 48"
        className={sizeClass}
        aria-label="Penyiram"
      >
        {/* Handle */}
        <path
          d="M14 20 C6 20, 6 34, 15 34"
          fill="none"
          stroke="#0284C7"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Spout */}
        <path
          d="M31 28 L42 16 L45 19 L33 34 Z"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Sprinkler head */}
        <ellipse cx="43.5" cy="17.5" rx="3" ry="4" transform="rotate(-45 43.5 17.5)" fill="#FACC15" stroke="#854D0E" strokeWidth="1.5" />
        {/* Can body */}
        <rect
          x="14"
          y="18"
          width="19"
          height="20"
          rx="4"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="2.2"
        />
        <rect x="17" y="14" width="13" height="5" rx="2" fill="#0EA5E9" stroke="#0369A1" strokeWidth="1.8" />
      </svg>
    );
  }

  const emojiMap: Record<Exclude<GardenIconId, "watering">, string> = {
    flower: "🌸",
    ladybug: "🐞",
    butterfly: "🦋",
    leaf: "🍃",
    mushroom: "🍄",
    bee: "🐝",
  };

  return (
    <span
      className={`inline-flex items-center justify-center leading-none ${
        sizeClass.includes("h-6") ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
      }`}
      aria-label={GARDEN_NAMES[icon]}
    >
      {emojiMap[icon]}
    </span>
  );
};

interface EquationTerm {
  icon: GardenIconId;
  op?: "+" | "-"; // operator BEFORE this term (first term has none)
  coeff?: number; // optional multiplier like 2x
}

interface EquationRow {
  terms: EquationTerm[];
  rhs: number | null; // null for the question row (= ?)
}

interface GardenOption {
  label: "a" | "b" | "c";
  value: number;
}

interface GardenAlgebraQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  values: Partial<Record<GardenIconId, number>>;
  rows: EquationRow[]; // clue rows + last row is question (rhs === null)
  answer: number;
  options: GardenOption[];
  correctLabel: "a" | "b" | "c";
  stepBreakdown: string[];
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface GardenLogicCheck {
  label: string;
  passed: boolean;
}

interface GardenLogicOption {
  label: "a" | "b" | "c";
  icons?: GardenIconId[];
  numericValue?: number;
  sum: number;
  checks: GardenLogicCheck[];
}

interface GardenLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  refValues: Array<{ icon: GardenIconId; value: number }>;
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: GardenLogicOption[];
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

function evalTerms(
  terms: EquationTerm[],
  values: Partial<Record<GardenIconId, number>>,
): number {
  return terms.reduce((acc, t, idx) => {
    const v = (values[t.icon] ?? 0) * (t.coeff ?? 1);
    if (idx === 0) return v;
    return t.op === "-" ? acc - v : acc + v;
  }, 0);
}

function buildWorksheetQ1(): GardenAlgebraQuestion {
  const values: Partial<Record<GardenIconId, number>> = {
    flower: 5,
    ladybug: 8,
    watering: 6,
  };
  const rows: EquationRow[] = [
    { terms: [{ icon: "flower" }, { icon: "flower", op: "+" }], rhs: 10 },
    { terms: [{ icon: "ladybug" }, { icon: "flower", op: "+" }], rhs: 13 },
    { terms: [{ icon: "watering" }, { icon: "ladybug", op: "+" }], rhs: 14 },
    {
      terms: [
        { icon: "flower" },
        { icon: "watering", op: "+" },
        { icon: "ladybug", op: "+" },
      ],
      rhs: null,
    },
  ];
  return {
    id: "at-12-1",
    tier: "Mudah",
    values,
    rows,
    answer: 19,
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 19 },
      { label: "c", value: 20 },
    ],
    correctLabel: "b",
    stepBreakdown: [
      "Baris 1: 🌸 + 🌸 = 10 → 🌸 = 5",
      "Baris 2: 🐞 + 5 = 13 → 🐞 = 8",
      "Baris 3: Penyiram + 8 = 14 → Penyiram = 6",
      "Pertanyaan: 5 + 6 + 8 = 19",
    ],
    pythonToast: "bunga=5; kepik=8; penyiram=6  # 5 + 6 + 8 == 19!",
  };
}

function generateGardenQuestions(grade: GradeLevel): GardenAlgebraQuestion[] {
  const list: GardenAlgebraQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 64022 : grade === "3-4" ? 84022 : 94022;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 9000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    const icons = shuffleDeterministic(ALL_GARDEN_ICONS, guard + idx * 7).slice(
      0,
      4,
    );
    const [A, B, C, D] = icons;

    const values: Partial<Record<GardenIconId, number>> = {};
    let clueRows: EquationRow[] = [];
    let qRow: EquationRow = { terms: [], rhs: null };
    let stepBreakdown: string[] = [];

    if (grade === "1-2") {
      const minV = tier === "Mudah" ? 2 : 3;
      const maxV = tier === "Mudah" ? 8 : 10;
      const vA = randInt(minV, maxV);
      const vB = randInt(minV, maxV);
      const vC = randInt(minV, maxV);
      if (vA === vB || vB === vC || vA === vC) continue;
      values[A] = vA;
      values[B] = vB;
      values[C] = vC;

      const row1Terms: EquationTerm[] =
        tier === "Sedang" && rng() < 0.5
          ? [{ icon: A }, { icon: A, op: "+" }, { icon: A, op: "+" }]
          : [{ icon: A }, { icon: A, op: "+" }];
      const row2Terms: EquationTerm[] = [{ icon: B }, { icon: A, op: "+" }];
      const row3Terms: EquationTerm[] = [{ icon: C }, { icon: B, op: "+" }];

      clueRows = [
        { terms: row1Terms, rhs: evalTerms(row1Terms, values) },
        { terms: row2Terms, rhs: evalTerms(row2Terms, values) },
        { terms: row3Terms, rhs: evalTerms(row3Terms, values) },
      ];

      if (tier === "Susah" && rng() < 0.55) {
        qRow = {
          terms: [{ icon: B }, { icon: C, op: "+" }, { icon: A, op: "-" }],
          rhs: null,
        };
      } else if (tier === "Susah") {
        qRow = {
          terms: [{ icon: A }, { icon: A, op: "+" }, { icon: B, op: "+" }],
          rhs: null,
        };
      } else {
        qRow = {
          terms: [{ icon: A }, { icon: C, op: "+" }, { icon: B, op: "+" }],
          rhs: null,
        };
      }

      const ans = evalTerms(qRow.terms, values);
      stepBreakdown = [
        `${GARDEN_NAMES[A]} = ${vA}, ${GARDEN_NAMES[B]} = ${vB}, ${GARDEN_NAMES[C]} = ${vC}`,
        `Hasil akhir = ${ans}`,
      ];
    } else if (grade === "3-4") {
      const vA = randInt(3, 12);
      const vB = randInt(3, 12);
      const vC = randInt(3, 12);
      const vD = randInt(3, 12);
      if (new Set([vA, vB, vC, vD]).size < 4) continue;
      values[A] = vA;
      values[B] = vB;
      values[C] = vC;

      if (tier === "Mudah") {
        const r1: EquationTerm[] = [{ icon: A }, { icon: A, op: "+" }];
        const useSub2 = vB > vA && rng() < 0.5;
        const r2: EquationTerm[] = useSub2
          ? [{ icon: B }, { icon: A, op: "-" }]
          : [{ icon: B }, { icon: A, op: "+" }];
        const useSub3 = vC > vB && rng() < 0.5;
        const r3: EquationTerm[] = useSub3
          ? [{ icon: C }, { icon: B, op: "-" }]
          : [{ icon: C }, { icon: B, op: "+" }];
        clueRows = [
          { terms: r1, rhs: evalTerms(r1, values) },
          { terms: r2, rhs: evalTerms(r2, values) },
          { terms: r3, rhs: evalTerms(r3, values) },
        ];
        qRow = {
          terms: [{ icon: A }, { icon: B, op: "+" }, { icon: C, op: "+" }],
          rhs: null,
        };
        const ans = evalTerms(qRow.terms, values);
        stepBreakdown = [
          `${GARDEN_NAMES[A]} = ${vA}, ${GARDEN_NAMES[B]} = ${vB}, ${GARDEN_NAMES[C]} = ${vC}`,
          `Hasil akhir = ${ans}`,
        ];
      } else if (tier === "Sedang") {
        values[D] = vD;
        const r1: EquationTerm[] = [{ icon: A }, { icon: A, op: "+" }];
        const r2: EquationTerm[] = [{ icon: B }, { icon: A, op: "+" }];
        const r3: EquationTerm[] = [{ icon: C }, { icon: B, op: "+" }];
        const r4: EquationTerm[] = [{ icon: D }, { icon: C, op: "+" }];
        clueRows = [
          { terms: r1, rhs: evalTerms(r1, values) },
          { terms: r2, rhs: evalTerms(r2, values) },
          { terms: r3, rhs: evalTerms(r3, values) },
          { terms: r4, rhs: evalTerms(r4, values) },
        ];
        qRow = {
          terms: [
            { icon: A },
            { icon: B, op: "+" },
            { icon: C, op: "+" },
            { icon: D, op: "+" },
          ],
          rhs: null,
        };
        const ans = evalTerms(qRow.terms, values);
        stepBreakdown = [
          `${GARDEN_NAMES[A]}=${vA}, ${GARDEN_NAMES[B]}=${vB}, ${GARDEN_NAMES[C]}=${vC}, ${GARDEN_NAMES[D]}=${vD}`,
          `Hasil akhir = ${ans}`,
        ];
      } else {
        // Susah: multiplier in question row (2xA + B + C or A + B + B - C)
        values[D] = vD;
        const r1: EquationTerm[] = [{ icon: A }, { icon: A, op: "+" }];
        const r2: EquationTerm[] = [{ icon: B }, { icon: A, op: "+" }];
        const r3: EquationTerm[] = [{ icon: C }, { icon: B, op: "+" }];
        clueRows = [
          { terms: r1, rhs: evalTerms(r1, values) },
          { terms: r2, rhs: evalTerms(r2, values) },
          { terms: r3, rhs: evalTerms(r3, values) },
        ];
        qRow =
          rng() < 0.5
            ? {
                terms: [
                  { icon: A, coeff: 2 },
                  { icon: B, op: "+" },
                  { icon: C, op: "+" },
                ],
                rhs: null,
              }
            : {
                terms: [
                  { icon: A },
                  { icon: B, op: "+" },
                  { icon: B, op: "+" },
                  { icon: C, op: "-" },
                ],
                rhs: null,
              };
        const ans = evalTerms(qRow.terms, values);
        stepBreakdown = [
          `${GARDEN_NAMES[A]} = ${vA}, ${GARDEN_NAMES[B]} = ${vB}, ${GARDEN_NAMES[C]} = ${vC}`,
          `Hasil akhir = ${ans}`,
        ];
      }
    } else {
      // Kelas 5-6
      const vA = randInt(4, 15);
      const vB = randInt(4, 15);
      const vC = randInt(4, 15);
      const vD = randInt(4, 15);
      if (new Set([vA, vB, vC, vD]).size < 4) continue;
      values[A] = vA;
      values[B] = vB;
      values[C] = vC;
      values[D] = vD;

      if (tier === "Mudah") {
        const r1: EquationTerm[] = [{ icon: A }, { icon: A, op: "+" }];
        const r2: EquationTerm[] = [{ icon: B }, { icon: A, op: "+" }];
        const r3: EquationTerm[] =
          vC > vB
            ? [{ icon: C }, { icon: B, op: "-" }]
            : [{ icon: C }, { icon: B, op: "+" }];
        const r4: EquationTerm[] = [{ icon: D }, { icon: C, op: "+" }];
        clueRows = [
          { terms: r1, rhs: evalTerms(r1, values) },
          { terms: r2, rhs: evalTerms(r2, values) },
          { terms: r3, rhs: evalTerms(r3, values) },
          { terms: r4, rhs: evalTerms(r4, values) },
        ];
        qRow = {
          terms: [
            { icon: A },
            { icon: B, op: "+" },
            { icon: C, op: "+" },
            { icon: D, op: "-" },
          ],
          rhs: null,
        };
      } else if (tier === "Sedang") {
        // Row 2 or 3 has 2x or 3x icon
        const mult = rng() < 0.6 ? 2 : 3;
        const r1: EquationTerm[] = [{ icon: A }, { icon: A, op: "+" }];
        const r2: EquationTerm[] = [
          { icon: B, coeff: mult },
          { icon: A, op: "+" },
        ];
        const r3: EquationTerm[] = [{ icon: C }, { icon: B, op: "+" }];
        clueRows = [
          { terms: r1, rhs: evalTerms(r1, values) },
          { terms: r2, rhs: evalTerms(r2, values) },
          { terms: r3, rhs: evalTerms(r3, values) },
        ];
        qRow = {
          terms: [
            { icon: A, coeff: 2 },
            { icon: B, op: "+" },
            { icon: C, op: "+" },
          ],
          rhs: null,
        };
      } else {
        // Susah: Mixed-order chained system! Anchor row placed at index 1 or 2
        const rAnchor: EquationRow = {
          terms: [{ icon: A }, { icon: A, op: "+" }, { icon: A, op: "+" }],
          rhs: vA * 3,
        };
        const rB: EquationRow = {
          terms: [{ icon: B, coeff: 2 }, { icon: A, op: "+" }],
          rhs: vB * 2 + vA,
        };
        const rC: EquationRow = {
          terms: [{ icon: C }, { icon: B, op: "+" }],
          rhs: vC + vB,
        };
        clueRows = rng() < 0.5 ? [rB, rAnchor, rC] : [rC, rB, rAnchor];
        qRow = {
          terms: [
            { icon: A, coeff: 2 },
            { icon: B, op: "+" },
            { icon: C, op: "+" },
          ],
          rhs: null,
        };
      }
      const ans = evalTerms(qRow.terms, values);
      stepBreakdown = [
        `${GARDEN_NAMES[A]}=${vA}, ${GARDEN_NAMES[B]}=${vB}, ${GARDEN_NAMES[C]}=${vC}${
          values[D] ? `, ${GARDEN_NAMES[D]}=${vD}` : ""
        }`,
        `Hasil akhir = ${ans}`,
      ];
    }

    const answer = evalTerms(qRow.terms, values);
    if (answer < 2) continue;

    const sig = `${grade}|${A},${B},${C}|${values[A]},${values[B]},${values[C]}|${answer}`;
    if (seen.has(sig)) continue;

    const deltas = shuffleDeterministic([-2, -1, 1, 2], guard + idx);
    const wrongVals: number[] = [];
    for (const d of deltas) {
      const cand = answer + d;
      if (cand >= 1 && cand !== answer && !wrongVals.includes(cand)) {
        wrongVals.push(cand);
        if (wrongVals.length === 2) break;
      }
    }
    if (wrongVals.length < 2) continue;

    const rawChoices = shuffleDeterministic(
      [
        { value: answer, isCorrect: true },
        { value: wrongVals[0], isCorrect: false },
        { value: wrongVals[1], isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: GardenOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], value: ch.value };
    });

    seen.add(sig);
    list.push({
      id: `at-${grade}-${list.length + 1}`,
      tier,
      values,
      rows: [...clueRows, qRow],
      answer,
      options,
      correctLabel,
      stepBreakdown,
      pythonToast: `jawaban == ${answer}  # ${stepBreakdown[0]}`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, GardenAlgebraQuestion[]> = {
  "1-2": generateGardenQuestions("1-2"),
  "3-4": generateGardenQuestions("3-4"),
  "5-6": generateGardenQuestions("5-6"),
};

function buildStage2GardenQuestions(grade: GradeLevel): GardenLogicQuestion[] {
  const fl = grade === "1-2" ? 5 : grade === "3-4" ? 7 : 9;
  const lb = grade === "1-2" ? 8 : grade === "3-4" ? 12 : 14;
  const wt = grade === "1-2" ? 6 : grade === "3-4" ? 9 : 11;
  const fourthIcon: GardenIconId = grade === "5-6" ? "mushroom" : "butterfly";
  const fourthVal = grade === "1-2" ? 7 : grade === "3-4" ? 11 : 13;

  const valMap: Record<GardenIconId, number> = {
    flower: fl,
    ladybug: lb,
    watering: wt,
    butterfly: fourthVal,
    mushroom: fourthVal,
    leaf: 4,
    bee: 5,
  };

  const refValues: Array<{ icon: GardenIconId; value: number }> = [
    { icon: "flower", value: fl },
    { icon: "ladybug", value: lb },
    { icon: "watering", value: wt },
    { icon: fourthIcon, value: fourthVal },
  ];

  const sumIcons = (icons: GardenIconId[]) =>
    icons.reduce((acc, id) => acc + valMap[id], 0);

  const q2Target = fl + wt + lb;
  const q3OddIcons: GardenIconId[] =
    grade === "1-2" ? ["watering", "flower"] : [fourthIcon, "watering", "flower"];
  const q4Target = fl + lb;
  const q4Other1 = fl + wt;
  const q4Other2 = wt + lb;
  const q5SumCheck = fl + wt;
  const q5MinLimit = grade === "1-2" ? 10 : grade === "3-4" ? 15 : 18;
  const q5TrueVal = grade === "1-2" ? 20 : grade === "3-4" ? 30 : 38;
  const q5FalseVal = grade === "1-2" ? 16 : grade === "3-4" ? 24 : 30;
  const q5Distract = grade === "1-2" ? 19 : grade === "3-4" ? 28 : 34;

  return [
    {
      id: `at-${grade}-logic-1`,
      keyword: "DAN",
      refValues,
      questionParts: [
        { text: `Pilih ikon yang nilainya lebih dari ${fl} ` },
        { text: "DAN", badge: "DAN" },
        { text: " berjumlah genap." },
      ],
      options: (
        [["flower"], ["ladybug"], [fourthIcon]] as GardenIconId[][]
      ).map((icons, idx) => {
        const s = sumIcons(icons);
        return {
          label: (["a", "b", "c"] as const)[idx],
          icons,
          sum: s,
          checks: [
            { label: `Nilai = ${s} (> ${fl})`, passed: s > fl },
            { label: `Nilai = ${s} (genap)`, passed: s % 2 === 0 },
          ],
        };
      }),
      correctLabel: "b",
      wrongHint: `DAN butuh KEDUANYA benar: nilai > ${fl} DAN berjumlah genap!`,
      pythonToast: `(nilai > ${fl}) and (nilai % 2 == 0)  # Kepik = ${lb}!`,
    },
    {
      id: `at-${grade}-logic-2`,
      keyword: "DAN",
      refValues,
      questionParts: [
        { text: `Pilih kombinasi ikon yang total nilainya sama dengan ${q2Target} ` },
        { text: "DAN", badge: "DAN" },
        { text: " mengandung tepat 3 ikon berbeda." },
      ],
      options: [
        ["flower", "watering", "ladybug"] as GardenIconId[],
        ["flower", "flower", "ladybug"] as GardenIconId[],
        ["watering", "watering", "flower"] as GardenIconId[],
      ].map((icons, idx) => {
        const s = sumIcons(icons);
        const uniq = new Set(icons).size;
        return {
          label: (["a", "b", "c"] as const)[idx],
          icons,
          sum: s,
          checks: [
            { label: `Total nilai = ${s} (== ${q2Target})`, passed: s === q2Target },
            { label: `Ikon berbeda = ${uniq} jenis (== 3)`, passed: uniq === 3 },
          ],
        };
      }),
      correctLabel: "a",
      wrongHint: `Pastikan totalnya ${q2Target} DAN terdiri dari 3 jenis ikon yang berbeda!`,
      pythonToast: `(total == ${q2Target}) and (len(set(ikon)) == 3)  # True!`,
    },
    {
      id: `at-${grade}-logic-3`,
      keyword: "ATAU",
      refValues,
      questionParts: [
        { text: "Pilih kombinasi ikon yang total nilainya genap " },
        { text: "ATAU", badge: "ATAU" },
        { text: ` mengandung Kepik (${lb}).` },
      ],
      options: [
        ["flower", "flower", "flower"] as GardenIconId[],
        ["flower", "ladybug"] as GardenIconId[],
        q3OddIcons,
      ].map((icons, idx) => {
        const s = sumIcons(icons);
        const hasLb = icons.includes("ladybug");
        return {
          label: (["a", "b", "c"] as const)[idx],
          icons,
          sum: s,
          checks: [
            { label: `Total nilai = ${s} (genap)`, passed: s % 2 === 0 },
            { label: `Mengandung Kepik (${lb})`, passed: hasLb },
          ],
        };
      }),
      correctLabel: "b",
      wrongHint: `ATAU cukup salah satu benar! Bunga + Kepik mengandung Kepik (${lb}).`,
      pythonToast: '(total % 2 == 0) or ("🐞" in ikon)  # True!',
    },
    {
      id: `at-${grade}-logic-4`,
      keyword: "JANJI",
      refValues,
      ruleText:
        "JIKA nilai Kepik lebih besar dari nilai Penyiram, MAKA pilih hasil Bunga + Kepik. JIKA tidak, pilih hasil Bunga + Penyiram.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: `, Kepik = ${lb} dan Penyiram = ${wt}. Hasil yang tepat adalah?` },
      ],
      options: [q4Other1, q4Target, q4Other2].map((val, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        numericValue: val,
        sum: val,
        checks: [
          {
            label: `Kepik (${lb}) > Penyiram (${wt}) → target Bunga + Kepik (${fl}+${lb}=${q4Target})`,
            passed: true,
          },
          { label: `Pilihan = ${val}`, passed: val === q4Target },
        ],
      })),
      correctLabel: "b",
      wrongHint: `Karena Kepik (${lb}) > Penyiram (${wt}), pilih hasil Bunga + Kepik = ${q4Target}!`,
      pythonToast: `if kepik > penyiram: hasil = ${fl} + ${lb}  # ${q4Target}!`,
    },
    {
      id: `at-${grade}-logic-5`,
      keyword: "JANJI",
      extraKeyword: "DAN",
      refValues,
      ruleText: `JIKA Bunga + Penyiram lebih dari ${q5MinLimit} DAN Kepik bernilai genap, MAKA pilih ${q5TrueVal}. JIKA tidak, pilih ${q5FalseVal}.`,
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: `, angka mana yang tepat?` },
      ],
      options: [q5FalseVal, q5Distract, q5TrueVal].map((val, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        numericValue: val,
        sum: val,
        checks: [
          {
            label: `Bunga + Penyiram = ${q5SumCheck} (> ${q5MinLimit}) & Kepik = ${lb} (genap)`,
            passed: true,
          },
          { label: `Target = ${q5TrueVal} (pilihan = ${val})`, passed: val === q5TrueVal },
        ],
      })),
      correctLabel: "c",
      wrongHint: `Bunga + Penyiram = ${q5SumCheck} (> ${q5MinLimit}) DAN Kepik = ${lb} (genap), jadi target = ${q5TrueVal}!`,
      pythonToast: `if (bunga + penyiram > ${q5MinLimit}) and (kepik % 2 == 0): pilih = ${q5TrueVal}  # True!`,
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, GardenLogicQuestion[]> = {
  "1-2": buildStage2GardenQuestions("1-2"),
  "3-4": buildStage2GardenQuestions("3-4"),
  "5-6": buildStage2GardenQuestions("5-6"),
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

interface AljabarTamanMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const AljabarTamanMission: React.FC<AljabarTamanMissionProps> = ({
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
    return scores["aljabar-taman"] ?? 0;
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

  const handleSelectOption = (opt: GardenOption) => {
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
        "Cari baris yang hanya berisi satu jenis ikon terlebih dahulu, lalu substitusikan nilainya ke baris berikutnya!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: GardenLogicOption) => {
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
      saveGameBestScore("aljabar-taman", score);
      try {
        window.localStorage.setItem(
          `nalarkode:aljabar-taman:stage2:${gradeLevel}`,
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
              ? "border-emerald-400 bg-emerald-100 text-emerald-900 shadow-xs ring-2 ring-emerald-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Aljabar Taman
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
      <div className="rounded-2xl border-2 border-emerald-100 bg-gradient-to-r from-emerald-50 via-lime-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-emerald-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 transition-all duration-500"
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
                key={`at-dot-${qIdx + 1}`}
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
                        : "bg-emerald-600 text-white ring-2 ring-emerald-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-emerald-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-lime-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🌸
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Aljabar Taman Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menyelesaikan persamaan berantai dengan{" "}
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
          {/* Reference Values Dashed Box */}
          <div className="rounded-2xl border-2 border-dashed border-purple-300 bg-purple-50/50 p-3 shadow-xs">
            <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-purple-800">
              Nilai Acuan Taman
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {currentLogicQ.refValues.map((rv) => (
                <div
                  key={rv.icon}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs font-black text-slate-800 shadow-xs sm:text-sm"
                >
                  <GardenIconView icon={rv.icon} sizeClass="h-6 w-6" />
                  <span>{GARDEN_NAMES[rv.icon]}</span>
                  <span>=</span>
                  <span className="text-purple-800">{rv.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Tahap 2 Card */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-emerald-50/40 p-4 shadow-md sm:p-5">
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

          {/* 3 Logic Option Cards */}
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

                  {opt.icons ? (
                    <div className="flex flex-wrap items-center justify-center gap-1 py-1">
                      {opt.icons.map((ic, iIdx) => (
                        <React.Fragment key={`${opt.label}-${iIdx}`}>
                          {iIdx > 0 && (
                            <span className="text-sm font-black text-slate-400">
                              +
                            </span>
                          )}
                          <GardenIconView icon={ic} sizeClass="h-6 w-6" />
                        </React.Fragment>
                      ))}
                    </div>
                  ) : (
                    <div className="text-3xl font-black text-slate-900">
                      {opt.numericValue}
                    </div>
                  )}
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
                    Hitungan pilihan {chosenOpt.label.toUpperCase()}:{" "}
                    {chosenOpt.sum}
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
          {/* Equation Rows Card (NO value hints before answering!) */}
          <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-white to-emerald-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-900">
                Soal {stepIdx + 1} • Aljabar Taman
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

            <div className="space-y-2.5">
              {currentQ.rows.map((row, rIdx) => {
                const isQuestionRow = row.rhs === null;
                return (
                  <div
                    key={`eq-row-${rIdx}`}
                    className={`flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2.5 transition-all ${
                      isQuestionRow
                        ? isSolvedStep
                          ? "border-emerald-400 bg-emerald-50/90 shadow-sm"
                          : "border-sky-300 bg-sky-50/80 shadow-xs"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    {row.terms.map((term, tIdx) => (
                      <React.Fragment key={`t-${tIdx}`}>
                        {tIdx > 0 && (
                          <span className="text-lg font-black text-slate-700 sm:text-xl">
                            {term.op ?? "+"}
                          </span>
                        )}
                        <div className="inline-flex items-center gap-1">
                          {term.coeff && term.coeff > 1 && (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-sm font-black text-amber-900">
                              {term.coeff}×
                            </span>
                          )}
                          <GardenIconView icon={term.icon} />
                        </div>
                      </React.Fragment>
                    ))}

                    <span className="text-xl font-black text-slate-700">=</span>

                    {isQuestionRow ? (
                      <span
                        className={`inline-flex h-10 min-w-[46px] items-center justify-center rounded-xl border-2 px-2.5 text-xl font-black transition-all ${
                          isSolvedStep
                            ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                            : "animate-pulse border-sky-500 bg-sky-200 text-sky-950"
                        }`}
                      >
                        {isSolvedStep ? currentQ.answer : "?"}
                      </span>
                    ) : (
                      <span className="inline-flex h-10 min-w-[42px] items-center justify-center rounded-xl bg-amber-100 px-2.5 text-xl font-black text-amber-950 ring-1 ring-amber-300">
                        {row.rhs}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentQ.stepBreakdown.map((step, sIdx) => (
                  <span
                    key={sIdx}
                    className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-emerald-900 ring-1 ring-emerald-200"
                  >
                    {step}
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

          {/* 3 Squishy 3D Number Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-emerald-300 hover:bg-emerald-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-emerald-400 border-b-4 bg-emerald-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[76px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-emerald-100 text-emerald-800 group-hover:bg-emerald-200"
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
                    {opt.value}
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
