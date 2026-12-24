import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

interface PineappleOption {
  label: "a" | "b" | "c";
  value: number;
}

interface PineappleQuestion {
  id: string;
  title: string;
  /** null = blank [ ], "?" = target [?] */
  displaySeq: (number | null | "?")[];
  fullSeq: number[];
  stepLabels: string[];
  options: PineappleOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

const QUESTIONS_K12: PineappleQuestion[] = [
  {
    id: "pn-12-1",
    title: "Lompat 2",
    displaySeq: [2, 4, 6, "?", 10],
    fullSeq: [2, 4, 6, 8, 10],
    stepLabels: ["+2", "+2", "+2", "+2"],
    options: [
      { label: "a", value: 8 },
      { label: "b", value: 7 },
      { label: "c", value: 9 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(2, 11, 2))  # [2, 4, 6, 8, 10]",
  },
  {
    id: "pn-12-2",
    title: "Lompat 1",
    displaySeq: [1, 2, 3, "?", 5],
    fullSeq: [1, 2, 3, 4, 5],
    stepLabels: ["+1", "+1", "+1", "+1"],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 4 },
      { label: "c", value: 2 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(1, 6, 1))  # [1, 2, 3, 4, 5]",
  },
  {
    id: "pn-12-3",
    title: "Lompat 5",
    displaySeq: [5, 10, 15, "?", 25],
    fullSeq: [5, 10, 15, 20, 25],
    stepLabels: ["+5", "+5", "+5", "+5"],
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 22 },
      { label: "c", value: 20 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(5, 26, 5))  # [5, 10, 15, 20, 25]",
  },
  {
    id: "pn-12-4",
    title: "Lompat 3",
    displaySeq: [3, 6, 9, "?", 15],
    fullSeq: [3, 6, 9, 12, 15],
    stepLabels: ["+3", "+3", "+3", "+3"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 11 },
      { label: "c", value: 14 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(3, 16, 3))  # [3, 6, 9, 12, 15]",
  },
  {
    id: "pn-12-5",
    title: "Lompat 10",
    displaySeq: [10, 20, 30, "?", 50],
    fullSeq: [10, 20, 30, 40, 50],
    stepLabels: ["+10", "+10", "+10", "+10"],
    options: [
      { label: "a", value: 35 },
      { label: "b", value: 40 },
      { label: "c", value: 45 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(10, 51, 10))  # [10, 20, 30, 40, 50]",
  },
  {
    id: "pn-12-6",
    title: "Lompat 2 (Genap)",
    displaySeq: [4, 6, 8, "?", 12],
    fullSeq: [4, 6, 8, 10, 12],
    stepLabels: ["+2", "+2", "+2", "+2"],
    options: [
      { label: "a", value: 9 },
      { label: "b", value: 11 },
      { label: "c", value: 10 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(4, 13, 2))  # [4, 6, 8, 10, 12]",
  },
  {
    id: "pn-12-7",
    title: "Urut +1",
    displaySeq: [6, 7, 8, "?", 10],
    fullSeq: [6, 7, 8, 9, 10],
    stepLabels: ["+1", "+1", "+1", "+1"],
    options: [
      { label: "a", value: 9 },
      { label: "b", value: 11 },
      { label: "c", value: 12 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(6, 11, 1))  # [6, 7, 8, 9, 10]",
  },
  {
    id: "pn-12-8",
    title: "Mulai 0 (+5)",
    displaySeq: [0, 5, 10, "?", 20],
    fullSeq: [0, 5, 10, 15, 20],
    stepLabels: ["+5", "+5", "+5", "+5"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 15 },
      { label: "c", value: 18 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(0, 21, 5))  # [0, 5, 10, 15, 20]",
  },
  {
    id: "pn-12-9",
    title: "Genap +2",
    displaySeq: [12, 14, 16, "?", 20],
    fullSeq: [12, 14, 16, 18, 20],
    stepLabels: ["+2", "+2", "+2", "+2"],
    options: [
      { label: "a", value: 17 },
      { label: "b", value: 19 },
      { label: "c", value: 18 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(12, 21, 2))  # [12, 14, 16, 18, 20]",
  },
];

const QUESTIONS_K34: PineappleQuestion[] = [
  {
    id: "pn-34-1",
    title: "Deret Nanas +3",
    displaySeq: [3, 6, null, "?", 15],
    fullSeq: [3, 6, 9, 12, 15],
    stepLabels: ["+3", "+3", "+3", "+3"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 6 },
      { label: "c", value: 9 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(3, 16, 3))  # [3, 6, 9, 12, 15]",
  },
  {
    id: "pn-34-2",
    title: "Deret Nanas +4",
    displaySeq: [4, 8, null, "?", 20],
    fullSeq: [4, 8, 12, 16, 20],
    stepLabels: ["+4", "+4", "+4", "+4"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 16 },
      { label: "c", value: 18 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(4, 21, 4))  # [4, 8, 12, 16, 20]",
  },
  {
    id: "pn-34-3",
    title: "Deret Nanas +5",
    displaySeq: [5, 10, null, "?", 25],
    fullSeq: [5, 10, 15, 20, 25],
    stepLabels: ["+5", "+5", "+5", "+5"],
    options: [
      { label: "a", value: 15 },
      { label: "b", value: 22 },
      { label: "c", value: 20 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(5, 26, 5))  # [5, 10, 15, 20, 25]",
  },
  {
    id: "pn-34-4",
    title: "Deret Mulai 2 (+5)",
    displaySeq: [2, 7, null, "?", 22],
    fullSeq: [2, 7, 12, 17, 22],
    stepLabels: ["+5", "+5", "+5", "+5"],
    options: [
      { label: "a", value: 17 },
      { label: "b", value: 12 },
      { label: "c", value: 19 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(2, 23, 5))  # [2, 7, 12, 17, 22]",
  },
  {
    id: "pn-34-5",
    title: "Deret Mulai 10 (+6)",
    displaySeq: [10, 16, null, "?", 34],
    fullSeq: [10, 16, 22, 28, 34],
    stepLabels: ["+6", "+6", "+6", "+6"],
    options: [
      { label: "a", value: 22 },
      { label: "b", value: 28 },
      { label: "c", value: 26 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(10, 35, 6))  # [10, 16, 22, 28, 34]",
  },
  {
    id: "pn-34-6",
    title: "Deret Nanas +6",
    displaySeq: [6, 12, null, "?", 30],
    fullSeq: [6, 12, 18, 24, 30],
    stepLabels: ["+6", "+6", "+6", "+6"],
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 20 },
      { label: "c", value: 24 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(6, 31, 6))  # [6, 12, 18, 24, 30]",
  },
  {
    id: "pn-34-7",
    title: "Deret Nanas +8",
    displaySeq: [8, 16, null, "?", 40],
    fullSeq: [8, 16, 24, 32, 40],
    stepLabels: ["+8", "+8", "+8", "+8"],
    options: [
      { label: "a", value: 32 },
      { label: "b", value: 24 },
      { label: "c", value: 28 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(8, 41, 8))  # [8, 16, 24, 32, 40]",
  },
  {
    id: "pn-34-8",
    title: "Hitung Mundur −5",
    displaySeq: [30, 25, null, "?", 10],
    fullSeq: [30, 25, 20, 15, 10],
    stepLabels: ["-5", "-5", "-5", "-5"],
    options: [
      { label: "a", value: 20 },
      { label: "b", value: 15 },
      { label: "c", value: 18 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(30, 9, -5))  # [30, 25, 20, 15, 10]",
  },
  {
    id: "pn-34-9",
    title: "Deret Mulai 1 (+4)",
    displaySeq: [1, 5, null, "?", 17],
    fullSeq: [1, 5, 9, 13, 17],
    stepLabels: ["+4", "+4", "+4", "+4"],
    options: [
      { label: "a", value: 9 },
      { label: "b", value: 11 },
      { label: "c", value: 13 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(1, 18, 4))  # [1, 5, 9, 13, 17]",
  },
  {
    id: "pn-34-10",
    title: "Hitung Mundur −2",
    displaySeq: [20, 18, null, "?", 12],
    fullSeq: [20, 18, 16, 14, 12],
    stepLabels: ["-2", "-2", "-2", "-2"],
    options: [
      { label: "a", value: 14 },
      { label: "b", value: 16 },
      { label: "c", value: 15 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(20, 11, -2))  # [20, 18, 16, 14, 12]",
  },
];

const QUESTIONS_K56: PineappleQuestion[] = [
  {
    id: "pn-56-1",
    title: "Pola Naik +3",
    displaySeq: [3, 6, null, "?", 15],
    fullSeq: [3, 6, 9, 12, 15],
    stepLabels: ["+3", "+3", "+3", "+3"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 9 },
      { label: "c", value: 11 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(3, 16, 3))  # [3, 6, 9, 12, 15]",
  },
  {
    id: "pn-56-2",
    title: "Pola Mundur −6",
    displaySeq: [50, 44, null, "?", 26],
    fullSeq: [50, 44, 38, 32, 26],
    stepLabels: ["-6", "-6", "-6", "-6"],
    options: [
      { label: "a", value: 32 },
      { label: "b", value: 38 },
      { label: "c", value: 34 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(50, 25, -6))  # [50, 44, 38, 32, 26]",
  },
  {
    id: "pn-56-3",
    title: "Pola Kali 2 (×2)",
    displaySeq: [2, 4, 8, "?", 32],
    fullSeq: [2, 4, 8, 16, 32],
    stepLabels: ["×2", "×2", "×2", "×2"],
    options: [
      { label: "a", value: 16 },
      { label: "b", value: 12 },
      { label: "c", value: 24 },
    ],
    correctLabel: "a",
    pythonToast: "[2**i for i in range(1, 6)]  # [2, 4, 8, 16, 32]",
  },
  {
    id: "pn-56-4",
    title: "Selisih Bertambah",
    displaySeq: [1, 3, 6, "?", 15],
    fullSeq: [1, 3, 6, 10, 15],
    stepLabels: ["+2", "+3", "+4", "+5"],
    options: [
      { label: "a", value: 10 },
      { label: "b", value: 9 },
      { label: "c", value: 11 },
    ],
    correctLabel: "a",
    pythonToast: "langkah += 1  # [1, 3, 6, 10, 15]",
  },
  {
    id: "pn-56-5",
    title: "Pola Naik +7",
    displaySeq: [7, 14, null, "?", 35],
    fullSeq: [7, 14, 21, 28, 35],
    stepLabels: ["+7", "+7", "+7", "+7"],
    options: [
      { label: "a", value: 28 },
      { label: "b", value: 21 },
      { label: "c", value: 27 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(7, 36, 7))  # [7, 14, 21, 28, 35]",
  },
  {
    id: "pn-56-6",
    title: "Pola Kali 2 (×2)",
    displaySeq: [3, 6, 12, "?", 48],
    fullSeq: [3, 6, 12, 24, 48],
    stepLabels: ["×2", "×2", "×2", "×2"],
    options: [
      { label: "a", value: 24 },
      { label: "b", value: 18 },
      { label: "c", value: 36 },
    ],
    correctLabel: "a",
    pythonToast: "[3 * (2**i) for i in range(5)]  # [3, 6, 12, 24, 48]",
  },
  {
    id: "pn-56-7",
    title: "Pola Kali 3 (×3)",
    displaySeq: [1, 3, 9, "?", 81],
    fullSeq: [1, 3, 9, 27, 81],
    stepLabels: ["×3", "×3", "×3", "×3"],
    options: [
      { label: "a", value: 27 },
      { label: "b", value: 18 },
      { label: "c", value: 24 },
    ],
    correctLabel: "a",
    pythonToast: "[3**i for i in range(5)]  # [1, 3, 9, 27, 81]",
  },
  {
    id: "pn-56-8",
    title: "Selisih Bertingkat",
    displaySeq: [2, 5, 9, "?", 20],
    fullSeq: [2, 5, 9, 14, 20],
    stepLabels: ["+3", "+4", "+5", "+6"],
    options: [
      { label: "a", value: 14 },
      { label: "b", value: 13 },
      { label: "c", value: 15 },
    ],
    correctLabel: "a",
    pythonToast: "langkah += 1  # [2, 5, 9, 14, 20]",
  },
  {
    id: "pn-56-9",
    title: "Pola Mundur −12",
    displaySeq: [100, 88, null, "?", 52],
    fullSeq: [100, 88, 76, 64, 52],
    stepLabels: ["-12", "-12", "-12", "-12"],
    options: [
      { label: "a", value: 64 },
      { label: "b", value: 76 },
      { label: "c", value: 68 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(100, 51, -12))  # [100, 88, 76, 64, 52]",
  },
  {
    id: "pn-56-10",
    title: "Pola Fibonacci",
    displaySeq: [1, 1, 2, 3, "?"],
    fullSeq: [1, 1, 2, 3, 5],
    stepLabels: ["+0", "+1", "+1", "+2"],
    options: [
      { label: "a", value: 5 },
      { label: "b", value: 4 },
      { label: "c", value: 6 },
    ],
    correctLabel: "a",
    pythonToast: "fib = a + b  # 2 + 3 = 5",
  },
];

function PineappleSvg({
  value,
  isTarget,
  isRevealed,
}: {
  value: number | null | "?";
  isTarget: boolean;
  isRevealed: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col items-center transition-all duration-300 ${
        isTarget && !isRevealed ? "animate-pulse scale-105" : ""
      } ${isRevealed ? "animate-pop-in" : ""}`}
    >
      <svg viewBox="0 0 80 112" className="h-24 w-16 sm:h-28 sm:w-20 select-none">
        {/* Green Crown Leaves */}
        <path
          d="M40 4 C34 16 32 28 40 34 C48 28 46 16 40 4 Z"
          fill="#22c55e"
          stroke="#15803d"
          strokeWidth="1.8"
        />
        <path
          d="M22 14 C24 24 30 32 38 35 C34 25 28 18 22 14 Z"
          fill="#4ade80"
          stroke="#15803d"
          strokeWidth="1.8"
        />
        <path
          d="M58 14 C56 24 50 32 42 35 C46 25 52 18 58 14 Z"
          fill="#4ade80"
          stroke="#15803d"
          strokeWidth="1.8"
        />
        {/* Golden Body */}
        <ellipse
          cx="40"
          cy="70"
          rx="27"
          ry="34"
          fill={isTarget && !isRevealed ? "#fef08a" : "#facc15"}
          stroke={isRevealed ? "#10b981" : isTarget ? "#f59e0b" : "#ca8a04"}
          strokeWidth="2.8"
        />
        {/* Subtle crosshatch lines */}
        <path
          d="M20 52 L60 88 M20 88 L60 52"
          stroke="#eab308"
          strokeWidth="1.5"
          opacity={0.45}
        />
        {/* Center Number Circle */}
        <circle
          cx="40"
          cy="70"
          r="16"
          fill="#ffffff"
          stroke={isRevealed ? "#10b981" : isTarget ? "#f59e0b" : "#ca8a04"}
          strokeWidth="2.2"
        />
        <text
          x="40"
          y="76"
          textAnchor="middle"
          fill={
            isRevealed
              ? "#047857"
              : value === "?"
                ? "#b45309"
                : "#1e293b"
          }
          fontSize="17"
          fontWeight="900"
        >
          {value === null ? "" : value}
        </text>
      </svg>
    </div>
  );
}

interface PineappleStage2Option {
  label: "a" | "b" | "c";
  text: string;
}

interface PineappleStage2Question {
  id: string;
  title: string;
  keywordKind: "DAN" | "ATAU" | "JIKA";
  seq: number[];
  stepLabel: string;
  ruleBox: string;
  prompt: string;
  highlightValues: number[];
  options: PineappleStage2Option[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
  hint: string;
}

const STAGE2_QUESTIONS: PineappleStage2Question[] = [
  {
    id: "pn2-1",
    title: "Nanas Emas",
    keywordKind: "DAN",
    seq: [3, 6, 9, 12, 15],
    stepLabel: "+3",
    ruleBox: "Nanas emas dipilih jika angkanya habis dibagi 3 DAN lebih dari 10.",
    prompt: "Nanas mana saja yang terpilih?",
    highlightValues: [12, 15],
    options: [
      { label: "a", text: "12 dan 15" },
      { label: "b", text: "9, 12, dan 15" },
      { label: "c", text: "Hanya 15" },
    ],
    correctLabel: "a",
    pythonToast: "(n % 3 == 0) and (n > 10)  # [12, 15]",
    hint: "DAN butuh kedua syarat benar! 9 tidak lebih dari 10, jadi hanya 12 dan 15 yang lolos.",
  },
  {
    id: "pn2-2",
    title: "Nanas Istimewa",
    keywordKind: "DAN",
    seq: [4, 8, 12, 16, 20],
    stepLabel: "+4",
    ruleBox: "Nanas istimewa harus lebih dari 8 DAN kurang dari 16.",
    prompt: "Berapa angkanya?",
    highlightValues: [12],
    options: [
      { label: "a", text: "8" },
      { label: "b", text: "12" },
      { label: "c", text: "16" },
    ],
    correctLabel: "b",
    pythonToast: "(12 > 8) and (12 < 16)  # True!",
    hint: "DAN butuh keduanya benar: angka yang lebih dari 8 dan kurang dari 16 di deret ini adalah 12.",
  },
  {
    id: "pn2-3",
    title: "Bonus Pilihan",
    keywordKind: "ATAU",
    seq: [2, 4, 6, 8, 10],
    stepLabel: "+2",
    ruleBox: "Dapat bonus jika angka nanas sama dengan 2 ATAU lebih dari 8.",
    prompt: "Nanas mana yang dapat bonus?",
    highlightValues: [2, 10],
    options: [
      { label: "a", text: "Hanya 10" },
      { label: "b", text: "2 dan 8" },
      { label: "c", text: "2 dan 10" },
    ],
    correctLabel: "c",
    pythonToast: "(n == 2) or (n > 8)  # [2, 10]",
    hint: "ATAU cukup salah satu syarat benar! 2 memenuhi == 2, dan 10 memenuhi > 8.",
  },
  {
    id: "pn2-4",
    title: "Mahkota Bintang",
    keywordKind: "JIKA",
    seq: [3, 6, 9, 12, 15],
    stepLabel: "+3",
    ruleBox: "Janji Petani: JIKA angka pada nanas lebih dari 12, MAKA nanas itu mendapat Mahkota Bintang.",
    prompt: "Nanas mana yang pasti mendapat Mahkota Bintang?",
    highlightValues: [15],
    options: [
      { label: "a", text: "12 dan 15" },
      { label: "b", text: "Hanya 15" },
      { label: "c", text: "Tidak ada" },
    ],
    correctLabel: "b",
    pythonToast: "if n > 12: beri_mahkota()  # hanya 15!",
    hint: "12 tidak lebih dari 12 (12 == 12), jadi hanya 15 yang > 12!",
  },
  {
    id: "pn2-5",
    title: "Cek Janji Petani",
    keywordKind: "JIKA",
    seq: [3, 6, 9, 12, 15],
    stepLabel: "+3",
    ruleBox: "Janji Petani: JIKA deret nanas bertambah +5, MAKA kamu mendapat 2 Bintang Bonus. Fakta: tidak dapat bonus.",
    prompt: "Apakah Petani mengingkari janjinya?",
    highlightValues: [],
    options: [
      { label: "a", text: "Ya, Petani ingkar janji" },
      { label: "b", text: "Tidak, karena deretnya bertambah +3, bukan +5" },
      { label: "c", text: "Harus dapat 1 bintang" },
    ],
    correctLabel: "b",
    pythonToast: "step == 5  # False, janji tetap aman!",
    hint: "Syarat JIKA (+5) tidak terjadi karena deret ini bertambah +3, jadi janji tetap aman!",
  },
];

function renderRuleWithBadges(text: string) {
  const parts = text.split(/(DAN|ATAU|JIKA|MAKA)/g);
  return parts.map((part, idx) => {
    if (part === "DAN") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-sky-100 px-1.5 py-0.5 text-xs font-black text-sky-800 ring-1 ring-sky-300"
        >
          DAN
        </span>
      );
    }
    if (part === "ATAU") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-purple-100 px-1.5 py-0.5 text-xs font-black text-purple-800 ring-1 ring-purple-300"
        >
          ATAU
        </span>
      );
    }
    if (part === "JIKA" || part === "MAKA") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-black text-amber-900 ring-1 ring-amber-300"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const KEYWORD_BADGE: Record<"DAN" | "ATAU" | "JIKA", { label: string; cls: string }> = {
  DAN: { label: "Aturan DAN (and)", cls: "bg-sky-100 text-sky-800 ring-1 ring-sky-300" },
  ATAU: { label: "Aturan ATAU (or)", cls: "bg-purple-100 text-purple-800 ring-1 ring-purple-300" },
  JIKA: { label: "Aturan JIKA... MAKA...", cls: "bg-amber-100 text-amber-900 ring-1 ring-amber-300" },
};

interface PolaBilanganNanasMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBilanganNanasMission: React.FC<PolaBilanganNanasMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["pola-nanas"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeStage1 = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 173);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const activeStage2 = STAGE2_QUESTIONS.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 193);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const totalSteps = activeStage1.length + activeStage2.length;
  const globalStepIdx = (stage === 1 ? 0 : activeStage1.length) + stepIdx;
  const currentQ = stage === 1 ? activeStage1[stepIdx] : null;
  const currentStage2Q = stage === 2 ? activeStage2[stepIdx] : null;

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
          gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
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
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(label);

    if (stage === 1 && currentQ) {
      if (label === currentQ.correctLabel) {
        setWrongLabel(null);
        setHintText(null);
        setIsSolvedStep(true);
        setToastMsg(currentQ.pythonToast);
        setBurstTrigger((c) => c + 1);
        playTone("good");
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        setHintText("Hitung selisih dua angka yang bersebelahan terlebih dahulu!");
        playTone("bad");
        onWrongAttempt?.();
        window.setTimeout(() => {
          setWrongLabel((prev) => (prev === label ? null : prev));
        }, 650);
      }
    } else if (stage === 2 && currentStage2Q) {
      if (label === currentStage2Q.correctLabel) {
        setWrongLabel(null);
        setHintText(null);
        setIsSolvedStep(true);
        setToastMsg(currentStage2Q.pythonToast);
        setBurstTrigger((c) => c + 1);
        playTone("good");
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        setHintText(currentStage2Q.hint);
        playTone("bad");
        onWrongAttempt?.();
        window.setTimeout(() => {
          setWrongLabel((prev) => (prev === label ? null : prev));
        }, 650);
      }
    }
  };

  const handleNextStep = () => {
    if (stage === 1) {
      if (stepIdx + 1 < activeStage1.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      } else {
        setStage(2);
        setStepIdx(0);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      }
    } else {
      if (stepIdx + 1 < activeStage2.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      } else {
        const score = Math.max(400, 1200 - mistakes * 80);
        saveGameBestScore("pola-nanas", score);
        setBestScore((prev) => Math.max(prev, score));
        setCompletedAll(true);
        setCelebrateTrigger((c) => c + 1);
        playTone("win");
      }
    }
  };

  const handleReplay = () => {
    setStage(1);
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setHintText(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const solvedSoFar = completedAll
    ? totalSteps
    : globalStepIdx + (isSolvedStep ? 1 : 0);
  const progressPct = Math.round((solvedSoFar / totalSteps) * 100);

  const showSteps = isSolvedStep || gradeLevel === "1-2";

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* 2-Stage Stepper + Progress */}
      <div className="space-y-2.5 rounded-2xl border-2 border-amber-100 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-emerald-50 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1 && !completedAll
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {(stage === 2 || completedAll) && <Check className="h-3.5 w-3.5" />}
              Tahap 1: Pola Nanas
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                completedAll
                  ? "bg-emerald-100 text-emerald-800"
                  : stage === 2
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-500 ring-1 ring-slate-200"
              }`}
            >
              {completedAll && <Check className="h-3.5 w-3.5" />}
              Tahap 2: Aturan DAN, ATAU &amp; Janji
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-white px-2.5 py-1 text-slate-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {solvedSoFar} / {totalSteps} Soal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-white px-2.5 py-1 text-amber-700 shadow-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestScore > 0 ? bestScore : "Baru"}
            </span>
          </div>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-amber-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🍍
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Deret Nanas Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu sudah menguasai pola bilangan <code className="font-mono font-bold text-indigo-700">range()</code> dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0 ? "sempurna tanpa salah!" : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>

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
      ) : stage === 1 && currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Pineapples Row */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Tepat!
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5">
              {currentQ.displaySeq.map((val, idx) => {
                const isBlankOrTarget = val === null || val === "?";
                const shownVal = isSolvedStep ? currentQ.fullSeq[idx] : val;
                const isRevealed = isSolvedStep && isBlankOrTarget;

                return (
                  <React.Fragment key={idx}>
                    <PineappleSvg
                      value={shownVal}
                      isTarget={val === "?"}
                      isRevealed={isRevealed}
                    />
                    {idx < currentQ.displaySeq.length - 1 && showSteps && (
                      <span className="animate-pop-in rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-800 ring-1 ring-emerald-300">
                        {currentQ.stepLabels[idx]}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {hintText}
            </div>
          )}

          {/* 3 Choices */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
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
                cardClasses =
                  "border-amber-400 border-b-4 bg-amber-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt.label)}
                  className={`group flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-amber-100 text-amber-800 group-hover:bg-amber-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isCorrectChosen && (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <span className="text-xl font-black text-slate-900 sm:text-2xl">
                    {opt.value}
                  </span>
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
                {stepIdx + 1 < activeStage1.length
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lanjut ke Tahap 2: Aturan DAN, ATAU & Janji ➡️"}
              </button>
            </div>
          )}
        </div>
      ) : currentStage2Q ? (
        <div key={currentStage2Q.id} className="animate-slide-fade-in space-y-4">
          <div className="space-y-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 to-white p-4 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {globalStepIdx + 1} • {currentStage2Q.title}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-black ${
                  KEYWORD_BADGE[currentStage2Q.keywordKind].cls
                }`}
              >
                {KEYWORD_BADGE[currentStage2Q.keywordKind].label}
              </span>
            </div>

            {/* 5 Small Pineapples Row */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/50 p-2.5 sm:gap-2">
              {currentStage2Q.seq.map((val, idx) => {
                const isQualified =
                  isSolvedStep && currentStage2Q.highlightValues.includes(val);
                return (
                  <React.Fragment key={idx}>
                    <div
                      className={`rounded-2xl p-1 transition-all duration-300 ${
                        isQualified
                          ? "scale-105 bg-amber-100/90 ring-2 ring-amber-400 shadow-md"
                          : ""
                      }`}
                    >
                      <PineappleSvg
                        value={val}
                        isTarget={false}
                        isRevealed={isQualified}
                      />
                    </div>
                    {idx < currentStage2Q.seq.length - 1 && (
                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-black text-amber-800 ring-1 ring-amber-200">
                        {currentStage2Q.stepLabel}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
              {renderRuleWithBadges(currentStage2Q.ruleBox)}
            </div>

            <p className="text-sm font-extrabold text-slate-900 sm:text-base">
              {currentStage2Q.prompt}
            </p>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {hintText}
            </div>
          )}

          {/* Stage 2 Choices */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {currentStage2Q.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentStage2Q.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses =
                  "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt.label)}
                  className={`group flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 p-3 text-left shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black uppercase ${
                      isCorrectChosen
                        ? "bg-emerald-500 text-white"
                        : isWrongChosen
                          ? "bg-rose-500 text-white"
                          : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="flex-1 text-xs font-extrabold text-slate-800 sm:text-sm">
                    {opt.text}
                  </span>
                  {isCorrectChosen && (
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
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
                {stepIdx + 1 < activeStage2.length
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
