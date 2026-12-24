import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, HelpCircle, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface CakeDef {
  id: string;
  name: string;
  emoji: string;
}

const CAKE_POOL: CakeDef[] = [
  { id: "cupcake", name: "cupcake", emoji: "🧁" },
  { id: "donat", name: "donat", emoji: "🍩" },
  { id: "kue", name: "kue", emoji: "🍰" },
  { id: "kuki", name: "kuki", emoji: "🍪" },
  { id: "eskrim", name: "eskrim", emoji: "🍦" },
];

interface CakeEquationRow {
  terms: Array<{ cake: CakeDef; opBefore?: "+" | "-" | "×" }>;
  result: number | "?";
}

interface CakeValueBadge {
  cake: CakeDef;
  value: number;
}

interface CakeOption {
  label: "a" | "b" | "c";
  value: number;
}

interface CakeQuestion {
  id: string;
  clueRows: CakeEquationRow[];
  questionRow: CakeEquationRow;
  cakeValues: CakeValueBadge[];
  answer: number;
  options: CakeOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface CakeLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface CakeLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  cakes: Array<{
    name: string;
    emoji: string;
    value: number;
    highlightGold?: boolean;
  }>;
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: CakeLogicOption[];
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

function buildWorksheetQ1(): CakeQuestion {
  const cupcake = CAKE_POOL[0];
  const donat = CAKE_POOL[1];
  const kue = CAKE_POOL[2];
  return {
    id: "ak-34-1",
    clueRows: [
      {
        terms: [
          { cake: cupcake },
          { cake: cupcake, opBefore: "+" },
          { cake: cupcake, opBefore: "+" },
        ],
        result: 15,
      },
      {
        terms: [
          { cake: donat },
          { cake: donat, opBefore: "+" },
          { cake: donat, opBefore: "+" },
        ],
        result: 12,
      },
      {
        terms: [
          { cake: kue },
          { cake: kue, opBefore: "+" },
          { cake: kue, opBefore: "+" },
        ],
        result: 6,
      },
    ],
    questionRow: {
      terms: [
        { cake: cupcake },
        { cake: donat, opBefore: "+" },
        { cake: kue, opBefore: "+" },
      ],
      result: "?",
    },
    cakeValues: [
      { cake: cupcake, value: 5 },
      { cake: donat, value: 4 },
      { cake: kue, value: 2 },
    ],
    answer: 11,
    options: [
      { label: "a", value: 11 },
      { label: "b", value: 12 },
      { label: "c", value: 15 },
    ],
    correctLabel: "a",
    pythonToast:
      "cupcake = 5; donat = 4; kue = 2; print(cupcake + donat + kue)  # 11",
  };
}

function generateCakeQuestions(grade: GradeLevel): CakeQuestion[] {
  const list: CakeQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("5,4,2|A+B+C");
  }

  const seed = grade === "1-2" ? 13088 : grade === "3-4" ? 33088 : 53088;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 6000) {
    guard += 1;
    const cakes = shuffleDeterministic(CAKE_POOL, guard + list.length * 7);
    const cA = cakes[0];
    const cB = cakes[1];
    const cC = cakes[2];

    let clueRows: CakeEquationRow[] = [];
    let questionRow: CakeEquationRow;
    let answer = 0;
    let sig = "";
    let pythonToast = "";

    const minVal = grade === "1-2" ? 1 : 2;
    const maxVal = grade === "1-2" ? 5 : 10;
    const a = randInt(minVal, maxVal);
    const b = randInt(minVal, maxVal);
    const c = randInt(minVal, maxVal);
    if (a === b || b === c || a === c) continue;

    if (grade === "1-2") {
      // 2A or 3A direct equations, then A + B + C
      answer = a + b + c;
      sig = `${a},${b},${c}|A+B+C`;
      if (seen.has(sig)) continue;

      const makeRow = (cake: CakeDef, val: number): CakeEquationRow =>
        rng() < 0.5
          ? { terms: [{ cake }, { cake, opBefore: "+" }], result: val * 2 }
          : {
              terms: [
                { cake },
                { cake, opBefore: "+" },
                { cake, opBefore: "+" },
              ],
              result: val * 3,
            };

      clueRows = [makeRow(cA, a), makeRow(cB, b), makeRow(cC, c)];
      questionRow = {
        terms: [
          { cake: cA },
          { cake: cB, opBefore: "+" },
          { cake: cC, opBefore: "+" },
        ],
        result: "?",
      };
      pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; ${cC.name}=${c}; print(${cA.name} + ${cB.name} + ${cC.name})  # ${answer}`;
    } else if (grade === "3-4") {
      // 3A equations, vary A+B+C, A+B-C, 2A+B
      const kind = randInt(0, 2);
      if (kind === 0) {
        answer = a + b + c;
        sig = `${a},${b},${c}|A+B+C`;
        questionRow = {
          terms: [
            { cake: cA },
            { cake: cB, opBefore: "+" },
            { cake: cC, opBefore: "+" },
          ],
          result: "?",
        };
        pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; ${cC.name}=${c}; print(${cA.name} + ${cB.name} + ${cC.name})  # ${answer}`;
      } else if (kind === 1) {
        answer = a + b - c;
        if (answer < 1) continue;
        sig = `${a},${b},${c}|A+B-C`;
        questionRow = {
          terms: [
            { cake: cA },
            { cake: cB, opBefore: "+" },
            { cake: cC, opBefore: "-" },
          ],
          result: "?",
        };
        pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; ${cC.name}=${c}; print(${cA.name} + ${cB.name} - ${cC.name})  # ${answer}`;
      } else {
        answer = a * 2 + b;
        sig = `${a},${b},${c}|2A+B`;
        questionRow = {
          terms: [
            { cake: cA },
            { cake: cA, opBefore: "+" },
            { cake: cB, opBefore: "+" },
          ],
          result: "?",
        };
        pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; print(${cA.name}*2 + ${cB.name})  # ${answer}`;
      }
      if (seen.has(sig)) continue;

      clueRows = [
        {
          terms: [
            { cake: cA },
            { cake: cA, opBefore: "+" },
            { cake: cA, opBefore: "+" },
          ],
          result: a * 3,
        },
        {
          terms: [
            { cake: cB },
            { cake: cB, opBefore: "+" },
            { cake: cB, opBefore: "+" },
          ],
          result: b * 3,
        },
        {
          terms: [
            { cake: cC },
            { cake: cC, opBefore: "+" },
            { cake: cC, opBefore: "+" },
          ],
          result: c * 3,
        },
      ];
    } else {
      // Grade 5-6: cascading clues (A+A+A, A+B, B+C) + mixed ×, +, -
      const useTimes = rng() < 0.65;
      if (useTimes) {
        answer = a + b * c;
        if (answer > 75) continue;
        sig = `${a},${b},${c}|A+BxC`;
        questionRow = {
          terms: [
            { cake: cA },
            { cake: cB, opBefore: "+" },
            { cake: cC, opBefore: "×" },
          ],
          result: "?",
        };
        pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; ${cC.name}=${c}; print(${cA.name} + ${cB.name}*${cC.name})  # ${answer}`;
      } else {
        answer = a * b - c;
        if (answer < 1 || answer > 75) continue;
        sig = `${a},${b},${c}|AxB-C`;
        questionRow = {
          terms: [
            { cake: cA },
            { cake: cB, opBefore: "×" },
            { cake: cC, opBefore: "-" },
          ],
          result: "?",
        };
        pythonToast = `${cA.name}=${a}; ${cB.name}=${b}; ${cC.name}=${c}; print(${cA.name}*${cB.name} - ${cC.name})  # ${answer}`;
      }
      if (seen.has(sig)) continue;

      clueRows = [
        {
          terms: [
            { cake: cA },
            { cake: cA, opBefore: "+" },
            { cake: cA, opBefore: "+" },
          ],
          result: a * 3,
        },
        {
          terms: [{ cake: cA }, { cake: cB, opBefore: "+" }],
          result: a + b,
        },
        {
          terms: [{ cake: cB }, { cake: cC, opBefore: "+" }],
          result: b + c,
        },
      ];
    }

    const deltas = shuffleDeterministic(
      [-3, -2, -1, 1, 2, 3, 4],
      guard * 5 + list.length,
    );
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
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: CakeOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], value: ch.value };
    });

    seen.add(sig);
    list.push({
      id: `ak-${grade}-${list.length + 1}`,
      clueRows,
      questionRow,
      cakeValues: [
        { cake: cA, value: a },
        { cake: cB, value: b },
        { cake: cC, value: c },
      ],
      answer,
      options,
      correctLabel,
      pythonToast,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, CakeQuestion[]> = {
  "1-2": generateCakeQuestions("1-2"),
  "3-4": generateCakeQuestions("3-4"),
  "5-6": generateCakeQuestions("5-6"),
};

const TAHAP_2_CAKE_LOGIC_QUESTIONS: CakeLogicQuestion[] = [
  {
    id: "ak-logic-1",
    keyword: "DAN",
    cakes: [
      { name: "Cupcake", emoji: "🧁", value: 5, highlightGold: true },
      { name: "Donat", emoji: "🍩", value: 4, highlightGold: true },
      { name: "Kue", emoji: "🍰", value: 2 },
    ],
    questionParts: [
      { text: "Dapat Bintang Emas jika Cupcake == 5 " },
      { text: "DAN", badge: "DAN" },
      { text: " Donat > 3. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, Cupcake bukan 5" },
      { label: "c", text: "Tidak, Donat <= 3" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek nilai Cupcake (= 5) dan Donat (= 4 > 3): kedua syaratnya benar!",
    pythonToast: "(cupcake == 5) and (donat > 3)  # True!",
  },
  {
    id: "ak-logic-2",
    keyword: "DAN",
    cakes: [
      { name: "Cupcake", emoji: "🧁", value: 5, highlightGold: true },
      { name: "Donat", emoji: "🍩", value: 4, highlightGold: true },
      { name: "Kue", emoji: "🍰", value: 2, highlightGold: true },
    ],
    questionParts: [
      { text: "Piring pesta siap jika total == 11 " },
      { text: "DAN", badge: "DAN" },
      { text: " Kue >= 4. Apakah piring siap?" },
    ],
    options: [
      { label: "a", text: "Ya, piring siap" },
      { label: "b", text: "Tidak, karena nilai Kue hanya 2 (tidak >= 4)" },
      { label: "c", text: "Tidak, karena total bukan 11" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek nilai Kue (= 2).",
    pythonToast: "(11 == 11) and (2 >= 4)  # False!",
  },
  {
    id: "ak-logic-3",
    keyword: "ATAU",
    cakes: [
      { name: "Cupcake", emoji: "🧁", value: 5, highlightGold: true },
      { name: "Donat", emoji: "🍩", value: 4 },
      { name: "Kue", emoji: "🍰", value: 2 },
    ],
    questionParts: [
      { text: "Lampu hijau menyala jika Kue == 10 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " Cupcake >= 5. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena Kue bukan 10" },
      { label: "b", text: "Ya, menyala (karena Cupcake == 5!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Nilai Cupcake = 5.",
    pythonToast: "(2 == 10) or (5 >= 5)  # True!",
  },
  {
    id: "ak-logic-4",
    keyword: "JANJI",
    cakes: [
      { name: "Cupcake", emoji: "🧁", value: 5, highlightGold: true },
      { name: "Donat", emoji: "🍩", value: 4, highlightGold: true },
      { name: "Kue", emoji: "🍰", value: 2, highlightGold: true },
    ],
    promiseText:
      "Jika Cupcake + Donat + Kue == 11, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengurangi nilai Donat" },
    ],
    correctLabel: "a",
    wrongHint:
      "Jumlahkan ketiganya (5 + 4 + 2 = 11): syarat janji terpenuhi!",
    pythonToast: "if 5 + 4 + 2 == 11: beri_stiker()  # True!",
  },
  {
    id: "ak-logic-5",
    keyword: "JANJI",
    cakes: [
      { name: "Cupcake", emoji: "🧁", value: 5, highlightGold: true },
      { name: "Donat", emoji: "🍩", value: 4, highlightGold: true },
      { name: "Kue", emoji: "🍰", value: 2, highlightGold: true },
    ],
    promiseText:
      "Jika total nilai kue lebih dari 15, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Total nilai 5 + 4 + 2 = 11, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena totalnya 11 (belum lebih dari 15)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika total > 15. Karena totalnya 11, janji tidak dilanggar!",
    pythonToast: "11 > 15  # False, janji tetap aman!",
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

interface AljabarKueMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const AljabarKueMission: React.FC<AljabarKueMissionProps> = ({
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
    return scores["aljabar-kue"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_CAKE_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_CAKE_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const handleSelectOption = (opt: CakeOption) => {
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
        "Cari dulu nilai 1 kue dari masing-masing baris di atas, lalu hitung baris terakhir!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: CakeLogicOption) => {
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
      saveGameBestScore("aljabar-kue", score);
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
              ? "border-pink-400 bg-pink-100 text-pink-900 shadow-xs ring-2 ring-pink-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Aljabar Kue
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
                key={`ak-dot-${qIdx + 1}`}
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
                        : "bg-pink-600 text-white ring-2 ring-pink-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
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
            🧁
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Aljabar Kue!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menguasai substitusi 3 variabel dengan{" "}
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
          {/* Tahap 2 Card: Cake Value Badges + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-pink-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_CAKE_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentLogicQ.cakes.map((c) => {
                const isGold = isSolvedStep && !!c.highlightGold;
                return (
                  <div
                    key={c.name}
                    className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-sm font-black shadow-xs transition-all duration-300 sm:text-base ${
                      isGold
                        ? "animate-pop-in scale-110 border-amber-500 bg-amber-200/90 text-amber-950 ring-4 ring-amber-300/70"
                        : "border-pink-200 bg-white text-slate-800"
                    }`}
                  >
                    <span className="text-xl sm:text-2xl">{c.emoji}</span>
                    <span>
                      {c.name} = {c.value}
                    </span>
                  </div>
                );
              })}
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
          {/* Optional ÷ 2 / ÷ 3 Hint Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-pink-200 bg-pink-50/70 px-3 py-2 text-xs font-bold text-slate-700">
            {showHint ? (
              <span>
                💡 Trik: jika 🧁 + 🧁 + 🧁 = 15, maka 1 🧁 = 15 ÷ 3 = 5 (atau ÷
                2 jika ada 2 kue)!
              </span>
            ) : (
              <span className="text-slate-500">
                Ingin lihat trik mencari nilai 1 kue?
              </span>
            )}
            {gradeLevel !== "1-2" && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-pink-300 bg-white px-2.5 py-1 text-xs font-black text-pink-800 shadow-xs hover:bg-pink-50"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {showHint ? "Tutup Trik" : "Lihat Petunjuk"}
              </button>
            )}
          </div>

          {/* Cake Equations Card */}
          <div className="rounded-3xl border-2 border-pink-200 bg-gradient-to-b from-white to-pink-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-100 px-3 py-1 text-xs font-black text-pink-900">
                Soal {stepIdx + 1} • Aljabar Kue
              </span>
              {gradeLevel === "5-6" && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-800">
                  Hitung perkalian × lebih dulu!
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {currentQ.clueRows.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-xs"
                >
                  {row.terms.map((t, tIdx) => (
                    <React.Fragment key={tIdx}>
                      {t.opBefore && (
                        <span className="text-xl font-black text-slate-600">
                          {t.opBefore}
                        </span>
                      )}
                      <span className="text-2xl sm:text-3xl" title={t.cake.name}>
                        {t.cake.emoji}
                      </span>
                    </React.Fragment>
                  ))}
                  <span className="text-xl font-black text-slate-600">=</span>
                  <span className="inline-flex min-w-[36px] items-center justify-center rounded-xl bg-slate-100 px-2.5 py-0.5 text-xl font-black text-slate-900">
                    {row.result}
                  </span>
                </div>
              ))}

              {/* Final Question Row in Soft Blue Box */}
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-sky-300 bg-sky-100/80 px-4 py-3 shadow-inner">
                {currentQ.questionRow.terms.map((t, tIdx) => (
                  <React.Fragment key={tIdx}>
                    {t.opBefore && (
                      <span className="text-2xl font-black text-sky-900">
                        {t.opBefore}
                      </span>
                    )}
                    <span className="text-3xl sm:text-4xl" title={t.cake.name}>
                      {t.cake.emoji}
                    </span>
                  </React.Fragment>
                ))}
                <span className="text-2xl font-black text-sky-900">=</span>
                <span
                  className={`inline-flex min-h-[44px] min-w-[48px] items-center justify-center rounded-xl border-2 px-3 text-2xl font-black shadow-xs transition-all ${
                    isSolvedStep
                      ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                      : "animate-pulse border-slate-800 bg-[#fde68a] text-amber-900"
                  }`}
                >
                  {isSolvedStep ? currentQ.answer : "?"}
                </span>
              </div>
            </div>

            {/* Revealed Cake Value Badges on Correct */}
            {isSolvedStep && (
              <div className="animate-pop-in mt-3 flex flex-wrap items-center justify-center gap-2">
                {currentQ.cakeValues.map((cv) => (
                  <span
                    key={cv.cake.id}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-300 bg-emerald-50 px-3 py-1 text-sm font-black text-emerald-900 shadow-xs"
                  >
                    <span>{cv.cake.emoji}</span>
                    <span>=</span>
                    <span>{cv.value}</span>
                  </span>
                ))}
              </div>
            )}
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
