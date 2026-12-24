import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, HelpCircle, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type SetShapeId = "square" | "star" | "triangle" | "hexagon";

interface SetShapeMeta {
  id: SetShapeId;
  name: string;
  fill: string;
}

const SET_SHAPES: Record<SetShapeId, SetShapeMeta> = {
  square: { id: "square", name: "Persegi Ungu", fill: "#C4B5FD" },
  star: { id: "star", name: "Bintang Kuning", fill: "#FCD34D" },
  triangle: { id: "triangle", name: "Segitiga Toska", fill: "#99F6E4" },
  hexagon: { id: "hexagon", name: "Heksagon Pink", fill: "#F9A8D4" },
};

const ALL_SHAPE_IDS: SetShapeId[] = ["square", "star", "triangle", "hexagon"];

interface SetEqualityOption {
  label: "a" | "b" | "c";
  shapes: SetShapeId[];
  sum: number;
}

interface SetEqualityQuestion {
  id: string;
  dictOrder: SetShapeId[];
  values: Partial<Record<SetShapeId, number>>;
  box1: SetShapeId[];
  box2: SetShapeId[] | null;
  targetSum: number;
  options: SetEqualityOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface SetLogicCheck {
  label: string;
  passed: boolean;
}

interface SetLogicOption {
  label: "a" | "b" | "c";
  shapes: SetShapeId[];
  sum: number;
  checks: SetLogicCheck[];
}

interface SetLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  caseBox?: { label: string; shapes: SetShapeId[]; sum: number };
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: SetLogicOption[];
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

function sumShapes(
  shapes: SetShapeId[],
  values: Partial<Record<SetShapeId, number>>,
): number {
  return shapes.reduce((acc, id) => acc + (values[id] ?? 0), 0);
}

function formatSumFormula(
  shapes: SetShapeId[],
  values: Partial<Record<SetShapeId, number>>,
): string {
  const nums = shapes.map((id) => values[id] ?? 0);
  const total = nums.reduce((a, b) => a + b, 0);
  return `${nums.join("+")} = ${total}`;
}

function buildWorksheetQ1(): SetEqualityQuestion {
  const values: Record<SetShapeId, number> = {
    square: 3,
    star: 4,
    triangle: 5,
    hexagon: 6,
  };
  const box1: SetShapeId[] = ["square", "star", "triangle"];
  const box2: SetShapeId[] = ["star", "star", "star"];
  const optA: SetShapeId[] = ["star", "square", "square", "triangle"];
  const optB: SetShapeId[] = ["hexagon", "hexagon", "star"];
  const optC: SetShapeId[] = ["square", "square", "square", "square"];

  return {
    id: "sn-34-1",
    dictOrder: ["square", "star", "triangle", "hexagon"],
    values,
    box1,
    box2,
    targetSum: 12,
    options: [
      { label: "a", shapes: optA, sum: sumShapes(optA, values) },
      { label: "b", shapes: optB, sum: sumShapes(optB, values) },
      { label: "c", shapes: optC, sum: sumShapes(optC, values) },
    ],
    correctLabel: "c",
    pythonToast: "sum(kotak_1) == sum(kotak_c) == 12  # True!",
  };
}

function buildSubsetWithExactSum(
  pool: SetShapeId[],
  values: Partial<Record<SetShapeId, number>>,
  target: number,
  minLen: number,
  maxLen: number,
  rng: () => number,
  avoidSignature?: string,
): SetShapeId[] | null {
  for (let attempt = 0; attempt < 250; attempt += 1) {
    const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
    const picked: SetShapeId[] = [];
    for (let i = 0; i < len; i += 1) {
      picked.push(pool[Math.floor(rng() * pool.length)]);
    }
    if (sumShapes(picked, values) === target) {
      const sig = [...picked].sort().join(",");
      if (!avoidSignature || sig !== avoidSignature) {
        return picked;
      }
    }
  }
  return null;
}

function buildWrongSubset(
  pool: SetShapeId[],
  values: Partial<Record<SetShapeId, number>>,
  targetSum: number,
  minLen: number,
  maxLen: number,
  rng: () => number,
  avoidSums: number[],
): SetShapeId[] | null {
  for (let attempt = 0; attempt < 250; attempt += 1) {
    const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
    const picked: SetShapeId[] = [];
    for (let i = 0; i < len; i += 1) {
      picked.push(pool[Math.floor(rng() * pool.length)]);
    }
    const s = sumShapes(picked, values);
    if (s !== targetSum && !avoidSums.includes(s)) {
      return picked;
    }
  }
  return null;
}

function generateSetaraQuestions(grade: GradeLevel): SetEqualityQuestion[] {
  const list: SetEqualityQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("3,4,5,6|12");
  }

  const seed = grade === "1-2" ? 21077 : grade === "3-4" ? 41077 : 61077;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 8000) {
    guard += 1;

    if (grade === "1-2") {
      const dictCount = rng() < 0.5 ? 2 : 3;
      const dictOrder = shuffleDeterministic(
        ALL_SHAPE_IDS,
        guard + list.length * 7,
      ).slice(0, dictCount);
      const values: Partial<Record<SetShapeId, number>> = {};
      const usedVals = new Set<number>();
      for (const sh of dictOrder) {
        let v = randInt(1, 4);
        let tries = 0;
        while (usedVals.has(v) && tries < 10) {
          v = randInt(1, 4);
          tries += 1;
        }
        usedVals.add(v);
        values[sh] = v;
      }

      const targetSum = randInt(4, 10);
      const box1 = buildSubsetWithExactSum(dictOrder, values, targetSum, 2, 3, rng);
      if (!box1) continue;
      const box1Sig = [...box1].sort().join(",");
      const correctShapes =
        buildSubsetWithExactSum(dictOrder, values, targetSum, 2, 4, rng, box1Sig) ??
        buildSubsetWithExactSum(dictOrder, values, targetSum, 2, 4, rng);
      if (!correctShapes) continue;

      const wrong1 = buildWrongSubset(dictOrder, values, targetSum, 2, 3, rng, []);
      if (!wrong1) continue;
      const sumW1 = sumShapes(wrong1, values);
      const wrong2 = buildWrongSubset(dictOrder, values, targetSum, 2, 4, rng, [sumW1]);
      if (!wrong2) continue;

      const sig = `${dictOrder.map((s) => `${s}:${values[s]}`).join(",")}|${targetSum}|${box1Sig}`;
      if (seen.has(sig)) continue;

      const rawChoices = shuffleDeterministic(
        [
          { shapes: correctShapes, sum: targetSum, isCorrect: true },
          { shapes: wrong1, sum: sumW1, isCorrect: false },
          { shapes: wrong2, sum: sumShapes(wrong2, values), isCorrect: false },
        ],
        guard * 11 + list.length,
      );
      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: SetEqualityOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], shapes: ch.shapes, sum: ch.sum };
      });

      seen.add(sig);
      list.push({
        id: `sn-12-${list.length + 1}`,
        dictOrder,
        values,
        box1,
        box2: null,
        targetSum,
        options,
        correctLabel,
        pythonToast: `sum(kotak_1) == sum(kotak_${correctLabel}) == ${targetSum}  # True!`,
      });
    } else {
      const minV = grade === "3-4" ? 2 : 3;
      const maxV = grade === "3-4" ? 7 : 9;
      const dictOrder: SetShapeId[] = ["square", "star", "triangle", "hexagon"];
      const pickedVals = shuffleDeterministic(
        Array.from({ length: maxV - minV + 1 }, (_, i) => minV + i),
        guard * 3 + list.length,
      ).slice(0, 4);
      const values: Record<SetShapeId, number> = {
        square: pickedVals[0],
        star: pickedVals[1],
        triangle: pickedVals[2],
        hexagon: pickedVals[3],
      };

      const targetSum =
        grade === "3-4" ? randInt(8, 18) : randInt(12, 28);
      const minLen = grade === "3-4" ? 2 : 3;
      const maxLen = grade === "3-4" ? 4 : 5;

      const box1 = buildSubsetWithExactSum(dictOrder, values, targetSum, minLen, maxLen, rng);
      if (!box1) continue;
      const box1Sig = [...box1].sort().join(",");

      const box2 = buildSubsetWithExactSum(
        dictOrder,
        values,
        targetSum,
        minLen,
        maxLen,
        rng,
        box1Sig,
      );
      if (!box2) continue;
      const box2Sig = [...box2].sort().join(",");

      const correctShapes =
        buildSubsetWithExactSum(dictOrder, values, targetSum, minLen, maxLen, rng, box2Sig) ??
        buildSubsetWithExactSum(dictOrder, values, targetSum, minLen, maxLen, rng);
      if (!correctShapes) continue;

      const wrong1 = buildWrongSubset(dictOrder, values, targetSum, minLen, maxLen, rng, []);
      if (!wrong1) continue;
      const sumW1 = sumShapes(wrong1, values);
      const wrong2 = buildWrongSubset(dictOrder, values, targetSum, minLen, maxLen, rng, [
        sumW1,
      ]);
      if (!wrong2) continue;

      const sig = `${pickedVals.join(",")}|${targetSum}`;
      if (seen.has(sig)) continue;

      const rawChoices = shuffleDeterministic(
        [
          { shapes: correctShapes, sum: targetSum, isCorrect: true },
          { shapes: wrong1, sum: sumW1, isCorrect: false },
          { shapes: wrong2, sum: sumShapes(wrong2, values), isCorrect: false },
        ],
        guard * 13 + list.length,
      );
      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: SetEqualityOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], shapes: ch.shapes, sum: ch.sum };
      });

      seen.add(sig);
      list.push({
        id: `sn-${grade}-${list.length + 1}`,
        dictOrder,
        values,
        box1,
        box2,
        targetSum,
        options,
        correctLabel,
        pythonToast: `sum(kotak_1) == sum(kotak_${correctLabel}) == ${targetSum}  # True!`,
      });
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, SetEqualityQuestion[]> = {
  "1-2": generateSetaraQuestions("1-2"),
  "3-4": generateSetaraQuestions("3-4"),
  "5-6": generateSetaraQuestions("5-6"),
};

const LOGIC_DICT_BY_GRADE: Record<GradeLevel, Record<SetShapeId, number>> = {
  "1-2": { square: 3, star: 4, triangle: 5, hexagon: 6 },
  "3-4": { square: 4, star: 5, triangle: 7, hexagon: 8 },
  "5-6": { square: 5, star: 6, triangle: 9, hexagon: 10 },
};

function buildStage2Questions(grade: GradeLevel): SetLogicQuestion[] {
  const vals = LOGIC_DICT_BY_GRADE[grade];
  const gtTarget = grade === "1-2" ? 10 : grade === "3-4" ? 14 : 18;
  const eqTarget = grade === "1-2" ? 15 : grade === "3-4" ? 21 : 27;
  const q4Threshold = grade === "1-2" ? 10 : grade === "3-4" ? 14 : 18;
  const q4AddTrue = grade === "1-2" ? 4 : grade === "3-4" ? 5 : 6;
  const q4AddFalse = grade === "1-2" ? 2 : grade === "3-4" ? 2 : 3;
  const q5SumLimit = grade === "1-2" ? 12 : grade === "3-4" ? 15 : 18;
  const q5TargetTrue = grade === "1-2" ? 18 : grade === "3-4" ? 24 : 30;
  const q5TargetFalse = grade === "1-2" ? 16 : grade === "3-4" ? 22 : 28;

  const q1A: SetShapeId[] = ["square", "square", "square"];
  const q1B: SetShapeId[] = ["star", "triangle", "square"];
  const q1C: SetShapeId[] = ["hexagon", "hexagon"];

  const q2A: SetShapeId[] = ["triangle", "triangle", "triangle"];
  const q2B: SetShapeId[] =
    grade === "1-2"
      ? ["square", "star", "star", "star"]
      : grade === "3-4"
        ? ["square", "star", "triangle", "star"]
        : ["square", "star", "star", "hexagon"];
  const q2C: SetShapeId[] = ["hexagon", "triangle", "square"];

  const q3A: SetShapeId[] = ["square", "star"];
  const q3B: SetShapeId[] = ["triangle", "star", "square"];
  const q3C: SetShapeId[] = ["triangle", "triangle", "triangle"];

  const q4Case: SetShapeId[] = ["hexagon", "triangle"];
  const q4CaseSum = sumShapes(q4Case, vals);
  const q4Target = q4CaseSum + q4AddTrue;
  const q4A: SetShapeId[] = ["triangle", "star", "square"];
  const q4B: SetShapeId[] = ["hexagon", "triangle", "star"];
  const q4C: SetShapeId[] = ["triangle", "triangle", "square"];

  const q5Case: SetShapeId[] = ["star", "triangle"];
  const q5CaseSum = sumShapes(q5Case, vals);
  const q5A: SetShapeId[] = ["hexagon", "hexagon", "hexagon"];
  const q5B: SetShapeId[] =
    grade === "1-2"
      ? ["hexagon", "star", "star", "square"]
      : grade === "3-4"
        ? ["hexagon", "star", "star", "star"]
        : ["hexagon", "hexagon", "triangle"];
  const q5C: SetShapeId[] = ["triangle", "triangle", "hexagon"];

  const mkQ1Checks = (sh: SetShapeId[]): SetLogicCheck[] => {
    const s = sumShapes(sh, vals);
    const hasStar = sh.includes("star");
    return [
      { label: `Total nilai = ${s} (> ${gtTarget})`, passed: s > gtTarget },
      {
        label: `Ada Bintang Kuning (${vals.star})`,
        passed: hasStar,
      },
    ];
  };

  const mkQ2Checks = (sh: SetShapeId[]): SetLogicCheck[] => {
    const s = sumShapes(sh, vals);
    return [
      { label: `Total nilai = ${s} (== ${eqTarget})`, passed: s === eqTarget },
      { label: `Jumlah bentuk = ${sh.length} buah (== 3)`, passed: sh.length === 3 },
    ];
  };

  const mkQ3Checks = (sh: SetShapeId[]): SetLogicCheck[] => {
    const s = sumShapes(sh, vals);
    const isEven = s % 2 === 0;
    const hasHex = sh.includes("hexagon");
    return [
      { label: `Total nilai = ${s} (genap)`, passed: isEven },
      {
        label: `Ada Heksagon Pink (${vals.hexagon})`,
        passed: hasHex,
      },
    ];
  };

  const mkQ4Checks = (sh: SetShapeId[]): SetLogicCheck[] => {
    const s = sumShapes(sh, vals);
    return [
      {
        label: `Kotak 1 = ${q4CaseSum} (> ${q4Threshold}) → target ${q4CaseSum} + ${q4AddTrue} = ${q4Target}`,
        passed: true,
      },
      { label: `Total kartu dipilih = ${s} (== ${q4Target})`, passed: s === q4Target },
    ];
  };

  const mkQ5Checks = (sh: SetShapeId[]): SetLogicCheck[] => {
    const s = sumShapes(sh, vals);
    return [
      {
        label: `Kotak 1 ada Bintang & total ${q5CaseSum} (< ${q5SumLimit}) → target ${q5TargetTrue}`,
        passed: true,
      },
      {
        label: `Total kartu dipilih = ${s} (== ${q5TargetTrue})`,
        passed: s === q5TargetTrue,
      },
    ];
  };

  return [
    {
      id: `sn-${grade}-logic-1`,
      keyword: "DAN",
      questionParts: [
        { text: `Pilih kartu bentuk yang total nilainya lebih dari ${gtTarget} ` },
        { text: "DAN", badge: "DAN" },
        { text: ` memiliki setidaknya 1 Bintang Kuning (${vals.star}).` },
      ],
      options: [
        { label: "a", shapes: q1A, sum: sumShapes(q1A, vals), checks: mkQ1Checks(q1A) },
        { label: "b", shapes: q1B, sum: sumShapes(q1B, vals), checks: mkQ1Checks(q1B) },
        { label: "c", shapes: q1C, sum: sumShapes(q1C, vals), checks: mkQ1Checks(q1C) },
      ],
      correctLabel: "b",
      wrongHint: `Syarat DAN butuh KEDUANYA benar: total > ${gtTarget} DAN ada Bintang Kuning (${vals.star})!`,
      pythonToast: `(sum(kartu_b) > ${gtTarget}) and ("⭐" in kartu_b)  # True (${sumShapes(q1B, vals)})!`,
    },
    {
      id: `sn-${grade}-logic-2`,
      keyword: "DAN",
      questionParts: [
        { text: `Pilih kartu bentuk yang total nilainya sama dengan ${eqTarget} ` },
        { text: "DAN", badge: "DAN" },
        { text: " jumlah bentuknya tepat 3 buah." },
      ],
      options: [
        { label: "a", shapes: q2A, sum: sumShapes(q2A, vals), checks: mkQ2Checks(q2A) },
        { label: "b", shapes: q2B, sum: sumShapes(q2B, vals), checks: mkQ2Checks(q2B) },
        { label: "c", shapes: q2C, sum: sumShapes(q2C, vals), checks: mkQ2Checks(q2C) },
      ],
      correctLabel: "a",
      wrongHint: `Pastikan totalnya tepat ${eqTarget} DAN hanya ada 3 buah bentuk di dalam kartu!`,
      pythonToast: `(sum(kartu_a) == ${eqTarget}) and (len(kartu_a) == 3)  # True!`,
    },
    {
      id: `sn-${grade}-logic-3`,
      keyword: "ATAU",
      questionParts: [
        { text: "Pilih kartu bentuk yang total nilainya genap " },
        { text: "ATAU", badge: "ATAU" },
        { text: ` mengandung Heksagon Pink (${vals.hexagon}).` },
      ],
      options: [
        { label: "a", shapes: q3A, sum: sumShapes(q3A, vals), checks: mkQ3Checks(q3A) },
        { label: "b", shapes: q3B, sum: sumShapes(q3B, vals), checks: mkQ3Checks(q3B) },
        { label: "c", shapes: q3C, sum: sumShapes(q3C, vals), checks: mkQ3Checks(q3C) },
      ],
      correctLabel: "b",
      wrongHint: `Aturan ATAU cukup salah satu benar: cari yang jumlahnya genap ATAU ada Heksagon (${vals.hexagon})!`,
      pythonToast: `(sum(kartu_b) % 2 == 0) or ("⬡" in kartu_b)  # True (${sumShapes(q3B, vals)})!`,
    },
    {
      id: `sn-${grade}-logic-4`,
      keyword: "JANJI",
      caseBox: { label: "Kotak 1", shapes: q4Case, sum: q4CaseSum },
      ruleText: `JIKA total Kotak 1 lebih besar dari ${q4Threshold}, MAKA pilih kartu yang nilainya sama dengan total Kotak 1 + ${q4AddTrue}. JIKA tidak, pilih yang sama dengan total Kotak 1 + ${q4AddFalse}.`,
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: " di atas, kartu mana yang tepat?" },
      ],
      options: [
        { label: "a", shapes: q4A, sum: sumShapes(q4A, vals), checks: mkQ4Checks(q4A) },
        { label: "b", shapes: q4B, sum: sumShapes(q4B, vals), checks: mkQ4Checks(q4B) },
        { label: "c", shapes: q4C, sum: sumShapes(q4C, vals), checks: mkQ4Checks(q4C) },
      ],
      correctLabel: "b",
      wrongHint: `Hitung Kotak 1 (${q4CaseSum} > ${q4Threshold}), lalu tambah ${q4AddTrue} → target = ${q4Target}!`,
      pythonToast: `target = (${q4CaseSum} + ${q4AddTrue}) if ${q4CaseSum} > ${q4Threshold} else (${q4CaseSum} + ${q4AddFalse})  # ${q4Target}`,
    },
    {
      id: `sn-${grade}-logic-5`,
      keyword: "JANJI",
      extraKeyword: "DAN",
      caseBox: { label: "Kotak 1", shapes: q5Case, sum: q5CaseSum },
      ruleText: `JIKA di Kotak 1 ada Bintang Kuning DAN total Kotak 1 kurang dari ${q5SumLimit}, MAKA pilih kartu bernilai ${q5TargetTrue}. JIKA tidak, pilih kartu bernilai ${q5TargetFalse}.`,
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", kartu mana yang harus dipilih?" },
      ],
      options: [
        { label: "a", shapes: q5A, sum: sumShapes(q5A, vals), checks: mkQ5Checks(q5A) },
        { label: "b", shapes: q5B, sum: sumShapes(q5B, vals), checks: mkQ5Checks(q5B) },
        { label: "c", shapes: q5C, sum: sumShapes(q5C, vals), checks: mkQ5Checks(q5C) },
      ],
      correctLabel: "a",
      wrongHint: `Kotak 1 ada Bintang dan totalnya ${q5CaseSum} (< ${q5SumLimit}), jadi keduanya benar! Target = ${q5TargetTrue}.`,
      pythonToast: `if ("⭐" in K1) and (sum(K1) < ${q5SumLimit}): target = ${q5TargetTrue}  # True!`,
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, SetLogicQuestion[]> = {
  "1-2": buildStage2Questions("1-2"),
  "3-4": buildStage2Questions("3-4"),
  "5-6": buildStage2Questions("5-6"),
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

const SetShapeSvg: React.FC<{ shape: SetShapeId; sizeClass?: string }> = ({
  shape,
  sizeClass = "h-7 w-7 sm:h-8 sm:w-8",
}) => {
  const fill = SET_SHAPES[shape].fill;
  const stroke = "#1e293b";
  return (
    <svg viewBox="0 0 48 48" className={sizeClass} aria-label={SET_SHAPES[shape].name}>
      {shape === "square" && (
        <rect
          x={8}
          y={8}
          width={32}
          height={32}
          rx={5}
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
        />
      )}
      {shape === "triangle" && (
        <polygon
          points="24,6 42,40 6,40"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === "star" && (
        <polygon
          points="24,5 29.5,16.8 42.5,18.5 33,27.5 35.4,40.5 24,34.2 12.6,40.5 15,27.5 5.5,18.5 18.5,16.8"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      )}
      {shape === "hexagon" && (
        <polygon
          points="24,5 41,14.5 41,33.5 24,43 7,33.5 7,14.5"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

interface SetaraNilaiMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const SetaraNilaiMission: React.FC<SetaraNilaiMissionProps> = ({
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
  const [showHint, setShowHint] = useState(gradeLevel === "1-2");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["setara-nilai"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage2Questions = STAGE2_BY_GRADE[gradeLevel];
  const stage2Dict = LOGIC_DICT_BY_GRADE[gradeLevel];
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
    setShowHint(gradeLevel === "1-2");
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

  const handleSelectOption = (opt: SetEqualityOption) => {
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
      const chosenFormula = formatSumFormula(opt.shapes, currentQ.values);
      setFeedbackMsg(
        `${chosenFormula}, belum sama dengan ${currentQ.targetSum}!`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: SetLogicOption) => {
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
      saveGameBestScore("setara-nilai", score);
      try {
        window.localStorage.setItem(
          `nalarkode:setara-nilai:stage2:${gradeLevel}`,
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

  const chosenCorrectOpt =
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
              ? "border-violet-400 bg-violet-100 text-violet-900 shadow-xs ring-2 ring-violet-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Setara Nilai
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
      <div className="rounded-2xl border-2 border-violet-100 bg-gradient-to-r from-violet-50 via-pink-50/60 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-violet-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-pink-500 to-emerald-500 transition-all duration-500"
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
                key={`sn-dot-${qIdx + 1}`}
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
                        : "bg-violet-600 text-white ring-2 ring-violet-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-violet-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-violet-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-violet-200 bg-violet-100 text-3xl shadow-inner">
            ⚖️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Himpunan Setara Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago mencocokkan jumlah nilai bentuk dengan{" "}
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
          {/* Kamus Nilai Bentuk (Dashed Box) */}
          <div className="rounded-2xl border-2 border-dashed border-purple-300 bg-purple-50/50 p-3 shadow-xs">
            <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-purple-800">
              Kunci Nilai Bentuk
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {ALL_SHAPE_IDS.map((sh) => (
                <div
                  key={sh}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs font-black text-slate-800 shadow-xs sm:text-sm"
                >
                  <SetShapeSvg shape={sh} sizeClass="h-5 w-5" />
                  <span>{SET_SHAPES[sh].name}</span>
                  <span>=</span>
                  <span className="text-purple-800">{stage2Dict[sh]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Tahap 2 Card: Case Box + Promise + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-violet-50/40 p-4 shadow-md sm:p-5">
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

            {currentLogicQ.caseBox && (
              <div className="mb-3 flex justify-center">
                <div
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-4 py-2.5 shadow-xs transition-all duration-300 ${
                    isSolvedStep
                      ? "animate-pop-in border-amber-500 bg-amber-100/90 ring-4 ring-amber-300/70"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">
                    {currentLogicQ.caseBox.label}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {currentLogicQ.caseBox.shapes.map((sh, sIdx) => (
                      <SetShapeSvg
                        key={`case-${sIdx}`}
                        shape={sh}
                        sizeClass="h-7 w-7"
                      />
                    ))}
                  </div>
                  <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-black text-purple-900">
                    {formatSumFormula(currentLogicQ.caseBox.shapes, stage2Dict)}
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

          {/* 3 Logic Shape-Card Options */}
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

                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {opt.shapes.map((sh, idx) => (
                      <SetShapeSvg
                        key={`${opt.label}-${idx}`}
                        shape={sh}
                        sizeClass="h-6 w-6 sm:h-7 sm:w-7"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Per-condition breakdown after selection */}
          {selectedLabel && (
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
                    Hitungan kartu {chosenOpt.label.toUpperCase()}:{" "}
                    <span className="font-mono">
                      {formatSumFormula(chosenOpt.shapes, stage2Dict)}
                    </span>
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
            })()
          )}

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
          {/* Kamus Nilai Bentuk (Dashed Box) */}
          <div className="rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/50 p-3 shadow-xs">
            <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-violet-800">
              Kamus Nilai Bentuk
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {currentQ.dictOrder.map((sh) => (
                <div
                  key={sh}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-sm font-black text-slate-800 shadow-xs"
                >
                  <SetShapeSvg shape={sh} sizeClass="h-6 w-6" />
                  <span>=</span>
                  <span className="text-violet-800">{currentQ.values[sh]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Equality Equation Card: [Kotak 1] == [Kotak 2] == [ ? ] */}
          <div className="rounded-3xl border-2 border-violet-200 bg-gradient-to-b from-white to-violet-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-900">
                Soal {stepIdx + 1} • Setara Nilai
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-black text-sky-900">
                Cari himpunan yang jumlahnya sama!
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              {/* Kotak 1 */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-300 bg-white px-3 py-2.5 shadow-xs">
                  {currentQ.box1.map((sh, idx) => (
                    <SetShapeSvg key={`b1-${idx}`} shape={sh} />
                  ))}
                </div>
                {isSolvedStep && (
                  <span className="animate-pop-in rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                    {formatSumFormula(currentQ.box1, currentQ.values)}
                  </span>
                )}
              </div>

              <span className="text-2xl font-black text-violet-700">=</span>

              {/* Kotak 2 (if present) */}
              {currentQ.box2 && (
                <>
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-300 bg-white px-3 py-2.5 shadow-xs">
                      {currentQ.box2.map((sh, idx) => (
                        <SetShapeSvg key={`b2-${idx}`} shape={sh} />
                      ))}
                    </div>
                    {isSolvedStep && (
                      <span className="animate-pop-in rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                        {formatSumFormula(currentQ.box2, currentQ.values)}
                      </span>
                    )}
                  </div>

                  <span className="text-2xl font-black text-violet-700">=</span>
                </>
              )}

              {/* Target [ ? ] */}
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex min-h-[54px] min-w-[76px] flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 px-3 py-2.5 transition-all ${
                    isSolvedStep && chosenCorrectOpt
                      ? "animate-pop-in border-emerald-500 bg-emerald-50 shadow-sm"
                      : "animate-pulse border-slate-800 bg-[#fde68a] text-amber-950"
                  }`}
                >
                  {isSolvedStep && chosenCorrectOpt ? (
                    chosenCorrectOpt.shapes.map((sh, idx) => (
                      <SetShapeSvg key={`ans-${idx}`} shape={sh} />
                    ))
                  ) : (
                    <span className="text-2xl font-black">?</span>
                  )}
                </div>
                {isSolvedStep && chosenCorrectOpt && (
                  <span className="animate-pop-in rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white">
                    {formatSumFormula(chosenCorrectOpt.shapes, currentQ.values)}
                  </span>
                )}
              </div>
            </div>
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

          {/* 3 Squishy 3D Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-violet-300 hover:bg-violet-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-violet-400 border-b-4 bg-violet-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[84px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-violet-100 text-violet-800 group-hover:bg-violet-200"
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

                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {opt.shapes.map((sh, idx) => (
                      <SetShapeSvg
                        key={`${opt.label}-${idx}`}
                        shape={sh}
                        sizeClass="h-6 w-6 sm:h-7 sm:w-7"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Optional Hint below options for Kelas 1-2 (and toggleable for 3-4) */}
          {gradeLevel !== "5-6" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-xs font-bold text-slate-700">
              {showHint ? (
                <span>
                  💡 Petunjuk jumlah Kotak 1:{" "}
                  <strong className="text-violet-900">
                    {formatSumFormula(currentQ.box1, currentQ.values)}
                  </strong>
                </span>
              ) : (
                <span className="text-slate-500">
                  Butuh bantuan menghitung Kotak 1?
                </span>
              )}
              {gradeLevel === "3-4" && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl border border-violet-300 bg-white px-2.5 py-1 text-xs font-black text-violet-800 shadow-xs hover:bg-violet-50"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {showHint ? "Tutup Petunjuk" : "Lihat Petunjuk"}
                </button>
              )}
            </div>
          )}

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
