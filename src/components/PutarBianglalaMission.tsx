import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type AnimalEmoji = "🐸" | "🐧" | "🐵" | "🐱" | "🦝" | "🐼" | "🐰" | "🦊";

const ALL_ANIMALS: AnimalEmoji[] = [
  "🐸",
  "🐧",
  "🐵",
  "🐱",
  "🦝",
  "🐼",
  "🐰",
  "🦊",
];

const ANIMAL_NAME: Record<AnimalEmoji, string> = {
  "🐸": "Katak",
  "🐧": "Penguin",
  "🐵": "Monyet",
  "🐱": "Kucing",
  "🦝": "Rakun",
  "🐼": "Panda",
  "🐰": "Kelinci",
  "🦊": "Rubah",
};

interface WheelOption {
  label: "a" | "b" | "c";
  values: AnimalEmoji[];
}

interface FerrisQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  seatCount: 4 | 5 | 6 | 8;
  leftSeats: AnimalEmoji[]; // clockwise starting from top (index 0)
  rightSeats: Array<AnimalEmoji | "A?" | "B?" | "C?">;
  missingLabels: Array<"A?" | "B?" | "C?">;
  directionLabel: string; // e.g. "Putar Kanan (+2)" or "Tebak Arah Putar!"
  arrowDir: "cw" | "ccw" | "none";
  answer: AnimalEmoji[];
  options: WheelOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface WheelLogicCheck {
  label: string;
  passed: boolean;
}

interface WheelLogicOption {
  label: "a" | "b" | "c";
  values: AnimalEmoji[];
  checks: WheelLogicCheck[];
}

interface WheelLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  seats: AnimalEmoji[];
  arrowDir: "cw" | "ccw" | "none";
  arrowLabel: string;
  rotateDegOnSolve: number;
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  isPair?: boolean;
  options: WheelLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function tupleSig(vals: AnimalEmoji[]): string {
  return vals.join(",");
}

function buildWorksheetQ1(): FerrisQuestion {
  // 5 seats clockwise from top: [Katak, Penguin, Monyet, Kucing, Rakun]
  // Rotate clockwise +2: Top=Kucing, A?=Rakun, BottomRight=Katak, B?=Penguin, TopLeft=Monyet
  const leftSeats: AnimalEmoji[] = ["🐸", "🐧", "🐵", "🐱", "🦝"];
  const rightSeats: Array<AnimalEmoji | "A?" | "B?"> = [
    "🐱",
    "A?",
    "🐸",
    "B?",
    "🐵",
  ];
  const answer: AnimalEmoji[] = ["🦝", "🐧"];
  return {
    id: "pb-12-1",
    tier: "Mudah",
    seatCount: 5,
    leftSeats,
    rightSeats,
    missingLabels: ["A?", "B?"],
    directionLabel: "Putar Kanan ↻ (+2)",
    arrowDir: "cw",
    answer,
    options: [
      { label: "a", values: ["🦝", "🐵"] },
      { label: "b", values: ["🦝", "🐧"] },
      { label: "c", values: ["🐧", "🦝"] },
    ],
    correctLabel: "b",
    explanationText:
      "Urutan searah jarum jam: Katak → Penguin → Monyet → Kucing → Rakun. Setelah Kucing (atas) adalah Rakun (A?), lalu Katak, lalu Penguin (B?)!",
    pythonToast: "roda[(idx - 2) % 5]  # A?=Rakun 🦝, B?=Penguin 🐧",
  };
}

function generateFerrisQuestions(grade: GradeLevel): FerrisQuestion[] {
  const list: FerrisQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    list.push(buildWorksheetQ1());
    seen.add("worksheet-q1");
  }

  const seed = grade === "1-2" ? 41091 : grade === "3-4" ? 51091 : 61091;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 12000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let seatCount: 4 | 5 | 6 | 8 = 5;
    let shift = 1; // positive = clockwise, negative = counter-clockwise
    let missingCount: 1 | 2 | 3 = 2;
    let arrowDir: "cw" | "ccw" | "none" = "cw";
    let directionLabel = "Putar Kanan ↻";
    let nonAdjacent = false;
    let forceSwappedDistractor = false;

    if (grade === "1-2") {
      if (tier === "Mudah") {
        seatCount = 4;
        shift = rng() < 0.5 ? 1 : 2;
        missingCount = 1;
        arrowDir = "cw";
        directionLabel = `Putar Kanan ↻ (+${shift})`;
      } else if (tier === "Sedang") {
        seatCount = 5;
        shift = randInt(1, 3);
        missingCount = 2;
        arrowDir = "cw";
        directionLabel = `Putar Kanan ↻ (+${shift})`;
      } else {
        seatCount = 5;
        shift = randInt(1, 4);
        missingCount = 2;
        arrowDir = "cw";
        directionLabel = `Putar Kanan ↻ (+${shift})`;
        forceSwappedDistractor = true;
      }
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        seatCount = 5;
        const dir = rng() < 0.5 ? 1 : -1;
        const step = randInt(1, 2);
        shift = dir * step;
        missingCount = 2;
        arrowDir = dir > 0 ? "cw" : "ccw";
        directionLabel =
          dir > 0 ? `Putar Kanan ↻ (+${step})` : `Putar Kiri ↺ (-${step})`;
      } else if (tier === "Sedang") {
        seatCount = 6;
        const dir = rng() < 0.5 ? 1 : -1;
        const step = randInt(2, 3);
        shift = dir * step;
        missingCount = 2;
        arrowDir = dir > 0 ? "cw" : "ccw";
        directionLabel =
          dir > 0 ? `Putar Kanan ↻ (+${step})` : `Putar Kiri ↺ (-${step})`;
      } else {
        seatCount = 6;
        const dir = rng() < 0.5 ? 1 : -1;
        const step = randInt(1, 3);
        shift = dir * step;
        missingCount = 3;
        arrowDir = dir > 0 ? "cw" : "ccw";
        directionLabel =
          dir > 0 ? `Putar Kanan ↻ (+${step})` : `Putar Kiri ↺ (-${step})`;
      }
    } else {
      // Kelas 5-6
      if (tier === "Mudah") {
        seatCount = 6;
        const s1 = randInt(2, 3) * (rng() < 0.5 ? 1 : -1);
        const s2 = randInt(1, 2) * (s1 > 0 ? -1 : 1);
        shift = s1 + s2;
        if (mod(shift, seatCount) === 0) shift = 2;
        missingCount = 2;
        arrowDir = shift >= 0 ? "cw" : "ccw";
        const f1 = s1 > 0 ? `↻ +${s1}` : `↺ ${s1}`;
        const f2 = s2 > 0 ? `↻ +${s2}` : `↺ ${s2}`;
        directionLabel = `${f1}, lalu ${f2}`;
      } else if (tier === "Sedang") {
        seatCount = 8;
        const dir = rng() < 0.5 ? 1 : -1;
        const step = randInt(2, 3);
        shift = dir * step;
        missingCount = rng() < 0.5 ? 2 : 3;
        nonAdjacent = true;
        arrowDir = dir > 0 ? "cw" : "ccw";
        directionLabel =
          dir > 0 ? `Putar Kanan ↻ (+${step})` : `Putar Kiri ↺ (-${step})`;
      } else {
        // Susah: no direction arrow, deduce from 2 clue animals
        seatCount = 8;
        const dir = rng() < 0.5 ? 1 : -1;
        const step = randInt(1, 3); // never 4 so cw vs ccw is unambiguous
        shift = dir * step;
        missingCount = 2;
        nonAdjacent = true;
        arrowDir = "none";
        directionLabel = "Tanpa Panah • Tebak Arah Putar!";
      }
    }

    const shuffledAnimals = shuffleDeterministic(
      ALL_ANIMALS,
      seed + idx * 97 + guard,
    );
    const leftSeats = shuffledAnimals.slice(0, seatCount);
    const rotated = Array.from({ length: seatCount }, (_, i) => {
      return leftSeats[mod(i - shift, seatCount)];
    });

    // Pick missing indices
    const candidateIndices = Array.from({ length: seatCount }, (_, i) => i);
    const pickedPool = shuffleDeterministic(
      candidateIndices,
      seed + idx * 131 + guard * 7,
    );
    let missingIndices: number[] = [];
    if (nonAdjacent) {
      for (const cIdx of pickedPool) {
        if (
          missingIndices.every(
            (m) =>
              mod(m - cIdx, seatCount) > 1 && mod(cIdx - m, seatCount) > 1,
          )
        ) {
          missingIndices.push(cIdx);
          if (missingIndices.length === missingCount) break;
        }
      }
      if (missingIndices.length < missingCount) continue;
    } else {
      missingIndices = pickedPool.slice(0, missingCount);
    }
    missingIndices.sort((a, b) => a - b);

    const missingLabels: Array<"A?" | "B?" | "C?"> =
      missingCount === 1
        ? ["A?"]
        : missingCount === 2
          ? ["A?", "B?"]
          : ["A?", "B?", "C?"];

    const rightSeats: Array<AnimalEmoji | "A?" | "B?" | "C?"> = rotated.map(
      (em, pos) => {
        const mPos = missingIndices.indexOf(pos);
        return mPos >= 0 ? missingLabels[mPos] : em;
      },
    );

    const answer = missingIndices.map((mIdx) => rotated[mIdx]);
    const sig = `${seatCount}|${shift}|${leftSeats.join("")}|${missingIndices.join(",")}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    // Build 2 unique distractors
    const distractors: AnimalEmoji[][] = [];
    const usedSigs = new Set<string>([tupleSig(answer)]);

    if (forceSwappedDistractor && answer.length === 2) {
      const swapped: AnimalEmoji[] = [answer[1], answer[0]];
      if (!usedSigs.has(tupleSig(swapped))) {
        usedSigs.add(tupleSig(swapped));
        distractors.push(swapped);
      }
    }

    let dGuard = 0;
    while (distractors.length < 2 && dGuard < 200) {
      dGuard += 1;
      let cand: AnimalEmoji[];
      if (missingCount === 1) {
        const others = leftSeats.filter((a) => a !== answer[0]);
        cand = [others[Math.floor(rng() * others.length)]];
      } else if (dGuard % 2 === 0 && answer.length >= 2) {
        // Swapped order distractor
        cand = [...answer].reverse();
      } else {
        // Replace one item with another animal on the wheel
        cand = [...answer];
        const replacePos = Math.floor(rng() * cand.length);
        const pool = leftSeats.filter((a) => !cand.includes(a));
        if (pool.length > 0) {
          cand[replacePos] = pool[Math.floor(rng() * pool.length)];
        } else {
          cand = shuffleDeterministic(leftSeats, seed + dGuard * 19).slice(
            0,
            missingCount,
          );
        }
      }
      const cSig = tupleSig(cand);
      if (!usedSigs.has(cSig)) {
        usedSigs.add(cSig);
        distractors.push(cand);
      }
    }

    if (distractors.length < 2) continue;

    const rawOpts = shuffleDeterministic(
      [
        { values: answer, isCorrect: true },
        { values: distractors[0], isCorrect: false },
        { values: distractors[1], isCorrect: false },
      ],
      seed + idx * 53 + guard,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const options: WheelOption[] = rawOpts.map((o, oIdx) => ({
      label: labels[oIdx],
      values: o.values,
    }));
    const correctLabel = labels[rawOpts.findIndex((o) => o.isCorrect)];

    const seqText = leftSeats.map((a) => `${ANIMAL_NAME[a]} ${a}`).join(" → ");
    const ansText = missingLabels
      .map((lbl, mIdx) => `${lbl}=${ANIMAL_NAME[answer[mIdx]]} ${answer[mIdx]}`)
      .join(", ");

    list.push({
      id: `pb-${grade}-${idx + 1}`,
      tier,
      seatCount,
      leftSeats,
      rightSeats,
      missingLabels,
      directionLabel,
      arrowDir,
      answer,
      options,
      correctLabel,
      explanationText: `Urutan searah jarum jam: ${seqText}. Hasil: ${ansText}!`,
      pythonToast: `roda[(idx - (${shift})) % ${seatCount}]  # ${ansText}`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, FerrisQuestion[]> = {
  "1-2": generateFerrisQuestions("1-2"),
  "3-4": generateFerrisQuestions("3-4"),
  "5-6": generateFerrisQuestions("5-6"),
};

function buildStage2FerrisQuestions(grade: GradeLevel): WheelLogicQuestion[] {
  const seats5: AnimalEmoji[] = ["🐸", "🐧", "🐵", "🐱", "🦝"];
  const seats6: AnimalEmoji[] = ["🐸", "🐧", "🐵", "🐱", "🦝", "🐼"];
  const seats8: AnimalEmoji[] = ["🐸", "🐧", "🐵", "🐱", "🦝", "🐼", "🐰", "🦊"];

  if (grade === "1-2") {
    return [
      {
        id: "pb-s2-12-1",
        keyword: "DAN",
        seats: seats5,
        arrowDir: "cw",
        arrowLabel: "Bianglala Acuan (Searah Jarum Jam)",
        rotateDegOnSolve: 72,
        questionParts: [
          { text: "Pilih hewan yang berada tepat di sebelah kanan (searah jarum jam) dari Kucing 🐱 " },
          { text: "DAN", badge: "DAN" },
          { text: " tepat di sebelah kiri dari Katak 🐸." },
        ],
        options: [
          {
            label: "a",
            values: ["🐧"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: false },
              { label: "Sebelah kiri Katak 🐸", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🦝"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: true },
              { label: "Sebelah kiri Katak 🐸", passed: true },
            ],
          },
          {
            label: "c",
            values: ["🐵"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: false },
              { label: "Sebelah kiri Katak 🐸", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Lihat urutan: ... Kucing 🐱 → Rakun 🦝 → Katak 🐸. Rakun berada di antara Kucing dan Katak!",
        pythonToast: "(kanan(Kucing) == '🦝') and (kiri(Katak) == '🦝')  # True!",
      },
      {
        id: "pb-s2-12-2",
        keyword: "DAN",
        seats: seats5,
        arrowDir: "cw",
        arrowLabel: "Bianglala Acuan (5 Kursi)",
        rotateDegOnSolve: 72,
        isPair: true,
        questionParts: [
          { text: "Pilih pasangan [A, B] yang memenuhi: A = di antara Katak 🐸 & Monyet 🐵 " },
          { text: "DAN", badge: "DAN" },
          { text: " B = tepat di sebelah Kucing 🐱." },
        ],
        options: [
          {
            label: "a",
            values: ["🐧", "🦝"],
            checks: [
              { label: "A = Penguin 🐧 (antara Katak & Monyet)", passed: true },
              { label: "B = Rakun 🦝 (sebelah Kucing)", passed: true },
            ],
          },
          {
            label: "b",
            values: ["🦝", "🐧"],
            checks: [
              { label: "A = antara Katak & Monyet", passed: false },
              { label: "B = sebelah Kucing", passed: false },
            ],
          },
          {
            label: "c",
            values: ["🐧", "🐸"],
            checks: [
              { label: "A = Penguin 🐧 (antara Katak & Monyet)", passed: true },
              { label: "B = sebelah Kucing", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "Di antara Katak 🐸 dan Monyet 🐵 ada Penguin 🐧 (A), dan di sebelah Kucing 🐱 ada Rakun 🦝 (B).",
        pythonToast: "(A == '🐧') and (B == '🦝')  # Keduanya benar!",
      },
      {
        id: "pb-s2-12-3",
        keyword: "ATAU",
        seats: seats5,
        arrowDir: "none",
        arrowLabel: "Katak 🐸 di Kursi Paling Atas",
        rotateDegOnSolve: 72,
        questionParts: [
          { text: "Pilih hewan yang berada tepat di antara Penguin 🐧 & Kucing 🐱 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " hewan yang bersayap (burung)." },
        ],
        options: [
          {
            label: "a",
            values: ["🦝"],
            checks: [
              { label: "Antara Penguin & Kucing", passed: false },
              { label: "Hewan bersayap", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🐧"],
            checks: [
              { label: "Antara Penguin & Kucing", passed: false },
              { label: "Hewan bersayap (Penguin)", passed: true },
            ],
          },
          {
            label: "c",
            values: ["🐱"],
            checks: [
              { label: "Antara Penguin & Kucing", passed: false },
              { label: "Hewan bersayap", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Aturan ATAU cukup satu syarat benar: Penguin 🐧 adalah hewan bersayap!",
        pythonToast: "antara_penguin_kucing or bersayap  # Penguin 🐧 True!",
      },
      {
        id: "pb-s2-12-4",
        keyword: "JANJI",
        seats: seats5,
        arrowDir: "ccw",
        arrowLabel: "Putar KIRI 1 Langkah ↺",
        rotateDegOnSolve: -72,
        ruleText:
          "JIKA bianglala berputar ke KANAN 1 langkah, MAKA yang naik ke posisi paling atas adalah Rakun 🦝. JIKA berputar ke KIRI 1 langkah, MAKA yang naik adalah Penguin 🐧.",
        questionParts: [
          { text: "Katak 🐸 sedang di atas dan roda berputar ke KIRI 1 langkah. Sesuai aturan " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", hewan apa yang naik ke atas?" },
        ],
        options: [
          {
            label: "a",
            values: ["🦝"],
            checks: [
              { label: "Putar KIRI 1 langkah", passed: false },
              { label: "Penguin 🐧 naik ke atas", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🐧"],
            checks: [
              { label: "Putar KIRI 1 langkah", passed: true },
              { label: "Penguin 🐧 naik ke atas", passed: true },
            ],
          },
          {
            label: "c",
            values: ["🐵"],
            checks: [
              { label: "Putar KIRI 1 langkah", passed: true },
              { label: "Naik tepat 1 langkah", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Panah berputar ke KIRI 1 langkah (berlawanan jarum jam), sehingga Penguin 🐧 naik ke atas!",
        pythonToast: "if arah == 'KIRI': atas = '🐧'  # Penguin naik!",
      },
      {
        id: "pb-s2-12-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        seats: seats5,
        arrowDir: "cw",
        arrowLabel: "Putar KANAN 2 Langkah ↻",
        rotateDegOnSolve: 144,
        ruleText:
          "JIKA di sebelah kanan Katak 🐸 ada Penguin 🐧 DAN bianglala berputar 2 langkah ke kanan, MAKA hewan di posisi paling atas adalah Kucing 🐱. JIKA tidak, pilih Monyet 🐵.",
        questionParts: [
          { text: "Di sebelah kanan Katak ada Penguin " },
          { text: "DAN", badge: "DAN" },
          { text: " roda berputar 2 langkah ke kanan. Sesuai janji " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", siapa di posisi paling atas?" },
        ],
        options: [
          {
            label: "a",
            values: ["🦝"],
            checks: [
              { label: "Sebelah kanan Katak = Penguin 🐧", passed: true },
              { label: "Putar 2 langkah ke kanan → Kucing 🐱", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🐵"],
            checks: [
              { label: "Keduanya benar → cabang JIKA", passed: false },
            ],
          },
          {
            label: "c",
            values: ["🐱"],
            checks: [
              { label: "Sebelah kanan Katak = Penguin 🐧", passed: true },
              { label: "Putar 2 langkah ke kanan → Kucing 🐱", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint:
          "Kedua syarat benar (kanan Katak = Penguin DAN putar 2 langkah kanan), jadi Kucing 🐱 berada di atas!",
        pythonToast: "if kanan_katak == '🐧' and langkah == 2: atas = '🐱'",
      },
    ];
  }

  if (grade === "3-4") {
    return [
      {
        id: "pb-s2-34-1",
        keyword: "DAN",
        seats: seats6,
        arrowDir: "cw",
        arrowLabel: "Bianglala 6 Kursi (Searah Jarum Jam)",
        rotateDegOnSolve: 60,
        questionParts: [
          { text: "Pilih hewan yang berada tepat di sebelah kanan Kucing 🐱 " },
          { text: "DAN", badge: "DAN" },
          { text: " tepat di sebelah kiri Panda 🐼." },
        ],
        options: [
          {
            label: "a",
            values: ["🐵"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: false },
              { label: "Sebelah kiri Panda 🐼", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🦝"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: true },
              { label: "Sebelah kiri Panda 🐼", passed: true },
            ],
          },
          {
            label: "c",
            values: ["🐸"],
            checks: [
              { label: "Sebelah kanan Kucing 🐱", passed: false },
              { label: "Sebelah kiri Panda 🐼", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Urutan 6 kursi: Katak → Penguin → Monyet → Kucing → Rakun → Panda. Di antara Kucing dan Panda ada Rakun 🦝!",
        pythonToast: "(kanan('🐱') == '🦝') and (kiri('🐼') == '🦝')  # True!",
      },
      {
        id: "pb-s2-34-2",
        keyword: "DAN",
        seats: seats6,
        arrowDir: "cw",
        arrowLabel: "Bianglala 6 Kursi",
        rotateDegOnSolve: 60,
        isPair: true,
        questionParts: [
          { text: "Pilih pasangan [A, B]: A = di antara Katak 🐸 & Monyet 🐵 " },
          { text: "DAN", badge: "DAN" },
          { text: " B = di antara Kucing 🐱 & Panda 🐼." },
        ],
        options: [
          {
            label: "a",
            values: ["🐧", "🦝"],
            checks: [
              { label: "A = Penguin 🐧 (antara Katak & Monyet)", passed: true },
              { label: "B = Rakun 🦝 (antara Kucing & Panda)", passed: true },
            ],
          },
          {
            label: "b",
            values: ["🦝", "🐧"],
            checks: [
              { label: "A = antara Katak & Monyet", passed: false },
              { label: "B = antara Kucing & Panda", passed: false },
            ],
          },
          {
            label: "c",
            values: ["🐵", "🐼"],
            checks: [
              { label: "A = antara Katak & Monyet", passed: false },
              { label: "B = antara Kucing & Panda", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint:
          "Penguin 🐧 berada di antara Katak & Monyet, sedangkan Rakun 🦝 di antara Kucing & Panda.",
        pythonToast: "(A == '🐧') and (B == '🦝')  # True!",
      },
      {
        id: "pb-s2-34-3",
        keyword: "ATAU",
        seats: seats6,
        arrowDir: "none",
        arrowLabel: "Bianglala 6 Kursi",
        rotateDegOnSolve: 60,
        questionParts: [
          { text: "Pilih hewan yang berada tepat di antara Monyet 🐵 & Rakun 🦝 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " hewan yang bersayap." },
        ],
        options: [
          {
            label: "a",
            values: ["🐼"],
            checks: [
              { label: "Antara Monyet & Rakun", passed: false },
              { label: "Hewan bersayap", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🐱"],
            checks: [
              { label: "Antara Monyet 🐵 & Rakun 🦝 (Kucing)", passed: true },
              { label: "Hewan bersayap", passed: false },
            ],
          },
          {
            label: "c",
            values: ["🐸"],
            checks: [
              { label: "Antara Monyet & Rakun", passed: false },
              { label: "Hewan bersayap", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Aturan ATAU cukup satu syarat benar: Kucing 🐱 berada tepat di antara Monyet 🐵 dan Rakun 🦝!",
        pythonToast: "antara_monyet_rakun or bersayap  # Kucing 🐱 True!",
      },
      {
        id: "pb-s2-34-4",
        keyword: "JANJI",
        seats: seats6,
        arrowDir: "ccw",
        arrowLabel: "Putar KIRI 2 Langkah ↺",
        rotateDegOnSolve: -120,
        ruleText:
          "JIKA bianglala 6 kursi berputar ke KANAN 2 langkah, MAKA yang naik ke atas adalah Rakun 🦝. JIKA berputar ke KIRI 2 langkah, MAKA yang naik adalah Monyet 🐵.",
        questionParts: [
          { text: "Katak 🐸 di atas dan roda berputar ke KIRI 2 langkah. Sesuai aturan " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", hewan apa yang naik ke atas?" },
        ],
        options: [
          {
            label: "a",
            values: ["🦝"],
            checks: [
              { label: "Putar KIRI 2 langkah", passed: false },
              { label: "Monyet 🐵 naik ke atas", passed: false },
            ],
          },
          {
            label: "b",
            values: ["🐵"],
            checks: [
              { label: "Putar KIRI 2 langkah", passed: true },
              { label: "Monyet 🐵 naik ke atas", passed: true },
            ],
          },
          {
            label: "c",
            values: ["🐼"],
            checks: [
              { label: "Putar KIRI 2 langkah", passed: true },
              { label: "Bergeser 2 langkah", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint:
          "Putar ke KIRI 2 langkah membawa Monyet 🐵 (2 langkah ke kanan dari Katak) naik ke posisi paling atas!",
        pythonToast: "if arah == 'KIRI' and langkah == 2: atas = '🐵'",
      },
      {
        id: "pb-s2-34-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        seats: seats6,
        arrowDir: "cw",
        arrowLabel: "Putar KANAN 3 Langkah ↻",
        rotateDegOnSolve: 180,
        ruleText:
          "JIKA di sebelah kiri Katak 🐸 ada Panda 🐼 DAN bianglala berputar 3 langkah ke kanan, MAKA yang naik ke atas adalah Kucing 🐱. JIKA tidak, pilih Penguin 🐧.",
        questionParts: [
          { text: "Di sebelah kiri Katak ada Panda " },
          { text: "DAN", badge: "DAN" },
          { text: " roda berputar 3 langkah ke kanan. Sesuai janji " },
          { text: "JIKA... MAKA...", badge: "JANJI" },
          { text: ", siapa di posisi paling atas?" },
        ],
        options: [
          {
            label: "a",
            values: ["🐧"],
            checks: [{ label: "Keduanya benar → cabang JIKA", passed: false }],
          },
          {
            label: "b",
            values: ["🦝"],
            checks: [
              { label: "Sebelah kiri Katak = Panda 🐼", passed: true },
              { label: "Putar 3 langkah kanan → Kucing 🐱", passed: false },
            ],
          },
          {
            label: "c",
            values: ["🐱"],
            checks: [
              { label: "Sebelah kiri Katak = Panda 🐼", passed: true },
              { label: "Putar 3 langkah kanan → Kucing 🐱", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint:
          "Kedua syarat benar: Panda di kiri Katak DAN putar 3 langkah ke kanan membuat Kucing 🐱 berada di atas!",
        pythonToast: "if kiri_katak == '🐼' and langkah == 3: atas = '🐱'",
      },
    ];
  }

  // Kelas 5-6 (Tantangan — 8 kursi)
  return [
    {
      id: "pb-s2-56-1",
      keyword: "DAN",
      seats: seats8,
      arrowDir: "cw",
      arrowLabel: "Bianglala 8 Kursi (Searah Jarum Jam)",
      rotateDegOnSolve: 90,
      questionParts: [
        { text: "Pilih hewan yang berada 2 langkah searah jarum jam dari Kucing 🐱 " },
        { text: "DAN", badge: "DAN" },
        { text: " 2 langkah berlawanan jarum jam dari Rubah 🦊." },
      ],
      options: [
        {
          label: "a",
          values: ["🦝"],
          checks: [
            { label: "2 langkah kanan dari Kucing 🐱", passed: false },
            { label: "2 langkah kiri dari Rubah 🦊", passed: false },
          ],
        },
        {
          label: "b",
          values: ["🐼"],
          checks: [
            { label: "2 langkah kanan dari Kucing 🐱", passed: true },
            { label: "2 langkah kiri dari Rubah 🦊", passed: true },
          ],
        },
        {
          label: "c",
          values: ["🐰"],
          checks: [
            { label: "2 langkah kanan dari Kucing 🐱", passed: false },
            { label: "2 langkah kiri dari Rubah 🦊", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Dari Kucing 🐱 (+2 kanan): Rakun → Panda 🐼. Dari Rubah 🦊 (-2 kiri): Kelinci → Panda 🐼!",
      pythonToast: "roda[(kucing+2)%8] == '🐼' and roda[(rubah-2)%8] == '🐼'",
    },
    {
      id: "pb-s2-56-2",
      keyword: "DAN",
      seats: seats8,
      arrowDir: "cw",
      arrowLabel: "Bianglala 8 Kursi",
      rotateDegOnSolve: 90,
      isPair: true,
      questionParts: [
        { text: "Pilih [A, B]: A = tepat di antara Panda 🐼 & Rubah 🦊 " },
        { text: "DAN", badge: "DAN" },
        { text: " B = tepat di sebelah kanan Penguin 🐧." },
      ],
      options: [
        {
          label: "a",
          values: ["🐰", "🐵"],
          checks: [
            { label: "A = Kelinci 🐰 (antara Panda & Rubah)", passed: true },
            { label: "B = Monyet 🐵 (sebelah kanan Penguin)", passed: true },
          ],
        },
        {
          label: "b",
          values: ["🐵", "🐰"],
          checks: [
            { label: "A = antara Panda & Rubah", passed: false },
            { label: "B = sebelah kanan Penguin", passed: false },
          ],
        },
        {
          label: "c",
          values: ["🐼", "🐱"],
          checks: [
            { label: "A = antara Panda & Rubah", passed: false },
            { label: "B = sebelah kanan Penguin", passed: false },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint:
        "Kelinci 🐰 berada di antara Panda & Rubah, dan di sebelah kanan Penguin 🐧 ada Monyet 🐵.",
      pythonToast: "(A == '🐰') and (B == '🐵')  # True!",
    },
    {
      id: "pb-s2-56-3",
      keyword: "ATAU",
      seats: seats8,
      arrowDir: "none",
      arrowLabel: "Bianglala 8 Kursi",
      rotateDegOnSolve: 90,
      questionParts: [
        { text: "Pilih hewan yang berada tepat di antara Rubah 🦊 & Penguin 🐧 " },
        { text: "ATAU", badge: "ATAU" },
        { text: " tepat di antara Kucing 🐱 & Panda 🐼." },
      ],
      options: [
        {
          label: "a",
          values: ["🐰"],
          checks: [
            { label: "Antara Rubah & Penguin", passed: false },
            { label: "Antara Kucing & Panda", passed: false },
          ],
        },
        {
          label: "b",
          values: ["🦝"],
          checks: [
            { label: "Antara Rubah & Penguin", passed: false },
            { label: "Antara Kucing 🐱 & Panda 🐼 (Rakun)", passed: true },
          ],
        },
        {
          label: "c",
          values: ["🐵"],
          checks: [
            { label: "Antara Rubah & Penguin", passed: false },
            { label: "Antara Kucing & Panda", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Aturan ATAU cukup satu syarat benar: Rakun 🦝 berada tepat di antara Kucing 🐱 dan Panda 🐼!",
      pythonToast: "antara_rubah_penguin or antara_kucing_panda  # Rakun 🦝",
    },
    {
      id: "pb-s2-56-4",
      keyword: "JANJI",
      seats: seats8,
      arrowDir: "cw",
      arrowLabel: "Putar KANAN 3 Langkah ↻",
      rotateDegOnSolve: 135,
      ruleText:
        "JIKA bianglala 8 kursi berputar ke KANAN 3 langkah, MAKA yang naik ke atas adalah Panda 🐼. JIKA berputar ke KIRI 3 langkah, MAKA yang naik adalah Kucing 🐱.",
      questionParts: [
        { text: "Katak 🐸 di atas dan roda berputar ke KANAN 3 langkah. Sesuai aturan " },
        { text: "JIKA... MAKA...", badge: "JANJI" },
        { text: ", hewan apa yang naik ke atas?" },
      ],
      options: [
        {
          label: "a",
          values: ["🐱"],
          checks: [
            { label: "Putar KANAN 3 langkah", passed: false },
            { label: "Panda 🐼 naik ke atas", passed: false },
          ],
        },
        {
          label: "b",
          values: ["🐼"],
          checks: [
            { label: "Putar KANAN 3 langkah", passed: true },
            { label: "Panda 🐼 naik ke atas", passed: true },
          ],
        },
        {
          label: "c",
          values: ["🐰"],
          checks: [
            { label: "Putar KANAN 3 langkah", passed: true },
            { label: "Tepat 3 langkah", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Panah berputar ke KANAN 3 langkah sehingga Panda 🐼 naik ke posisi paling atas!",
      pythonToast: "if arah == 'KANAN' and langkah == 3: atas = '🐼'",
    },
    {
      id: "pb-s2-56-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      seats: seats8,
      arrowDir: "ccw",
      arrowLabel: "Putar KIRI 2 Langkah ↺",
      rotateDegOnSolve: -90,
      ruleText:
        "JIKA di sebelah kanan Panda 🐼 ada Kelinci 🐰 DAN bianglala berputar 2 langkah ke kiri, MAKA yang naik ke atas adalah Monyet 🐵. JIKA tidak, pilih Rubah 🦊.",
      questionParts: [
        { text: "Di sebelah kanan Panda ada Kelinci " },
        { text: "DAN", badge: "DAN" },
        { text: " roda berputar 2 langkah ke kiri. Sesuai janji " },
        { text: "JIKA... MAKA...", badge: "JANJI" },
        { text: ", siapa di posisi paling atas?" },
      ],
      options: [
        {
          label: "a",
          values: ["🦊"],
          checks: [{ label: "Keduanya benar → cabang JIKA", passed: false }],
        },
        {
          label: "b",
          values: ["🐵"],
          checks: [
            { label: "Sebelah kanan Panda = Kelinci 🐰", passed: true },
            { label: "Putar 2 langkah kiri → Monyet 🐵", passed: true },
          ],
        },
        {
          label: "c",
          values: ["🦝"],
          checks: [
            { label: "Sebelah kanan Panda = Kelinci 🐰", passed: true },
            { label: "Putar 2 langkah kiri → Monyet 🐵", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint:
        "Keduanya terpenuhi (kanan Panda = Kelinci DAN putar 2 langkah kiri), sehingga Monyet 🐵 naik ke atas!",
      pythonToast: "if kanan_panda == '🐰' and langkah == -2: atas = '🐵'",
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, WheelLogicQuestion[]> = {
  "1-2": buildStage2FerrisQuestions("1-2"),
  "3-4": buildStage2FerrisQuestions("3-4"),
  "5-6": buildStage2FerrisQuestions("5-6"),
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

const FerrisWheel: React.FC<{
  seats: Array<AnimalEmoji | "A?" | "B?" | "C?">;
  arrowDir?: "cw" | "ccw" | "none";
  solvedAnswer?: AnimalEmoji[];
  missingLabels?: Array<"A?" | "B?" | "C?">;
  rotationDeg?: number;
  title: string;
}> = ({
  seats,
  arrowDir = "none",
  solvedAnswer,
  missingLabels = [],
  rotationDeg = 0,
  title,
}) => {
  const n = seats.length;
  const cx = 120;
  const cy = 112;
  const radius = n === 8 ? 72 : 66;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-black text-slate-700">
        {title}
      </span>
      <svg
        viewBox="0 0 240 232"
        className="h-48 w-48 max-w-full sm:h-52 sm:w-52"
        role="img"
        aria-label={title}
      >
        {/* Base Platform (Biru Cerah #7DD3FC) */}
        <rect
          x="36"
          y="206"
          width="168"
          height="16"
          rx="8"
          fill="#7DD3FC"
          stroke="#0284C7"
          strokeWidth="2.5"
        />

        {/* Support Legs (Biru Toska #0D9488) */}
        <line
          x1={cx}
          y1={cy}
          x2="68"
          y2="206"
          stroke="#0D9488"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <line
          x1={cx}
          y1={cy}
          x2="172"
          y2="206"
          stroke="#0D9488"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Wheel Spokes + Rim + Gondola Seats (animatable rotation) */}
        <g
          style={{
            transform: `rotate(${rotationDeg}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transition: "transform 700ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        >
          {seats.map((_, i) => {
            const deg = -90 + (i * 360) / n;
            const rad = (deg * Math.PI) / 180;
            const sx = cx + radius * Math.cos(rad);
            const sy = cy + radius * Math.sin(rad);
            return (
              <line
                key={`spoke-${i}`}
                x1={cx}
                y1={cy}
                x2={sx}
                y2={sy}
                stroke="#CBD5E1"
                strokeWidth="3"
              />
            );
          })}

          {/* Main Wheel Ring (Abu-abu) */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="5.5"
          />
          <circle
            cx={cx}
            cy={cy}
            r={radius - 12}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2"
            strokeDasharray="5 5"
          />

          {/* Gondola Seats (Merah Muda - Kuning) */}
          {seats.map((seat, i) => {
            const deg = -90 + (i * 360) / n;
            const rad = (deg * Math.PI) / 180;
            const sx = cx + radius * Math.cos(rad);
            const sy = cy + radius * Math.sin(rad);
            const isMissing = seat === "A?" || seat === "B?" || seat === "C?";
            const solvedIdx = isMissing ? missingLabels.indexOf(seat) : -1;
            const displayVal =
              isMissing && solvedAnswer && solvedIdx >= 0
                ? solvedAnswer[solvedIdx]
                : seat;
            const showAsSolved = isMissing && solvedAnswer && solvedIdx >= 0;

            const boxW = n === 8 ? 30 : 34;
            const boxH = n === 8 ? 30 : 34;

            return (
              <g
                key={`seat-${i}`}
                transform={`translate(${sx}, ${sy}) rotate(${-rotationDeg})`}
              >
                {/* Gondola Basket */}
                <rect
                  x={-boxW / 2}
                  y={-boxH / 2}
                  width={boxW}
                  height={boxH}
                  rx="9"
                  fill={
                    showAsSolved
                      ? "#DCFCE7"
                      : isMissing
                        ? "#FEF3C7"
                        : "#FCE7F3"
                  }
                  stroke={
                    showAsSolved
                      ? "#16A34A"
                      : isMissing
                        ? "#E11D48"
                        : "#F472B6"
                  }
                  strokeWidth={isMissing ? "2.5" : "2"}
                  strokeDasharray={isMissing && !showAsSolved ? "4 2" : undefined}
                />
                {/* Yellow Roof Accent */}
                <path
                  d={`M ${-boxW / 2 + 3} ${-boxH / 2 + 5} L ${boxW / 2 - 3} ${-boxH / 2 + 5}`}
                  stroke={
                    showAsSolved
                      ? "#22C55E"
                      : isMissing
                        ? "#F59E0B"
                        : "#FACC15"
                  }
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <text
                  x="0"
                  y={isMissing && !showAsSolved ? "5" : "7"}
                  textAnchor="middle"
                  fontSize={isMissing && !showAsSolved ? "13" : n === 8 ? "16" : "18"}
                  fontWeight="900"
                  fill={
                    showAsSolved
                      ? "#166534"
                      : isMissing
                        ? "#BE123C"
                        : "#0F172A"
                  }
                >
                  {displayVal}
                </text>
              </g>
            );
          })}
        </g>

        {/* Center Hub */}
        <circle
          cx={cx}
          cy={cy}
          r="10"
          fill="#0D9488"
          stroke="#FFFFFF"
          strokeWidth="3"
        />

        {/* Curved Direction Arrow */}
        {arrowDir !== "none" && (
          <g>
            <defs>
              <marker
                id={`fw-arrow-${arrowDir}`}
                markerWidth="6"
                markerHeight="6"
                refX="4"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L6,3 L0,6 Z" fill="#0284C7" />
              </marker>
            </defs>
            {arrowDir === "cw" ? (
              <path
                d={`M ${cx - 24} ${cy - 22} A 32 32 0 0 1 ${cx + 24} ${cy - 22}`}
                fill="none"
                stroke="#0284C7"
                strokeWidth="3.5"
                strokeLinecap="round"
                markerEnd={`url(#fw-arrow-${arrowDir})`}
              />
            ) : (
              <path
                d={`M ${cx + 24} ${cy - 22} A 32 32 0 0 0 ${cx - 24} ${cy - 22}`}
                fill="none"
                stroke="#0284C7"
                strokeWidth="3.5"
                strokeLinecap="round"
                markerEnd={`url(#fw-arrow-${arrowDir})`}
              />
            )}
          </g>
        )}
      </svg>
    </div>
  );
};

interface PutarBianglalaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PutarBianglalaMission: React.FC<PutarBianglalaMissionProps> = ({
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
    return scores["putar-bianglala"] ?? 0;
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
  const [checkedOption, setCheckedOption] = useState<WheelLogicOption | null>(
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

  const handleSelectOption = (opt: WheelOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(currentQ.explanationText);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        "Ikuti urutan hewan searah jarum jam pada bianglala kiri, lalu cocokan dengan posisi di bianglala kanan!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: WheelLogicOption) => {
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
      saveGameBestScore("putar-bianglala", score);
      try {
        window.localStorage.setItem(
          `nalarkode:putar-bianglala:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
        window.localStorage.setItem(
          `nalarkode:putar-bianglala:stage2:${gradeLevel}`,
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
              ? "border-pink-400 bg-pink-100 text-pink-900 shadow-xs ring-2 ring-pink-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Putar Bianglala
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
      <div className="rounded-2xl border-2 border-pink-100 bg-gradient-to-r from-pink-50 via-sky-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-pink-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-pink-400 via-sky-500 to-emerald-500 transition-all duration-500"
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
                key={`pb-dot-${qIdx + 1}`}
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
                        : "bg-pink-500 text-white ring-2 ring-pink-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-500 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-pink-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-pink-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-pink-200 bg-pink-100 text-3xl shadow-inner">
            🎡
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Putar Bianglala Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago melacak urutan melingkar dengan{" "}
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

            <div className="mb-3 flex justify-center">
              <FerrisWheel
                seats={currentLogicQ.seats}
                arrowDir={currentLogicQ.arrowDir}
                rotationDeg={isSolvedStep ? currentLogicQ.rotateDegOnSolve : 0}
                title={currentLogicQ.arrowLabel}
              />
            </div>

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
                  className={`group flex flex-col items-center justify-between gap-2.5 rounded-2xl border-2 p-3.5 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {opt.values.map((val, vIdx) => (
                      <div
                        key={`lopt-${opt.label}-${vIdx}`}
                        className="flex flex-col items-center gap-0.5 rounded-xl border border-purple-200 bg-purple-50/60 px-3 py-1.5"
                      >
                        {currentLogicQ.isPair && (
                          <span className="text-[10px] font-black text-purple-700">
                            {vIdx === 0 ? "A" : "B"}
                          </span>
                        )}
                        <span className="text-2xl leading-none">{val}</span>
                        <span className="text-[10px] font-bold text-slate-600">
                          {ANIMAL_NAME[val]}
                        </span>
                      </div>
                    ))}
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
      ) : currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Two Side-by-Side Ferris Wheels */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • {currentQ.seatCount} Kursi •{" "}
                {currentQ.directionLabel}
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

            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <FerrisWheel
                seats={currentQ.leftSeats}
                arrowDir={currentQ.arrowDir}
                title="Posisi Awal"
              />
              <FerrisWheel
                seats={currentQ.rightSeats}
                arrowDir={currentQ.arrowDir === "none" ? "none" : "none"}
                solvedAnswer={isSolvedStep ? currentQ.answer : undefined}
                missingLabels={currentQ.missingLabels}
                title="Setelah Berputar"
              />
            </div>
          </div>

          {isSolvedStep && feedbackMsg && (
            <div className="animate-pop-in flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-900 shadow-sm sm:text-sm">
              <p>{feedbackMsg}</p>
              {toastMsg && (
                <code className="font-mono text-[11px] font-black text-emerald-700 break-all">
                  {toastMsg}
                </code>
              )}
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
                "border-slate-200 border-b-4 bg-white hover:border-pink-300 hover:bg-pink-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-pink-400 border-b-4 bg-pink-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex flex-col items-center justify-between gap-2.5 rounded-2xl border-2 p-3.5 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-pink-100 text-pink-800 group-hover:bg-pink-200"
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

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {opt.values.map((val, vIdx) => (
                      <div
                        key={`opt-${opt.label}-${vIdx}`}
                        className="flex flex-col items-center gap-0.5 rounded-xl border border-pink-200 bg-pink-50/60 px-3 py-1.5"
                      >
                        <span className="text-[10px] font-black text-rose-600">
                          {currentQ.missingLabels[vIdx]}
                        </span>
                        <span className="text-2xl leading-none">{val}</span>
                        <span className="text-[10px] font-bold text-slate-600">
                          {ANIMAL_NAME[val]}
                        </span>
                      </div>
                    ))}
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
