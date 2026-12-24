import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ExprItem {
  text: string;
  value: number;
}

interface SortOption {
  label: "a" | "b" | "c";
  expr: ExprItem;
}

interface SortQuestion {
  id: string;
  allExprs: ExprItem[]; // 3 expressions shown at top
  orderedSlots: ExprItem[]; // sorted ascending (<) or descending (>)
  operator: "<" | ">";
  missingIdx: 0 | 1 | 2;
  options: SortOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface SortLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface SortLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  exprs: ExprItem[];
  highlightIndices: number[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: SortLogicOption[];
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

function buildWorksheetQ1(): SortQuestion {
  const e1: ExprItem = { text: "6 + 2", value: 8 };
  const e2: ExprItem = { text: "7 + 2", value: 9 };
  const e3: ExprItem = { text: "4 + 9", value: 13 };
  return {
    id: "uh-34-1",
    allExprs: [e1, e3, e2],
    orderedSlots: [e1, e2, e3],
    operator: "<",
    missingIdx: 1,
    options: [
      { label: "a", expr: e2 },
      { label: "b", expr: e1 },
      { label: "c", expr: e3 },
    ],
    correctLabel: "a",
    pythonToast: "sorted([8, 13, 9]) == [8, 9, 13]",
  };
}

function generateSortQuestions(grade: GradeLevel): SortQuestion[] {
  const list: SortQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("8,9,13|<|1");
  }

  const seed = grade === "1-2" ? 11066 : grade === "3-4" ? 31066 : 51066;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeExpr = (): ExprItem | null => {
    if (grade === "1-2") {
      const a = randInt(1, 9);
      const b = randInt(1, 9);
      const val = a + b;
      if (val > 15) return null;
      return { text: `${a} + ${b}`, value: val };
    }
    if (grade === "3-4") {
      const useSub = rng() < 0.45;
      if (useSub) {
        const a = randInt(8, 25);
        const b = randInt(1, a - 1);
        return { text: `${a} - ${b}`, value: a - b };
      }
      const a = randInt(2, 14);
      const b = randInt(2, 12);
      const val = a + b;
      if (val > 25) return null;
      return { text: `${a} + ${b}`, value: val };
    }
    // Grade 5-6: +, -, × (1-50)
    const opRoll = rng();
    if (opRoll < 0.45) {
      const a = randInt(2, 9);
      const b = randInt(2, 6);
      const val = a * b;
      if (val < 1 || val > 50) return null;
      return { text: `${a} × ${b}`, value: val };
    }
    if (opRoll < 0.75) {
      const a = randInt(15, 50);
      const b = randInt(2, a - 1);
      return { text: `${a} - ${b}`, value: a - b };
    }
    const a = randInt(5, 28);
    const b = randInt(3, 22);
    const val = a + b;
    if (val > 50) return null;
    return { text: `${a} + ${b}`, value: val };
  };

  let guard = 0;
  while (list.length < 20 && guard < 6000) {
    guard += 1;

    const eA = makeExpr();
    const eB = makeExpr();
    const eC = makeExpr();
    if (!eA || !eB || !eC) continue;

    // Strictly 3 distinct positive integers
    if (
      eA.value === eB.value ||
      eB.value === eC.value ||
      eA.value === eC.value
    ) {
      continue;
    }

    const operator: "<" | ">" =
      grade === "5-6" && rng() < 0.45 ? ">" : "<";

    const sorted = [eA, eB, eC].sort((x, y) =>
      operator === "<" ? x.value - y.value : y.value - x.value,
    );

    const missingIdx: 0 | 1 | 2 =
      grade === "1-2"
        ? rng() < 0.6
          ? 1
          : rng() < 0.5
            ? 0
            : 2
        : (randInt(0, 2) as 0 | 1 | 2);

    const sig = `${sorted.map((s) => s.value).join(",")}|${operator}|${missingIdx}`;
    if (seen.has(sig)) continue;

    const allExprs = shuffleDeterministic([eA, eB, eC], guard + list.length);
    const targetExpr = sorted[missingIdx];
    const distractors = sorted.filter((_, idx) => idx !== missingIdx);

    const rawChoices = shuffleDeterministic(
      [
        { expr: targetExpr, isCorrect: true },
        { expr: distractors[0], isCorrect: false },
        { expr: distractors[1], isCorrect: false },
      ],
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: SortOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], expr: ch.expr };
    });

    const inputVals = allExprs.map((x) => x.value).join(", ");
    const sortedVals = sorted.map((x) => x.value).join(", ");
    const pythonToast =
      operator === "<"
        ? `sorted([${inputVals}]) == [${sortedVals}]`
        : `sorted([${inputVals}], reverse=True) == [${sortedVals}]`;

    seen.add(sig);
    list.push({
      id: `uh-${grade}-${list.length + 1}`,
      allExprs,
      orderedSlots: sorted,
      operator,
      missingIdx,
      options,
      correctLabel,
      pythonToast,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, SortQuestion[]> = {
  "1-2": generateSortQuestions("1-2"),
  "3-4": generateSortQuestions("3-4"),
  "5-6": generateSortQuestions("5-6"),
};

const TAHAP_2_SORT_LOGIC_QUESTIONS: SortLogicQuestion[] = [
  {
    id: "uh-logic-1",
    keyword: "DAN",
    exprs: [
      { text: "6 + 2", value: 8 },
      { text: "7 + 2", value: 9 },
      { text: "4 + 9", value: 13 },
    ],
    highlightIndices: [1, 2],
    questionParts: [
      { text: "Dapat Bintang Emas jika nilai tengah > 8 " },
      { text: "DAN", badge: "DAN" },
      { text: " nilai terbesar >= 13. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, nilai tengah tidak > 8" },
      { label: "c", text: "Tidak, nilai terbesar < 13" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek nilai tengah (9 > 8) dan nilai terbesar (13 >= 13) pada tiga kartu di atas!",
    pythonToast: "(9 > 8) and (13 >= 13)  # True!",
  },
  {
    id: "uh-logic-2",
    keyword: "DAN",
    exprs: [
      { text: "5 + 1", value: 6 },
      { text: "4 + 4", value: 8 },
      { text: "9 + 3", value: 12 },
    ],
    highlightIndices: [0, 2],
    questionParts: [
      { text: "Urutan mendapat tiket bonus jika terkecil == 6 " },
      { text: "DAN", badge: "DAN" },
      { text: " terbesar > 15. Apakah dapat tiket bonus?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat tiket bonus" },
      { label: "b", text: "Tidak, karena terbesarnya 12 (bukan > 15)" },
      { label: "c", text: "Tidak, karena terkecilnya bukan 6" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek nilai terbesarnya (12).",
    pythonToast: "(6 == 6) and (12 > 15)  # False!",
  },
  {
    id: "uh-logic-3",
    keyword: "ATAU",
    exprs: [
      { text: "3 + 4", value: 7 },
      { text: "5 + 5", value: 10 },
      { text: "6 + 6", value: 12 },
    ],
    highlightIndices: [1],
    questionParts: [
      { text: "Lampu hijau menyala jika ada hasil 10 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " ada hasil > 15. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena tidak ada > 15" },
      { label: "b", text: "Ya, menyala (karena ada hasil 10!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Lihat kotak tengah (5 + 5 = 10).",
    pythonToast: "(10 in hasil) or (max(hasil) > 15)  # True!",
  },
  {
    id: "uh-logic-4",
    keyword: "JANJI",
    exprs: [
      { text: "6 + 2", value: 8 },
      { text: "7 + 2", value: 9 },
      { text: "4 + 9", value: 13 },
    ],
    highlightIndices: [0, 1, 2],
    promiseText:
      "Jika seluruh hasil kurang dari 15, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengulang soal" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek hasil ketiga kotak (8, 9, 13): semuanya lebih kecil dari 15!",
    pythonToast: "if max([8, 9, 13]) < 15: beri_stiker()  # True!",
  },
  {
    id: "uh-logic-5",
    keyword: "JANJI",
    exprs: [
      { text: "6 + 2", value: 8 },
      { text: "7 + 2", value: 9 },
      { text: "4 + 9", value: 13 },
    ],
    highlightIndices: [2],
    promiseText:
      "Jika ada kotak yang hasilnya lebih dari 20, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Hasil ketiga kotak adalah 8, 9, 13, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena tidak ada hasil yang lebih dari 20",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika ada hasil > 20. Karena nilai terbesar hanya 13, janji tidak dilanggar!",
    pythonToast: "max([8, 9, 13]) > 20  # False, janji tetap aman!",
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

const SLOT_ANIMALS = [
  {
    emoji: "🦒",
    name: "Jerapah",
    boxClass: "border-amber-300 bg-amber-100/80 text-amber-950",
  },
  {
    emoji: "🐸",
    name: "Katak",
    boxClass: "border-emerald-300 bg-emerald-100/80 text-emerald-950",
  },
  {
    emoji: "🦊",
    name: "Rubah",
    boxClass: "border-orange-300 bg-orange-100/80 text-orange-950",
  },
];

interface UrutkanHasilMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const UrutkanHasilMission: React.FC<UrutkanHasilMissionProps> = ({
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
    return scores["urutkan-hasil"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_SORT_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_SORT_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const slotLabelFor = (idx: 0 | 1 | 2) => {
    if (!currentQ || currentQ.operator === "<") {
      return idx === 0 ? "Terkecil" : idx === 1 ? "Tengah" : "Terbesar";
    }
    return idx === 0 ? "Terbesar" : idx === 1 ? "Tengah" : "Terkecil";
  };

  const handleSelectOption = (opt: SortOption) => {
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
        "Hitung dulu hasil masing-masing kotak, lalu bandingkan angkanya!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: SortLogicOption) => {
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
      saveGameBestScore("urutkan-hasil", score);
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
              ? "border-emerald-400 bg-emerald-100 text-emerald-900 shadow-xs ring-2 ring-emerald-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Urutkan Hasil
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
      <div className="rounded-2xl border-2 border-emerald-100 bg-gradient-to-r from-amber-50 via-emerald-50/70 to-orange-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-emerald-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-500 to-orange-500 transition-all duration-500"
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
                key={`uh-dot-${qIdx + 1}`}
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
                        : "bg-emerald-600 text-white ring-2 ring-emerald-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-emerald-200/70"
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
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🐸
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Mengurutkan Hasil!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menguasai fungsi <code className="font-mono">sorted()</code>{" "}
            dengan{" "}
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
          {/* Tahap 2 Card: 3 Expression Cards + Values + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-emerald-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_SORT_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentLogicQ.exprs.map((expr, idx) => {
                const isGold =
                  isSolvedStep &&
                  currentLogicQ.highlightIndices.includes(idx);
                return (
                  <React.Fragment key={idx}>
                    <div
                      className={`flex min-w-[82px] flex-col items-center rounded-2xl border-2 px-3 py-2 text-center shadow-xs transition-all duration-300 ${
                        isGold
                          ? "animate-pop-in scale-105 border-amber-500 bg-amber-200/80 ring-4 ring-amber-300/70"
                          : "border-emerald-200 bg-white"
                      }`}
                    >
                      <span className="text-sm font-black text-slate-900 sm:text-base">
                        {expr.text}
                      </span>
                      <span className="mt-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                        = {expr.value}
                      </span>
                    </div>
                    {idx < currentLogicQ.exprs.length - 1 && (
                      <span className="text-lg font-black text-slate-500">
                        &lt;
                      </span>
                    )}
                  </React.Fragment>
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
          {/* Top 3 Expression Cards */}
          <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-900">
                Soal {stepIdx + 1} • Urutkan Hasil
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700">
                {currentQ.operator === "<"
                  ? "Urutan: Terkecil < Terbesar"
                  : "Urutan: Terbesar > Terkecil"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {currentQ.allExprs.map((expr, idx) => (
                <div
                  key={`${expr.text}-${idx}`}
                  className="flex flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs"
                >
                  <span className="text-base font-black text-slate-900 sm:text-lg">
                    {expr.text}
                  </span>
                  {isSolvedStep && (
                    <span className="animate-pop-in mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                      = {expr.value}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* 3 Colored Animal Comparison Boxes */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5">
              {([0, 1, 2] as const).map((slotIdx) => {
                const animal = SLOT_ANIMALS[slotIdx];
                const isMissing = slotIdx === currentQ.missingIdx;
                const slotExpr = currentQ.orderedSlots[slotIdx];

                return (
                  <React.Fragment key={slotIdx}>
                    <div
                      className={`flex min-w-[92px] flex-1 flex-col items-center gap-1 rounded-2xl border-2 px-2 py-2.5 text-center shadow-xs transition-all sm:min-w-[110px] ${
                        isMissing && isSolvedStep
                          ? "animate-pop-in border-emerald-500 bg-emerald-50 ring-2 ring-emerald-300"
                          : animal.boxClass
                      }`}
                    >
                      <span className="text-xl leading-none">
                        {animal.emoji}
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wide opacity-80">
                        {slotLabelFor(slotIdx)}
                      </span>
                      {isMissing && !isSolvedStep ? (
                        <span className="mt-0.5 inline-flex h-8 w-12 animate-pulse items-center justify-center rounded-xl border-2 border-slate-800 bg-[#fde68a] text-lg font-black text-amber-900">
                          ?
                        </span>
                      ) : (
                        <div className="mt-0.5 flex flex-col items-center">
                          <span className="text-base font-black text-slate-900 sm:text-lg">
                            {slotExpr.text}
                          </span>
                          {isSolvedStep && (
                            <span className="animate-pop-in text-xs font-black text-emerald-700">
                              ({slotExpr.value})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {slotIdx < 2 && (
                      <span className="text-xl font-black text-slate-700 sm:text-2xl">
                        {currentQ.operator}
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
                "border-slate-200 border-b-4 bg-white hover:border-emerald-300 hover:bg-emerald-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-emerald-400 border-b-4 bg-emerald-50";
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
                            : "bg-emerald-100 text-emerald-800 group-hover:bg-emerald-200"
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

                  <div className="text-xl font-black text-slate-900">
                    {opt.expr.text}
                  </div>
                  {isSolvedStep && (
                    <div className="animate-pop-in text-xs font-black text-emerald-700">
                      = {opt.expr.value}
                    </div>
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
