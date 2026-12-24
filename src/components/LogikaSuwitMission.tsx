import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, HelpCircle, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type RpsMove = "Batu" | "Gunting" | "Kertas";
type RpsOutcome = "MENANG" | "KALAH" | "SERI";

interface RpsMeta {
  name: RpsMove;
  emoji: string;
  bgHex: string;
  ringClass: string;
}

const RPS_META: Record<RpsMove, RpsMeta> = {
  Batu: {
    name: "Batu",
    emoji: "✊",
    bgHex: "#f08ca2",
    ringClass: "ring-rose-200",
  },
  Kertas: {
    name: "Kertas",
    emoji: "✋",
    bgHex: "#c299db",
    ringClass: "ring-purple-200",
  },
  Gunting: {
    name: "Gunting",
    emoji: "✌️",
    bgHex: "#7eb1f7",
    ringClass: "ring-sky-200",
  },
};

const ALL_MOVES: RpsMove[] = ["Batu", "Kertas", "Gunting"];

function getMoveForOutcome(opponent: RpsMove, outcome: RpsOutcome): RpsMove {
  if (outcome === "SERI") return opponent;
  if (outcome === "MENANG") {
    if (opponent === "Batu") return "Kertas";
    if (opponent === "Gunting") return "Batu";
    return "Gunting";
  }
  // KALAH
  if (opponent === "Batu") return "Gunting";
  if (opponent === "Gunting") return "Kertas";
  return "Batu";
}

function getOutcome(player: RpsMove, opponent: RpsMove): RpsOutcome {
  if (player === opponent) return "SERI";
  if (
    (player === "Batu" && opponent === "Gunting") ||
    (player === "Gunting" && opponent === "Kertas") ||
    (player === "Kertas" && opponent === "Batu")
  ) {
    return "MENANG";
  }
  return "KALAH";
}

interface SuwitOption {
  label: "a" | "b" | "c";
  moves: RpsMove[];
  text?: string;
}

interface SuwitQuestion {
  id: string;
  mode: "single" | "double" | "not";
  opponents: RpsMove[];
  targetOutcomes: RpsOutcome[];
  outcomeBadge: string;
  badgeVariant: "win" | "lose" | "draw" | "logic";
  prompt: string;
  options: SuwitOption[];
  correctLabel: "a" | "b" | "c";
  correctMoves: RpsMove[];
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface SuwitLogicRound {
  label: string;
  player?: RpsMove;
  opponent?: RpsMove;
  outcome?: RpsOutcome;
  highlightGold?: boolean;
}

interface SuwitLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface SuwitLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  rounds: SuwitLogicRound[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: SuwitLogicOption[];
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

function outcomeBadgeClass(variant: SuwitQuestion["badgeVariant"]) {
  if (variant === "win") return "bg-emerald-500 text-white";
  if (variant === "lose") return "bg-rose-500 text-white";
  if (variant === "draw") return "bg-sky-500 text-white";
  return "bg-purple-600 text-white";
}

function buildWorksheetQ1(): SuwitQuestion {
  return {
    id: "sw-34-1",
    mode: "single",
    opponents: ["Batu"],
    targetOutcomes: ["KALAH"],
    outcomeBadge: "KALAH",
    badgeVariant: "lose",
    prompt: "Jika lawan memilih Batu, maka pilih ? untuk KALAH.",
    options: [
      { label: "a", moves: ["Batu"] },
      { label: "b", moves: ["Kertas"] },
      { label: "c", moves: ["Gunting"] },
    ],
    correctLabel: "c",
    correctMoves: ["Gunting"],
    pythonToast: 'if lawan == "Batu": pilih = "Gunting"  # KALAH',
  };
}

function generateSuwitQuestions(grade: GradeLevel): SuwitQuestion[] {
  const list: SuwitQuestion[] = [];
  const seed = grade === "1-2" ? 17055 : grade === "3-4" ? 37055 : 57055;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  if (grade === "3-4") {
    list.push(buildWorksheetQ1());
  }

  let guard = 0;
  while (list.length < 20 && guard < 3000) {
    guard += 1;
    const qNum = list.length + 1;

    if (grade === "1-2" || grade === "3-4") {
      const opp = ALL_MOVES[randInt(0, 2)];
      const outcomesPool: RpsOutcome[] =
        grade === "1-2"
          ? ["MENANG", "MENANG", "SERI", "SERI", "KALAH"]
          : ["MENANG", "KALAH", "SERI"];
      const targetOutcome = outcomesPool[randInt(0, outcomesPool.length - 1)];
      const correctMove = getMoveForOutcome(opp, targetOutcome);

      // Avoid repeating the exact same (opp, targetOutcome) twice in a row
      const prev = list[list.length - 1];
      if (
        prev &&
        prev.opponents[0] === opp &&
        prev.targetOutcomes[0] === targetOutcome
      ) {
        continue;
      }

      const orderedMoves =
        grade === "3-4" && qNum <= 3
          ? ALL_MOVES
          : shuffleDeterministic(ALL_MOVES, guard + qNum * 7);

      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: SuwitOption[] = orderedMoves.map((mv, idx) => {
        if (mv === correctMove) correctLabel = labels[idx];
        return { label: labels[idx], moves: [mv] };
      });

      list.push({
        id: `sw-${grade}-${qNum}`,
        mode: "single",
        opponents: [opp],
        targetOutcomes: [targetOutcome],
        outcomeBadge: targetOutcome,
        badgeVariant:
          targetOutcome === "MENANG"
            ? "win"
            : targetOutcome === "KALAH"
              ? "lose"
              : "draw",
        prompt: `Jika lawan memilih ${opp}, maka pilih ? untuk ${targetOutcome}.`,
        options,
        correctLabel,
        correctMoves: [correctMove],
        pythonToast: `if lawan == "${opp}": pilih = "${correctMove}"  # ${targetOutcome}`,
      });
    } else {
      // Grade 5-6: mix of NOT (negation), 2-round DAN, and double conditions
      const kind = qNum % 3;
      if (kind === 1) {
        // Negation: "TIDAK KALAH" -> pair of two non-losing moves, or "TIDAK KALAH DAN TIDAK SERI" -> exact win
        const opp = ALL_MOVES[randInt(0, 2)];
        const forbidden1: RpsOutcome = rng() < 0.5 ? "KALAH" : "MENANG";
        const forbidden2: RpsOutcome = "SERI";
        const targetOutcome: RpsOutcome =
          forbidden1 === "KALAH" ? "MENANG" : "KALAH";
        const correctMove = getMoveForOutcome(opp, targetOutcome);
        const orderedMoves = shuffleDeterministic(ALL_MOVES, guard + qNum * 11);
        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctLabel: "a" | "b" | "c" = "a";
        const options: SuwitOption[] = orderedMoves.map((mv, idx) => {
          if (mv === correctMove) correctLabel = labels[idx];
          return { label: labels[idx], moves: [mv] };
        });

        list.push({
          id: `sw-56-${qNum}`,
          mode: "not",
          opponents: [opp],
          targetOutcomes: [targetOutcome],
          outcomeBadge: `TIDAK ${forbidden1} & TIDAK ${forbidden2}`,
          badgeVariant: "logic",
          prompt: `Jika lawan memilih ${opp}, pilihan mana yang TIDAK ${forbidden1} DAN TIDAK ${forbidden2}?`,
          options,
          correctLabel,
          correctMoves: [correctMove],
          pythonToast: `if lawan == "${opp}" and not ${forbidden1.toLowerCase()}: pilih = "${correctMove}"`,
        });
      } else if (kind === 2) {
        // 2 rounds DAN
        const opp1 = ALL_MOVES[randInt(0, 2)];
        const opp2 = ALL_MOVES[randInt(0, 2)];
        const out1: RpsOutcome = rng() < 0.5 ? "MENANG" : "KALAH";
        const out2: RpsOutcome = rng() < 0.5 ? "SERI" : "MENANG";
        const c1 = getMoveForOutcome(opp1, out1);
        const c2 = getMoveForOutcome(opp2, out2);

        const dist1: [RpsMove, RpsMove] = [
          getMoveForOutcome(opp1, out1 === "MENANG" ? "KALAH" : "MENANG"),
          c2,
        ];
        const dist2: [RpsMove, RpsMove] = [
          c1,
          getMoveForOutcome(opp2, out2 === "SERI" ? "KALAH" : "SERI"),
        ];

        const raw = shuffleDeterministic(
          [
            { moves: [c1, c2] as RpsMove[], isCorrect: true },
            { moves: dist1 as RpsMove[], isCorrect: false },
            { moves: dist2 as RpsMove[], isCorrect: false },
          ],
          guard + qNum * 13,
        );
        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctLabel: "a" | "b" | "c" = "a";
        const options: SuwitOption[] = raw.map((item, idx) => {
          if (item.isCorrect) correctLabel = labels[idx];
          return { label: labels[idx], moves: item.moves };
        });

        list.push({
          id: `sw-56-${qNum}`,
          mode: "double",
          opponents: [opp1, opp2],
          targetOutcomes: [out1, out2],
          outcomeBadge: `${out1} & ${out2}`,
          badgeVariant: "logic",
          prompt: `Ronde 1 lawan ${opp1}, Ronde 2 lawan ${opp2}. Pilih yang membuatmu ${out1} di Ronde 1 DAN ${out2} di Ronde 2!`,
          options,
          correctLabel,
          correctMoves: [c1, c2],
          pythonToast: `("${c1}" == ${out1}) and ("${c2}" == ${out2})  # True!`,
        });
      } else {
        // Pair where BOTH do not lose ("TIDAK KALAH")
        const opp = ALL_MOVES[randInt(0, 2)];
        const winMv = getMoveForOutcome(opp, "MENANG");
        const drawMv = getMoveForOutcome(opp, "SERI");
        const loseMv = getMoveForOutcome(opp, "KALAH");

        const raw = shuffleDeterministic(
          [
            { moves: [winMv, drawMv] as RpsMove[], isCorrect: true },
            { moves: [winMv, loseMv] as RpsMove[], isCorrect: false },
            { moves: [loseMv, drawMv] as RpsMove[], isCorrect: false },
          ],
          guard + qNum * 17,
        );
        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctLabel: "a" | "b" | "c" = "a";
        const options: SuwitOption[] = raw.map((item, idx) => {
          if (item.isCorrect) correctLabel = labels[idx];
          return { label: labels[idx], moves: item.moves };
        });

        list.push({
          id: `sw-56-${qNum}`,
          mode: "not",
          opponents: [opp],
          targetOutcomes: ["MENANG"],
          outcomeBadge: "TIDAK KALAH",
          badgeVariant: "logic",
          prompt: `Jika lawan memilih ${opp}, pasangan mana yang KEDUANYA TIDAK KALAH?`,
          options,
          correctLabel,
          correctMoves: [winMv, drawMv],
          pythonToast: `not kalah("${winMv}") and not kalah("${drawMv}")  # True!`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, SuwitQuestion[]> = {
  "1-2": generateSuwitQuestions("1-2"),
  "3-4": generateSuwitQuestions("3-4"),
  "5-6": generateSuwitQuestions("5-6"),
};

const TAHAP_2_SUWIT_LOGIC_QUESTIONS: SuwitLogicQuestion[] = [
  {
    id: "sw-logic-1",
    keyword: "DAN",
    rounds: [
      {
        label: "Ronde 1",
        player: "Kertas",
        opponent: "Batu",
        outcome: "MENANG",
        highlightGold: true,
      },
      {
        label: "Ronde 2",
        player: "Gunting",
        opponent: "Kertas",
        outcome: "MENANG",
        highlightGold: true,
      },
    ],
    questionParts: [
      { text: "Dapat Bintang Emas jika kamu MENANG di Ronde 1 " },
      { text: "DAN", badge: "DAN" },
      { text: " MENANG di Ronde 2. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya MENANG!)" },
      { label: "b", text: "Tidak, kalah di Ronde 1" },
      { label: "c", text: "Tidak, kalah di Ronde 2" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek hasil Ronde 1 dan Ronde 2: Kertas mengalahkan Batu, Gunting mengalahkan Kertas!",
    pythonToast: '(ronde1 == "menang") and (ronde2 == "menang")  # True!',
  },
  {
    id: "sw-logic-2",
    keyword: "DAN",
    rounds: [
      {
        label: "Ronde 1",
        player: "Batu",
        opponent: "Gunting",
        outcome: "MENANG",
        highlightGold: true,
      },
      {
        label: "Ronde 2",
        player: "Batu",
        opponent: "Batu",
        outcome: "SERI",
        highlightGold: true,
      },
    ],
    questionParts: [
      { text: "Hadiah terbuka jika kamu MENANG di Ronde 1 " },
      { text: "DAN", badge: "DAN" },
      { text: " MENANG di Ronde 2. Apakah hadiah terbuka?" },
    ],
    options: [
      { label: "a", text: "Ya, hadiah terbuka" },
      { label: "b", text: "Tidak, karena Ronde 2 hasilnya SERI" },
      { label: "c", text: "Tidak, karena Ronde 1 kalah" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek hasil Ronde 2 (Batu vs Batu = SERI).",
    pythonToast: '(ronde1 == "menang") and (ronde2 == "menang")  # False!',
  },
  {
    id: "sw-logic-3",
    keyword: "ATAU",
    rounds: [
      {
        label: "Ronde 1",
        player: "Gunting",
        opponent: "Batu",
        outcome: "KALAH",
        highlightGold: false,
      },
      {
        label: "Ronde 2",
        player: "Kertas",
        opponent: "Batu",
        outcome: "MENANG",
        highlightGold: true,
      },
    ],
    questionParts: [
      { text: "Lampu hijau menyala jika kamu MENANG di Ronde 1 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " MENANG di Ronde 2. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena kalah di Ronde 1" },
      { label: "b", text: "Ya, menyala (karena MENANG di Ronde 2!)" },
      { label: "c", text: "Harus menang keduanya" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar!",
    pythonToast: '(ronde1 == "menang") or (ronde2 == "menang")  # True!',
  },
  {
    id: "sw-logic-4",
    keyword: "JANJI",
    rounds: [
      {
        label: "Lawan memilih",
        opponent: "Batu",
        highlightGold: true,
      },
    ],
    promiseText:
      "Jika lawan memilih Batu, maka saya akan memilih Kertas untuk menang.",
    questionParts: [
      { text: "Apa yang harus dipilih Robot agar menepati janjinya?" },
    ],
    options: [
      { label: "a", text: "Kertas ✋ (janji ditepati!)" },
      { label: "b", text: "Gunting ✌️" },
      { label: "c", text: "Batu ✊" },
    ],
    correctLabel: "a",
    wrongHint:
      "Baca Janji Robot: jika lawan memilih Batu, Robot harus memilih Kertas!",
    pythonToast: 'if lawan == "Batu": pilih = "Kertas"  # janji ditepati!',
  },
  {
    id: "sw-logic-5",
    keyword: "JANJI",
    rounds: [
      {
        label: "Pilihan kamu",
        player: "Batu",
        highlightGold: true,
      },
    ],
    promiseText:
      "Jika kamu memilih Gunting, maka kamu mendapat 1 Stiker Bonus.",
    factSuffix: "Kamu memilih Batu, dan kamu tidak mendapat Stiker Bonus.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena kamu memilih Batu, bukan Gunting",
      },
      { label: "c", text: "Harus dapat setengah stiker" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika kamu memilih Gunting. Karena kamu memilih Batu, janji tidak dilanggar!",
    pythonToast: 'kamu == "Gunting"  # False, janji tetap aman!',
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

const MoveCircle: React.FC<{
  move: RpsMove;
  size?: "sm" | "md" | "lg";
  animatePop?: boolean;
  highlightGold?: boolean;
}> = ({ move, size = "md", animatePop = false, highlightGold = false }) => {
  const meta = RPS_META[move];
  const dims =
    size === "sm"
      ? "h-10 w-10 text-xl"
      : size === "lg"
        ? "h-14 w-14 text-3xl sm:h-16 sm:w-16"
        : "h-12 w-12 text-2xl";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 shadow-sm transition-all duration-300 ${
        highlightGold
          ? "scale-110 border-amber-500 ring-4 ring-amber-300/80"
          : `border-slate-800/80 ring-2 ${meta.ringClass}`
      } ${dims} ${animatePop ? "animate-pop-in" : ""}`}
      style={{ backgroundColor: highlightGold ? "#fde68a" : meta.bgHex }}
      title={meta.name}
    >
      <span className="select-none">{meta.emoji}</span>
    </span>
  );
};

interface LogikaSuwitMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const LogikaSuwitMission: React.FC<LogikaSuwitMissionProps> = ({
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
    return scores["logika-suwit"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_SUWIT_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_SUWIT_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const handleSelectOption = (opt: SuwitOption) => {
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
        "Ingat! Batu mengalahkan Gunting, Gunting memotong Kertas, Kertas membungkus Batu.",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: SuwitLogicOption) => {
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
      saveGameBestScore("logika-suwit", score);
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

  // Verify getOutcome helper is used cleanly
  void getOutcome;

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
              ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Logika Suwit
        </span>
        <span className="text-slate-400">→</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            completedAll
              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
              : isStage2
                ? "border-amber-400 bg-amber-100 text-amber-900 shadow-xs ring-2 ring-amber-200"
                : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          {completedAll && <Check className="h-3.5 w-3.5" />}
          Tahap 2: Aturan DAN, ATAU &amp; Janji
        </span>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-purple-100 bg-gradient-to-r from-rose-50 via-purple-50/70 to-sky-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-purple-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-400 via-purple-500 to-sky-500 transition-all duration-500"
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
                key={`sw-dot-${qIdx + 1}`}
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
                        ? "bg-amber-500 text-white ring-2 ring-amber-300"
                        : "bg-purple-600 text-white ring-2 ring-purple-300"
                      : isLogicDot
                        ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-purple-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-purple-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-purple-200 bg-purple-100 text-3xl shadow-inner">
            ✌️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Master Logika Suwit!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menguasai logika <code className="font-mono">if / elif / else</code>{" "}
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
          {/* Tahap 2 Card: Rounds / Symbols + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-rose-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_SUWIT_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            {/* Rounds / Symbols Display */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {currentLogicQ.rounds.map((rnd, rIdx) => {
                const isGold = isSolvedStep && !!rnd.highlightGold;
                return (
                  <div
                    key={rIdx}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2.5 shadow-xs transition-all duration-300 ${
                      isGold
                        ? "border-amber-500 bg-amber-50 ring-4 ring-amber-300/70"
                        : "border-purple-200 bg-white"
                    }`}
                  >
                    <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">
                      {rnd.label}
                    </span>
                    <div className="flex items-center gap-2">
                      {rnd.player && (
                        <div className="flex flex-col items-center">
                          <MoveCircle
                            move={rnd.player}
                            size="md"
                            highlightGold={isGold}
                          />
                          <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                            Kamu
                          </span>
                        </div>
                      )}
                      {rnd.player && rnd.opponent && (
                        <span className="text-xs font-black text-slate-400">
                          vs
                        </span>
                      )}
                      {rnd.opponent && (
                        <div className="flex flex-col items-center">
                          <MoveCircle
                            move={rnd.opponent}
                            size="md"
                            highlightGold={isGold && !rnd.player}
                          />
                          <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                            Lawan
                          </span>
                        </div>
                      )}
                    </div>
                    {rnd.outcome && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                          rnd.outcome === "MENANG"
                            ? "bg-emerald-500 text-white"
                            : rnd.outcome === "KALAH"
                              ? "bg-rose-500 text-white"
                              : "bg-sky-500 text-white"
                        }`}
                      >
                        {rnd.outcome}
                      </span>
                    )}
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
          {/* Legend (auto-shown on 1-2, toggleable on 3-4 / 5-6) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-purple-200 bg-purple-50/70 px-3 py-2">
            {showHint ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <span className="rounded-full bg-[#f08ca2]/30 px-2 py-0.5">
                  ✊ Batu &gt; ✌️ Gunting
                </span>
                <span>•</span>
                <span className="rounded-full bg-[#7eb1f7]/30 px-2 py-0.5">
                  ✌️ Gunting &gt; ✋ Kertas
                </span>
                <span>•</span>
                <span className="rounded-full bg-[#c299db]/30 px-2 py-0.5">
                  ✋ Kertas &gt; ✊ Batu
                </span>
              </div>
            ) : (
              <span className="text-xs font-bold text-slate-500">
                Butuh pengingat aturan Batu–Gunting–Kertas?
              </span>
            )}
            {gradeLevel !== "1-2" && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-purple-300 bg-white px-2.5 py-1 text-xs font-black text-purple-800 shadow-xs hover:bg-purple-50"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {showHint ? "Tutup Petunjuk" : "Lihat Petunjuk"}
              </button>
            )}
          </div>

          {/* Visual Formula Card */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-white to-purple-50/50 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Soal {stepIdx + 1} • Logika Suwit
              </span>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-black shadow-xs ${outcomeBadgeClass(
                  currentQ.badgeVariant,
                )}`}
              >
                {currentQ.outcomeBadge}
              </span>
            </div>

            {/* JIKA [Lawan] MAKA [ ? ] UNTUK [OUTCOME] */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-purple-100 bg-white px-3 py-4 shadow-inner sm:gap-3">
              <span className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black text-white">
                JIKA
              </span>
              <div className="flex items-center gap-1.5">
                {currentQ.opponents.map((opp, idx) => (
                  <MoveCircle key={idx} move={opp} size="lg" />
                ))}
              </div>
              <span className="rounded-lg bg-amber-500 px-2 py-1 text-xs font-black text-white">
                MAKA
              </span>
              {isSolvedStep ? (
                <div className="flex items-center gap-1.5">
                  {currentQ.correctMoves.map((mv, idx) => (
                    <MoveCircle key={idx} move={mv} size="lg" animatePop />
                  ))}
                </div>
              ) : (
                <span className="flex h-14 w-14 animate-pulse items-center justify-center rounded-full border-2 border-slate-800 bg-[#fde68a] text-2xl font-black text-amber-900 shadow-xs sm:h-16 sm:w-16">
                  ?
                </span>
              )}
              <span className="text-xs font-black text-slate-500">UNTUK</span>
              <span
                className={`rounded-xl px-3 py-1.5 text-xs font-black shadow-xs sm:text-sm ${outcomeBadgeClass(
                  currentQ.badgeVariant,
                )}`}
              >
                {currentQ.outcomeBadge}
              </span>
            </div>

            <p className="mt-3 text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
              {currentQ.prompt}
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

          {/* 3 Squishy 3D Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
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
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[76px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex items-center justify-center gap-2">
                    {opt.moves.map((mv, i) => (
                      <MoveCircle key={i} move={mv} size="md" />
                    ))}
                  </div>
                  <div className="text-xs font-extrabold text-slate-800">
                    {opt.moves.join(" & ")}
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
