import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ToyDef {
  name: string;
  emoji: string;
}

const TOY_POOL: ToyDef[] = [
  { name: "Truk", emoji: "🚛" },
  { name: "Roket", emoji: "🚀" },
  { name: "Kincir", emoji: "🎡" },
  { name: "Mobil", emoji: "🚗" },
  { name: "Bola", emoji: "⚽" },
  { name: "Kelinci", emoji: "🐰" },
  { name: "Beruang", emoji: "🧸" },
  { name: "Bebek", emoji: "🦆" },
  { name: "Perahu", emoji: "⛵" },
];

type SlotPart =
  | { kind: "toy"; toy: ToyDef; count: number; multiplier?: number }
  | { kind: "dice"; value: number }
  | { kind: "missing" };

interface ToyOption {
  label: "a" | "b" | "c";
  toy: ToyDef;
  count: number;
}

interface DiceToyQuestion {
  id: string;
  slots: SlotPart[];
  total: number;
  answerCount: number;
  answerToy: ToyDef;
  options: ToyOption[];
  correctLabel: "a" | "b" | "c";
  proofFormula: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface DiceToyLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface DiceToyLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  toys: Array<{ toy: ToyDef; count: number; highlightGold?: boolean }>;
  diceValue: number;
  highlightDiceGold?: boolean;
  total: number;
  highlightTotalGold?: boolean;
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: DiceToyLogicOption[];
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

function buildWorksheetQ1(): DiceToyQuestion {
  const truk: ToyDef = { name: "Truk", emoji: "🚛" };
  const roket: ToyDef = { name: "Roket", emoji: "🚀" };
  const kincir: ToyDef = { name: "Kincir", emoji: "🎡" };
  const mobil: ToyDef = { name: "Mobil", emoji: "🚗" };

  return {
    id: "hdm-34-1",
    slots: [
      { kind: "toy", toy: truk, count: 4 },
      { kind: "missing" },
      { kind: "dice", value: 3 },
    ],
    total: 12,
    answerCount: 5,
    answerToy: roket,
    options: [
      { label: "a", toy: kincir, count: 2 },
      { label: "b", toy: roket, count: 5 },
      { label: "c", toy: mobil, count: 3 },
    ],
    correctLabel: "b",
    proofFormula: "12 - 4 - 3 = 5",
    pythonToast: "x = 12 - 4 - 3  # x == 5",
  };
}

function generateDiceToyQuestions(grade: GradeLevel): DiceToyQuestion[] {
  const list: DiceToyQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("4+?|3=12");
  }

  const seed = grade === "1-2" ? 16099 : grade === "3-4" ? 36099 : 56099;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 6000) {
    guard += 1;
    const toys = shuffleDeterministic(TOY_POOL, guard + list.length * 7);
    const toyA = toys[0];
    const toyAns = toys[1];
    const toyD1 = toys[2];
    const toyD2 = toys[3];

    if (grade === "1-2") {
      // 2 parts: ? + dice = total OR toy + ? = total, total <= 10, answer 1..5
      const answerCount = randInt(1, 5);
      const useDice = rng() < 0.65;
      const otherVal = useDice ? randInt(1, 5) : randInt(1, 5);
      const total = answerCount + otherVal;
      if (total > 10) continue;

      const missingFirst = rng() < 0.5;
      const otherSlot: SlotPart = useDice
        ? { kind: "dice", value: otherVal }
        : { kind: "toy", toy: toyA, count: otherVal };

      const slots: SlotPart[] = missingFirst
        ? [{ kind: "missing" }, otherSlot]
        : [otherSlot, { kind: "missing" }];

      const sig = `${useDice ? "D" : "T"}${otherVal}+${answerCount}=${total}|${missingFirst ? 0 : 1}`;
      if (seen.has(sig)) continue;

      const wrongCounts = shuffleDeterministic(
        [1, 2, 3, 4, 5, 6].filter((n) => n !== answerCount),
        guard * 3 + list.length,
      ).slice(0, 2);

      const rawChoices = shuffleDeterministic(
        [
          { toy: toyAns, count: answerCount, isCorrect: true },
          { toy: toyD1, count: wrongCounts[0], isCorrect: false },
          { toy: toyD2, count: wrongCounts[1], isCorrect: false },
        ],
        guard * 11 + list.length,
      );

      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: ToyOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], toy: ch.toy, count: ch.count };
      });

      seen.add(sig);
      list.push({
        id: `hdm-12-${list.length + 1}`,
        slots,
        total,
        answerCount,
        answerToy: toyAns,
        options,
        correctLabel,
        proofFormula: `${total} - ${otherVal} = ${answerCount}`,
        pythonToast: `x = ${total} - ${otherVal}  # x == ${answerCount}`,
      });
    } else if (grade === "3-4") {
      // 3 parts: toy + ? + dice = total (or ? + toy + dice), total 8..16, answer 1..6
      const toyCount = randInt(2, 6);
      const diceVal = randInt(1, 6);
      const answerCount = randInt(1, 6);
      const total = toyCount + answerCount + diceVal;
      if (total < 8 || total > 16) continue;

      const missingLeft = rng() < 0.4;
      const slots: SlotPart[] = missingLeft
        ? [
            { kind: "missing" },
            { kind: "toy", toy: toyA, count: toyCount },
            { kind: "dice", value: diceVal },
          ]
        : [
            { kind: "toy", toy: toyA, count: toyCount },
            { kind: "missing" },
            { kind: "dice", value: diceVal },
          ];

      const sig = `${toyCount}+?+${diceVal}=${total}|${missingLeft ? "L" : "M"}`;
      if (seen.has(sig)) continue;

      const wrongCounts = shuffleDeterministic(
        [1, 2, 3, 4, 5, 6].filter((n) => n !== answerCount),
        guard * 5 + list.length,
      ).slice(0, 2);

      const rawChoices = shuffleDeterministic(
        [
          { toy: toyAns, count: answerCount, isCorrect: true },
          { toy: toyD1, count: wrongCounts[0], isCorrect: false },
          { toy: toyD2, count: wrongCounts[1], isCorrect: false },
        ],
        guard * 13 + list.length,
      );

      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: ToyOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], toy: ch.toy, count: ch.count };
      });

      seen.add(sig);
      list.push({
        id: `hdm-34-${list.length + 1}`,
        slots,
        total,
        answerCount,
        answerToy: toyAns,
        options,
        correctLabel,
        proofFormula: `${total} - ${toyCount} - ${diceVal} = ${answerCount}`,
        pythonToast: `x = ${total} - ${toyCount} - ${diceVal}  # x == ${answerCount}`,
      });
    } else {
      // Grade 5-6: 2 × toy + ? + dice = total OR toy + ? + dice1 + dice2, total 15..25, answer 1..6
      const useMultiplier = rng() < 0.55;
      const answerCount = randInt(1, 6);

      if (useMultiplier) {
        const toyCount = randInt(3, 6);
        const mult = 2;
        const diceVal = randInt(2, 6);
        const total = mult * toyCount + answerCount + diceVal;
        if (total < 15 || total > 25) continue;

        const sig = `2x${toyCount}+?+${diceVal}=${total}`;
        if (seen.has(sig)) continue;

        const wrongCounts = shuffleDeterministic(
          [1, 2, 3, 4, 5, 6].filter((n) => n !== answerCount),
          guard * 7 + list.length,
        ).slice(0, 2);

        const rawChoices = shuffleDeterministic(
          [
            { toy: toyAns, count: answerCount, isCorrect: true },
            { toy: toyD1, count: wrongCounts[0], isCorrect: false },
            { toy: toyD2, count: wrongCounts[1], isCorrect: false },
          ],
          guard * 17 + list.length,
        );

        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctLabel: "a" | "b" | "c" = "a";
        const options: ToyOption[] = rawChoices.map((ch, idx) => {
          if (ch.isCorrect) correctLabel = labels[idx];
          return { label: labels[idx], toy: ch.toy, count: ch.count };
        });

        seen.add(sig);
        list.push({
          id: `hdm-56-${list.length + 1}`,
          slots: [
            { kind: "toy", toy: toyA, count: toyCount, multiplier: mult },
            { kind: "missing" },
            { kind: "dice", value: diceVal },
          ],
          total,
          answerCount,
          answerToy: toyAns,
          options,
          correctLabel,
          proofFormula: `${total} - (2 × ${toyCount}) - ${diceVal} = ${answerCount}`,
          pythonToast: `x = ${total} - 2*${toyCount} - ${diceVal}  # x == ${answerCount}`,
        });
      } else {
        const toyCount = randInt(3, 6);
        const d1 = randInt(3, 6);
        const d2 = randInt(3, 6);
        const total = toyCount + answerCount + d1 + d2;
        if (total < 15 || total > 25) continue;

        const sig = `${toyCount}+?+${d1}+${d2}=${total}`;
        if (seen.has(sig)) continue;

        const wrongCounts = shuffleDeterministic(
          [1, 2, 3, 4, 5, 6].filter((n) => n !== answerCount),
          guard * 7 + list.length,
        ).slice(0, 2);

        const rawChoices = shuffleDeterministic(
          [
            { toy: toyAns, count: answerCount, isCorrect: true },
            { toy: toyD1, count: wrongCounts[0], isCorrect: false },
            { toy: toyD2, count: wrongCounts[1], isCorrect: false },
          ],
          guard * 17 + list.length,
        );

        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctLabel: "a" | "b" | "c" = "a";
        const options: ToyOption[] = rawChoices.map((ch, idx) => {
          if (ch.isCorrect) correctLabel = labels[idx];
          return { label: labels[idx], toy: ch.toy, count: ch.count };
        });

        seen.add(sig);
        list.push({
          id: `hdm-56-${list.length + 1}`,
          slots: [
            { kind: "toy", toy: toyA, count: toyCount },
            { kind: "missing" },
            { kind: "dice", value: d1 },
            { kind: "dice", value: d2 },
          ],
          total,
          answerCount,
          answerToy: toyAns,
          options,
          correctLabel,
          proofFormula: `${total} - ${toyCount} - ${d1} - ${d2} = ${answerCount}`,
          pythonToast: `x = ${total} - ${toyCount} - ${d1} - ${d2}  # x == ${answerCount}`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, DiceToyQuestion[]> = {
  "1-2": generateDiceToyQuestions("1-2"),
  "3-4": generateDiceToyQuestions("3-4"),
  "5-6": generateDiceToyQuestions("5-6"),
};

const TAHAP_2_DICE_TOY_LOGIC_QUESTIONS: DiceToyLogicQuestion[] = [
  {
    id: "hdm-logic-1",
    keyword: "DAN",
    toys: [
      { toy: { name: "Truk", emoji: "🚛" }, count: 4 },
      { toy: { name: "Roket", emoji: "🚀" }, count: 5 },
    ],
    diceValue: 3,
    highlightDiceGold: true,
    total: 12,
    highlightTotalGold: true,
    questionParts: [
      { text: "Dapat Bintang Emas jika total >= 10 " },
      { text: "DAN", badge: "DAN" },
      { text: " titik dadu <= 4. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, total < 10" },
      { label: "c", text: "Tidak, titik dadu > 4" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek total (12 >= 10) dan titik dadu (3 <= 4): kedua syaratnya benar!",
    pythonToast: "(12 >= 10) and (3 <= 4)  # True!",
  },
  {
    id: "hdm-logic-2",
    keyword: "DAN",
    toys: [
      { toy: { name: "Bola", emoji: "⚽" }, count: 3 },
      { toy: { name: "Kelinci", emoji: "🐰" }, count: 2 },
    ],
    diceValue: 5,
    highlightDiceGold: true,
    total: 10,
    highlightTotalGold: true,
    questionParts: [
      { text: "Pintu terbuka jika dadu genap " },
      { text: "DAN", badge: "DAN" },
      { text: " total == 10. Apakah pintu terbuka?" },
    ],
    options: [
      { label: "a", text: "Ya, pintu terbuka" },
      { label: "b", text: "Tidak, karena dadu 5 adalah ganjil" },
      { label: "c", text: "Tidak, karena total bukan 10" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek apakah dadu 5 genap atau ganjil.",
    pythonToast: "(5 % 2 == 0) and (10 == 10)  # False!",
  },
  {
    id: "hdm-logic-3",
    keyword: "ATAU",
    toys: [
      { toy: { name: "Kincir", emoji: "🎡" }, count: 2 },
      { toy: { name: "Mobil", emoji: "🚗" }, count: 3 },
    ],
    diceValue: 6,
    highlightDiceGold: true,
    total: 11,
    questionParts: [
      { text: "Lampu hijau menyala jika jumlah mainan >= 6 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " dadu bernilai 6. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena jumlah mainan hanya 5" },
      { label: "b", text: "Ya, menyala (karena dadu bernilai 6!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Lihat dadu di atas (nilainya 6).",
    pythonToast: "(5 >= 6) or (6 == 6)  # True!",
  },
  {
    id: "hdm-logic-4",
    keyword: "JANJI",
    toys: [
      { toy: { name: "Truk", emoji: "🚛" }, count: 4 },
      { toy: { name: "Roket", emoji: "🚀" }, count: 5 },
    ],
    diceValue: 3,
    total: 12,
    highlightTotalGold: true,
    promiseText:
      "Jika total lebih dari 10, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengurangi titik dadu" },
    ],
    correctLabel: "a",
    wrongHint:
      "Lihat totalnya (4 + 5 + 3 = 12): apakah 12 lebih dari 10?",
    pythonToast: "if total > 10: beri_stiker()  # True, total == 12!",
  },
  {
    id: "hdm-logic-5",
    keyword: "JANJI",
    toys: [
      { toy: { name: "Truk", emoji: "🚛" }, count: 4 },
      { toy: { name: "Roket", emoji: "🚀" }, count: 5 },
    ],
    diceValue: 3,
    highlightDiceGold: true,
    total: 12,
    promiseText:
      "Jika dadu bernilai 6, maka kamu mendapat Bonus Mahkota.",
    factSuffix: "Dadu bernilai 3, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      { label: "b", text: "Tidak, karena dadu bernilai 3, bukan 6" },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika dadu bernilai 6. Karena dadu bernilai 3, janji tidak dilanggar!",
    pythonToast: "dadu == 6  # False, janji tetap aman!",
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

const DICE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[30, 30]],
  2: [
    [18, 18],
    [42, 42],
  ],
  3: [
    [18, 18],
    [30, 30],
    [42, 42],
  ],
  4: [
    [18, 18],
    [42, 18],
    [18, 42],
    [42, 42],
  ],
  5: [
    [18, 18],
    [42, 18],
    [30, 30],
    [18, 42],
    [42, 42],
  ],
  6: [
    [18, 16],
    [42, 16],
    [18, 30],
    [42, 30],
    [18, 44],
    [42, 44],
  ],
};

const DiceSvg: React.FC<{ value: number; compact?: boolean }> = ({
  value,
  compact = false,
}) => {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <svg
      viewBox="0 0 60 60"
      className={compact ? "h-8 w-8" : "h-12 w-12 sm:h-14 sm:w-14"}
      aria-label={`Dadu ${value}`}
    >
      <rect
        x={4}
        y={4}
        width={52}
        height={52}
        rx={11}
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth={3}
      />
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r={4.6} fill="#111827" />
      ))}
    </svg>
  );
};

const ToyCluster: React.FC<{
  toy: ToyDef;
  count: number;
  multiplier?: number;
  compact?: boolean;
}> = ({ toy, count, multiplier, compact = false }) => (
  <div className="flex flex-col items-center gap-0.5">
    {multiplier && (
      <span className="rounded-md bg-violet-600 px-1.5 py-0.5 text-[10px] font-black text-white">
        {multiplier}×
      </span>
    )}
    <div
      className={`flex max-w-[92px] flex-wrap items-center justify-center gap-0.5 ${
        compact ? "text-base" : "text-xl sm:text-2xl"
      }`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="leading-none select-none" title={toy.name}>
          {toy.emoji}
        </span>
      ))}
    </div>
  </div>
);

interface HitungDaduMainanMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const HitungDaduMainanMission: React.FC<
  HitungDaduMainanMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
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
    return scores["hitung-dadu-mainan"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_DICE_TOY_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_DICE_TOY_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const handleSelectOption = (opt: ToyOption) => {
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
        "Kurangkan total di kanan dengan jumlah mainan dan titik dadu yang sudah ada!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: DiceToyLogicOption) => {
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
      saveGameBestScore("hitung-dadu-mainan", score);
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
          Tahap 1: Hitung Dadu &amp; Mainan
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
                key={`hdm-dot-${qIdx + 1}`}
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
            🎲
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Dadu &amp; Mainan Terhitung!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago mencari angka yang hilang dengan{" "}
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
          {/* Tahap 2 Card: Small Dice + Toy Icons + Total + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_DICE_TOY_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 py-2">
              {currentLogicQ.toys.map((item, idx) => (
                <React.Fragment key={idx}>
                  <div className="flex flex-col items-center rounded-2xl border-2 border-sky-200 bg-white px-2.5 py-1.5 shadow-xs">
                    <ToyCluster toy={item.toy} count={item.count} compact />
                    <span className="text-[10px] font-extrabold text-slate-600">
                      {item.count} {item.toy.name}
                    </span>
                  </div>
                  <span className="text-lg font-black text-slate-500">+</span>
                </React.Fragment>
              ))}

              <div
                className={`flex flex-col items-center rounded-2xl border-2 px-2.5 py-1.5 shadow-xs transition-all duration-300 ${
                  isSolvedStep && currentLogicQ.highlightDiceGold
                    ? "animate-pop-in scale-110 border-amber-500 bg-amber-200/80 ring-4 ring-amber-300/70"
                    : "border-indigo-200 bg-indigo-50/50"
                }`}
              >
                <DiceSvg value={currentLogicQ.diceValue} compact />
                <span className="text-[10px] font-extrabold text-slate-600">
                  Dadu {currentLogicQ.diceValue}
                </span>
              </div>

              <span className="text-lg font-black text-slate-600">=</span>

              <span
                className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border-2 px-3 text-xl font-black shadow-xs transition-all duration-300 ${
                  isSolvedStep && currentLogicQ.highlightTotalGold
                    ? "animate-pop-in scale-110 border-amber-500 bg-amber-300 text-amber-950 ring-4 ring-amber-300/70"
                    : "border-indigo-300 bg-indigo-100 text-indigo-950"
                }`}
              >
                {currentLogicQ.total}
              </span>
            </div>

            {currentLogicQ.promiseText && (
              <div className="mt-3 rounded-2xl border-2 border-amber-200 bg-amber-50/90 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs">
                <span className="mr-1.5 inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                  JANJI ROBOT
                </span>
                {currentLogicQ.promiseText}
                {currentLogicQ.factSuffix && (
                  <span className="mt-1 block text-xs font-extrabold text-slate-700">
                    Fakta: {currentLogicQ.factSuffix}
                  </span>
                )}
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
          {/* Mini Example Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-slate-700">
            <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-900">
              Contoh
            </span>
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 shadow-xs">
              <span>⚽⚽⚽ (3)</span>
              <span>+</span>
              <span>🐰🐰 (2)</span>
              <span>+</span>
              <DiceSvg value={5} compact />
              <span>=</span>
              <span className="font-black text-indigo-700">10</span>
            </div>
          </div>

          {/* Equation Boxes */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/60 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • Hitung Dadu &amp; Mainan
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  {currentQ.proofFormula}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 py-2 sm:gap-3">
              {currentQ.slots.map((slot, idx) => (
                <React.Fragment key={idx}>
                  {slot.kind === "missing" ? (
                    <div
                      className={`flex min-h-[72px] min-w-[78px] items-center justify-center rounded-2xl border-2 px-3 py-2 shadow-xs transition-all ${
                        isSolvedStep
                          ? "animate-pop-in border-emerald-500 bg-emerald-50 ring-2 ring-emerald-300"
                          : "animate-pulse border-slate-800 bg-[#fde68a]"
                      }`}
                    >
                      {isSolvedStep ? (
                        <ToyCluster
                          toy={currentQ.answerToy}
                          count={currentQ.answerCount}
                        />
                      ) : (
                        <span className="text-2xl font-black text-amber-900">
                          ?
                        </span>
                      )}
                    </div>
                  ) : slot.kind === "toy" ? (
                    <div className="flex min-h-[72px] min-w-[78px] items-center justify-center rounded-2xl border-2 border-sky-200 bg-white px-3 py-2 shadow-xs">
                      <ToyCluster
                        toy={slot.toy}
                        count={slot.count}
                        multiplier={slot.multiplier}
                      />
                    </div>
                  ) : (
                    <div className="flex min-h-[72px] min-w-[70px] items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 px-2.5 py-2 shadow-xs">
                      <DiceSvg value={slot.value} />
                    </div>
                  )}

                  {idx < currentQ.slots.length - 1 && (
                    <span className="text-xl font-black text-slate-600">+</span>
                  )}
                </React.Fragment>
              ))}

              <span className="text-xl font-black text-slate-700">=</span>
              <span className="inline-flex min-h-[60px] min-w-[56px] items-center justify-center rounded-2xl border-2 border-indigo-300 bg-indigo-100 px-3 text-2xl font-black text-indigo-950 shadow-xs sm:text-3xl">
                {currentQ.total}
              </span>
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
                  className={`group flex min-h-[88px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <ToyCluster toy={opt.toy} count={opt.count} />
                  <div className="text-[11px] font-extrabold text-slate-600">
                    {opt.count} {opt.toy.name}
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
