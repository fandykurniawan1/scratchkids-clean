import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ScaleOption {
  label: "a" | "b" | "c";
  value: number;
}

interface ScaleQuestion {
  id: string;
  leftExpr: string; // uses "?" if missingSide === "left"
  rightExpr: string; // uses "?" if missingSide === "right"
  missingSide: "left" | "right";
  targetVal: number;
  answer: number;
  evalSideWith: (candidate: number) => { left: number; right: number };
  options: ScaleOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface ScaleLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface ScaleLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  leftText: string;
  rightText: string;
  leftVal: number;
  rightVal: number;
  tiltDeg: number;
  highlightSide: "left" | "right" | "both";
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: ScaleLogicOption[];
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

function buildWorksheetQ1(): ScaleQuestion {
  return {
    id: "ta-34-1",
    leftExpr: "9 + 3",
    rightExpr: "4 + ?",
    missingSide: "right",
    targetVal: 12,
    answer: 8,
    evalSideWith: (cand) => ({ left: 12, right: 4 + cand }),
    options: [
      { label: "a", value: 10 },
      { label: "b", value: 8 },
      { label: "c", value: 6 },
    ],
    correctLabel: "b",
    pythonToast: "(9 + 3) == (4 + 8)  # True!",
  };
}

function generateScaleQuestions(grade: GradeLevel): ScaleQuestion[] {
  const list: ScaleQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("9+3=4+8");
  }

  const seed = grade === "1-2" ? 18033 : grade === "3-4" ? 38033 : 58033;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 6000) {
    guard += 1;

    let leftExpr = "";
    let rightExpr = "";
    let missingSide: "left" | "right" = "right";
    let targetVal = 0;
    let answer = 0;
    let evalSideWith: (cand: number) => { left: number; right: number };
    let pyLeft = "";
    let pyRight = "";

    if (grade === "1-2") {
      // a + b == c + ?, total <= 12
      targetVal = randInt(5, 12);
      const a = randInt(1, targetVal - 1);
      const b = targetVal - a;
      const c = randInt(1, targetVal - 1);
      answer = targetVal - c;
      if (a === c || answer < 1) continue;

      leftExpr = `${a} + ${b}`;
      rightExpr = `${c} + ?`;
      missingSide = "right";
      evalSideWith = (cand) => ({ left: targetVal, right: c + cand });
      pyLeft = `${a} + ${b}`;
      pyRight = `${c} + ${answer}`;
    } else if (grade === "3-4") {
      // Mixed + and -, total 8..25, vary missing side
      targetVal = randInt(8, 25);
      const useSubKnown = rng() < 0.45;
      let knownExpr = "";
      if (useSubKnown) {
        const k1 = randInt(targetVal + 2, targetVal + 12);
        const k2 = k1 - targetVal;
        knownExpr = `${k1} - ${k2}`;
      } else {
        const k1 = randInt(2, targetVal - 2);
        const k2 = targetVal - k1;
        knownExpr = `${k1} + ${k2}`;
      }

      const useSubUnknown = rng() < 0.4;
      let unknownExpr = "";
      let evalUnknown: (cand: number) => number;
      if (useSubUnknown) {
        const u1 = randInt(targetVal + 2, targetVal + 12);
        answer = u1 - targetVal;
        unknownExpr = `${u1} - ?`;
        evalUnknown = (cand) => u1 - cand;
      } else {
        const u1 = randInt(2, targetVal - 2);
        answer = targetVal - u1;
        unknownExpr = `${u1} + ?`;
        evalUnknown = (cand) => u1 + cand;
      }

      if (answer < 1 || knownExpr === unknownExpr.replace("?", String(answer))) {
        continue;
      }

      missingSide = rng() < 0.35 ? "left" : "right";
      if (missingSide === "left") {
        leftExpr = unknownExpr;
        rightExpr = knownExpr;
        evalSideWith = (cand) => ({ left: evalUnknown(cand), right: targetVal });
        pyLeft = unknownExpr.replace("?", String(answer));
        pyRight = knownExpr;
      } else {
        leftExpr = knownExpr;
        rightExpr = unknownExpr;
        evalSideWith = (cand) => ({ left: targetVal, right: evalUnknown(cand) });
        pyLeft = knownExpr;
        pyRight = unknownExpr.replace("?", String(answer));
      }
    } else {
      // Grade 5-6: +, -, × (including m × ? with exact division)
      const useMultUnknown = rng() < 0.45;
      if (useMultUnknown) {
        const mult = randInt(2, 5);
        answer = randInt(2, 9);
        targetVal = mult * answer;
        if (targetVal < 8 || targetVal > 45) continue;

        const useSubKnown = rng() < 0.45;
        let knownExpr = "";
        if (useSubKnown) {
          const k1 = randInt(targetVal + 3, targetVal + 15);
          const k2 = k1 - targetVal;
          knownExpr = `${k1} - ${k2}`;
        } else {
          const k1 = randInt(3, targetVal - 3);
          const k2 = targetVal - k1;
          knownExpr = `${k1} + ${k2}`;
        }

        missingSide = rng() < 0.4 ? "left" : "right";
        const unknownExpr = `${mult} × ?`;
        const pyUnknown = `${mult} * ${answer}`;
        if (missingSide === "left") {
          leftExpr = unknownExpr;
          rightExpr = knownExpr;
          evalSideWith = (cand) => ({ left: mult * cand, right: targetVal });
          pyLeft = pyUnknown;
          pyRight = knownExpr;
        } else {
          leftExpr = knownExpr;
          rightExpr = unknownExpr;
          evalSideWith = (cand) => ({ left: targetVal, right: mult * cand });
          pyLeft = knownExpr;
          pyRight = pyUnknown;
        }
      } else {
        const f1 = randInt(3, 8);
        const f2 = randInt(2, 6);
        targetVal = f1 * f2;
        const knownExpr = `${f1} × ${f2}`;
        const pyKnown = `${f1} * ${f2}`;

        const useSubUnknown = rng() < 0.45;
        let unknownExpr = "";
        let evalUnknown: (cand: number) => number;
        if (useSubUnknown) {
          const u1 = randInt(targetVal + 2, targetVal + 14);
          answer = u1 - targetVal;
          unknownExpr = `${u1} - ?`;
          evalUnknown = (cand) => u1 - cand;
        } else {
          const u1 = randInt(2, targetVal - 2);
          answer = targetVal - u1;
          unknownExpr = `${u1} + ?`;
          evalUnknown = (cand) => u1 + cand;
        }
        if (answer < 1) continue;

        missingSide = rng() < 0.4 ? "left" : "right";
        if (missingSide === "left") {
          leftExpr = unknownExpr;
          rightExpr = knownExpr;
          evalSideWith = (cand) => ({ left: evalUnknown(cand), right: targetVal });
          pyLeft = unknownExpr.replace("?", String(answer));
          pyRight = pyKnown;
        } else {
          leftExpr = knownExpr;
          rightExpr = unknownExpr;
          evalSideWith = (cand) => ({ left: targetVal, right: evalUnknown(cand) });
          pyLeft = pyKnown;
          pyRight = unknownExpr.replace("?", String(answer));
        }
      }
    }

    const sig = `${leftExpr}=${rightExpr}`;
    if (seen.has(sig)) continue;

    // 2 unique positive distractors near answer
    const deltaPool = shuffleDeterministic(
      [-3, -2, -1, 1, 2, 3, 4],
      guard * 5 + list.length,
    );
    const wrongVals: number[] = [];
    for (const d of deltaPool) {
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
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: ScaleOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], value: ch.value };
    });

    seen.add(sig);
    list.push({
      id: `ta-${grade}-${list.length + 1}`,
      leftExpr,
      rightExpr,
      missingSide,
      targetVal,
      answer,
      evalSideWith,
      options,
      correctLabel,
      pythonToast: `(${pyLeft}) == (${pyRight})  # True!`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, ScaleQuestion[]> = {
  "1-2": generateScaleQuestions("1-2"),
  "3-4": generateScaleQuestions("3-4"),
  "5-6": generateScaleQuestions("5-6"),
};

const TAHAP_2_SCALE_LOGIC_QUESTIONS: ScaleLogicQuestion[] = [
  {
    id: "ta-logic-1",
    keyword: "DAN",
    leftText: "9 + 3 (12)",
    rightText: "4 + 8 (12)",
    leftVal: 12,
    rightVal: 12,
    tiltDeg: 0,
    highlightSide: "both",
    questionParts: [
      { text: "Dapat Bintang Emas jika timbangan seimbang " },
      { text: "DAN", badge: "DAN" },
      { text: " hasilnya >= 10. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, tidak seimbang" },
      { label: "c", text: "Tidak, hasilnya < 10" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek kedua sisi timbangan: 12 == 12 (seimbang) dan nilainya >= 10!",
    pythonToast: "(12 == 12) and (12 >= 10)  # True!",
  },
  {
    id: "ta-logic-2",
    keyword: "DAN",
    leftText: "5 + 5 (10)",
    rightText: "6 + 3 (9)",
    leftVal: 10,
    rightVal: 9,
    tiltDeg: -6,
    highlightSide: "both",
    questionParts: [
      { text: "Timbangan lolos uji jika seimbang " },
      { text: "DAN", badge: "DAN" },
      { text: " sisi kiri == 10. Apakah lolos?" },
    ],
    options: [
      { label: "a", text: "Ya, lolos" },
      {
        label: "b",
        text: "Tidak, karena sisi kanan 9 (tidak seimbang dengan 10)",
      },
      { label: "c", text: "Tidak, karena sisi kiri bukan 10" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Sisi kiri 10 tapi sisi kanan 9.",
    pythonToast: "(10 == 9) and (10 == 10)  # False!",
  },
  {
    id: "ta-logic-3",
    keyword: "ATAU",
    leftText: "8 + 2 (10)",
    rightText: "7 + 4 (11)",
    leftVal: 10,
    rightVal: 11,
    tiltDeg: 6,
    highlightSide: "right",
    questionParts: [
      { text: "Lampu hijau menyala jika timbangan seimbang " },
      { text: "ATAU", badge: "ATAU" },
      { text: " sisi kanan > 10. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena tidak seimbang" },
      { label: "b", text: "Ya, menyala (karena sisi kanan 11 > 10!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek sisi kanan (11 > 10).",
    pythonToast: "(10 == 11) or (11 > 10)  # True!",
  },
  {
    id: "ta-logic-4",
    keyword: "JANJI",
    leftText: "5 + 5 (10)",
    rightText: "7 + 3 (10)",
    leftVal: 10,
    rightVal: 10,
    tiltDeg: 0,
    highlightSide: "both",
    promiseText:
      "Jika sisi kiri dan kanan sama berat, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengurangi angka kanan" },
    ],
    correctLabel: "a",
    wrongHint:
      "Lihat kedua sisi timbangan: 5 + 5 = 10 dan 7 + 3 = 10 (sama berat!).",
    pythonToast: "if kiri == kanan: beri_stiker()  # True!",
  },
  {
    id: "ta-logic-5",
    keyword: "JANJI",
    leftText: "9 + 3 (12)",
    rightText: "4 + 8 (12)",
    leftVal: 12,
    rightVal: 12,
    tiltDeg: 0,
    highlightSide: "left",
    promiseText:
      "Jika jumlah sisi kiri > 15, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Sisi kiri 9 + 3 (12), dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena sisi kiri 12 (tidak lebih dari 15)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika sisi kiri > 15. Karena sisi kiri hanya 12, janji tidak dilanggar!",
    pythonToast: "12 > 15  # False, janji tetap aman!",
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

const BalanceScaleSvg: React.FC<{
  leftText: string;
  rightText: string;
  tiltDeg: number;
  isBalancedSolved: boolean;
  highlightSide?: "left" | "right" | "both" | null;
  compact?: boolean;
}> = ({
  leftText,
  rightText,
  tiltDeg,
  isBalancedSolved,
  highlightSide = null,
  compact = false,
}) => {
  const leftFill =
    highlightSide === "left" || highlightSide === "both"
      ? "#fde047"
      : isBalancedSolved
        ? "#dcfce7"
        : "#fef08a";
  const rightFill =
    highlightSide === "right" || highlightSide === "both"
      ? "#fde047"
      : isBalancedSolved
        ? "#dcfce7"
        : "#fef08a";

  return (
    <svg
      viewBox="0 0 280 155"
      className={compact ? "mx-auto h-32 w-full max-w-[250px]" : "mx-auto h-40 w-full max-w-[300px]"}
      aria-hidden="true"
    >
      {/* Base Stand */}
      <rect
        x={86}
        y={132}
        width={108}
        height={14}
        rx={7}
        fill="#fb923c"
        stroke="#1e293b"
        strokeWidth={2.5}
      />
      <rect
        x={132}
        y={56}
        width={16}
        height={78}
        rx={6}
        fill="#fdba74"
        stroke="#1e293b"
        strokeWidth={2.5}
      />

      {/* Tilting Beam + Pans */}
      <g
        style={{
          transform: `rotate(${tiltDeg}deg)`,
          transformOrigin: "140px 56px",
          transition: "transform 0.35s ease-out",
        }}
      >
        {/* Beam */}
        <rect
          x={44}
          y={50}
          width={192}
          height={11}
          rx={5.5}
          fill="#f97316"
          stroke="#1e293b"
          strokeWidth={2.4}
        />

        {/* Left Pan Strings & Plate */}
        <line x1={58} y1={60} x2={34} y2={92} stroke="#475569" strokeWidth={2} />
        <line x1={58} y1={60} x2={82} y2={92} stroke="#475569" strokeWidth={2} />
        <rect
          x={14}
          y={90}
          width={88}
          height={32}
          rx={12}
          fill={leftFill}
          stroke={
            highlightSide === "left" || highlightSide === "both"
              ? "#f59e0b"
              : "#1e293b"
          }
          strokeWidth={
            highlightSide === "left" || highlightSide === "both" ? 3.5 : 2.4
          }
        />
        <text
          x={58}
          y={111}
          textAnchor="middle"
          fontSize={compact ? 13 : 15}
          fontWeight={900}
          fill="#0f172a"
        >
          {leftText}
        </text>

        {/* Right Pan Strings & Plate */}
        <line x1={222} y1={60} x2={198} y2={92} stroke="#475569" strokeWidth={2} />
        <line x1={222} y1={60} x2={246} y2={92} stroke="#475569" strokeWidth={2} />
        <rect
          x={178}
          y={90}
          width={88}
          height={32}
          rx={12}
          fill={rightFill}
          stroke={
            highlightSide === "right" || highlightSide === "both"
              ? "#f59e0b"
              : "#1e293b"
          }
          strokeWidth={
            highlightSide === "right" || highlightSide === "both" ? 3.5 : 2.4
          }
        />
        <text
          x={222}
          y={111}
          textAnchor="middle"
          fontSize={compact ? 13 : 15}
          fontWeight={900}
          fill="#0f172a"
        >
          {rightText}
        </text>

        {/* Center Needle */}
        <polygon
          points="140,26 133,50 147,50"
          fill={isBalancedSolved ? "#10b981" : "#facc15"}
          stroke="#1e293b"
          strokeWidth={2.2}
        />
      </g>

      {/* Pivot Circle */}
      <circle
        cx={140}
        cy={56}
        r={9}
        fill="#fde047"
        stroke="#1e293b"
        strokeWidth={2.5}
      />
    </svg>
  );
};

interface TimbanganAngkaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TimbanganAngkaMission: React.FC<TimbanganAngkaMissionProps> = ({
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
  const [tiltDeg, setTiltDeg] = useState(0);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["timbangan-angka"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_SCALE_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_SCALE_LOGIC_QUESTIONS[stepIdx - stage1Count]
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
    setTiltDeg(0);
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

  const displayLeft = currentQ
    ? isSolvedStep
      ? currentQ.leftExpr.replace("?", String(currentQ.answer))
      : currentQ.leftExpr
    : "";
  const displayRight = currentQ
    ? isSolvedStep
      ? currentQ.rightExpr.replace("?", String(currentQ.answer))
      : currentQ.rightExpr
    : "";

  const handleSelectOption = (opt: ScaleOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setTiltDeg(0);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      const { left, right } = currentQ.evalSideWith(opt.value);
      setTiltDeg(left > right ? -8 : 8);
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        "Hitung dulu jumlah sisi yang lengkap, lalu samakan sisi yang ada tanda ?!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
        setTiltDeg(0);
      }, 700);
    }
  };

  const handleSelectLogicOption = (opt: ScaleLogicOption) => {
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
      setTiltDeg(0);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("timbangan-angka", score);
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
    setTiltDeg(0);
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
              ? "border-orange-400 bg-orange-100 text-orange-900 shadow-xs ring-2 ring-orange-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Timbangan Angka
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
      <div className="rounded-2xl border-2 border-orange-100 bg-gradient-to-r from-orange-50 via-amber-50/70 to-yellow-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-orange-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500 transition-all duration-500"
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
                key={`ta-dot-${qIdx + 1}`}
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
                        : "bg-orange-600 text-white ring-2 ring-orange-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-orange-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-orange-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-orange-200 bg-orange-100 text-3xl shadow-inner">
            ⚖️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Timbangan Angka Seimbang!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menyeimbangkan persamaan dengan{" "}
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
          {/* Tahap 2 Card: Small Scale SVG + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-orange-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_SCALE_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <BalanceScaleSvg
              leftText={currentLogicQ.leftText}
              rightText={currentLogicQ.rightText}
              tiltDeg={currentLogicQ.tiltDeg}
              isBalancedSolved={
                isSolvedStep &&
                currentLogicQ.leftVal === currentLogicQ.rightVal
              }
              highlightSide={
                isSolvedStep ? currentLogicQ.highlightSide : null
              }
              compact
            />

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
          {gradeLevel === "1-2" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-slate-700">
              <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-900">
                Contoh
              </span>
              <span className="rounded-xl bg-white px-3 py-1 font-mono font-black text-slate-800 shadow-xs">
                5 + 5 == 7 + 3
              </span>
            </div>
          )}

          {/* Scale Card */}
          <div className="rounded-3xl border-2 border-orange-200 bg-gradient-to-b from-orange-50/60 to-white p-4 shadow-md">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-black text-orange-900">
                Soal {stepIdx + 1} • Timbangan Angka
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  {currentQ.targetVal} == {currentQ.targetVal}
                </span>
              )}
            </div>

            <BalanceScaleSvg
              leftText={displayLeft}
              rightText={displayRight}
              tiltDeg={tiltDeg}
              isBalancedSolved={isSolvedStep}
            />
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
                "border-slate-200 border-b-4 bg-white hover:border-orange-300 hover:bg-orange-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-orange-400 border-b-4 bg-orange-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[68px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-orange-100 text-orange-800 group-hover:bg-orange-200"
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

                  <div className="text-2xl font-black text-slate-900">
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
