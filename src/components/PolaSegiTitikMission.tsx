import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type DotColor = "black" | "white" | "blue";

interface PolygonRenderOptions {
  dots?: 0 | 1 | 2 | 3;
  dotColor?: DotColor;
  fill?: string;
  rotationDeg?: number;
  sizeClass?: string;
}

interface PolyItem {
  sides: number;
  dots: 0 | 1 | 2 | 3;
  dotColor: DotColor;
  fill: string;
  rotationDeg: number;
}

interface PolyOption {
  label: "a" | "b" | "c";
  item: PolyItem;
}

interface PolyPatternQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  sequence: PolyItem[];
  missingIdx: number;
  answer: PolyItem;
  options: PolyOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface PolyLogicCheck {
  label: string;
  passed: boolean;
}

interface PolyLogicOption {
  label: "a" | "b" | "c";
  item: PolyItem;
  checks: PolyLogicCheck[];
}

interface PolyLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  caseItem?: PolyItem;
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: PolyLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function itemSignature(item: PolyItem): string {
  return `${item.sides}|${item.dots}|${item.dotColor}|${item.fill}|${item.rotationDeg}`;
}

function itemsEqual(a: PolyItem, b: PolyItem): boolean {
  return itemSignature(a) === itemSignature(b);
}

export function renderPolygon(
  sides: number,
  options: PolygonRenderOptions = {},
): React.ReactElement {
  const {
    dots = 0,
    dotColor = "black",
    fill = "#D1D5DB",
    rotationDeg = 0,
    sizeClass = "h-12 w-12 sm:h-14 sm:w-14",
  } = options;

  const cx = 50;
  const cy = 50;
  const r = 37;
  const startAngle = -Math.PI / 2 + (rotationDeg * Math.PI) / 180;
  const points = Array.from({ length: sides }, (_, i) => {
    const angle = startAngle + (i * 2 * Math.PI) / sides;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");

  const dotFill =
    dotColor === "white"
      ? "#FFFFFF"
      : dotColor === "blue"
        ? "#2563EB"
        : "#111827";
  const dotStroke = dotColor === "white" ? "#111827" : "none";

  const dotPositions: Array<[number, number]> =
    dots === 1
      ? [[50, 50]]
      : dots === 2
        ? [
            [42, 50],
            [58, 50],
          ]
        : dots === 3
          ? [
              [50, 41],
              [41, 56],
              [59, 56],
            ]
          : [];

  return (
    <svg
      viewBox="0 0 100 100"
      className={sizeClass}
      aria-label={`Poligon ${sides} sisi`}
    >
      <polygon
        points={points}
        fill={fill}
        stroke="#334155"
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      {dotPositions.map(([dx, dy], idx) => (
        <circle
          key={idx}
          cx={dx}
          cy={dy}
          r={5.2}
          fill={dotFill}
          stroke={dotStroke}
          strokeWidth={dotStroke === "none" ? 0 : 2.2}
        />
      ))}
    </svg>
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

function clampSides(s: number): number {
  return Math.max(3, Math.min(12, s));
}

function buildWorksheetQ1(): PolyPatternQuestion {
  const sequence: PolyItem[] = [
    { sides: 3, dots: 1, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
    { sides: 4, dots: 0, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
    { sides: 5, dots: 1, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
    { sides: 6, dots: 0, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
    { sides: 7, dots: 1, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
  ];
  const answer = sequence[4];
  return {
    id: "pst-12-1",
    tier: "Mudah",
    sequence,
    missingIdx: 4,
    answer,
    options: [
      {
        label: "a",
        item: { sides: 7, dots: 0, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
      },
      {
        label: "b",
        item: { sides: 6, dots: 1, dotColor: "black", fill: "#D1D5DB", rotationDeg: 0 },
      },
      { label: "c", item: answer },
    ],
    correctLabel: "c",
    explanationText:
      "Pola sisi: 3 → 4 → 5 → 6 → 7 (+1) | Pola titik: Ada → Tidak → Ada → Tidak → Ada.",
    pythonToast: "sisi = 6 + 1; titik = True  # Segi 7 dengan titik!",
  };
}

function makeDistinctDistractors(
  answer: PolyItem,
  rng: () => number,
  seedOffset: number,
): [PolyItem, PolyItem] {
  const altSides =
    answer.sides >= 12
      ? answer.sides - 1
      : answer.sides <= 3
        ? answer.sides + 1
        : rng() < 0.5
          ? answer.sides - 1
          : answer.sides + 1;

  const altDots: 0 | 1 | 2 | 3 =
    answer.dots === 0
      ? 1
      : answer.dots === 1
        ? 0
        : answer.dots === 2
          ? 1
          : 2;

  const altColor: DotColor =
    answer.dotColor === "black"
      ? "white"
      : answer.dotColor === "white"
        ? "black"
        : "black";

  const altFill = answer.fill === "#D1D5DB" ? "#BAE6FD" : "#D1D5DB";

  // D1: same sides, different dots or dotColor
  const d1: PolyItem =
    answer.dots > 0 && rng() < 0.35
      ? { ...answer, dotColor: altColor }
      : { ...answer, dots: altDots };

  // D2: different sides, same dots (or also tweaked)
  const d2: PolyItem = { ...answer, sides: altSides };

  if (itemsEqual(d1, answer) || itemsEqual(d1, d2)) {
    return [
      { ...answer, dots: altDots },
      { ...answer, sides: altSides, fill: itemsEqual(d2, answer) ? altFill : answer.fill },
    ];
  }

  return seedOffset % 2 === 0 ? [d1, d2] : [d2, d1];
}

function generatePolyQuestions(grade: GradeLevel): PolyPatternQuestion[] {
  const list: PolyPatternQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add(q1.sequence.map(itemSignature).join(">") + "|4");
  }

  const seed = grade === "1-2" ? 31088 : grade === "3-4" ? 51088 : 71088;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 8000) {
    guard += 1;
    const idx = list.length; // 0..19
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let sequence: PolyItem[] = [];
    let missingIdx = 4;
    let explanationText = "";
    let pythonToast = "";

    if (grade === "1-2") {
      if (tier === "Mudah") {
        const startSides = randInt(3, 4);
        const startDot = rng() < 0.5 ? 1 : 0;
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i),
          dots: ((i % 2 === 0 ? startDot : 1 - startDot) as 0 | 1),
          dotColor: "black" as DotColor,
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `Pola sisi: ${sequence.map((s) => s.sides).join(" → ")} (+1) | Titik bergantian setiap langkah.`;
        pythonToast = `sisi = ${ans.sides}; titik = ${ans.dots > 0 ? "Ada" : "Tidak"}`;
      } else if (tier === "Sedang") {
        const descending = rng() < 0.55;
        const startSides = descending ? randInt(7, 8) : randInt(3, 4);
        const step = descending ? -1 : 1;
        const useColorAlt = !descending || rng() < 0.5;
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: useColorAlt ? 1 : ((i % 2 === 0 ? 1 : 0) as 0 | 1),
          dotColor: useColorAlt ? (i % 2 === 0 ? "black" : "white") : "black",
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `Pola sisi: ${sequence.map((s) => s.sides).join(" → ")} (${step > 0 ? "+1" : "-1"}) | ${
          useColorAlt
            ? "Warna titik bergantian Hitam & Putih."
            : "Titik bergantian Ada & Tidak."
        }`;
        pythonToast = `sisi = ${ans.sides}; warna_titik = "${ans.dotColor}"`;
      } else {
        const descending = rng() < 0.4;
        const startSides = descending ? randInt(7, 8) : randInt(3, 4);
        const step = descending ? -1 : 1;
        const patOptions: Array<[0 | 1, 0 | 1, 0 | 1]> = [
          [1, 1, 0],
          [1, 0, 0],
          [0, 1, 1],
        ];
        const pat = patOptions[randInt(0, patOptions.length - 1)];
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: pat[i % 3],
          dotColor: "black" as DotColor,
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = randInt(2, 3);
        const ans = sequence[missingIdx];
        explanationText = `Pola sisi: ${sequence.map((s) => s.sides).join(" → ")} | Pola titik berulang setiap 3 langkah.`;
        pythonToast = `pola_3[${missingIdx}] -> segi_${ans.sides}, titik=${ans.dots}`;
      }
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        const step = rng() < 0.55 ? 1 : 2;
        const startSides = step === 2 ? randInt(3, 4) : randInt(3, 6);
        const startDot = rng() < 0.5 ? 1 : 0;
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: ((i % 2 === 0 ? startDot : 1 - startDot) as 0 | 1),
          dotColor: "black" as DotColor,
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `Pola sisi: ${sequence.map((s) => s.sides).join(" → ")} (+${step}) | Titik bergantian setiap bangun.`;
        pythonToast = `sisi = ${ans.sides}; titik = ${ans.dots}`;
      } else if (tier === "Sedang") {
        const descending = rng() < 0.4;
        const step = descending ? -1 : 1;
        const startSides = descending ? randInt(7, 9) : randInt(3, 5);
        const incDots = rng() < 0.6;
        const fills = ["#D1D5DB", "#BAE6FD"];
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: incDots ? ((i % 4) as 0 | 1 | 2 | 3) : ((i % 2) as 0 | 1),
          dotColor: "black" as DotColor,
          fill: incDots ? "#D1D5DB" : fills[i % 2],
          rotationDeg: 0,
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `Sisi ${step > 0 ? "+1" : "-1"} (${sequence.map((s) => s.sides).join(" → ")}) & ${
          incDots ? "jumlah titik bertambah (0→1→2→3→0)" : "warna bangun bergantian"
        }.`;
        pythonToast = `segi = ${ans.sides}; titik = ${ans.dots}`;
      } else {
        const step = rng() < 0.5 ? 1 : -1;
        const startSides = step > 0 ? randInt(3, 5) : randInt(8, 10);
        const dotPat: Array<0 | 1 | 2> = [0, 1, 2];
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: dotPat[i % 3],
          dotColor: i % 2 === 0 ? "black" : "blue",
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = randInt(2, 4);
        const ans = sequence[missingIdx];
        explanationText = `Posisi ke-${missingIdx + 1}: sisi ${ans.sides}, ${ans.dots} titik (${ans.dotColor === "blue" ? "biru" : "hitam"}).`;
        pythonToast = `posisi_${missingIdx + 1} = (segi_${ans.sides}, titik_${ans.dots})`;
      }
    } else {
      // Kelas 5-6
      if (tier === "Mudah") {
        const step = rng() < 0.5 ? 2 : -2;
        const startSides = step > 0 ? randInt(3, 4) : randInt(11, 12);
        const period = rng() < 0.5 ? 2 : 3;
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: ((i % period === 0 ? 1 : 0) as 0 | 1),
          dotColor: "black" as DotColor,
          fill: "#D1D5DB",
          rotationDeg: 0,
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `Pola sisi: ${sequence.map((s) => s.sides).join(" → ")} (${step > 0 ? "+2" : "-2"}) | Periode titik ${period}.`;
        pythonToast = `sisi = ${ans.sides}; titik = ${ans.dots}`;
      } else if (tier === "Sedang") {
        const step = rng() < 0.5 ? 1 : 2;
        const startSides = step === 2 ? 3 : randInt(3, 5);
        const rots = [0, 30, 45];
        const fills = ["#D1D5DB", "#DDD6FE", "#FDE68A"];
        sequence = Array.from({ length: 5 }, (_, i) => ({
          sides: clampSides(startSides + i * step),
          dots: (((i % 3) + 1) as 1 | 2 | 3),
          dotColor: i % 2 === 0 ? "black" : "blue",
          fill: fills[i % fills.length],
          rotationDeg: rots[i % rots.length],
        }));
        missingIdx = 4;
        const ans = sequence[missingIdx];
        explanationText = `3 atribut sekaligus: sisi +${step}, titik 1→2→3, serta rotasi (${ans.rotationDeg}°) & warna berulang.`;
        pythonToast = `segi=${ans.sides}, titik=${ans.dots}, rotasi=${ans.rotationDeg}`;
      } else {
        // Susah: odd & even positions follow different rules!
        const oddBase = randInt(3, 5);
        const evenBase = randInt(7, 9);
        sequence = Array.from({ length: 5 }, (_, i) => {
          const isEvenIdx = i % 2 === 0; // pos 1, 3, 5
          const stepNum = Math.floor(i / 2);
          return {
            sides: clampSides(
              isEvenIdx ? oddBase + stepNum * 2 : evenBase - stepNum,
            ),
            dots: isEvenIdx ? (((stepNum % 3) + 1) as 1 | 2 | 3) : 0,
            dotColor: isEvenIdx ? "blue" : "black",
            fill: isEvenIdx ? "#D1D5DB" : "#BAE6FD",
            rotationDeg: 0,
          };
        });
        missingIdx = randInt(3, 4);
        const ans = sequence[missingIdx];
        explanationText = `Pola selang-seling: urutan ganjil (1,3,5) sisi +2 & bertitik biru; urutan genap (2,4) sisi -1 & biru muda.`;
        pythonToast = `selang_seling[${missingIdx}] -> segi_${ans.sides}, titik=${ans.dots}`;
      }
    }

    const answer = sequence[missingIdx];
    const sig = `${sequence.map(itemSignature).join(">")}|${missingIdx}`;
    if (seen.has(sig)) continue;

    const [d1, d2] = makeDistinctDistractors(answer, rng, guard + idx);
    if (itemsEqual(d1, answer) || itemsEqual(d2, answer) || itemsEqual(d1, d2)) {
      continue;
    }

    const rawChoices = shuffleDeterministic(
      [
        { item: answer, isCorrect: true },
        { item: d1, isCorrect: false },
        { item: d2, isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: PolyOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], item: ch.item };
    });

    seen.add(sig);
    list.push({
      id: `pst-${grade}-${list.length + 1}`,
      tier,
      sequence,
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

const GENERATED_BY_GRADE: Record<GradeLevel, PolyPatternQuestion[]> = {
  "1-2": generatePolyQuestions("1-2"),
  "3-4": generatePolyQuestions("3-4"),
  "5-6": generatePolyQuestions("5-6"),
};

function mkPoly(
  sides: number,
  dots: 0 | 1 | 2 | 3,
  dotColor: DotColor = "black",
): PolyItem {
  return { sides, dots, dotColor, fill: "#D1D5DB", rotationDeg: 0 };
}

function buildStage2PolyQuestions(grade: GradeLevel): PolyLogicQuestion[] {
  if (grade === "1-2") {
    const q1a = mkPoly(6, 0);
    const q1b = mkPoly(5, 1);
    const q1c = mkPoly(7, 1);

    const q2a = mkPoly(6, 0);
    const q2b = mkPoly(6, 1);
    const q2c = mkPoly(5, 0);

    const q3a = mkPoly(4, 0);
    const q3b = mkPoly(6, 1);
    const q3c = mkPoly(8, 0);

    const q4a = mkPoly(6, 0);
    const q4b = mkPoly(6, 1);
    const q4c = mkPoly(7, 1);

    const q5a = mkPoly(7, 0);
    const q5b = mkPoly(7, 1);
    const q5c = mkPoly(8, 0);

    return [
      {
        id: "pst-12-logic-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih bangun datar yang memiliki lebih dari 5 sisi " },
          { text: "DAN", badge: "DAN" },
          { text: " memiliki titik hitam di tengah." },
        ],
        options: [
          {
            label: "a",
            item: q1a,
            checks: [
              { label: "Jumlah sisi = 6 (> 5)", passed: true },
              { label: "Titik hitam di tengah", passed: false },
            ],
          },
          {
            label: "b",
            item: q1b,
            checks: [
              { label: "Jumlah sisi = 5 (tidak > 5)", passed: false },
              { label: "Titik hitam di tengah", passed: true },
            ],
          },
          {
            label: "c",
            item: q1c,
            checks: [
              { label: "Jumlah sisi = 7 (> 5)", passed: true },
              { label: "Titik hitam di tengah", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: sisi > 5 DAN punya titik hitam!",
        pythonToast: "(sisi > 5) and (titik == True)  # Segi 7 dengan titik!",
      },
      {
        id: "pst-12-logic-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih bangun datar yang jumlah sisinya genap " },
          { text: "DAN", badge: "DAN" },
          { text: " tanpa titik di tengah." },
        ],
        options: [
          {
            label: "a",
            item: q2a,
            checks: [
              { label: "Jumlah sisi = 6 (genap)", passed: true },
              { label: "Tanpa titik di tengah", passed: true },
            ],
          },
          {
            label: "b",
            item: q2b,
            checks: [
              { label: "Jumlah sisi = 6 (genap)", passed: true },
              { label: "Tanpa titik (ada titik)", passed: false },
            ],
          },
          {
            label: "c",
            item: q2c,
            checks: [
              { label: "Jumlah sisi = 5 (ganjil)", passed: false },
              { label: "Tanpa titik di tengah", passed: true },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Cari bangun bersisi genap (6) DAN tidak punya titik!",
        pythonToast: "(sisi % 2 == 0) and (titik == 0)  # Segi 6 tanpa titik!",
      },
      {
        id: "pst-12-logic-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih bangun datar yang memiliki jumlah sisi ganjil " },
          { text: "ATAU", badge: "ATAU" },
          { text: " memiliki titik hitam." },
        ],
        options: [
          {
            label: "a",
            item: q3a,
            checks: [
              { label: "Jumlah sisi = 4 (bukan ganjil)", passed: false },
              { label: "Titik hitam", passed: false },
            ],
          },
          {
            label: "b",
            item: q3b,
            checks: [
              { label: "Jumlah sisi = 6 (bukan ganjil)", passed: false },
              { label: "Memiliki titik hitam (cukup 1 syarat!)", passed: true },
            ],
          },
          {
            label: "c",
            item: q3c,
            checks: [
              { label: "Jumlah sisi = 8 (bukan ganjil)", passed: false },
              { label: "Titik hitam", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Segi 6 punya titik hitam.",
        pythonToast: "(sisi % 2 == 1) or (titik == True)  # True!",
      },
      {
        id: "pst-12-logic-4",
        keyword: "JANJI",
        caseItem: mkPoly(5, 0),
        ruleText:
          "JIKA bangun sebelumnya bersisi ganjil, MAKA bangun berikutnya bertambah +1 sisi dan TANPA titik. JIKA bersisi genap, MAKA bertambah +2 sisi dan ADA titik.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", bangun berikutnya adalah?" },
        ],
        options: [
          {
            label: "a",
            item: q4a,
            checks: [
              { label: "Segi 5 ganjil → 5 + 1 = 6 sisi", passed: true },
              { label: "Tanpa titik", passed: true },
            ],
          },
          {
            label: "b",
            item: q4b,
            checks: [
              { label: "Segi 5 ganjil → 5 + 1 = 6 sisi", passed: true },
              { label: "Tanpa titik (ada titik)", passed: false },
            ],
          },
          {
            label: "c",
            item: q4c,
            checks: [
              { label: "Jumlah sisi = 7 (seharusnya 6)", passed: false },
              { label: "Tanpa titik (ada titik)", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Segi 5 adalah ganjil → +1 sisi (Segi 6) dan TANPA titik!",
        pythonToast: "if sisi % 2 == 1: next = (5 + 1, 0)  # Segi 6 tanpa titik!",
      },
      {
        id: "pst-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        caseItem: mkPoly(4, 1),
        ruleText:
          "JIKA bangun sebelumnya punya titik DAN sisinya kurang dari 6, MAKA pilih Segi 7 dengan titik hitam. JIKA tidak, pilih Segi 8 tanpa titik.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", bangun mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            item: q5a,
            checks: [
              { label: "Jumlah sisi = 7", passed: true },
              { label: "Dengan titik hitam", passed: false },
            ],
          },
          {
            label: "b",
            item: q5b,
            checks: [
              { label: "Segi 4 punya titik & < 6 → cabang MAKA", passed: true },
              { label: "Segi 7 dengan titik hitam", passed: true },
            ],
          },
          {
            label: "c",
            item: q5c,
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Bukan Segi 7 bertitik", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Segi 4 punya titik DAN 4 < 6 (keduanya benar), jadi pilih Segi 7 dengan titik hitam!",
        pythonToast: "if titik and sisi < 6: pilih = (7, 1)  # True!",
      },
    ];
  }

  if (grade === "3-4") {
    return [
      {
        id: "pst-34-logic-1",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih bangun datar yang memiliki lebih dari 7 sisi " },
          { text: "DAN", badge: "DAN" },
          { text: " memiliki 2 titik hitam." },
        ],
        options: [
          {
            label: "a",
            item: mkPoly(8, 1),
            checks: [
              { label: "Jumlah sisi = 8 (> 7)", passed: true },
              { label: "2 titik hitam (hanya 1)", passed: false },
            ],
          },
          {
            label: "b",
            item: mkPoly(7, 2),
            checks: [
              { label: "Jumlah sisi = 7 (tidak > 7)", passed: false },
              { label: "2 titik hitam", passed: true },
            ],
          },
          {
            label: "c",
            item: mkPoly(9, 2),
            checks: [
              { label: "Jumlah sisi = 9 (> 7)", passed: true },
              { label: "2 titik hitam", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: sisi > 7 DAN ada 2 titik hitam!",
        pythonToast: "(sisi > 7) and (titik == 2)  # Segi 9 dengan 2 titik!",
      },
      {
        id: "pst-34-logic-2",
        keyword: "DAN",
        questionParts: [
          { text: "Pilih bangun datar bersisi genap " },
          { text: "DAN", badge: "DAN" },
          { text: " memiliki titik biru." },
        ],
        options: [
          {
            label: "a",
            item: mkPoly(8, 1, "blue"),
            checks: [
              { label: "Jumlah sisi = 8 (genap)", passed: true },
              { label: "Titik biru", passed: true },
            ],
          },
          {
            label: "b",
            item: mkPoly(8, 1, "black"),
            checks: [
              { label: "Jumlah sisi = 8 (genap)", passed: true },
              { label: "Titik biru (warnanya hitam)", passed: false },
            ],
          },
          {
            label: "c",
            item: mkPoly(9, 1, "blue"),
            checks: [
              { label: "Jumlah sisi = 9 (ganjil)", passed: false },
              { label: "Titik biru", passed: true },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Cari yang bersisi genap (8) DAN titik berwarna biru!",
        pythonToast: '(sisi % 2 == 0) and (warna == "blue")  # True!',
      },
      {
        id: "pst-34-logic-3",
        keyword: "ATAU",
        questionParts: [
          { text: "Pilih bangun datar bersisi ganjil " },
          { text: "ATAU", badge: "ATAU" },
          { text: " memiliki 2 titik hitam." },
        ],
        options: [
          {
            label: "a",
            item: mkPoly(8, 0),
            checks: [
              { label: "Jumlah sisi = 8 (bukan ganjil)", passed: false },
              { label: "2 titik hitam", passed: false },
            ],
          },
          {
            label: "b",
            item: mkPoly(10, 2),
            checks: [
              { label: "Jumlah sisi = 10 (bukan ganjil)", passed: false },
              { label: "Memiliki 2 titik hitam (cukup 1 syarat!)", passed: true },
            ],
          },
          {
            label: "c",
            item: mkPoly(12, 0),
            checks: [
              { label: "Jumlah sisi = 12 (bukan ganjil)", passed: false },
              { label: "2 titik hitam", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Segi 10 punya 2 titik hitam.",
        pythonToast: "(sisi % 2 == 1) or (titik == 2)  # True!",
      },
      {
        id: "pst-34-logic-4",
        keyword: "JANJI",
        caseItem: mkPoly(7, 0),
        ruleText:
          "JIKA bangun sebelumnya bersisi ganjil, MAKA bertambah +1 sisi dan TANPA titik. JIKA genap, MAKA bertambah +2 sisi dan 2 titik.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", bangun berikutnya adalah?" },
        ],
        options: [
          {
            label: "a",
            item: mkPoly(8, 0),
            checks: [
              { label: "Segi 7 ganjil → 7 + 1 = 8 sisi", passed: true },
              { label: "Tanpa titik", passed: true },
            ],
          },
          {
            label: "b",
            item: mkPoly(8, 2),
            checks: [
              { label: "Jumlah sisi = 8", passed: true },
              { label: "Tanpa titik (ada 2 titik)", passed: false },
            ],
          },
          {
            label: "c",
            item: mkPoly(9, 2),
            checks: [
              { label: "Jumlah sisi = 9 (seharusnya 8)", passed: false },
              { label: "Tanpa titik", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Segi 7 adalah ganjil → +1 sisi (Segi 8) dan TANPA titik!",
        pythonToast: "if sisi % 2 == 1: next = (7 + 1, 0)  # Segi 8 tanpa titik!",
      },
      {
        id: "pst-34-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        caseItem: mkPoly(7, 2),
        ruleText:
          "JIKA bangun sebelumnya punya 2 titik DAN sisinya kurang dari 9, MAKA pilih Segi 10 dengan 2 titik hitam. JIKA tidak, pilih Segi 11 tanpa titik.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", bangun mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            item: mkPoly(10, 1),
            checks: [
              { label: "Jumlah sisi = 10", passed: true },
              { label: "2 titik hitam (hanya 1)", passed: false },
            ],
          },
          {
            label: "b",
            item: mkPoly(10, 2),
            checks: [
              { label: "Segi 7 punya 2 titik & < 9 → cabang MAKA", passed: true },
              { label: "Segi 10 dengan 2 titik hitam", passed: true },
            ],
          },
          {
            label: "c",
            item: mkPoly(11, 0),
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Bukan Segi 10 dengan 2 titik", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Segi 7 punya 2 titik DAN 7 < 9, jadi pilih Segi 10 dengan 2 titik hitam!",
        pythonToast: "if titik == 2 and sisi < 9: pilih = (10, 2)  # True!",
      },
    ];
  }

  // Kelas 5-6
  return [
    {
      id: "pst-56-logic-1",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih bangun datar yang memiliki lebih dari 8 sisi " },
        { text: "DAN", badge: "DAN" },
        { text: " memiliki 2 titik biru." },
      ],
      options: [
        {
          label: "a",
          item: mkPoly(10, 1, "blue"),
          checks: [
            { label: "Jumlah sisi = 10 (> 8)", passed: true },
            { label: "2 titik biru (hanya 1)", passed: false },
          ],
        },
        {
          label: "b",
          item: mkPoly(8, 2, "blue"),
          checks: [
            { label: "Jumlah sisi = 8 (tidak > 8)", passed: false },
            { label: "2 titik biru", passed: true },
          ],
        },
        {
          label: "c",
          item: mkPoly(11, 2, "blue"),
          checks: [
            { label: "Jumlah sisi = 11 (> 8)", passed: true },
            { label: "2 titik biru", passed: true },
          ],
        },
      ],
      correctLabel: "c",
      wrongHint: "DAN butuh KEDUANYA benar: sisi > 8 DAN ada 2 titik biru!",
      pythonToast: '(sisi > 8) and (titik == 2 and warna == "blue")  # True!',
    },
    {
      id: "pst-56-logic-2",
      keyword: "DAN",
      questionParts: [
        { text: "Pilih bangun datar bersisi genap " },
        { text: "DAN", badge: "DAN" },
        { text: " memiliki 3 titik hitam." },
      ],
      options: [
        {
          label: "a",
          item: mkPoly(10, 3, "black"),
          checks: [
            { label: "Jumlah sisi = 10 (genap)", passed: true },
            { label: "3 titik hitam", passed: true },
          ],
        },
        {
          label: "b",
          item: mkPoly(10, 2, "black"),
          checks: [
            { label: "Jumlah sisi = 10 (genap)", passed: true },
            { label: "3 titik hitam (hanya 2)", passed: false },
          ],
        },
        {
          label: "c",
          item: mkPoly(9, 3, "black"),
          checks: [
            { label: "Jumlah sisi = 9 (ganjil)", passed: false },
            { label: "3 titik hitam", passed: true },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "Cari bangun bersisi genap (10) DAN tepat 3 titik hitam!",
      pythonToast: "(sisi % 2 == 0) and (titik == 3)  # Segi 10 dengan 3 titik!",
    },
    {
      id: "pst-56-logic-3",
      keyword: "ATAU",
      questionParts: [
        { text: "Pilih bangun datar dengan sisi >= 11 " },
        { text: "ATAU", badge: "ATAU" },
        { text: " memiliki 2 titik biru." },
      ],
      options: [
        {
          label: "a",
          item: mkPoly(8, 1, "black"),
          checks: [
            { label: "Jumlah sisi = 8 (< 11)", passed: false },
            { label: "2 titik biru", passed: false },
          ],
        },
        {
          label: "b",
          item: mkPoly(8, 2, "blue"),
          checks: [
            { label: "Jumlah sisi = 8 (< 11)", passed: false },
            { label: "Memiliki 2 titik biru (cukup 1 syarat!)", passed: true },
          ],
        },
        {
          label: "c",
          item: mkPoly(10, 0),
          checks: [
            { label: "Jumlah sisi = 10 (< 11)", passed: false },
            { label: "2 titik biru", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "ATAU cukup salah satu benar! Bangun b punya 2 titik biru.",
      pythonToast: '(sisi >= 11) or (titik == 2 and warna == "blue")  # True!',
    },
    {
      id: "pst-56-logic-4",
      keyword: "JANJI",
      caseItem: mkPoly(9, 0),
      ruleText:
        "JIKA bangun sebelumnya bersisi ganjil, MAKA bertambah +1 sisi dan TANPA titik. JIKA genap, MAKA bertambah +2 sisi dan 2 titik biru.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", bangun berikutnya adalah?" },
      ],
      options: [
        {
          label: "a",
          item: mkPoly(10, 0),
          checks: [
            { label: "Segi 9 ganjil → 9 + 1 = 10 sisi", passed: true },
            { label: "Tanpa titik", passed: true },
          ],
        },
        {
          label: "b",
          item: mkPoly(10, 2, "blue"),
          checks: [
            { label: "Jumlah sisi = 10", passed: true },
            { label: "Tanpa titik (ada 2 titik biru)", passed: false },
          ],
        },
        {
          label: "c",
          item: mkPoly(11, 2, "blue"),
          checks: [
            { label: "Jumlah sisi = 11 (seharusnya 10)", passed: false },
            { label: "Tanpa titik", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "Segi 9 adalah ganjil → +1 sisi (Segi 10) dan TANPA titik!",
      pythonToast: "if sisi % 2 == 1: next = (9 + 1, 0)  # Segi 10 tanpa titik!",
    },
    {
      id: "pst-56-logic-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      caseItem: mkPoly(8, 2, "blue"),
      ruleText:
        "JIKA bangun sebelumnya punya 2 titik biru DAN sisinya kurang dari 10, MAKA pilih Segi 12 dengan 2 titik biru. JIKA tidak, pilih Segi 11 tanpa titik.",
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", bangun mana yang tepat?" },
      ],
      options: [
        {
          label: "a",
          item: mkPoly(12, 1, "blue"),
          checks: [
            { label: "Jumlah sisi = 12", passed: true },
            { label: "2 titik biru (hanya 1)", passed: false },
          ],
        },
        {
          label: "b",
          item: mkPoly(12, 2, "blue"),
          checks: [
            { label: "Segi 8 punya 2 titik biru & < 10 → cabang MAKA", passed: true },
            { label: "Segi 12 dengan 2 titik biru", passed: true },
          ],
        },
        {
          label: "c",
          item: mkPoly(11, 0),
          checks: [
            { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
            { label: "Bukan Segi 12 dengan 2 titik biru", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Segi 8 punya 2 titik biru DAN 8 < 10, jadi pilih Segi 12 dengan 2 titik biru!",
      pythonToast: 'if (titik == 2 and warna == "blue") and sisi < 10: pilih = (12, 2)  # True!',
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, PolyLogicQuestion[]> = {
  "1-2": buildStage2PolyQuestions("1-2"),
  "3-4": buildStage2PolyQuestions("3-4"),
  "5-6": buildStage2PolyQuestions("5-6"),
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

interface PolaSegiTitikMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaSegiTitikMission: React.FC<PolaSegiTitikMissionProps> = ({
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
    return scores["pola-segi-titik"] ?? 0;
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

  const handleSelectOption = (opt: PolyOption) => {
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
        `Perhatikan jumlah sisi & titiknya! (${currentQ.explanationText})`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: PolyLogicOption) => {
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
      saveGameBestScore("pola-segi-titik", score);
      try {
        window.localStorage.setItem(
          `nalarkode:pola-segi-titik:stage2:${gradeLevel}`,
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
          Tahap 1: Pola Segi &amp; Titik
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
      <div className="rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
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
                key={`pst-dot-${qIdx + 1}`}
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
            ⬡
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Pola Segi &amp; Titik Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca beberapa aturan pola sekaligus dengan{" "}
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

            {currentLogicQ.caseItem && (
              <div className="mb-3 flex justify-center">
                <div
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-4 py-2.5 shadow-xs transition-all duration-300 ${
                    isSolvedStep
                      ? "animate-pop-in border-amber-500 bg-amber-100/90 ring-4 ring-amber-300/70"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">
                    Bangun Sebelumnya
                  </span>
                  {renderPolygon(currentLogicQ.caseItem.sides, {
                    dots: currentLogicQ.caseItem.dots,
                    dotColor: currentLogicQ.caseItem.dotColor,
                    fill: currentLogicQ.caseItem.fill,
                    rotationDeg: currentLogicQ.caseItem.rotationDeg,
                    sizeClass: "h-14 w-14",
                  })}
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

          {/* 3 Polygon SVG Option Cards */}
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
                  className={`group flex min-h-[104px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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
                    {renderPolygon(opt.item.sides, {
                      dots: opt.item.dots,
                      dotColor: opt.item.dotColor,
                      fill: opt.item.fill,
                      rotationDeg: opt.item.rotationDeg,
                      sizeClass: "h-14 w-14 sm:h-16 sm:w-16",
                    })}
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
                    Pemeriksaan kartu {chosenOpt.label.toUpperCase()}:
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
          {/* Sequence Card */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Pola Segi &amp; Titik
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

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {currentQ.sequence.map((item, idx) => {
                const isMissing = idx === currentQ.missingIdx;
                if (isMissing) {
                  return (
                    <div
                      key={`seq-${idx}`}
                      className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed transition-all sm:h-20 sm:w-20 ${
                        isSolvedStep
                          ? "animate-pop-in border-emerald-500 bg-emerald-50 shadow-sm"
                          : "animate-pulse border-slate-700 bg-amber-100/90 text-amber-900"
                      }`}
                    >
                      {isSolvedStep ? (
                        renderPolygon(currentQ.answer.sides, {
                          dots: currentQ.answer.dots,
                          dotColor: currentQ.answer.dotColor,
                          fill: currentQ.answer.fill,
                          rotationDeg: currentQ.answer.rotationDeg,
                          sizeClass: "h-12 w-12 sm:h-14 sm:w-14",
                        })
                      ) : (
                        <span className="text-2xl font-black">?</span>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={`seq-${idx}`}
                    className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white shadow-xs sm:h-20 sm:w-20"
                  >
                    {renderPolygon(item.sides, {
                      dots: item.dots,
                      dotColor: item.dotColor,
                      fill: item.fill,
                      rotationDeg: item.rotationDeg,
                      sizeClass: "h-12 w-12 sm:h-14 sm:w-14",
                    })}
                  </div>
                );
              })}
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

          {/* 3 SVG Option Cards (no text hints before answering) */}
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
                  className={`group flex min-h-[104px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex items-center justify-center py-1">
                    {renderPolygon(opt.item.sides, {
                      dots: opt.item.dots,
                      dotColor: opt.item.dotColor,
                      fill: opt.item.fill,
                      rotationDeg: opt.item.rotationDeg,
                      sizeClass: "h-14 w-14 sm:h-16 sm:w-16",
                    })}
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
