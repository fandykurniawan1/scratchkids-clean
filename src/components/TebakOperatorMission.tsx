import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type OpSymbol = "+" | "-" | "×";

interface LogicOption {
  label: "a" | "b" | "c";
  text: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface OperatorLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  nums: number[];
  ops: OpSymbol[];
  target: number;
  highlightOps: number[];
  highlightTarget: boolean;
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: LogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

interface OperatorOption {
  label: "a" | "b" | "c";
  ops: OpSymbol[];
  result: number;
}

interface OperatorQuestion {
  id: string;
  nums: number[];
  target: number;
  options: OperatorOption[];
  correctLabel: "a" | "b" | "c";
  proofExpr: string;
  pythonToast: string;
}

function evalLeftToRight(nums: number[], ops: OpSymbol[]): number {
  let acc = nums[0];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const next = nums[i + 1];
    if (op === "+") acc += next;
    else if (op === "-") acc -= next;
    else acc *= next;
  }
  return acc;
}

function formatExpr(nums: number[], ops: OpSymbol[]): string {
  let out = String(nums[0]);
  for (let i = 0; i < ops.length; i++) {
    out += ` ${ops[i]} ${nums[i + 1]}`;
  }
  return out;
}

function formatPythonExpr(nums: number[], ops: OpSymbol[]): string {
  let out = String(nums[0]);
  for (let i = 0; i < ops.length; i++) {
    const pyOp = ops[i] === "×" ? "*" : ops[i];
    out += ` ${pyOp} ${nums[i + 1]}`;
  }
  return out;
}

function allOpTuples(count: number, allowed: OpSymbol[]): OpSymbol[][] {
  if (count === 1) return allowed.map((o) => [o]);
  const sub = allOpTuples(count - 1, allowed);
  const res: OpSymbol[][] = [];
  for (const o of allowed) {
    for (const tail of sub) {
      res.push([o, ...tail]);
    }
  }
  return res;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const WORKSHEET_Q1_34: OperatorQuestion = {
  id: "to-34-1",
  nums: [7, 1, 3],
  target: 9,
  options: [
    { label: "a", ops: ["+", "-"], result: 5 },
    { label: "b", ops: ["+", "+"], result: 11 },
    { label: "c", ops: ["-", "+"], result: 9 },
  ],
  correctLabel: "c",
  proofExpr: "7 - 1 + 3 = 9",
  pythonToast: 'eval("7 - 1 + 3") == 9  # True!',
};

function generateOperatorQuestions(grade: GradeLevel): OperatorQuestion[] {
  const list: OperatorQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4" || grade === "1-2") {
    list.push({
      ...WORKSHEET_Q1_34,
      id: grade === "1-2" ? "to-12-1" : "to-34-1",
    });
    seen.add("7,1,3=9");
  }

  const seed = grade === "1-2" ? 12099 : grade === "3-4" ? 34099 : 56099;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const allowedOps: OpSymbol[] =
    grade === "5-6" ? ["+", "-", "×"] : ["+", "-"];

  let guard = 0;
  while (list.length < 20 && guard < 4000) {
    guard += 1;

    const numCount = grade === "5-6" ? (rng() < 0.5 ? 3 : 4) : 3;
    const nums = Array.from({ length: numCount }, () =>
      grade === "1-2"
        ? randInt(1, 9)
        : grade === "3-4"
          ? randInt(2, 15)
          : randInt(2, 12),
    );

    const tuples = allOpTuples(numCount - 1, allowedOps);
    const correctOps = tuples[Math.floor(rng() * tuples.length)];
    const target = evalLeftToRight(nums, correctOps);

    // Ensure positive integer target within grade range
    const maxTarget = grade === "1-2" ? 15 : grade === "3-4" ? 40 : 120;
    if (target < 1 || target > maxTarget) continue;

    // For Grade 5-6, require at least one × in most generated questions for genuine challenge
    if (grade === "5-6" && !correctOps.includes("×") && rng() < 0.75) continue;

    // Validate distractors: each distractor must produce a positive integer !== target
    const validDistractors = tuples
      .map((ops) => ({ ops, result: evalLeftToRight(nums, ops) }))
      .filter((item) => item.result >= 1 && item.result !== target);

    // Pick 2 distractors with distinct results if possible
    const pickedDistractors: { ops: OpSymbol[]; result: number }[] = [];
    const shuffledDist = shuffleDeterministic(validDistractors, guard + list.length);
    for (const d of shuffledDist) {
      if (!pickedDistractors.some((p) => p.result === d.result)) {
        pickedDistractors.push(d);
        if (pickedDistractors.length === 2) break;
      }
    }
    if (pickedDistractors.length < 2) continue;

    const sig = `${nums.join(",")}=${target}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const rawChoices = shuffleDeterministic(
      [
        { ops: correctOps, result: target, isCorrect: true },
        { ops: pickedDistractors[0].ops, result: pickedDistractors[0].result, isCorrect: false },
        { ops: pickedDistractors[1].ops, result: pickedDistractors[1].result, isCorrect: false },
      ],
      guard + list.length * 13,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: OperatorOption[] = rawChoices.map((ch, idx) => {
      const lbl = labels[idx];
      if (ch.isCorrect) correctLabel = lbl;
      return { label: lbl, ops: ch.ops, result: ch.result };
    });

    const expr = formatExpr(nums, correctOps);
    const pyExpr = formatPythonExpr(nums, correctOps);

    list.push({
      id: `to-${grade}-${list.length + 1}`,
      nums,
      target,
      options,
      correctLabel,
      proofExpr: `${expr} = ${target}`,
      pythonToast: `eval("${pyExpr}") == ${target}  # True!`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, OperatorQuestion[]> = {
  "1-2": generateOperatorQuestions("1-2"),
  "3-4": generateOperatorQuestions("3-4"),
  "5-6": generateOperatorQuestions("5-6"),
};

const TAHAP_2_LOGIC_QUESTIONS: OperatorLogicQuestion[] = [
  {
    id: "to-logic-1",
    keyword: "DAN",
    nums: [7, 1, 3],
    ops: ["-", "+"],
    target: 9,
    highlightOps: [0],
    highlightTarget: true,
    questionParts: [
      { text: "Dapat Bintang Emas jika operator pertama " },
      { text: "-", badge: undefined },
      { text: " " },
      { text: "DAN", badge: "DAN" },
      { text: " hasil akhirnya 9. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, karena operator pertama salah" },
      { label: "c", text: "Tidak, karena hasilnya bukan 9" },
    ],
    correctLabel: "a",
    wrongHint:
      "DAN butuh kedua syarat benar: cek apakah operator pertama adalah - dan hasilnya 9!",
    pythonToast: '(op1 == "-") and (7 - 1 + 3 == 9)  # True!',
  },
  {
    id: "to-logic-2",
    keyword: "DAN",
    nums: [6, 2, 3],
    ops: ["+", "-"],
    target: 5,
    highlightOps: [0, 1],
    highlightTarget: false,
    questionParts: [
      { text: "Pintu terbuka jika operator pertama + " },
      { text: "DAN", badge: "DAN" },
      { text: " operator kedua +. Apakah pintu terbuka?" },
    ],
    options: [
      { label: "a", text: "Ya, pintu terbuka" },
      { label: "b", text: "Tidak, karena operator keduanya -" },
      { label: "c", text: "Tidak, karena hasilnya salah" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek operator keduanya.",
    pythonToast: '(op1 == "+") and (op2 == "+")  # False!',
  },
  {
    id: "to-logic-3",
    keyword: "ATAU",
    nums: [8, 3, 2],
    ops: ["-", "+"],
    target: 7,
    highlightOps: [0],
    highlightTarget: false,
    questionParts: [
      { text: "Lampu menyala jika hasil akhir 10 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " ada tanda - di persamaan. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena hasilnya bukan 10" },
      { label: "b", text: "Ya, lampu menyala (karena ada tanda -!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar!",
    pythonToast: '(7 == 10) or ("-" in ops)  # True!',
  },
  {
    id: "to-logic-4",
    keyword: "JANJI",
    nums: [4, 2, 1],
    ops: ["×", "+"],
    target: 9,
    highlightOps: [0],
    highlightTarget: false,
    promiseText:
      "Jika persamaan memakai tanda ×, maka hasilnya mendapat Bonus +2.",
    questionParts: [
      { text: "Apakah hasil persamaan ini mendapat Bonus +2?" },
    ],
    options: [
      { label: "a", text: "Ya, mendapat Bonus +2 (janji ditepati!)" },
      { label: "b", text: "Tidak mendapat bonus" },
      { label: "c", text: "Harus dikurangi 2" },
    ],
    correctLabel: "a",
    wrongHint:
      "Periksa syarat JIKA... MAKA...: apakah di persamaan ada tanda ×?",
    pythonToast: 'if "×" in ops: beri_bonus(2)  # True!',
  },
  {
    id: "to-logic-5",
    keyword: "JANJI",
    nums: [7, 1, 3],
    ops: ["+", "-"],
    target: 5,
    highlightOps: [],
    highlightTarget: true,
    promiseText:
      "Jika hasil persamaan lebih dari 10, maka kamu mendapat 1 Stiker Mahkota.",
    factSuffix: "Kamu tidak mendapat Stiker Mahkota.",
    questionParts: [
      { text: "Apakah Robot mengingkari janjinya?" },
    ],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      { label: "b", text: "Tidak, karena hasilnya 5 (tidak lebih dari 10)" },
      { label: "c", text: "Harus dapat setengah stiker" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika syaratnya terpenuhi (> 10). Karena hasilnya 5, janji tidak dilanggar!",
    pythonToast: "5 > 10  # False, janji tetap aman!",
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

interface TebakOperatorMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TebakOperatorMission: React.FC<TebakOperatorMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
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
    return scores["tebak-operator"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  if (!currentQ && !currentLogicQ) return null;

  const winningOps =
    currentQ?.options.find((o) => o.label === currentQ.correctLabel)?.ops ?? [];

  const handleSelectOption = (opt: OperatorOption) => {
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
      const triedExpr = formatExpr(currentQ.nums, opt.ops);
      setFeedbackMsg(
        `${triedExpr} = ${opt.result} (bukan ${currentQ.target}), coba lagi!`,
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: LogicOption) => {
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
      const score = Math.max(400, 1000 - mistakes * 80);
      saveGameBestScore("tebak-operator", score);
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
              ? "border-sky-400 bg-sky-100 text-sky-900 shadow-xs ring-2 ring-sky-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Tebak Operator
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-indigo-100 bg-white/90 p-0.5 shadow-inner">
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
                key={`step-dot-${qIdx + 1}`}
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
                        : "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-indigo-200/70"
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
            🧮
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Operator Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menebak operator matematika dengan{" "}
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
      ) : isStage2 && currentLogicQ ? (
        <div key={currentLogicQ.id} className="animate-slide-fade-in space-y-4">
          {/* Tahap 2 Equation Card */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            {/* Large Equation with Yellow ? Outcome Circle & Gold Highlight */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200/80 bg-white/90 px-3 py-4 shadow-inner sm:gap-3">
              {currentLogicQ.nums.map((num, idx) => (
                <React.Fragment key={idx}>
                  <span className="text-2xl font-black text-slate-900 sm:text-3xl">
                    {num}
                  </span>
                  {idx < currentLogicQ.nums.length - 1 && (
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-xl font-black transition-all duration-300 sm:h-12 sm:w-12 ${
                        isSolvedStep && currentLogicQ.highlightOps.includes(idx)
                          ? "animate-pop-in scale-110 border-amber-500 bg-amber-300 text-amber-950 shadow-md ring-4 ring-amber-300/70"
                          : "border-[#14213d] bg-[#14213d] text-white shadow-xs"
                      }`}
                    >
                      {currentLogicQ.ops[idx]}
                    </span>
                  )}
                </React.Fragment>
              ))}
              <span className="text-2xl font-black text-slate-700 sm:text-3xl">
                =
              </span>
              <span
                className={`inline-flex min-w-[44px] items-center justify-center rounded-2xl border-2 px-3 py-1 text-2xl font-black transition-all duration-300 sm:text-3xl ${
                  isSolvedStep && currentLogicQ.highlightTarget
                    ? "animate-pop-in scale-110 border-amber-500 bg-amber-300 text-amber-950 shadow-md ring-4 ring-amber-300/70"
                    : "border-indigo-200 bg-indigo-50 text-indigo-900"
                }`}
              >
                {currentLogicQ.target}
              </span>
              <span
                className={`ml-1 flex h-10 w-10 items-center justify-center rounded-full border-2 text-lg font-black shadow-xs transition-all ${
                  isSolvedStep
                    ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                    : "animate-pulse border-slate-800 bg-[#fde68a] text-amber-900"
                }`}
                title="Status aturan logika"
              >
                {isSolvedStep ? "✓" : "?"}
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
              <code className="font-mono">{toastMsg}</code>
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
          {/* Equation Card */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • Tebak Operator
              </span>
              {gradeLevel === "5-6" && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-800 ring-1 ring-violet-200">
                  Aturan: hitung berurutan dari kiri ke kanan
                </span>
              )}
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  {currentQ.proofExpr}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 py-3 sm:gap-3">
              {currentQ.nums.map((num, idx) => (
                <React.Fragment key={idx}>
                  <span className="text-2xl font-black text-slate-900 sm:text-3xl">
                    {num}
                  </span>
                  {idx < currentQ.nums.length - 1 && (
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-xl font-black shadow-xs transition-all sm:h-12 sm:w-12 ${
                        isSolvedStep
                          ? "animate-pop-in border-[#14213d] bg-[#14213d] text-white"
                          : "animate-pulse border-slate-800 bg-[#fde68a] text-amber-800"
                      }`}
                    >
                      {isSolvedStep ? winningOps[idx] : "?"}
                    </span>
                  )}
                </React.Fragment>
              ))}
              <span className="text-2xl font-black text-slate-700 sm:text-3xl">
                =
              </span>
              <span className="inline-flex min-w-[44px] items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50 px-3 py-1 text-2xl font-black text-indigo-900 sm:text-3xl">
                {currentQ.target}
              </span>
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono">{toastMsg}</code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Operator Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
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
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[64px] flex-col items-center gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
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

                  <div className="flex items-center justify-center gap-2.5 py-1">
                    {opt.ops.map((op, i) => (
                      <span
                        key={i}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-[#14213d] text-lg font-black text-white shadow-sm"
                      >
                        {op}
                      </span>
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
