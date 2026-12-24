import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

interface PearOption {
  label: "a" | "b" | "c";
  value: number;
}

interface PearQuestion {
  id: string;
  title: string;
  displaySeq: (number | null | "?")[];
  fullSeq: number[];
  stepLabels: string[];
  options: PearOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

const QUESTIONS_K12: PearQuestion[] = [
  {
    id: "pp-12-1",
    title: "Mundur 2",
    displaySeq: [10, 8, 6, "?", 2],
    fullSeq: [10, 8, 6, 4, 2],
    stepLabels: ["-2", "-2", "-2", "-2"],
    options: [
      { label: "a", value: 4 },
      { label: "b", value: 5 },
      { label: "c", value: 3 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(10, 1, -2))  # [10, 8, 6, 4, 2]",
  },
  {
    id: "pp-12-2",
    title: "Mundur 1",
    displaySeq: [5, 4, 3, "?", 1],
    fullSeq: [5, 4, 3, 2, 1],
    stepLabels: ["-1", "-1", "-1", "-1"],
    options: [
      { label: "a", value: 0 },
      { label: "b", value: 2 },
      { label: "c", value: 4 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(5, 0, -1))  # [5, 4, 3, 2, 1]",
  },
  {
    id: "pp-12-3",
    title: "Mundur 5",
    displaySeq: [25, 20, 15, "?", 5],
    fullSeq: [25, 20, 15, 10, 5],
    stepLabels: ["-5", "-5", "-5", "-5"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 8 },
      { label: "c", value: 10 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(25, 4, -5))  # [25, 20, 15, 10, 5]",
  },
  {
    id: "pp-12-4",
    title: "Mundur 10",
    displaySeq: [50, 40, 30, "?", 10],
    fullSeq: [50, 40, 30, 20, 10],
    stepLabels: ["-10", "-10", "-10", "-10"],
    options: [
      { label: "a", value: 20 },
      { label: "b", value: 25 },
      { label: "c", value: 15 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(50, 9, -10))  # [50, 40, 30, 20, 10]",
  },
  {
    id: "pp-12-5",
    title: "Mundur 2 (14→6)",
    displaySeq: [14, 12, 10, "?", 6],
    fullSeq: [14, 12, 10, 8, 6],
    stepLabels: ["-2", "-2", "-2", "-2"],
    options: [
      { label: "a", value: 9 },
      { label: "b", value: 8 },
      { label: "c", value: 7 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(14, 5, -2))  # [14, 12, 10, 8, 6]",
  },
  {
    id: "pp-12-6",
    title: "Mundur 1 (9→5)",
    displaySeq: [9, 8, 7, "?", 5],
    fullSeq: [9, 8, 7, 6, 5],
    stepLabels: ["-1", "-1", "-1", "-1"],
    options: [
      { label: "a", value: 4 },
      { label: "b", value: 8 },
      { label: "c", value: 6 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(9, 4, -1))  # [9, 8, 7, 6, 5]",
  },
  {
    id: "pp-12-7",
    title: "Mundur 5 (30→10)",
    displaySeq: [30, 25, 20, "?", 10],
    fullSeq: [30, 25, 20, 15, 10],
    stepLabels: ["-5", "-5", "-5", "-5"],
    options: [
      { label: "a", value: 15 },
      { label: "b", value: 12 },
      { label: "c", value: 18 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(30, 9, -5))  # [30, 25, 20, 15, 10]",
  },
  {
    id: "pp-12-8",
    title: "Mundur 10 (60→20)",
    displaySeq: [60, 50, 40, "?", 20],
    fullSeq: [60, 50, 40, 30, 20],
    stepLabels: ["-10", "-10", "-10", "-10"],
    options: [
      { label: "a", value: 35 },
      { label: "b", value: 30 },
      { label: "c", value: 25 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(60, 19, -10))  # [60, 50, 40, 30, 20]",
  },
  {
    id: "pp-12-9",
    title: "Mundur 2 (12→4)",
    displaySeq: [12, 10, 8, "?", 4],
    fullSeq: [12, 10, 8, 6, 4],
    stepLabels: ["-2", "-2", "-2", "-2"],
    options: [
      { label: "a", value: 5 },
      { label: "b", value: 7 },
      { label: "c", value: 6 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(12, 3, -2))  # [12, 10, 8, 6, 4]",
  },
];

const QUESTIONS_K34: PearQuestion[] = [
  {
    id: "pp-34-1",
    title: "Deret Pir −4",
    displaySeq: [20, 16, null, "?", 4],
    fullSeq: [20, 16, 12, 8, 4],
    stepLabels: ["-4", "-4", "-4", "-4"],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 6 },
      { label: "c", value: 8 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(20, 0, -4))  # [20, 16, 12, 8, 4]",
  },
  {
    id: "pp-34-2",
    title: "Deret Pir −3",
    displaySeq: [15, 12, null, "?", 3],
    fullSeq: [15, 12, 9, 6, 3],
    stepLabels: ["-3", "-3", "-3", "-3"],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 9 },
      { label: "c", value: 5 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(15, 0, -3))  # [15, 12, 9, 6, 3]",
  },
  {
    id: "pp-34-3",
    title: "Deret Pir −5",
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
    id: "pp-34-4",
    title: "Deret Pir −6",
    displaySeq: [36, 30, null, "?", 12],
    fullSeq: [36, 30, 24, 18, 12],
    stepLabels: ["-6", "-6", "-6", "-6"],
    options: [
      { label: "a", value: 24 },
      { label: "b", value: 20 },
      { label: "c", value: 18 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(36, 11, -6))  # [36, 30, 24, 18, 12]",
  },
  {
    id: "pp-34-5",
    title: "Deret Mulai 28 (−4)",
    displaySeq: [28, 24, null, "?", 12],
    fullSeq: [28, 24, 20, 16, 12],
    stepLabels: ["-4", "-4", "-4", "-4"],
    options: [
      { label: "a", value: 16 },
      { label: "b", value: 20 },
      { label: "c", value: 14 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(28, 11, -4))  # [28, 24, 20, 16, 12]",
  },
  {
    id: "pp-34-6",
    title: "Deret Pir −3",
    displaySeq: [24, 21, null, "?", 12],
    fullSeq: [24, 21, 18, 15, 12],
    stepLabels: ["-3", "-3", "-3", "-3"],
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 15 },
      { label: "c", value: 14 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(24, 11, -3))  # [24, 21, 18, 15, 12]",
  },
  {
    id: "pp-34-7",
    title: "Deret Pir −4",
    displaySeq: [32, 28, null, "?", 16],
    fullSeq: [32, 28, 24, 20, 16],
    stepLabels: ["-4", "-4", "-4", "-4"],
    options: [
      { label: "a", value: 24 },
      { label: "b", value: 18 },
      { label: "c", value: 20 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(32, 15, -4))  # [32, 28, 24, 20, 16]",
  },
  {
    id: "pp-34-8",
    title: "Deret Pir −5",
    displaySeq: [40, 35, null, "?", 20],
    fullSeq: [40, 35, 30, 25, 20],
    stepLabels: ["-5", "-5", "-5", "-5"],
    options: [
      { label: "a", value: 25 },
      { label: "b", value: 30 },
      { label: "c", value: 24 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(40, 19, -5))  # [40, 35, 30, 25, 20]",
  },
  {
    id: "pp-34-9",
    title: "Deret Pir −6",
    displaySeq: [42, 36, null, "?", 18],
    fullSeq: [42, 36, 30, 24, 18],
    stepLabels: ["-6", "-6", "-6", "-6"],
    options: [
      { label: "a", value: 30 },
      { label: "b", value: 24 },
      { label: "c", value: 22 },
    ],
    correctLabel: "b",
    pythonToast: "list(range(42, 17, -6))  # [42, 36, 30, 24, 18]",
  },
  {
    id: "pp-34-10",
    title: "Deret Pir −7",
    displaySeq: [35, 28, null, "?", 7],
    fullSeq: [35, 28, 21, 14, 7],
    stepLabels: ["-7", "-7", "-7", "-7"],
    options: [
      { label: "a", value: 21 },
      { label: "b", value: 12 },
      { label: "c", value: 14 },
    ],
    correctLabel: "c",
    pythonToast: "list(range(35, 6, -7))  # [35, 28, 21, 14, 7]",
  },
];

const QUESTIONS_K56: PearQuestion[] = [
  {
    id: "pp-56-1",
    title: "Pola Mundur −8",
    displaySeq: [40, 32, null, "?", 8],
    fullSeq: [40, 32, 24, 16, 8],
    stepLabels: ["-8", "-8", "-8", "-8"],
    options: [
      { label: "a", value: 16 },
      { label: "b", value: 24 },
      { label: "c", value: 20 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(40, 7, -8))  # [40, 32, 24, 16, 8]",
  },
  {
    id: "pp-56-2",
    title: "Pola Mundur −9",
    displaySeq: [45, 36, null, "?", 9],
    fullSeq: [45, 36, 27, 18, 9],
    stepLabels: ["-9", "-9", "-9", "-9"],
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 27 },
      { label: "c", value: 16 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(45, 8, -9))  # [45, 36, 27, 18, 9]",
  },
  {
    id: "pp-56-3",
    title: "Pola Bagi 2 (÷2)",
    displaySeq: [64, 32, 16, "?", 4],
    fullSeq: [64, 32, 16, 8, 4],
    stepLabels: ["÷2", "÷2", "÷2", "÷2"],
    options: [
      { label: "a", value: 8 },
      { label: "b", value: 12 },
      { label: "c", value: 6 },
    ],
    correctLabel: "a",
    pythonToast: "n = n // 2  # [64, 32, 16, 8, 4]",
  },
  {
    id: "pp-56-4",
    title: "Selisih Menurun Bertingkat",
    displaySeq: [30, 28, 24, "?", 10],
    fullSeq: [30, 28, 24, 18, 10],
    stepLabels: ["-2", "-4", "-6", "-8"],
    options: [
      { label: "a", value: 18 },
      { label: "b", value: 20 },
      { label: "c", value: 16 },
    ],
    correctLabel: "a",
    pythonToast: "langkah -= 2  # [30, 28, 24, 18, 10]",
  },
  {
    id: "pp-56-5",
    title: "Pola Mundur −12",
    displaySeq: [80, 68, null, "?", 32],
    fullSeq: [80, 68, 56, 44, 32],
    stepLabels: ["-12", "-12", "-12", "-12"],
    options: [
      { label: "a", value: 44 },
      { label: "b", value: 56 },
      { label: "c", value: 48 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(80, 31, -12))  # [80, 68, 56, 44, 32]",
  },
  {
    id: "pp-56-6",
    title: "Pola Mundur −8",
    displaySeq: [56, 48, null, "?", 24],
    fullSeq: [56, 48, 40, 32, 24],
    stepLabels: ["-8", "-8", "-8", "-8"],
    options: [
      { label: "a", value: 32 },
      { label: "b", value: 40 },
      { label: "c", value: 30 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(56, 23, -8))  # [56, 48, 40, 32, 24]",
  },
  {
    id: "pp-56-7",
    title: "Pola Mundur −11",
    displaySeq: [66, 55, null, "?", 22],
    fullSeq: [66, 55, 44, 33, 22],
    stepLabels: ["-11", "-11", "-11", "-11"],
    options: [
      { label: "a", value: 33 },
      { label: "b", value: 44 },
      { label: "c", value: 30 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(66, 21, -11))  # [66, 55, 44, 33, 22]",
  },
  {
    id: "pp-56-8",
    title: "Pola Bagi 3 (÷3)",
    displaySeq: [81, 27, 9, "?", 1],
    fullSeq: [81, 27, 9, 3, 1],
    stepLabels: ["÷3", "÷3", "÷3", "÷3"],
    options: [
      { label: "a", value: 3 },
      { label: "b", value: 6 },
      { label: "c", value: 4 },
    ],
    correctLabel: "a",
    pythonToast: "n = n // 3  # [81, 27, 9, 3, 1]",
  },
  {
    id: "pp-56-9",
    title: "Selisih Ganjil Menurun",
    displaySeq: [50, 47, 42, "?", 26],
    fullSeq: [50, 47, 42, 35, 26],
    stepLabels: ["-3", "-5", "-7", "-9"],
    options: [
      { label: "a", value: 35 },
      { label: "b", value: 37 },
      { label: "c", value: 33 },
    ],
    correctLabel: "a",
    pythonToast: "langkah -= 2  # [50, 47, 42, 35, 26]",
  },
  {
    id: "pp-56-10",
    title: "Pola Mundur −15",
    displaySeq: [100, 85, null, "?", 40],
    fullSeq: [100, 85, 70, 55, 40],
    stepLabels: ["-15", "-15", "-15", "-15"],
    options: [
      { label: "a", value: 55 },
      { label: "b", value: 70 },
      { label: "c", value: 50 },
    ],
    correctLabel: "a",
    pythonToast: "list(range(100, 39, -15))  # [100, 85, 70, 55, 40]",
  },
];

function PearSvg({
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
      <svg viewBox="0 0 80 108" className="h-24 w-16 sm:h-28 sm:w-20 select-none">
        {/* Stem */}
        <path
          d="M40 18 Q42 8 46 5"
          fill="none"
          stroke="#78350f"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Leaf */}
        <path
          d="M42 15 Q55 6 60 15 Q52 22 42 15 Z"
          fill="#4ade80"
          stroke="#15803d"
          strokeWidth="1.6"
        />
        {/* Light-green Pear Body */}
        <path
          d="M40 18 C31 18 26 28 25 39 C24 49 14 57 14 73 C14 91 26 102 40 102 C54 102 66 91 66 73 C66 57 56 49 55 39 C54 28 49 18 40 18 Z"
          fill={isTarget && !isRevealed ? "#ecfccb" : "#bef264"}
          stroke={isRevealed ? "#10b981" : isTarget ? "#f59e0b" : "#65a30d"}
          strokeWidth="2.8"
        />
        {/* Subtle highlight */}
        <path
          d="M23 64 C22 72 24 80 28 86"
          fill="none"
          stroke="#f7fee7"
          strokeWidth="3"
          strokeLinecap="round"
          opacity={0.75}
        />
        {/* Center Number Circle */}
        <circle
          cx="40"
          cy="71"
          r="16"
          fill="#ffffff"
          stroke={isRevealed ? "#10b981" : isTarget ? "#f59e0b" : "#65a30d"}
          strokeWidth="2.2"
        />
        <text
          x="40"
          y="77"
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

interface PearStage2Option {
  label: "a" | "b" | "c";
  text: string;
}

interface PearStage2Question {
  id: string;
  title: string;
  keywordKind: "DAN" | "ATAU" | "JIKA";
  seq: number[];
  stepLabel: string;
  ruleBox: string;
  prompt: string;
  highlightValues: number[];
  options: PearStage2Option[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
  hint: string;
}

const STAGE2_QUESTIONS: PearStage2Question[] = [
  {
    id: "pp2-1",
    title: "Pir Emas",
    keywordKind: "DAN",
    seq: [20, 16, 12, 8, 4],
    stepLabel: "-4",
    ruleBox: "Pir emas dipilih jika angkanya habis dibagi 4 DAN lebih dari 10.",
    prompt: "Pir mana saja yang terpilih?",
    highlightValues: [20, 16, 12],
    options: [
      { label: "a", text: "20, 16, dan 12" },
      { label: "b", text: "12 dan 8" },
      { label: "c", text: "Hanya 20" },
    ],
    correctLabel: "a",
    pythonToast: "(p % 4 == 0) and (p > 10)  # [20, 16, 12]",
    hint: "DAN butuh kedua syarat benar! 8 dan 4 tidak lebih dari 10, jadi 20, 16, dan 12 yang terpilih.",
  },
  {
    id: "pp2-2",
    title: "Pir Istimewa",
    keywordKind: "DAN",
    seq: [25, 20, 15, 10, 5],
    stepLabel: "-5",
    ruleBox: "Pir istimewa harus kurang dari 20 DAN lebih dari 10.",
    prompt: "Berapa angkanya?",
    highlightValues: [15],
    options: [
      { label: "a", text: "20" },
      { label: "b", text: "15" },
      { label: "c", text: "10" },
    ],
    correctLabel: "b",
    pythonToast: "(15 < 20) and (15 > 10)  # True!",
    hint: "DAN butuh keduanya benar: angka yang kurang dari 20 dan lebih dari 10 di deret ini adalah 15.",
  },
  {
    id: "pp2-3",
    title: "Bintang Pilihan",
    keywordKind: "ATAU",
    seq: [10, 8, 6, 4, 2],
    stepLabel: "-2",
    ruleBox: "Dapat bintang jika angka pir sama dengan 10 ATAU kurang dari 4.",
    prompt: "Pir mana yang dapat bintang?",
    highlightValues: [10, 2],
    options: [
      { label: "a", text: "Hanya 10" },
      { label: "b", text: "10 dan 4" },
      { label: "c", text: "10 dan 2" },
    ],
    correctLabel: "c",
    pythonToast: "(p == 10) or (p < 4)  # [10, 2]",
    hint: "ATAU cukup salah satu syarat benar! 10 memenuhi == 10, dan 2 memenuhi < 4.",
  },
  {
    id: "pp2-4",
    title: "Pita Biru",
    keywordKind: "JIKA",
    seq: [20, 16, 12, 8, 4],
    stepLabel: "-4",
    ruleBox: "Janji Petani: JIKA angka pada pir kurang dari 6, MAKA pir itu mendapat Pita Biru.",
    prompt: "Pir mana yang pasti mendapat Pita Biru?",
    highlightValues: [4],
    options: [
      { label: "a", text: "8 dan 4" },
      { label: "b", text: "Hanya 4" },
      { label: "c", text: "Tidak ada" },
    ],
    correctLabel: "b",
    pythonToast: "if p < 6: beri_pita()  # hanya 4!",
    hint: "8 tidak kurang dari 6, jadi hanya 4 yang < 6!",
  },
  {
    id: "pp2-5",
    title: "Cek Janji Petani",
    keywordKind: "JIKA",
    seq: [20, 16, 12, 8, 4],
    stepLabel: "-4",
    ruleBox: "Janji Petani: JIKA deret pir berkurang -5, MAKA kamu mendapat 2 Bintang Bonus. Fakta: tidak dapat bonus.",
    prompt: "Apakah Petani mengingkari janjinya?",
    highlightValues: [],
    options: [
      { label: "a", text: "Ya, Petani ingkar janji" },
      { label: "b", text: "Tidak, karena deretnya berkurang -4, bukan -5" },
      { label: "c", text: "Harus dapat 1 bintang" },
    ],
    correctLabel: "b",
    pythonToast: "step == -5  # False, janji tetap aman!",
    hint: "Syarat JIKA (-5) tidak terjadi karena deret ini berkurang -4, jadi janji tetap aman!",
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

interface PolaBilanganPirMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBilanganPirMission: React.FC<PolaBilanganPirMissionProps> = ({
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
    return scores["pola-pir"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeStage1 = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 211);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const activeStage2 = STAGE2_QUESTIONS.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 233);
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
        setHintText("Hitung pengurangan antara dua angka pertama yang bersebelahan!");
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
        saveGameBestScore("pola-pir", score);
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
      <div className="space-y-2.5 rounded-2xl border-2 border-lime-200 bg-gradient-to-r from-lime-50 via-emerald-50/70 to-sky-50 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1 && !completedAll
                  ? "bg-lime-600 text-white shadow-xs"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {(stage === 2 || completedAll) && <Check className="h-3.5 w-3.5" />}
              Tahap 1: Pola Pir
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
            <span className="inline-flex items-center gap-1 rounded-full border border-lime-200 bg-white px-2.5 py-1 text-slate-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-lime-600" />
              {solvedSoFar} / {totalSteps} Soal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-lime-200 bg-white px-2.5 py-1 text-lime-800 shadow-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestScore > 0 ? bestScore : "Baru"}
            </span>
          </div>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-lime-200 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-lime-500 via-emerald-500 to-teal-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-lime-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-lime-300 bg-lime-100 text-3xl shadow-inner">
            🍐
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Deret Pir Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu sudah menguasai pola bilangan menurun <code className="font-mono font-bold text-indigo-700">range(awal, akhir, -langkah)</code> dengan{" "}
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
          {/* Pears Row */}
          <div className="rounded-3xl border-2 border-lime-200 bg-gradient-to-b from-lime-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-100 px-3 py-1 text-xs font-black text-lime-900">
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
                    <PearSvg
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
                "border-slate-200 border-b-4 bg-white hover:border-lime-400 hover:bg-lime-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses =
                  "border-lime-500 border-b-4 bg-lime-50";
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
                            : "bg-lime-100 text-lime-800 group-hover:bg-lime-200"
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

            {/* 5 Small Pears Row */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-lime-200 bg-lime-50/50 p-2.5 sm:gap-2">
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
                      <PearSvg
                        value={val}
                        isTarget={false}
                        isRevealed={isQualified}
                      />
                    </div>
                    {idx < currentStage2Q.seq.length - 1 && (
                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-black text-lime-800 ring-1 ring-lime-200">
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
