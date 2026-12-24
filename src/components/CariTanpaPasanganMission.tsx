import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface DotSpec {
  x: number;
  y: number;
  filled: boolean;
}

interface PatternDef {
  id: string;
  dots: DotSpec[];
  mirrorId?: string;
}

interface ArenaCircle {
  uid: string;
  pattern: PatternDef;
  pairGroup: number; // -1 for the unique element, >= 0 for pairs
}

interface PatternOption {
  label: "a" | "b" | "c";
  pattern: PatternDef;
}

interface UnpairedQuestion {
  id: string;
  circles: ArenaCircle[];
  uniquePattern: PatternDef;
  options: PatternOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface UnpairedLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface UnpairedLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  previewCircles: Array<{
    pattern: PatternDef;
    label?: string;
    highlightGold?: boolean;
  }>;
  factSummary: string;
  promiseText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: UnpairedLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

// 2-dot layouts
const TWO_H_LEFT_RIGHT = [
  { x: 20, y: 30 },
  { x: 40, y: 30 },
];
const TWO_V_TOP_BOTTOM = [
  { x: 30, y: 19 },
  { x: 30, y: 41 },
];
const TWO_DIAG_A = [
  { x: 20, y: 20 },
  { x: 40, y: 40 },
];
const TWO_DIAG_B = [
  { x: 40, y: 20 },
  { x: 20, y: 40 },
];

// 3-dot layouts
const THREE_TRI_UP = [
  { x: 30, y: 18 },
  { x: 19, y: 39 },
  { x: 41, y: 39 },
];
const THREE_TRI_DOWN = [
  { x: 19, y: 21 },
  { x: 41, y: 21 },
  { x: 30, y: 42 },
];
const THREE_LINE_H = [
  { x: 16, y: 30 },
  { x: 30, y: 30 },
  { x: 44, y: 30 },
];

// 4-dot layouts
const FOUR_SQUARE = [
  { x: 20, y: 20 },
  { x: 40, y: 20 },
  { x: 20, y: 40 },
  { x: 40, y: 40 },
];
const FOUR_DIAMOND = [
  { x: 30, y: 15 },
  { x: 45, y: 30 },
  { x: 30, y: 45 },
  { x: 15, y: 30 },
];

function makePattern(
  id: string,
  coords: Array<{ x: number; y: number }>,
  bits: boolean[],
  mirrorId?: string,
): PatternDef {
  return {
    id,
    dots: coords.map((pt, i) => ({ x: pt.x, y: pt.y, filled: bits[i] })),
    mirrorId,
  };
}

const PATTERNS_2: PatternDef[] = [
  makePattern("2h-bw", TWO_H_LEFT_RIGHT, [true, false], "2h-wb"),
  makePattern("2h-wb", TWO_H_LEFT_RIGHT, [false, true], "2h-bw"),
  makePattern("2v-bw", TWO_V_TOP_BOTTOM, [true, false], "2v-wb"),
  makePattern("2v-wb", TWO_V_TOP_BOTTOM, [false, true], "2v-bw"),
  makePattern("2da-bw", TWO_DIAG_A, [true, false], "2da-wb"),
  makePattern("2db-bw", TWO_DIAG_B, [true, false], "2da-bw"),
];

const PATTERNS_3: PatternDef[] = [
  makePattern("3tu-bww", THREE_TRI_UP, [true, false, false], "3td-wwb"),
  makePattern("3tu-bbw", THREE_TRI_UP, [true, true, false], "3tu-bwb"),
  makePattern("3tu-bwb", THREE_TRI_UP, [true, false, true], "3tu-bbw"),
  makePattern("3tu-wbw", THREE_TRI_UP, [false, true, false], "3tu-wwb"),
  makePattern("3tu-wwb", THREE_TRI_UP, [false, false, true], "3tu-wbw"),
  makePattern("3td-bww", THREE_TRI_DOWN, [true, false, false], "3td-wbw"),
  makePattern("3td-wbw", THREE_TRI_DOWN, [false, true, false], "3td-bww"),
  makePattern("3td-wwb", THREE_TRI_DOWN, [false, false, true], "3tu-bww"),
  makePattern("3td-bbw", THREE_TRI_DOWN, [true, true, false], "3td-wbb"),
  makePattern("3td-wbb", THREE_TRI_DOWN, [false, true, true], "3td-bbw"),
  makePattern("3lh-bwb", THREE_LINE_H, [true, false, true], "3lh-wbw"),
  makePattern("3lh-bbw", THREE_LINE_H, [true, true, false], "3lh-wbb"),
  makePattern("3lh-wbb", THREE_LINE_H, [false, true, true], "3lh-bbw"),
];

const PATTERNS_4: PatternDef[] = [
  makePattern("4sq-bwww", FOUR_SQUARE, [true, false, false, false], "4sq-wbww"),
  makePattern("4sq-wbww", FOUR_SQUARE, [false, true, false, false], "4sq-bwww"),
  makePattern("4sq-wwbw", FOUR_SQUARE, [false, false, true, false], "4sq-wwwb"),
  makePattern("4sq-wwwb", FOUR_SQUARE, [false, false, false, true], "4sq-wwbw"),
  makePattern("4sq-bbww", FOUR_SQUARE, [true, true, false, false], "4sq-wwbb"),
  makePattern("4sq-wwbb", FOUR_SQUARE, [false, false, true, true], "4sq-bbww"),
  makePattern("4sq-bwbw", FOUR_SQUARE, [true, false, true, false], "4sq-wbwb"),
  makePattern("4sq-wbwb", FOUR_SQUARE, [false, true, false, true], "4sq-bwbw"),
  makePattern("4sq-bwwb", FOUR_SQUARE, [true, false, false, true], "4sq-wbbw"),
  makePattern("4sq-wbbw", FOUR_SQUARE, [false, true, true, false], "4sq-bwwb"),
  makePattern("4dm-bwww", FOUR_DIAMOND, [true, false, false, false], "4dm-wwbw"),
  makePattern("4dm-wbww", FOUR_DIAMOND, [false, true, false, false], "4dm-wwwb"),
  makePattern("4dm-wwbw", FOUR_DIAMOND, [false, false, true, false], "4dm-bwww"),
  makePattern("4dm-wwwb", FOUR_DIAMOND, [false, false, false, true], "4dm-wbww"),
  makePattern("4dm-bwbw", FOUR_DIAMOND, [true, false, true, false], "4dm-wbwb"),
  makePattern("4dm-wbwb", FOUR_DIAMOND, [false, true, false, true], "4dm-bwbw"),
];

const ALL_PATTERNS_MAP = new Map<string, PatternDef>(
  [...PATTERNS_2, ...PATTERNS_3, ...PATTERNS_4].map((p) => [p.id, p]),
);

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): UnpairedQuestion {
  const pPair1 = ALL_PATTERNS_MAP.get("2h-bw")!; // [● ○]
  const pPair2 = ALL_PATTERNS_MAP.get("3tu-bww")!; // [atas ●, bawah ○ ○]
  const pUnique = ALL_PATTERNS_MAP.get("3tu-bbw")!; // [atas ●, kiri bawah ●, kanan bawah ○]
  const pMirror = ALL_PATTERNS_MAP.get("3tu-bwb")!; // [atas ●, kiri bawah ○, kanan bawah ●]

  const circles: ArenaCircle[] = [
    { uid: "ws-0", pattern: pPair1, pairGroup: 0 },
    { uid: "ws-1", pattern: pPair2, pairGroup: 1 },
    { uid: "ws-2", pattern: pUnique, pairGroup: -1 },
    { uid: "ws-3", pattern: pPair1, pairGroup: 0 },
    { uid: "ws-4", pattern: pPair2, pairGroup: 1 },
  ];

  return {
    id: "ctp-34-1",
    circles,
    uniquePattern: pUnique,
    options: [
      { label: "a", pattern: pMirror },
      { label: "b", pattern: pUnique },
      { label: "c", pattern: pPair1 },
    ],
    correctLabel: "b",
    pythonToast: "[x for x in pola if pola.count(x) == 1]  # unik!",
  };
}

function generateUnpairedQuestions(grade: GradeLevel): UnpairedQuestion[] {
  const list: UnpairedQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add(`3tu-bbw|2h-bw,3tu-bww`);
  }

  const seed = grade === "1-2" ? 13044 : grade === "3-4" ? 33044 : 53044;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const pool =
    grade === "1-2"
      ? [...PATTERNS_2, ...PATTERNS_3.slice(0, 6)]
      : grade === "3-4"
        ? [...PATTERNS_2, ...PATTERNS_3, ...PATTERNS_4.slice(0, 6)]
        : [...PATTERNS_3, ...PATTERNS_4];

  let guard = 0;
  while (list.length < 20 && guard < 4000) {
    guard += 1;

    const pairCount =
      grade === "1-2"
        ? 2
        : grade === "3-4"
          ? rng() < 0.55
            ? 2
            : 3
          : rng() < 0.5
            ? 3
            : 4;

    const shuffledPool = shuffleDeterministic(pool, guard + list.length * 7);
    if (shuffledPool.length < pairCount + 2) continue;

    const uniquePattern = shuffledPool[0];
    const pairPatterns = shuffledPool.slice(1, pairCount + 1);

    const sig = `${uniquePattern.id}|${pairPatterns
      .map((p) => p.id)
      .sort()
      .join(",")}`;
    if (seen.has(sig)) continue;

    // Build distractors: prefer mirror pattern if available & not in pairs, plus one of the pair patterns or another distinct pattern
    const mirrorCandidate = uniquePattern.mirrorId
      ? ALL_PATTERNS_MAP.get(uniquePattern.mirrorId)
      : undefined;

    const distractor1 =
      mirrorCandidate && mirrorCandidate.id !== uniquePattern.id
        ? mirrorCandidate
        : pairPatterns[0];

    let distractor2 = pairPatterns[pairPatterns.length - 1];
    if (distractor2.id === distractor1.id) {
      const fallback = shuffledPool.find(
        (p) => p.id !== uniquePattern.id && p.id !== distractor1.id,
      );
      if (!fallback) continue;
      distractor2 = fallback;
    }

    const rawCircles: ArenaCircle[] = [
      { uid: `c-${guard}-u`, pattern: uniquePattern, pairGroup: -1 },
    ];
    pairPatterns.forEach((pp, pIdx) => {
      rawCircles.push({ uid: `c-${guard}-p${pIdx}a`, pattern: pp, pairGroup: pIdx });
      rawCircles.push({ uid: `c-${guard}-p${pIdx}b`, pattern: pp, pairGroup: pIdx });
    });

    const circles = shuffleDeterministic(rawCircles, guard * 5 + list.length);

    const rawChoices = shuffleDeterministic(
      [
        { pattern: uniquePattern, isCorrect: true },
        { pattern: distractor1, isCorrect: false },
        { pattern: distractor2, isCorrect: false },
      ],
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: PatternOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], pattern: ch.pattern };
    });

    seen.add(sig);
    list.push({
      id: `ctp-${grade}-${list.length + 1}`,
      circles,
      uniquePattern,
      options,
      correctLabel,
      pythonToast: "[x for x in pola if pola.count(x) == 1]  # unik!",
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, UnpairedQuestion[]> = {
  "1-2": generateUnpairedQuestions("1-2"),
  "3-4": generateUnpairedQuestions("3-4"),
  "5-6": generateUnpairedQuestions("5-6"),
};

const TAHAP_2_UNPAIRED_LOGIC_QUESTIONS: UnpairedLogicQuestion[] = [
  {
    id: "ctp-logic-1",
    keyword: "DAN",
    previewCircles: [
      { pattern: ALL_PATTERNS_MAP.get("3tu-bbw")!, label: "X (count = 1)", highlightGold: true },
    ],
    factSummary:
      "Lingkaran X memiliki 2 titik hitam, 1 titik putih, dan jumlahnya di arena = 1.",
    questionParts: [
      {
        text: "Lingkaran X disebut 'Unik Spesial' jika tidak punya pasangan (count == 1) ",
      },
      { text: "DAN", badge: "DAN" },
      { text: " memiliki 2 titik hitam. Apakah X termasuk?" },
    ],
    options: [
      { label: "a", text: "Ya, X Unik Spesial (keduanya benar!)" },
      { label: "b", text: "Tidak, punya pasangan" },
      { label: "c", text: "Tidak, titik hitamnya bukan 2" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek kedua syarat pada lingkaran X: jumlahnya 1 (tidak punya pasangan) dan ada 2 titik hitam!",
    pythonToast: "(count == 1) and (hitam == 2)  # True!",
  },
  {
    id: "ctp-logic-2",
    keyword: "DAN",
    previewCircles: [
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Y #1", highlightGold: true },
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Y #2", highlightGold: true },
    ],
    factSummary:
      "Lingkaran Y = [● ○], jumlahnya di arena = 2 (punya pasangan).",
    questionParts: [
      { text: "Dapat Bintang jika ada 1 titik hitam " },
      { text: "DAN", badge: "DAN" },
      {
        text: " tidak punya pasangan (count == 1). Apakah Y dapat Bintang?",
      },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang" },
      { label: "b", text: "Tidak, karena Y punya pasangan (count = 2)" },
      { label: "c", text: "Tidak, karena tidak punya titik hitam" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Lingkaran Y muncul 2 kali (punya pasangan).",
    pythonToast: "(hitam == 1) and (count == 1)  # False!",
  },
  {
    id: "ctp-logic-3",
    keyword: "ATAU",
    previewCircles: [
      { pattern: ALL_PATTERNS_MAP.get("3tu-bww")!, label: "Z #1", highlightGold: true },
      { pattern: ALL_PATTERNS_MAP.get("3tu-bww")!, label: "Z #2", highlightGold: true },
    ],
    factSummary:
      "Lingkaran Z = [atas ●, bawah ○ ○], jumlahnya di arena = 2.",
    questionParts: [
      { text: "Lampu menyala jika Z tidak punya pasangan " },
      { text: "ATAU", badge: "ATAU" },
      { text: " memiliki 2 titik putih. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena Z punya pasangan" },
      { label: "b", text: "Ya, menyala (karena Z punya 2 titik putih!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Hitung titik putih pada Z.",
    pythonToast: "(count == 1) or (putih == 2)  # True!",
  },
  {
    id: "ctp-logic-4",
    keyword: "JANJI",
    previewCircles: [
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Pasang 1" },
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Pasang 1" },
      { pattern: ALL_PATTERNS_MAP.get("3tu-bww")!, label: "Pasang 2" },
      { pattern: ALL_PATTERNS_MAP.get("3tu-bww")!, label: "Pasang 2" },
      { pattern: ALL_PATTERNS_MAP.get("3tu-bbw")!, label: "Unik (1)", highlightGold: true },
    ],
    factSummary: "Ada 5 lingkaran (2 pasang lengkap + 1 lingkaran sendirian).",
    promiseText:
      "Jika semua lingkaran sudah berpasangan kecuali satu, maka Robot memberi 1 Bintang Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Bintang Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi bintang" },
      { label: "c", text: "Menghapus semua lingkaran" },
    ],
    correctLabel: "a",
    wrongHint:
      "Lihat 5 lingkaran di atas: 2 pasang sudah lengkap dan tepat 1 yang sendirian!",
    pythonToast: "if jumlah_unik == 1: beri_bintang()  # True!",
  },
  {
    id: "ctp-logic-5",
    keyword: "JANJI",
    previewCircles: [
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Pasang 1" },
      { pattern: ALL_PATTERNS_MAP.get("2h-bw")!, label: "Pasang 1" },
      { pattern: ALL_PATTERNS_MAP.get("3tu-bbw")!, label: "Unik (1)", highlightGold: true },
    ],
    factSummary:
      "Hanya ada 1 lingkaran tanpa pasangan, dan kamu tidak mendapat Bonus Mahkota.",
    promiseText:
      "Jika ada lebih dari 1 lingkaran tanpa pasangan, maka kamu mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena yang tanpa pasangan hanya 1 (bukan lebih dari 1)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika yang tanpa pasangan lebih dari 1. Karena hanya ada 1, janji tetap aman!",
    pythonToast: "jumlah_unik > 1  # False, janji tetap aman!",
  },
];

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

const PAIR_RING_STYLES = [
  "border-blue-500 bg-blue-50 ring-4 ring-blue-200",
  "border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200",
  "border-purple-500 bg-purple-50 ring-4 ring-purple-200",
  "border-teal-500 bg-teal-50 ring-4 ring-teal-200",
];

const DotPatternSvg: React.FC<{
  pattern: PatternDef;
  sizeClass?: string;
}> = ({ pattern, sizeClass = "h-12 w-12 sm:h-14 sm:w-14" }) => (
  <svg viewBox="0 0 60 60" className={sizeClass} aria-hidden="true">
    <circle
      cx={30}
      cy={30}
      r={26}
      fill="#ffffff"
      stroke="#1e293b"
      strokeWidth={2.5}
    />
    {pattern.dots.map((dot, idx) => (
      <circle
        key={idx}
        cx={dot.x}
        cy={dot.y}
        r={5.2}
        fill={dot.filled ? "#111827" : "#ffffff"}
        stroke="#111827"
        strokeWidth={2}
      />
    ))}
  </svg>
);

interface CariTanpaPasanganMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const CariTanpaPasanganMission: React.FC<
  CariTanpaPasanganMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [firstTapUid, setFirstTapUid] = useState<string | null>(null);
  const [manualPairedGroups, setManualPairedGroups] = useState<number[]>([]);
  const [mismatchUids, setMismatchUids] = useState<string[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["cari-tanpa-pasangan"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_UNPAIRED_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_UNPAIRED_LOGIC_QUESTIONS[stepIdx - stage1Count]
    : null;

  const playTone = useCallback(
    (type: "good" | "bad" | "win" | "pair") => {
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

        if (type === "pair") {
          playNote(587.33, now, 0.1);
        } else if (type === "good") {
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
    setFirstTapUid(null);
    setManualPairedGroups([]);
    setMismatchUids([]);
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

  const handleTapCircle = (circle: ArenaCircle) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    if (manualPairedGroups.includes(circle.pairGroup)) return;

    if (!firstTapUid) {
      setFirstTapUid(circle.uid);
      return;
    }

    if (firstTapUid === circle.uid) {
      setFirstTapUid(null);
      return;
    }

    const firstCircle = currentQ.circles.find((c) => c.uid === firstTapUid);
    if (
      firstCircle &&
      firstCircle.pattern.id === circle.pattern.id &&
      circle.pairGroup >= 0
    ) {
      setManualPairedGroups((prev) => [...prev, circle.pairGroup]);
      setFirstTapUid(null);
      playTone("pair");
    } else {
      setMismatchUids([firstTapUid, circle.uid]);
      setFirstTapUid(null);
      playTone("bad");
      window.setTimeout(() => {
        setMismatchUids([]);
      }, 450);
    }
  };

  const handleSelectOption = (opt: PatternOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setFirstTapUid(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        "Ayo pasangkan dua lingkaran yang sama satu per satu — perhatikan posisi titik hitam dan putihnya!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: UnpairedLogicOption) => {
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
      setFirstTapUid(null);
      setManualPairedGroups([]);
      setMismatchUids([]);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("cari-tanpa-pasangan", score);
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
    setFirstTapUid(null);
    setManualPairedGroups([]);
    setMismatchUids([]);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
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

      {/* Stage Stepper */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            !isStage2 && !completedAll
              ? "border-amber-400 bg-amber-100 text-amber-900 shadow-xs ring-2 ring-amber-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Cari Tanpa Pasangan
        </span>
        <span className="text-slate-400">→</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            completedAll
              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
              : isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          {completedAll && <Check className="h-3.5 w-3.5" />}
          Tahap 2: Aturan DAN, ATAU &amp; Janji
        </span>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-amber-100 bg-gradient-to-r from-amber-50 via-orange-50/60 to-rose-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-500 transition-all duration-500"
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
                key={`ctp-dot-${qIdx + 1}`}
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
                        : "bg-amber-600 text-white ring-2 ring-amber-300"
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
            🔍
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Elemen Unik Ditemukan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago mencari pola tanpa pasangan (
            <code className="font-mono">count == 1</code>) dengan{" "}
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
          {/* Tahap 2 Card: Mini Dot-Pattern Circles + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_UNPAIRED_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div
              className="mx-auto flex flex-wrap items-center justify-center gap-2.5 rounded-3xl border-2 border-amber-300/80 px-4 py-3.5 shadow-inner"
              style={{ backgroundColor: "#fff2e0" }}
            >
              {currentLogicQ.previewCircles.map((item, idx) => {
                const isGold = isSolvedStep && !!item.highlightGold;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-1.5 transition-all duration-300 ${
                      isGold
                        ? "animate-pop-in scale-105 border-amber-500 bg-amber-200/80 ring-4 ring-amber-300/70"
                        : "border-transparent"
                    }`}
                  >
                    <DotPatternSvg
                      pattern={item.pattern}
                      sizeClass="h-11 w-11 sm:h-12 sm:w-12"
                    />
                    {item.label && (
                      <span className="text-[10px] font-black text-slate-700">
                        {item.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="mt-2.5 text-center text-xs font-bold text-slate-600">
              {currentLogicQ.factSummary}
            </p>

            {currentLogicQ.promiseText && (
              <div className="mt-2.5 rounded-2xl border-2 border-amber-200 bg-amber-50/90 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs">
                <span className="mr-1.5 inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                  JANJI ROBOT
                </span>
                {currentLogicQ.promiseText}
              </div>
            )}

            <p className="mt-3 text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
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

          {/* 3 Logic Choice Cards */}
          <div className="grid grid-cols-1 gap-3">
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
                cardClasses =
                  "border-purple-400 border-b-4 bg-purple-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectLogicOption(opt)}
                  className={`group flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black uppercase ${
                      isCorrectChosen
                        ? "bg-emerald-500 text-white"
                        : isWrongChosen
                          ? "bg-rose-500 text-white"
                          : "bg-purple-100 text-purple-800 group-hover:bg-purple-200"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="flex-1 text-sm font-extrabold text-slate-800 sm:text-base">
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
                {stepIdx + 1 < totalSteps
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      ) : currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Cream Oval Arena */}
          <div className="rounded-3xl border-2 border-amber-200 bg-white p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • Cari Tanpa Pasangan
              </span>
              <span className="text-xs font-bold text-slate-500">
                Tip: ketuk 2 pola sama untuk menandai pasangan!
              </span>
            </div>

            <div
              className="mx-auto flex flex-wrap items-center justify-center gap-2.5 rounded-[44px] border-2 border-amber-300/80 px-4 py-5 shadow-inner sm:gap-3"
              style={{ backgroundColor: "#fff2e0" }}
            >
              {currentQ.circles.map((circle) => {
                const isUnique = circle.pairGroup === -1;
                const isSolvedUnique = isSolvedStep && isUnique;
                const isSolvedPair = isSolvedStep && !isUnique;
                const isManuallyPaired =
                  !isUnique && manualPairedGroups.includes(circle.pairGroup);
                const isFirstTap = firstTapUid === circle.uid;
                const isMismatch = mismatchUids.includes(circle.uid);

                let ringClass = "border-transparent hover:scale-105";
                if (isSolvedUnique) {
                  ringClass =
                    "animate-pop-in scale-110 border-rose-500 bg-rose-50 ring-4 ring-rose-300";
                } else if (isSolvedPair || isManuallyPaired) {
                  ringClass =
                    PAIR_RING_STYLES[circle.pairGroup % PAIR_RING_STYLES.length];
                } else if (isFirstTap) {
                  ringClass = "scale-105 border-amber-500 bg-amber-100 ring-4 ring-amber-300";
                } else if (isMismatch) {
                  ringClass = "animate-gentle-shake border-rose-400 bg-rose-50";
                }

                return (
                  <button
                    key={circle.uid}
                    type="button"
                    disabled={isSolvedStep}
                    onClick={() => handleTapCircle(circle)}
                    className={`rounded-full border-2 p-1 transition-all ${ringClass}`}
                    style={{ touchAction: "manipulation" }}
                    aria-label="Lingkaran pola titik"
                  >
                    <DotPatternSvg pattern={circle.pattern} />
                  </button>
                );
              })}

              {/* Red ? circle */}
              <div className="flex items-center gap-1.5 pl-1">
                <span className="text-xl font-black text-slate-600">=</span>
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full border-2 text-xl font-black shadow-xs transition-all sm:h-14 sm:w-14 ${
                    isSolvedStep
                      ? "animate-pop-in border-emerald-500 bg-emerald-50 p-1"
                      : "animate-pulse border-rose-500 bg-rose-100 text-rose-600"
                  }`}
                >
                  {isSolvedStep ? (
                    <DotPatternSvg
                      pattern={currentQ.uniquePattern}
                      sizeClass="h-10 w-10 sm:h-12 sm:w-12"
                    />
                  ) : (
                    "?"
                  )}
                </span>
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

          {/* 3 Option Cards */}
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
                cardClasses =
                  "border-amber-400 border-b-4 bg-amber-50";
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
                            : "bg-amber-100 text-amber-800 group-hover:bg-amber-200"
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

                  <DotPatternSvg
                    pattern={opt.pattern}
                    sizeClass="h-14 w-14 sm:h-16 sm:w-16"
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
