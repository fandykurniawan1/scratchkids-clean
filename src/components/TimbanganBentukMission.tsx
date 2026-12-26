import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type SeesawShapeId =
  | "triangle"
  | "heart"
  | "circle"
  | "square"
  | "star"
  | "hexagon";

const ALL_SEESAW_SHAPES: SeesawShapeId[] = [
  "triangle",
  "heart",
  "circle",
  "square",
  "star",
  "hexagon",
];

const SEESAW_SHAPE_META: Record<
  SeesawShapeId,
  { name: string; fill: string }
> = {
  triangle: { name: "Segitiga", fill: "#CBD5E1" },
  heart: { name: "Hati", fill: "#FDA4AF" },
  circle: { name: "Lingkaran", fill: "#93C5FD" },
  square: { name: "Persegi", fill: "#C4B5FD" },
  star: { name: "Bintang", fill: "#FCD34D" },
  hexagon: { name: "Heksagon", fill: "#F9A8D4" },
};

const SeesawShapeSvg: React.FC<{
  shape: SeesawShapeId;
  sizeClass?: string;
}> = ({ shape, sizeClass = "h-7 w-7 sm:h-8 sm:w-8" }) => {
  const fill = SEESAW_SHAPE_META[shape].fill;
  const stroke = "#0F3D66";
  return (
    <svg
      viewBox="0 0 48 48"
      className={sizeClass}
      aria-label={SEESAW_SHAPE_META[shape].name}
    >
      {shape === "triangle" && (
        <polygon
          points="24,6 42,40 6,40"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
      {shape === "heart" && (
        <path
          d="M24 41 C12 32, 6 24, 6 16 C6 10, 11 6, 16 6 C20 6, 22.8 8.5, 24 11.5 C25.2 8.5, 28 6, 32 6 C37 6, 42 10, 42 16 C42 24, 36 32, 24 41 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
      {shape === "circle" && (
        <circle
          cx="24"
          cy="24"
          r="16"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.8"
        />
      )}
      {shape === "square" && (
        <rect
          x="8"
          y="8"
          width="32"
          height="32"
          rx="5"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.8"
        />
      )}
      {shape === "star" && (
        <polygon
          points="24,5 29.5,16.8 42.5,18.5 33,27.5 35.4,40.5 24,34.2 12.6,40.5 15,27.5 5.5,18.5 18.5,16.8"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}
      {shape === "hexagon" && (
        <polygon
          points="24,5 41,14.5 41,33.5 24,43 7,33.5 7,14.5"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

interface ShapeTerm {
  shape: SeesawShapeId;
  count: number;
  op?: "+" | "-"; // only for question subtraction like B - A
}

interface SeesawClue {
  left: ShapeTerm[];
  rightNumber: number;
}

interface SeesawOption {
  label: "a" | "b" | "c";
  value: number;
}

interface SeesawQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  values: Partial<Record<SeesawShapeId, number>>;
  clues: SeesawClue[];
  questionTerms: ShapeTerm[];
  answer: number;
  options: SeesawOption[];
  correctLabel: "a" | "b" | "c";
  stepBreakdown: string[];
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface SeesawLogicCheck {
  label: string;
  passed: boolean;
}

interface SeesawLogicOption {
  label: "a" | "b" | "c";
  terms?: ShapeTerm[];
  numericValue?: number;
  sum: number;
  checks: SeesawLogicCheck[];
}

interface SeesawLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  clues: SeesawClue[];
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: SeesawLogicOption[];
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

function evalShapeTerms(
  terms: ShapeTerm[],
  values: Partial<Record<SeesawShapeId, number>>,
): number {
  return terms.reduce((acc, t, idx) => {
    const v = (values[t.shape] ?? 0) * t.count;
    if (idx === 0) return v;
    return t.op === "-" ? acc - v : acc + v;
  }, 0);
}

function buildWorksheetQ1(): SeesawQuestion {
  return {
    id: "tbk-12-1",
    tier: "Mudah",
    values: { triangle: 5, heart: 8 },
    clues: [
      { left: [{ shape: "triangle", count: 3 }], rightNumber: 15 },
      {
        left: [
          { shape: "triangle", count: 1 },
          { shape: "heart", count: 2 },
        ],
        rightNumber: 21,
      },
    ],
    questionTerms: [{ shape: "heart", count: 1 }],
    answer: 8,
    options: [
      { label: "a", value: 8 },
      { label: "b", value: 6 },
      { label: "c", value: 5 },
    ],
    correctLabel: "a",
    stepBreakdown: [
      "Timbangan 1: 15 ÷ 3 = 5 (1 Segitiga = 5)",
      "Timbangan 2: 21 - 5 = 16 → 16 ÷ 2 = 8 (1 Hati = 8)",
    ],
    pythonToast: "segitiga = 15 // 3; hati = (21 - segitiga) // 2  # 8!",
  };
}

function generateSeesawQuestions(grade: GradeLevel): SeesawQuestion[] {
  const list: SeesawQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("12-q1");
  }

  const seed = grade === "1-2" ? 76055 : grade === "3-4" ? 86055 : 96055;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 9000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    const shapes = shuffleDeterministic(
      ALL_SEESAW_SHAPES,
      guard + idx * 7,
    ).slice(0, 3);
    const [A, B, C] = shapes;

    const values: Partial<Record<SeesawShapeId, number>> = {};
    let clues: SeesawClue[] = [];
    let questionTerms: ShapeTerm[] = [];
    let stepBreakdown: string[] = [];

    if (grade === "1-2") {
      const minV = tier === "Mudah" ? 2 : 3;
      const maxV = tier === "Mudah" ? 8 : 10;
      const vA = randInt(minV, maxV);
      const vB = randInt(minV, maxV);
      if (vA === vB) continue;
      values[A] = vA;
      values[B] = vB;

      const c1Count = rng() < 0.5 ? 2 : 3;
      if (tier === "Mudah") {
        clues = [
          { left: [{ shape: A, count: c1Count }], rightNumber: vA * c1Count },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 1 },
            ],
            rightNumber: vA + vB,
          },
        ];
        questionTerms = [{ shape: B, count: 1 }];
      } else if (tier === "Sedang") {
        const oneA2B = rng() < 0.55;
        clues = [
          { left: [{ shape: A, count: c1Count }], rightNumber: vA * c1Count },
          {
            left: oneA2B
              ? [
                  { shape: A, count: 1 },
                  { shape: B, count: 2 },
                ]
              : [
                  { shape: A, count: 2 },
                  { shape: B, count: 1 },
                ],
            rightNumber: oneA2B ? vA + 2 * vB : 2 * vA + vB,
          },
        ];
        questionTerms = [{ shape: B, count: 1 }];
      } else {
        clues = [
          { left: [{ shape: A, count: c1Count }], rightNumber: vA * c1Count },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 2 },
            ],
            rightNumber: vA + 2 * vB,
          },
        ];
        questionTerms = [
          { shape: A, count: 1 },
          { shape: B, count: 1, op: "+" },
        ];
      }
      stepBreakdown = [
        `1 ${SEESAW_SHAPE_META[A].name} = ${vA}`,
        `1 ${SEESAW_SHAPE_META[B].name} = ${vB}`,
      ];
    } else if (grade === "3-4") {
      const vA = randInt(3, 12);
      const vB = randInt(3, 12);
      const vC = randInt(3, 12);
      if (new Set([vA, vB, vC]).size < 3) continue;
      values[A] = vA;
      values[B] = vB;

      if (tier === "Mudah") {
        const c1Count = randInt(2, 4);
        clues = [
          { left: [{ shape: A, count: c1Count }], rightNumber: vA * c1Count },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 2 },
            ],
            rightNumber: vA + 2 * vB,
          },
        ];
        questionTerms = [{ shape: B, count: 1 }];
        stepBreakdown = [
          `1 ${SEESAW_SHAPE_META[A].name} = ${vA}`,
          `1 ${SEESAW_SHAPE_META[B].name} = ${vB}`,
        ];
      } else if (tier === "Sedang") {
        values[C] = vC;
        clues = [
          { left: [{ shape: A, count: 2 }], rightNumber: vA * 2 },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 1 },
            ],
            rightNumber: vA + vB,
          },
          {
            left: [
              { shape: B, count: 1 },
              { shape: C, count: 1 },
            ],
            rightNumber: vB + vC,
          },
        ];
        questionTerms = [{ shape: C, count: 1 }];
        stepBreakdown = [
          `${SEESAW_SHAPE_META[A].name}=${vA}, ${SEESAW_SHAPE_META[B].name}=${vB}, ${SEESAW_SHAPE_META[C].name}=${vC}`,
        ];
      } else {
        clues = [
          { left: [{ shape: A, count: 3 }], rightNumber: vA * 3 },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 2 },
            ],
            rightNumber: vA + 2 * vB,
          },
        ];
        if (vB > vA && rng() < 0.5) {
          questionTerms = [
            { shape: B, count: 1 },
            { shape: A, count: 1, op: "-" },
          ];
        } else {
          questionTerms = [
            { shape: A, count: 2 },
            { shape: B, count: 1, op: "+" },
          ];
        }
        stepBreakdown = [
          `1 ${SEESAW_SHAPE_META[A].name} = ${vA}, 1 ${SEESAW_SHAPE_META[B].name} = ${vB}`,
        ];
      }
    } else {
      // Kelas 5-6
      const vA = randInt(4, 15);
      const vB = randInt(4, 15);
      const vC = randInt(4, 15);
      if (new Set([vA, vB, vC]).size < 3) continue;
      values[A] = vA;
      values[B] = vB;

      if (tier === "Mudah") {
        values[C] = vC;
        clues = [
          { left: [{ shape: A, count: 3 }], rightNumber: vA * 3 },
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 2 },
            ],
            rightNumber: vA + 2 * vB,
          },
          {
            left: [
              { shape: B, count: 1 },
              { shape: C, count: 1 },
            ],
            rightNumber: vB + vC,
          },
        ];
        questionTerms = [{ shape: C, count: 1 }];
        stepBreakdown = [
          `${SEESAW_SHAPE_META[A].name}=${vA}, ${SEESAW_SHAPE_META[B].name}=${vB}, ${SEESAW_SHAPE_META[C].name}=${vC}`,
        ];
      } else if (tier === "Sedang") {
        clues = [
          { left: [{ shape: A, count: 3 }], rightNumber: vA * 3 },
          {
            left: [
              { shape: A, count: 2 },
              { shape: B, count: 3 },
            ],
            rightNumber: 2 * vA + 3 * vB,
          },
        ];
        questionTerms = [{ shape: B, count: 1 }];
        stepBreakdown = [
          `1 ${SEESAW_SHAPE_META[A].name} = ${vA}`,
          `3 ${SEESAW_SHAPE_META[B].name} = ${2 * vA + 3 * vB} - ${2 * vA} = ${3 * vB} → 1 ${SEESAW_SHAPE_META[B].name} = ${vB}`,
        ];
      } else {
        // Susah: basic elimination (A + B = s1, 2A + B = s2)
        clues = [
          {
            left: [
              { shape: A, count: 1 },
              { shape: B, count: 1 },
            ],
            rightNumber: vA + vB,
          },
          {
            left: [
              { shape: A, count: 2 },
              { shape: B, count: 1 },
            ],
            rightNumber: 2 * vA + vB,
          },
        ];
        questionTerms =
          rng() < 0.5
            ? [{ shape: A, count: 1 }]
            : [{ shape: B, count: 1 }];
        stepBreakdown = [
          `Selisih Timbangan 2 & 1: 1 ${SEESAW_SHAPE_META[A].name} = ${2 * vA + vB} - ${vA + vB} = ${vA}`,
          `1 ${SEESAW_SHAPE_META[B].name} = ${vA + vB} - ${vA} = ${vB}`,
        ];
      }
    }

    const answer = evalShapeTerms(questionTerms, values);
    if (answer < 1) continue;

    const sig = `${grade}|${A},${B}|${values[A]},${values[B]}|${answer}|${tier}`;
    if (seen.has(sig)) continue;

    const deltas = shuffleDeterministic([-2, -1, 1, 2, 3], guard + idx);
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
    const options: SeesawOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], value: ch.value };
    });

    seen.add(sig);
    list.push({
      id: `tbk-${grade}-${list.length + 1}`,
      tier,
      values,
      clues,
      questionTerms,
      answer,
      options,
      correctLabel,
      stepBreakdown,
      pythonToast: `jawaban == ${answer}  # ${stepBreakdown[0]}`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, SeesawQuestion[]> = {
  "1-2": generateSeesawQuestions("1-2"),
  "3-4": generateSeesawQuestions("3-4"),
  "5-6": generateSeesawQuestions("5-6"),
};

function buildStage2SeesawQuestions(grade: GradeLevel): SeesawLogicQuestion[] {
  const tri = grade === "1-2" ? 5 : grade === "3-4" ? 7 : 9;
  const hrt = grade === "1-2" ? 8 : grade === "3-4" ? 10 : 14;
  const str = grade === "3-4" ? 9 : 11;
  const values: Partial<Record<SeesawShapeId, number>> = {
    triangle: tri,
    heart: hrt,
    star: str,
  };

  const clues: SeesawClue[] =
    grade === "1-2"
      ? [
          { left: [{ shape: "triangle", count: 3 }], rightNumber: tri * 3 },
          {
            left: [
              { shape: "triangle", count: 1 },
              { shape: "heart", count: 2 },
            ],
            rightNumber: tri + 2 * hrt,
          },
        ]
      : [
          { left: [{ shape: "triangle", count: 3 }], rightNumber: tri * 3 },
          {
            left: [
              { shape: "triangle", count: 1 },
              { shape: "heart", count: 2 },
            ],
            rightNumber: tri + 2 * hrt,
          },
          {
            left: [
              { shape: "heart", count: 1 },
              { shape: "star", count: 1 },
            ],
            rightNumber: hrt + str,
          },
        ];

  const q1Min = grade === "1-2" ? 10 : grade === "3-4" ? 15 : 20;
  const q2Target = 2 * tri + hrt;
  const q3Target = grade === "1-2" ? tri + hrt : hrt + str;
  const q3TermsB: ShapeTerm[] =
    grade === "1-2"
      ? [
          { shape: "triangle", count: 1 },
          { shape: "heart", count: 1 },
        ]
      : [
          { shape: "heart", count: 1 },
          { shape: "star", count: 1 },
        ];
  const q4Sum = hrt + tri;
  const q4Diff = hrt - tri;
  const q4Distract = hrt * 2;
  const q5MinHeart2 = grade === "1-2" ? 15 : grade === "3-4" ? 18 : 25;
  const q5TrueVal = grade === "1-2" ? 21 : grade === "3-4" ? 29 : 37;
  const q5FalseVal = grade === "1-2" ? 18 : grade === "3-4" ? 24 : 32;
  const q5Distract = 2 * hrt;

  return [
    {
      id: `tbk-${grade}-logic-1`,
      keyword: "DAN",
      clues,
      questionParts: [
        { text: `Pilih kombinasi bentuk yang nilainya lebih dari ${q1Min} ` },
        { text: "DAN", badge: "DAN" },
        { text: " bernilai genap." },
      ],
      options: (
        [
          [
            { shape: "triangle", count: 1 },
            { shape: "heart", count: 1 },
          ],
          [{ shape: "triangle", count: 2 }],
          [{ shape: "heart", count: 2 }],
        ] as ShapeTerm[][]
      ).map((terms, idx) => {
        const s = evalShapeTerms(terms, values);
        return {
          label: (["a", "b", "c"] as const)[idx],
          terms,
          sum: s,
          checks: [
            { label: `Nilai = ${s} (> ${q1Min})`, passed: s > q1Min },
            { label: `Nilai = ${s} (genap)`, passed: s % 2 === 0 },
          ],
        };
      }),
      correctLabel: "c",
      wrongHint: `DAN butuh KEDUANYA benar: nilai > ${q1Min} DAN bernilai genap!`,
      pythonToast: `(nilai > ${q1Min}) and (nilai % 2 == 0)  # 2 Hati = ${2 * hrt}!`,
    },
    {
      id: `tbk-${grade}-logic-2`,
      keyword: "DAN",
      clues,
      questionParts: [
        { text: `Pilih sisi kiri timbangan yang totalnya sama dengan ${q2Target} ` },
        { text: "DAN", badge: "DAN" },
        { text: " mengandung tepat 2 Segitiga." },
      ],
      options: (
        [
          [
            { shape: "triangle", count: 2 },
            { shape: "heart", count: 1 },
          ],
          [
            { shape: "triangle", count: 1 },
            { shape: "heart", count: 2 },
          ],
          [{ shape: "triangle", count: 3 }],
        ] as ShapeTerm[][]
      ).map((terms, idx) => {
        const s = evalShapeTerms(terms, values);
        const triCnt = terms
          .filter((t) => t.shape === "triangle")
          .reduce((acc, t) => acc + t.count, 0);
        return {
          label: (["a", "b", "c"] as const)[idx],
          terms,
          sum: s,
          checks: [
            { label: `Total nilai = ${s} (== ${q2Target})`, passed: s === q2Target },
            { label: `Jumlah Segitiga = ${triCnt} (== 2)`, passed: triCnt === 2 },
          ],
        };
      }),
      correctLabel: "a",
      wrongHint: `Pastikan totalnya tepat ${q2Target} DAN ada tepat 2 Segitiga!`,
      pythonToast: `(total == ${q2Target}) and (segitiga_count == 2)  # True!`,
    },
    {
      id: `tbk-${grade}-logic-3`,
      keyword: "ATAU",
      clues,
      questionParts: [
        { text: `Pilih kombinasi bentuk yang nilainya sama dengan ${q3Target} ` },
        { text: "ATAU", badge: "ATAU" },
        { text: " terdiri dari 3 bentuk yang sama." },
      ],
      options: (
        [
          [{ shape: "triangle", count: 2 }],
          q3TermsB,
          [{ shape: "heart", count: 2 }],
        ] as ShapeTerm[][]
      ).map((terms, idx) => {
        const s = evalShapeTerms(terms, values);
        const same3 = terms.length === 1 && terms[0].count === 3;
        return {
          label: (["a", "b", "c"] as const)[idx],
          terms,
          sum: s,
          checks: [
            { label: `Nilai = ${s} (== ${q3Target})`, passed: s === q3Target },
            { label: "Terdiri dari 3 bentuk yang sama", passed: same3 },
          ],
        };
      }),
      correctLabel: "b",
      wrongHint: `ATAU cukup salah satu benar! Pilihan b bernilai ${q3Target}.`,
      pythonToast: `(nilai == ${q3Target}) or (sama_3 == True)  # True!`,
    },
    {
      id: `tbk-${grade}-logic-4`,
      keyword: "JANJI",
      clues,
      ruleText:
        "JIKA nilai Hati lebih besar dari nilai Segitiga, MAKA pilih angka Hati + Segitiga. JIKA tidak, pilih angka Hati - Segitiga.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: `, Hati = ${hrt} dan Segitiga = ${tri}. Angka yang tepat adalah?` },
      ],
      options: [q4Diff, q4Sum, q4Distract].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        numericValue: v,
        sum: v,
        checks: [
          {
            label: `Hati (${hrt}) > Segitiga (${tri}) → pilih ${hrt} + ${tri} = ${q4Sum}`,
            passed: true,
          },
          { label: `Pilihan = ${v}`, passed: v === q4Sum },
        ],
      })),
      correctLabel: "b",
      wrongHint: `Karena Hati (${hrt}) > Segitiga (${tri}), pilih Hati + Segitiga = ${q4Sum}!`,
      pythonToast: `if hati > segitiga: pilih = ${hrt} + ${tri}  # ${q4Sum}!`,
    },
    {
      id: `tbk-${grade}-logic-5`,
      keyword: "JANJI",
      extraKeyword: "DAN",
      clues,
      ruleText: `JIKA 2 Hati lebih dari ${q5MinHeart2} DAN 1 Segitiga bernilai ganjil, MAKA pilih ${q5TrueVal}. JIKA tidak, pilih ${q5FalseVal}.`,
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", angka mana yang tepat?" },
      ],
      options: [q5Distract, q5FalseVal, q5TrueVal].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        numericValue: v,
        sum: v,
        checks: [
          {
            label: `2 Hati = ${2 * hrt} (> ${q5MinHeart2}) & 1 Segitiga = ${tri} (ganjil)`,
            passed: true,
          },
          { label: `Target = ${q5TrueVal} (pilihan = ${v})`, passed: v === q5TrueVal },
        ],
      })),
      correctLabel: "c",
      wrongHint: `2 Hati = ${2 * hrt} (> ${q5MinHeart2}) DAN 1 Segitiga = ${tri} (ganjil), jadi pilih ${q5TrueVal}!`,
      pythonToast: `if (2 * hati > ${q5MinHeart2}) and (segitiga % 2 == 1): pilih = ${q5TrueVal}  # True!`,
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, SeesawLogicQuestion[]> = {
  "1-2": buildStage2SeesawQuestions("1-2"),
  "3-4": buildStage2SeesawQuestions("3-4"),
  "5-6": buildStage2SeesawQuestions("5-6"),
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

interface SeeSawScaleProps {
  leftContent: React.ReactNode;
  rightContent: React.ReactNode;
  compact?: boolean;
  highlight?: boolean;
}

export const SeeSawScale: React.FC<SeeSawScaleProps> = ({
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
      <div className="flex w-full items-end justify-between gap-2">
        <div
          className={`flex flex-1 flex-wrap items-center justify-center gap-1 px-1 ${
            compact ? "min-h-[36px]" : "min-h-[44px]"
          }`}
        >
          {leftContent}
        </div>
        <div
          className={`flex flex-1 flex-wrap items-center justify-center gap-1 px-1 ${
            compact ? "min-h-[36px]" : "min-h-[44px]"
          }`}
        >
          {rightContent}
        </div>
      </div>

      {/* Inline SVG Balanced Seesaw */}
      <svg
        viewBox="0 0 220 34"
        className={compact ? "h-6 w-44" : "h-8 w-56"}
        aria-hidden="true"
      >
        <rect x="14" y="2" width="192" height="6" rx="3" fill="#0F3D66" />
        <polygon points="110,8 95,30 125,30" fill="#0F3D66" />
        <circle cx="110" cy="8" r="6" fill="#0EA5E9" stroke="#0F3D66" strokeWidth="2" />
        <rect x="82" y="29" width="56" height="4" rx="2" fill="#0F3D66" />
      </svg>
    </div>
  );
};

const ShapeTermsView: React.FC<{
  terms: ShapeTerm[];
  compact?: boolean;
}> = ({ terms, compact = false }) => {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {terms.map((t, tIdx) => (
        <React.Fragment key={`${t.shape}-${tIdx}`}>
          {tIdx > 0 && t.op === "-" && (
            <span className="px-0.5 text-lg font-black text-rose-700">−</span>
          )}
          {Array.from({ length: t.count }, (_, i) => (
            <SeesawShapeSvg
              key={`${t.shape}-${tIdx}-${i}`}
              shape={t.shape}
              sizeClass={compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-8 w-8 sm:h-9 sm:w-9"}
            />
          ))}
        </React.Fragment>
      ))}
    </div>
  );
};

interface TimbanganBentukMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TimbanganBentukMission: React.FC<TimbanganBentukMissionProps> = ({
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
    return scores["timbangan-bentuk"] ?? 0;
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

  const handleSelectOption = (opt: SeesawOption) => {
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
        "Bagi nilai pada timbangan kembar terlebih dahulu, lalu kurangkan dari timbangan kedua!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: SeesawLogicOption) => {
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
      saveGameBestScore("timbangan-bentuk", score);
      try {
        window.localStorage.setItem(
          `nalarkode:timbangan-bentuk:stage2:${gradeLevel}`,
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
          Tahap 1: Timbangan Bentuk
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
                key={`tbk-dot-${qIdx + 1}`}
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
            ⚖️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Timbangan Bentuk Seimbang!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menyelesaikan persamaan timbangan dengan{" "}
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

            <div
              className={`mb-3 grid gap-2.5 ${
                currentLogicQ.clues.length === 3
                  ? "grid-cols-1 sm:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {currentLogicQ.clues.map((clue, cIdx) => (
                <SeeSawScale
                  key={`logic-clue-${cIdx}`}
                  compact
                  leftContent={<ShapeTermsView terms={clue.left} compact />}
                  rightContent={
                    <span className="text-xl font-black text-[#0F3D66]">
                      {clue.rightNumber}
                    </span>
                  }
                />
              ))}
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

                  {opt.terms ? (
                    <div className="flex items-center justify-center py-1">
                      <ShapeTermsView terms={opt.terms} compact />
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
          {/* Clue Seesaws + Question Seesaw (NO hints before answering!) */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Timbangan Bentuk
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

            <div
              className={`grid gap-2.5 ${
                currentQ.clues.length === 3
                  ? "grid-cols-1 sm:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {currentQ.clues.map((clue, cIdx) => (
                <SeeSawScale
                  key={`clue-${cIdx}`}
                  compact
                  leftContent={<ShapeTermsView terms={clue.left} compact />}
                  rightContent={
                    <span className="text-xl font-black text-[#0F3D66]">
                      {clue.rightNumber}
                    </span>
                  }
                />
              ))}
            </div>

            <div className="mt-4 mx-auto max-w-md">
              <SeeSawScale
                highlight={isSolvedStep}
                leftContent={<ShapeTermsView terms={currentQ.questionTerms} />}
                rightContent={
                  <span
                    className={`inline-flex h-10 min-w-[44px] items-center justify-center rounded-xl border-2 px-2.5 text-xl font-black transition-all ${
                      isSolvedStep
                        ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                        : "animate-pulse border-[#0F3D66] bg-amber-200 text-[#0F3D66]"
                    }`}
                  >
                    {isSolvedStep ? currentQ.answer : "?"}
                  </span>
                }
              />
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

          {/* 3 Squishy 3D Option Cards */}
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
