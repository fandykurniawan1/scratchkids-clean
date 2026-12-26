import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface TableOption {
  label: "a" | "b" | "c";
  value: number;
}

interface TablePatternQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  cells: number[]; // length 10 (2 rows × 5 cols)
  missingIdx: number;
  answer: number;
  options: TableOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface TableLogicCheck {
  label: string;
  passed: boolean;
}

interface TableLogicOption {
  label: "a" | "b" | "c";
  value: number;
  checks: TableLogicCheck[];
}

interface TableLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  tableCells: number[]; // 10 cells (2x5)
  highlightRow?: number; // 0 or 1
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: TableLogicOption[];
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

function buildWorksheetQ1(): TablePatternQuestion {
  const cells = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29];
  return {
    id: "tpa-12-1",
    tier: "Mudah",
    cells,
    missingIdx: 8,
    answer: 26,
    options: [
      { label: "a", value: 25 },
      { label: "b", value: 26 },
      { label: "c", value: 27 },
    ],
    correctLabel: "b",
    explanationText: "Setiap kotak bertambah +3: 23 + 3 = 26!",
    pythonToast: "range(2, 30, 3)[8] == 26  # +3 setiap langkah!",
  };
}

function generateTableQuestions(grade: GradeLevel): TablePatternQuestion[] {
  const list: TablePatternQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("2|+3|8");
  }

  const seed = grade === "1-2" ? 74033 : grade === "3-4" ? 84033 : 94033;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 8000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    let cells: number[] = [];
    let missingIdx = 8;
    let explanationText = "";
    let pythonToast = "";

    if (grade === "1-2") {
      const steps = tier === "Mudah" ? [1, 2, 3] : [2, 3, 4, 5, 10];
      const step = steps[randInt(0, steps.length - 1)];
      const start = randInt(1, 8);
      cells = Array.from({ length: 10 }, (_, i) => start + i * step);
      missingIdx = tier === "Susah" ? randInt(3, 8) : randInt(6, 9);
      const ans = cells[missingIdx];
      explanationText = `Pola bertambah +${step}: ${cells[missingIdx - 1]} + ${step} = ${ans}.`;
      pythonToast = `tabel[${missingIdx}] == ${ans}  # pola +${step}`;
    } else if (grade === "3-4") {
      const steps =
        tier === "Mudah" ? [3, 4, 5] : tier === "Sedang" ? [4, 6, 7, -2] : [-3, -4, 6, 8];
      const step = steps[randInt(0, steps.length - 1)];
      const start = step < 0 ? randInt(40, 65) : randInt(2, 12);
      cells = Array.from({ length: 10 }, (_, i) => start + i * step);
      if (cells.some((c) => c < 1)) continue;
      missingIdx = tier === "Susah" ? randInt(2, 8) : randInt(5, 9);
      const ans = cells[missingIdx];
      explanationText = `Pola ${step > 0 ? `+${step}` : step}: nilai kotak = ${ans}.`;
      pythonToast = `tabel[${missingIdx}] == ${ans}  # pola ${step > 0 ? `+${step}` : step}`;
    } else {
      // Kelas 5-6
      if (tier === "Susah" && rng() < 0.55) {
        // Growing step: +1, +2, +3, ...
        const start = randInt(2, 8);
        const mult = rng() < 0.5 ? 1 : 2;
        cells = [start];
        for (let i = 1; i < 10; i += 1) {
          cells.push(cells[i - 1] + i * mult);
        }
        missingIdx = randInt(4, 8);
        const ans = cells[missingIdx];
        explanationText = `Selisih bertumbuh (+${1 * mult}, +${2 * mult}, +${3 * mult}...): kotak = ${ans}.`;
        pythonToast = `pola_bertumbuh[${missingIdx}] == ${ans}`;
      } else {
        const steps = [6, 7, 8, 9, -5];
        const step = steps[randInt(0, steps.length - 1)];
        const start = step < 0 ? randInt(55, 80) : randInt(3, 15);
        cells = Array.from({ length: 10 }, (_, i) => start + i * step);
        if (cells.some((c) => c < 1)) continue;
        missingIdx = randInt(3, 9);
        const ans = cells[missingIdx];
        explanationText = `Pola ${step > 0 ? `+${step}` : step}: nilai kotak = ${ans}.`;
        pythonToast = `tabel[${missingIdx}] == ${ans}  # pola ${step > 0 ? `+${step}` : step}`;
      }
    }

    const answer = cells[missingIdx];
    const sig = `${cells[0]}|${cells[1] - cells[0]}|${cells[9]}|${missingIdx}`;
    if (seen.has(sig)) continue;

    const deltas = shuffleDeterministic([-3, -2, -1, 1, 2, 3], guard + idx);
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
    const options: TableOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], value: ch.value };
    });

    seen.add(sig);
    list.push({
      id: `tpa-${grade}-${list.length + 1}`,
      tier,
      cells,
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

const GENERATED_BY_GRADE: Record<GradeLevel, TablePatternQuestion[]> = {
  "1-2": generateTableQuestions("1-2"),
  "3-4": generateTableQuestions("3-4"),
  "5-6": generateTableQuestions("5-6"),
};

function buildStage2TableQuestions(grade: GradeLevel): TableLogicQuestion[] {
  if (grade === "1-2") {
    const tableCells = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29];
    return [
      {
        id: "tpa-12-logic-1",
        keyword: "DAN",
        tableCells,
        questionParts: [
          { text: "Pilih angka di dalam tabel yang lebih dari 15 " },
          { text: "DAN", badge: "DAN" },
          { text: " bernilai genap." },
        ],
        options: [14, 23, 20].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} > 15`, passed: v > 15 },
            { label: `${v} bernilai genap`, passed: v % 2 === 0 },
          ],
        })),
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: lebih dari 15 DAN genap!",
        pythonToast: "(n > 15) and (n % 2 == 0)  # 20!",
      },
      {
        id: "tpa-12-logic-2",
        keyword: "DAN",
        tableCells,
        highlightRow: 1,
        questionParts: [
          { text: "Pilih angka pada baris kedua tabel di atas yang kurang dari 25 " },
          { text: "DAN", badge: "DAN" },
          { text: " bernilai ganjil." },
        ],
        options: [23, 20, 29].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} < 25`, passed: v < 25 },
            { label: `${v} bernilai ganjil`, passed: v % 2 === 1 },
          ],
        })),
        correctLabel: "a",
        wrongHint: "Lihat baris kedua (17, 20, 23, 26, 29): cari yang < 25 DAN ganjil!",
        pythonToast: "(n in baris2) and (n < 25) and (n % 2 == 1)  # 23!",
      },
      {
        id: "tpa-12-logic-3",
        keyword: "ATAU",
        tableCells,
        questionParts: [
          { text: "Pilih angka yang berada di kelipatan 5 (berakhiran 0 atau 5) " },
          { text: "ATAU", badge: "ATAU" },
          { text: " lebih dari 28." },
        ],
        options: [14, 23, 29].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} kelipatan 5`, passed: v % 5 === 0 },
            { label: `${v} > 28`, passed: v > 28 },
          ],
        })),
        correctLabel: "c",
        wrongHint: "ATAU cukup salah satu benar! Angka 29 lebih dari 28.",
        pythonToast: "(n % 5 == 0) or (n > 28)  # 29!",
      },
      {
        id: "tpa-12-logic-4",
        keyword: "JANJI",
        tableCells,
        highlightRow: 0,
        ruleText:
          "JIKA angka terakhir di baris 1 genap, MAKA tambahkan +3 untuk angka berikutnya. JIKA ganjil, MAKA tambahkan +5.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", angka terakhir baris 1 adalah 14. Angka berikutnya adalah?" },
        ],
        options: [17, 19, 18].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: "14 bernilai genap → tambah +3 (14 + 3 = 17)", passed: true },
            { label: `Pilihan = ${v}`, passed: v === 17 },
          ],
        })),
        correctLabel: "a",
        wrongHint: "14 adalah genap → tambahkan +3 menjadi 14 + 3 = 17!",
        pythonToast: "if 14 % 2 == 0: next = 14 + 3  # 17!",
      },
      {
        id: "tpa-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        tableCells,
        ruleText:
          "JIKA pola tabel bertambah +3 DAN angka di kotak terakhir kurang dari 30, MAKA pilih angka 32. JIKA tidak, pilih 35.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", angka mana yang tepat?" },
        ],
        options: [30, 32, 35].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: "Pola +3 & kotak terakhir 29 (< 30) → target 32", passed: true },
            { label: `Pilihan = ${v}`, passed: v === 32 },
          ],
        })),
        correctLabel: "b",
        wrongHint: "Tabel bertambah +3 DAN kotak terakhir 29 (< 30), jadi pilih 32!",
        pythonToast: "if step == 3 and last < 30: pilih = 32  # True!",
      },
    ];
  }

  if (grade === "3-4") {
    const tableCells = [5, 8, 11, 14, 17, 20, 23, 26, 29, 32];
    return [
      {
        id: "tpa-34-logic-1",
        keyword: "DAN",
        tableCells,
        questionParts: [
          { text: "Pilih angka di dalam tabel yang lebih dari 20 " },
          { text: "DAN", badge: "DAN" },
          { text: " bernilai genap." },
        ],
        options: [14, 23, 26].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} > 20`, passed: v > 20 },
            { label: `${v} bernilai genap`, passed: v % 2 === 0 },
          ],
        })),
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: lebih dari 20 DAN genap!",
        pythonToast: "(n > 20) and (n % 2 == 0)  # 26!",
      },
      {
        id: "tpa-34-logic-2",
        keyword: "DAN",
        tableCells,
        highlightRow: 1,
        questionParts: [
          { text: "Pilih angka pada baris kedua tabel di atas yang kurang dari 28 " },
          { text: "DAN", badge: "DAN" },
          { text: " bernilai ganjil." },
        ],
        options: [23, 26, 29].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} < 28`, passed: v < 28 },
            { label: `${v} bernilai ganjil`, passed: v % 2 === 1 },
          ],
        })),
        correctLabel: "a",
        wrongHint: "Lihat baris kedua (20, 23, 26, 29, 32): cari yang < 28 DAN ganjil!",
        pythonToast: "(n in baris2) and (n < 28) and (n % 2 == 1)  # 23!",
      },
      {
        id: "tpa-34-logic-3",
        keyword: "ATAU",
        tableCells,
        questionParts: [
          { text: "Pilih angka yang habis dibagi 10 " },
          { text: "ATAU", badge: "ATAU" },
          { text: " lebih dari 30." },
        ],
        options: [14, 23, 32].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: `${v} habis dibagi 10`, passed: v % 10 === 0 },
            { label: `${v} > 30`, passed: v > 30 },
          ],
        })),
        correctLabel: "c",
        wrongHint: "ATAU cukup salah satu benar! Angka 32 lebih dari 30.",
        pythonToast: "(n % 10 == 0) or (n > 30)  # 32!",
      },
      {
        id: "tpa-34-logic-4",
        keyword: "JANJI",
        tableCells,
        highlightRow: 0,
        ruleText:
          "JIKA angka terakhir di baris 1 genap, MAKA tambahkan +3. JIKA ganjil, MAKA tambahkan +5.",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", angka terakhir baris 1 adalah 17. Angka berikutnya adalah?" },
        ],
        options: [22, 20, 21].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: "17 bernilai ganjil → tambah +5 (17 + 5 = 22)", passed: true },
            { label: `Pilihan = ${v}`, passed: v === 22 },
          ],
        })),
        correctLabel: "a",
        wrongHint: "17 adalah ganjil → tambahkan +5 menjadi 17 + 5 = 22!",
        pythonToast: "if 17 % 2 == 1: next = 17 + 5  # 22!",
      },
      {
        id: "tpa-34-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        tableCells,
        ruleText:
          "JIKA pola tabel bertambah +3 DAN kotak terakhir kurang dari 35, MAKA pilih angka 38. JIKA tidak, pilih 42.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", angka mana yang tepat?" },
        ],
        options: [35, 38, 42].map((v, idx) => ({
          label: (["a", "b", "c"] as const)[idx],
          value: v,
          checks: [
            { label: "Pola +3 & kotak terakhir 32 (< 35) → target 38", passed: true },
            { label: `Pilihan = ${v}`, passed: v === 38 },
          ],
        })),
        correctLabel: "b",
        wrongHint: "Tabel bertambah +3 DAN kotak terakhir 32 (< 35), jadi pilih 38!",
        pythonToast: "if step == 3 and last < 35: pilih = 38  # True!",
      },
    ];
  }

  // Kelas 5-6
  const tableCells = [6, 11, 16, 21, 26, 31, 36, 41, 46, 51];
  return [
    {
      id: "tpa-56-logic-1",
      keyword: "DAN",
      tableCells,
      questionParts: [
        { text: "Pilih angka di dalam tabel yang lebih dari 30 " },
        { text: "DAN", badge: "DAN" },
        { text: " bernilai genap." },
      ],
      options: [26, 41, 36].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        value: v,
        checks: [
          { label: `${v} > 30`, passed: v > 30 },
          { label: `${v} bernilai genap`, passed: v % 2 === 0 },
        ],
      })),
      correctLabel: "c",
      wrongHint: "DAN butuh KEDUANYA benar: lebih dari 30 DAN genap!",
      pythonToast: "(n > 30) and (n % 2 == 0)  # 36!",
    },
    {
      id: "tpa-56-logic-2",
      keyword: "DAN",
      tableCells,
      highlightRow: 1,
      questionParts: [
        { text: "Pilih angka pada baris kedua tabel di atas yang kurang dari 45 " },
        { text: "DAN", badge: "DAN" },
        { text: " bernilai ganjil." },
      ],
      options: [41, 36, 51].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        value: v,
        checks: [
          { label: `${v} < 45`, passed: v < 45 },
          { label: `${v} bernilai ganjil`, passed: v % 2 === 1 },
        ],
      })),
      correctLabel: "a",
      wrongHint: "Lihat baris kedua (31, 36, 41, 46, 51): cari yang < 45 DAN ganjil!",
      pythonToast: "(n in baris2) and (n < 45) and (n % 2 == 1)  # 41!",
    },
    {
      id: "tpa-56-logic-3",
      keyword: "ATAU",
      tableCells,
      questionParts: [
        { text: "Pilih angka yang habis dibagi 10 " },
        { text: "ATAU", badge: "ATAU" },
        { text: " lebih dari 50." },
      ],
      options: [26, 41, 51].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        value: v,
        checks: [
          { label: `${v} habis dibagi 10`, passed: v % 10 === 0 },
          { label: `${v} > 50`, passed: v > 50 },
        ],
      })),
      correctLabel: "c",
      wrongHint: "ATAU cukup salah satu benar! Angka 51 lebih dari 50.",
      pythonToast: "(n % 10 == 0) or (n > 50)  # 51!",
    },
    {
      id: "tpa-56-logic-4",
      keyword: "JANJI",
      tableCells,
      highlightRow: 0,
      ruleText:
        "JIKA angka terakhir di baris 1 genap, MAKA tambahkan +5. JIKA ganjil, MAKA tambahkan +7.",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", angka terakhir baris 1 adalah 26. Angka berikutnya adalah?" },
      ],
      options: [31, 33, 30].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        value: v,
        checks: [
          { label: "26 bernilai genap → tambah +5 (26 + 5 = 31)", passed: true },
          { label: `Pilihan = ${v}`, passed: v === 31 },
        ],
      })),
      correctLabel: "a",
      wrongHint: "26 adalah genap → tambahkan +5 menjadi 26 + 5 = 31!",
      pythonToast: "if 26 % 2 == 0: next = 26 + 5  # 31!",
    },
    {
      id: "tpa-56-logic-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      tableCells,
      ruleText:
        "JIKA pola tabel bertambah +5 DAN kotak terakhir kurang dari 55, MAKA pilih angka 56. JIKA tidak, pilih 60.",
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", angka mana yang tepat?" },
      ],
      options: [55, 56, 60].map((v, idx) => ({
        label: (["a", "b", "c"] as const)[idx],
        value: v,
        checks: [
          { label: "Pola +5 & kotak terakhir 51 (< 55) → target 56", passed: true },
          { label: `Pilihan = ${v}`, passed: v === 56 },
        ],
      })),
      correctLabel: "b",
      wrongHint: "Tabel bertambah +5 DAN kotak terakhir 51 (< 55), jadi pilih 56!",
      pythonToast: "if step == 5 and last < 55: pilih = 56  # True!",
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, TableLogicQuestion[]> = {
  "1-2": buildStage2TableQuestions("1-2"),
  "3-4": buildStage2TableQuestions("3-4"),
  "5-6": buildStage2TableQuestions("5-6"),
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

interface TabelPolaAngkaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TabelPolaAngkaMission: React.FC<TabelPolaAngkaMissionProps> = ({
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
    return scores["tabel-pola-angka"] ?? 0;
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

  const handleSelectOption = (opt: TableOption) => {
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
        "Hitung selisih antar kotak yang bersebelahan pada tabel 2×5 di atas!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: TableLogicOption) => {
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
      saveGameBestScore("tabel-pola-angka", score);
      try {
        window.localStorage.setItem(
          `nalarkode:tabel-pola-angka:stage2:${gradeLevel}`,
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
          Tahap 1: Tabel Pola Angka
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
                key={`tpa-dot-${qIdx + 1}`}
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
            🔢
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Tabel Pola Angka Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca pola tabel &amp; logika dengan{" "}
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

            {/* 2x5 Reference Table */}
            <div className="mb-3 overflow-hidden rounded-2xl border-2 border-slate-700 bg-white shadow-xs">
              <div className="grid grid-cols-5 divide-x-2 divide-y-2 divide-slate-300">
                {currentLogicQ.tableCells.map((val, cIdx) => {
                  const rowIdx = cIdx < 5 ? 0 : 1;
                  const isHighlightedRow =
                    currentLogicQ.highlightRow === rowIdx;
                  return (
                    <div
                      key={`lc-${cIdx}`}
                      className={`flex h-12 items-center justify-center text-lg font-black sm:h-14 sm:text-xl ${
                        isHighlightedRow
                          ? "bg-amber-50 text-amber-950"
                          : "bg-white text-slate-900"
                      }`}
                    >
                      {val}
                    </div>
                  );
                })}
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

          {/* 3 Option Cards */}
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

                  <div className="text-3xl font-black text-slate-900">
                    {opt.value}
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
                    Pemeriksaan angka {chosenOpt.value}:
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
          {/* 2x5 Table Card */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Tabel Pola Angka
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

            <div className="overflow-hidden rounded-2xl border-2 border-slate-700 bg-white shadow-xs">
              <div className="grid grid-cols-5 divide-x-2 divide-y-2 divide-slate-300">
                {currentQ.cells.map((val, cIdx) => {
                  const isMissing = cIdx === currentQ.missingIdx;
                  if (isMissing) {
                    return (
                      <div
                        key={`c-${cIdx}`}
                        className={`flex h-14 items-center justify-center text-2xl font-black transition-all sm:h-16 ${
                          isSolvedStep
                            ? "animate-pop-in bg-emerald-500 text-white"
                            : "animate-pulse bg-amber-200 text-amber-950"
                        }`}
                      >
                        {isSolvedStep ? currentQ.answer : "?"}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`c-${cIdx}`}
                      className="flex h-14 items-center justify-center bg-white text-xl font-black text-slate-900 sm:h-16 sm:text-2xl"
                    >
                      {val}
                    </div>
                  );
                })}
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
