import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import {
  PARKING_BONUS_QUESTIONS,
  PARKING_HIDDEN_CARS,
  type CarColor,
  type ParkingBonusQuestion,
  type ParkingCarColor,
} from "@/data/logicData";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { MissionGardenCanvas3D } from "@/components/three/MissionGardenCanvas3D";
import { RoadCar3D } from "@/components/three/RoadCar3D";

interface ParkirMobilMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type MissionTab = "soal" | "fakta" | "bonus";

const QUESTIONS_PER_ROUND = 5;
const TOTAL_QUESTIONS = 50;
const BONUS_ROUNDS = 3;
const BONUS_PER_ROUND = 5;

const PARKING_CAR_STYLE: Record<
  ParkingCarColor,
  { body: string; roof: string; bg: string; border: string; name: string; roadColor: CarColor }
> = {
  orange: {
    body: "#F97316",
    roof: "#FDBA74",
    bg: "bg-orange-50 hover:bg-orange-100/80",
    border: "border-orange-300",
    name: "Mobil Oranye",
    roadColor: "orange",
  },
  "dark-green": {
    body: "#15803D",
    roof: "#4ADE80",
    bg: "bg-emerald-50 hover:bg-emerald-100/80",
    border: "border-emerald-400",
    name: "Mobil Hijau Tua",
    roadColor: "green",
  },
  red: {
    body: "#EF4444",
    roof: "#FCA5A5",
    bg: "bg-rose-50 hover:bg-rose-100/80",
    border: "border-rose-300",
    name: "Mobil Merah",
    roadColor: "red",
  },
  yellow: {
    body: "#EAB308",
    roof: "#FEF08A",
    bg: "bg-amber-50 hover:bg-amber-100/80",
    border: "border-amber-300",
    name: "Mobil Kuning",
    roadColor: "yellow",
  },
  "light-green": {
    body: "#4ADE80",
    roof: "#BBF7D0",
    bg: "bg-lime-50 hover:bg-lime-100/80",
    border: "border-lime-400",
    name: "Mobil Hijau Muda",
    roadColor: "green",
  },
  "light-blue": {
    body: "#38BDF8",
    roof: "#BAE6FD",
    bg: "bg-sky-50 hover:bg-sky-100/80",
    border: "border-sky-300",
    name: "Mobil Biru Muda",
    roadColor: "pink",
  },
};

const CAR_COLORS: ParkingCarColor[] = [
  "orange",
  "dark-green",
  "red",
  "yellow",
  "light-green",
  "light-blue",
];

interface ParkingStage1Question {
  id: string;
  qNum: number;
  targetNum: number;
  carColor: ParkingCarColor;
  carName: string;
  decoyCars: { num: number; color: ParkingCarColor }[];
  prompt: string;
  hintText: string;
  didYouKnow: string;
  options: number[];
}

interface BonusChallenge {
  id: string;
  roundIdx: number;
  carColor: ParkingCarColor;
  carName: string;
  targetNum: number;
  clueText: string;
  hintText: string;
  highlightHintNums: number[];
}

function makeSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build50ParkingQuestions(grade: GradeLevel): ParkingStage1Question[] {
  const seedBase = grade === "1-2" ? 101 : grade === "3-4" ? 307 : 509;
  const rng = makeSeededRng(seedBase);
  const sigSet = new Set<string>();
  const list: ParkingStage1Question[] = [];
  let guard = 0;

  while (list.length < TOTAL_QUESTIONS && guard < 8000) {
    guard++;
    const qNum = list.length + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    // Choose target number range based on grade & difficulty
    let minTarget = 1;
    let maxTarget = 20;
    if (grade === "1-2" && isEasy) {
      minTarget = 2;
      maxTarget = 10;
    } else if (grade === "1-2" && isMedium) {
      minTarget = 2;
      maxTarget = 19;
    } else {
      minTarget = 1;
      maxTarget = 20;
    }

    const targetNum =
      minTarget + Math.floor(rng() * (maxTarget - minTarget + 1));
    const color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)];
    const carName = PARKING_CAR_STYLE[color].name;

    // Decide question style (direct vs step-forward/backward)
    const modePool =
      grade === "1-2" && isEasy
        ? (["direct", "after"] as const)
        : grade === "1-2"
          ? (["direct", "after", "before"] as const)
          : (["direct", "after", "before", "jump2"] as const);

    const mode = modePool[Math.floor(rng() * modePool.length)];
    if (mode === "after" && targetNum <= 1) continue;
    if (mode === "before" && targetNum >= 20) continue;
    if (mode === "jump2" && targetNum <= 2) continue;

    // Pick decoy cars that never overlap target or immediate neighbors when easy
    const decoyCount =
      grade === "1-2" ? (isEasy ? 1 : isMedium ? 2 : 3) : isEasy ? 2 : 4;
    const decoyCars: { num: number; color: ParkingCarColor }[] = [];
    const usedNums = new Set<number>([targetNum]);
    if (isEasy) {
      if (targetNum - 1 >= 1) usedNums.add(targetNum - 1);
      if (targetNum + 1 <= 20) usedNums.add(targetNum + 1);
    }

    let decoyGuard = 0;
    while (decoyCars.length < decoyCount && decoyGuard < 60) {
      decoyGuard++;
      const dNum = 1 + Math.floor(rng() * 20);
      if (!usedNums.has(dNum)) {
        usedNums.add(dNum);
        const dColor =
          CAR_COLORS[(CAR_COLORS.indexOf(color) + decoyCars.length + 1) % CAR_COLORS.length];
        decoyCars.push({ num: dNum, color: dColor });
      }
    }

    const sig = `${grade}:${mode}:${targetNum}:${color}:${decoyCars.map((d) => d.num).join(",")}`;
    if (sigSet.has(sig)) continue;
    sigSet.add(sig);

    let prompt = "";
    let hintText = "";
    if (mode === "direct") {
      prompt =
        grade === "1-2"
          ? `${carName} menutup angka berapa?`
          : `Tebak nomor parkir di balik ${carName}!`;
      hintText =
        targetNum > 1 && targetNum < 20
          ? `Lihat angka di kiri (${targetNum - 1}) dan kanan (${targetNum + 1}). Angka di tengahnya berapa?`
          : targetNum === 1
            ? "Ini kotak pertama sebelum angka 2!"
            : "Ini kotak terakhir setelah angka 19!";
    } else if (mode === "after") {
      prompt =
        grade === "1-2"
          ? `${carName} parkir tepat setelah angka ${targetNum - 1}. Nomor berapa itu?`
          : `${carName} berada 1 langkah setelah nomor ${targetNum - 1}. Berapa nomornya?`;
      hintText = `Hitung maju 1 langkah dari angka ${targetNum - 1}!`;
    } else if (mode === "before") {
      prompt =
        grade === "1-2"
          ? `${carName} parkir tepat sebelum angka ${targetNum + 1}. Nomor berapa itu?`
          : `${carName} berada 1 langkah sebelum nomor ${targetNum + 1}. Berapa nomornya?`;
      hintText = `Hitung mundur 1 langkah dari angka ${targetNum + 1}!`;
    } else {
      prompt = `${carName} maju 2 kotak dari nomor ${targetNum - 2}. Nomor berapa sekarang?`;
      hintText = `Mulai dari ${targetNum - 2}, lalu lompat 2 angka: ${targetNum - 1}, ...`;
    }

    // Build 4 unique numeric options
    const optSet = new Set<number>([targetNum]);
    const offsets = isEasy ? [-2, -1, 1, 2, 3, -3] : [-1, 1, -2, 2, -3, 3];
    for (const off of offsets) {
      if (optSet.size >= 4) break;
      const cand = targetNum + off;
      if (cand >= 1 && cand <= 20) optSet.add(cand);
    }
    while (optSet.size < 4) {
      const cand = 1 + Math.floor(rng() * 20);
      optSet.add(cand);
    }
    const options = Array.from(optSet).sort((a, b) => a - b);

    const didYouKnow =
      grade === "1-2"
        ? `Angka ${targetNum} berada di barisan 1 sampai 20. Komputer bisa mengurutkan angka dengan sangat cepat!`
        : `Dalam Python, urutan parkir 1–20 dibuat dengan perulangan for i in range(1, 21) dan posisi ${targetNum} dicek dengan i == ${targetNum}.`;

    list.push({
      id: `pm-${grade}-${qNum}`,
      qNum,
      targetNum,
      carColor: color,
      carName,
      decoyCars,
      prompt,
      hintText,
      didYouKnow,
      options,
    });
  }

  return list;
}

function buildBonusChallenges(grade: GradeLevel): BonusChallenge[] {
  const seed = grade === "1-2" ? 701 : grade === "3-4" ? 809 : 907;
  const rng = makeSeededRng(seed);
  const challenges: BonusChallenge[] = [];
  const used = new Set<string>();

  for (let r = 0; r < BONUS_ROUNDS; r++) {
    for (let i = 0; i < BONUS_PER_ROUND; i++) {
      let guard = 0;
      while (guard < 200) {
        guard++;
        const targetNum = 2 + Math.floor(rng() * 18); // 2..19
        const color = CAR_COLORS[(r * 5 + i + guard) % CAR_COLORS.length];
        const carName = PARKING_CAR_STYLE[color].name;
        const type = (r + i) % 3;
        const sig = `${r}:${type}:${targetNum}`;
        if (used.has(sig)) continue;
        used.add(sig);

        let clueText = "";
        let hintText = "";
        let highlightHintNums: number[] = [];

        if (type === 0) {
          clueText = `Parkirkan ${carName} di nomor ${targetNum}!`;
          hintText = `Cari angka ${targetNum} di kotak parkir, lalu ketuk kotaknya.`;
          highlightHintNums = [targetNum];
        } else if (type === 1) {
          clueText = `Parkirkan ${carName} tepat SETELAH angka ${targetNum - 1}!`;
          hintText = `Cari kotak ${targetNum - 1}, lalu ketuk 1 kotak di kanannya!`;
          highlightHintNums = [targetNum - 1];
        } else {
          clueText = `Parkirkan ${carName} tepat SEBELUM angka ${targetNum + 1}!`;
          hintText = `Cari kotak ${targetNum + 1}, lalu ketuk 1 kotak di kirinya!`;
          highlightHintNums = [targetNum + 1];
        }

        challenges.push({
          id: `pm-bonus-${grade}-${r}-${i}`,
          roundIdx: r,
          carColor: color,
          carName,
          targetNum,
          clueText,
          hintText,
          highlightHintNums,
        });
        break;
      }
    }
  }
  return challenges;
}

const BONUS_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  "Aturan Genap": "bg-sky-100 text-sky-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
  "Urutan Angka": "bg-amber-100 text-amber-800",
  "Hitung Maju": "bg-violet-100 text-violet-800",
};

interface BasicParkingQuestion extends Omit<ParkingBonusQuestion, "logicBadge"> {
  logicBadge: "Cek Fakta" | "Urutan Angka" | "Hitung Maju";
  hintText: string;
  highlightNums: number[];
}

const BASIC_GRADE_BONUS_QUESTIONS: BasicParkingQuestion[] = [
  {
    id: "pb-basic-1",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Mobil Oranye parkir di nomor 3?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Betul! Di tempat parkir, Mobil Oranye berada di antara 2 dan 4, yaitu nomor 3!",
    hintText: "Coba lihat kotak nomor 3 di tabel parkir atas!",
    highlightNums: [3],
  },
  {
    id: "pb-basic-2",
    logicBadge: "Urutan Angka",
    prompt: "Mobil mana yang parkir di nomor paling KECIL?",
    options: [
      { id: "car-3", label: "Mobil Oranye (3)", carColor: "orange" },
      { id: "car-5", label: "Mobil Hijau Tua (5)", carColor: "dark-green" },
      { id: "car-7", label: "Mobil Merah (7)", carColor: "red" },
      { id: "car-13", label: "Mobil Kuning (13)", carColor: "yellow" },
    ],
    correctOptionId: "car-3",
    explanation: "Pintar! Dari angka 3, 5, 7, dan 13, angka yang paling kecil adalah 3 (Mobil Oranye).",
    hintText: "Angka paling kecil adalah angka yang paling awal saat kita berhitung: 1, 2, 3...",
    highlightNums: [3, 5, 7, 13],
  },
  {
    id: "pb-basic-3",
    logicBadge: "Hitung Maju",
    prompt: "Dari nomor 3, kalau mobil maju 2 kotak ke kanan, sampai di nomor berapa?",
    options: [
      { id: "num-4", label: "Nomor 4" },
      { id: "num-5", label: "Nomor 5 (Mobil Hijau Tua)", carColor: "dark-green" },
      { id: "num-7", label: "Nomor 7 (Mobil Merah)", carColor: "red" },
    ],
    correctOptionId: "num-5",
    explanation: "Hebat! Hitung maju 2 langkah dari 3: 4, lalu 5!",
    hintText: "Mulai dari angka 3 di baris pertama, lalu lompat 2 kotak: 4... 5!",
    highlightNums: [3, 4, 5],
  },
];

function ParkingCarSvg({
  color,
  className = "w-9 h-5 sm:w-11 sm:h-6",
}: {
  color: ParkingCarColor;
  className?: string;
}) {
  const palette = PARKING_CAR_STYLE[color];
  return (
    <svg viewBox="0 0 64 40" fill="none" className={className} aria-hidden="true">
      <path d="M16 18L22 7H42L48 18H16Z" fill={palette.roof} stroke="#1E293B" strokeWidth="2" />
      <path d="M23 10H31V17H19L23 10Z" fill="#E0F2FE" />
      <path d="M33 10H40L44 17H33V10Z" fill="#E0F2FE" />
      <rect
        x="6"
        y="17"
        width="52"
        height="14"
        rx="6"
        fill={palette.body}
        stroke="#1E293B"
        strokeWidth="2"
      />
      <circle cx="54" cy="23" r="2.5" fill="#FEF08A" />
      <circle cx="18" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="18" cy="32" r="2.3" fill="#CBD5E1" />
      <circle cx="46" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="46" cy="32" r="2.3" fill="#CBD5E1" />
    </svg>
  );
}

export function ParkirMobilMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: ParkirMobilMissionProps) {
  const isBasic = gradeLevel === "1-2";
  const [localMuted, setLocalMuted] = useState(soundMuted);
  const effectiveMuted = soundMuted || localMuted;

  const [activeTab, setActiveTab] = useState<MissionTab>("soal");

  // Stage 1: 50 Questions (10 rounds x 5)
  const questions50 = useMemo(() => build50ParkingQuestions(gradeLevel), [gradeLevel]);
  const [qIdx, setQIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:parkir-mobil:solved:${gradeLevel}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const countedIdsRef = useRef<Set<string>>(new Set(solvedIds));

  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [qStatus, setQStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [guessInput, setGuessInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [drivingOut, setDrivingOut] = useState(false);

  // Three.js triggers
  const [burstKey, setBurstKey] = useState(0);
  const [driveTrigger, setDriveTrigger] = useState(0);

  // Stage 2: Fact Check
  const activeBonusQuestions = useMemo(() => {
    if (isBasic) return BASIC_GRADE_BONUS_QUESTIONS;
    return PARKING_BONUS_QUESTIONS.map((bq, idx) =>
      gradeLevel === "5-6"
        ? { ...bq, options: shuffleDeterministic(bq.options, idx + 163) }
        : bq,
    );
  }, [gradeLevel, isBasic]);

  const [factIdx, setFactIdx] = useState(0);
  const [selectedFactId, setSelectedFactId] = useState<string | null>(null);
  const [factStatus, setFactStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showFactHint, setShowFactHint] = useState(false);
  const [allFactsDone, setAllFactsDone] = useState(false);

  // Stage 3: Game Bonus (3 rounds x 5 challenges)
  const bonusChallenges = useMemo(() => buildBonusChallenges(gradeLevel), [gradeLevel]);
  const [bonusRound, setBonusRound] = useState(0);
  const [bonusStepInRound, setBonusStepInRound] = useState(0);
  const [bonusScore, setBonusScore] = useState(0);
  const [bonusPickedNum, setBonusPickedNum] = useState<number | null>(null);
  const [bonusChallengeStatus, setBonusChallengeStatus] = useState<"idle" | "correct" | "wrong">(
    "idle",
  );
  const [showMiniHint, setShowMiniHint] = useState(false);
  const [bonusRoundDone, setBonusRoundDone] = useState(false);

  const currentQ = questions50[qIdx];
  const currentRound = Math.floor(qIdx / QUESTIONS_PER_ROUND) + 1;
  const isEndOfRound = (qIdx + 1) % QUESTIONS_PER_ROUND === 0;
  const solvedCount = solvedIds.length;
  const stage1Pct = Math.round((solvedCount / TOTAL_QUESTIONS) * 100);

  const currentFactQ = activeBonusQuestions[factIdx];
  const currentBonusChallenge =
    bonusChallenges[bonusRound * BONUS_PER_ROUND + bonusStepInRound];

  const decoyMap = useMemo(() => {
    const m = new Map<number, ParkingCarColor>();
    if (!currentQ) return m;
    for (const d of currentQ.decoyCars) m.set(d.num, d.color);
    return m;
  }, [currentQ]);

  const handleAnswerStage1 = (numVal: number) => {
    if (!currentQ || qStatus === "correct") return;
    setSelectedOpt(numVal);

    if (numVal === currentQ.targetNum) {
      playNodeClickSound(effectiveMuted);
      setQStatus("correct");
      setDrivingOut(true);
      setDriveTrigger((d) => d + 1);
      setBurstKey((b) => b + 1);

      if (!countedIdsRef.current.has(currentQ.id)) {
        countedIdsRef.current.add(currentQ.id);
        setStreak((s) => s + 1);
        const nextSolved = solvedIds.includes(currentQ.id)
          ? solvedIds
          : [...solvedIds, currentQ.id];
        setSolvedIds(nextSolved);
        try {
          window.localStorage.setItem(
            `nalarkode:parkir-mobil:solved:${gradeLevel}`,
            JSON.stringify(nextSolved),
          );
        } catch {
          // Ignore storage errors
        }
        if (nextSolved.length >= QUESTIONS_PER_ROUND && !allFactsDone) {
          onAllSolved();
        }
      }
      if (isEndOfRound) {
        playWinSound(effectiveMuted, false);
      }
    } else {
      playLockedSound(effectiveMuted);
      setQStatus("wrong");
      setStreak(0);
      setShakeKey((k) => k + 1);
      if (isBasic) setShowHint(true);
      onWrongAttempt();
    }
  };

  const goToQuestion = (nextIdx: number) => {
    const safeIdx = Math.max(0, Math.min(TOTAL_QUESTIONS - 1, nextIdx));
    setQIdx(safeIdx);
    setSelectedOpt(null);
    setQStatus("idle");
    setGuessInput("");
    setShowHint(false);
    setDrivingOut(false);
  };

  const handleSelectFact = (optId: string) => {
    if (factStatus === "correct" || allFactsDone || !currentFactQ) return;
    setSelectedFactId(optId);
    if (optId === currentFactQ.correctOptionId) {
      playNodeClickSound(effectiveMuted);
      setFactStatus("correct");
      setBurstKey((b) => b + 1);
      setDriveTrigger((d) => d + 1);
      if (factIdx === activeBonusQuestions.length - 1) {
        setAllFactsDone(true);
        playWinSound(effectiveMuted, false);
        try {
          window.localStorage.setItem(`nalarkode:parkir-mobil:stage2:${gradeLevel}`, "true");
        } catch {
          // Ignore
        }
        onAllSolved();
      }
    } else {
      playLockedSound(effectiveMuted);
      setFactStatus("wrong");
      if (isBasic) setShowFactHint(true);
      onWrongAttempt();
    }
  };

  const handleBonusGridTap = (num: number) => {
    if (!currentBonusChallenge || bonusChallengeStatus === "correct" || bonusRoundDone) return;
    setBonusPickedNum(num);
    if (num === currentBonusChallenge.targetNum) {
      playNodeClickSound(effectiveMuted);
      setBonusChallengeStatus("correct");
      setDriveTrigger((d) => d + 1);
      setBurstKey((b) => b + 1);
      const nextScore = bonusScore + 10;
      setBonusScore(nextScore);

      const isLastInRound = bonusStepInRound === BONUS_PER_ROUND - 1;
      if (isLastInRound) {
        playWinSound(effectiveMuted, false);
        setBonusRoundDone(true);
        try {
          window.localStorage.setItem(
            `nalarkode:parkir-mobil:bonus:${gradeLevel}`,
            JSON.stringify({
              score: nextScore,
              stars: Math.min(3, bonusRound + 1),
              completedRounds: bonusRound + 1,
            }),
          );
        } catch {
          // Ignore
        }
      }
    } else {
      playLockedSound(effectiveMuted);
      setBonusChallengeStatus("wrong");
      setShakeKey((k) => k + 1);
      if (isBasic) setShowMiniHint(true);
      onWrongAttempt();
    }
  };

  const showcaseColor: ParkingCarColor =
    activeTab === "soal" && currentQ
      ? currentQ.carColor
      : activeTab === "bonus" && currentBonusChallenge
        ? currentBonusChallenge.carColor
        : PARKING_HIDDEN_CARS[0].color;
  const showcaseName =
    activeTab === "soal" && currentQ
      ? currentQ.carName
      : activeTab === "bonus" && currentBonusChallenge
        ? currentBonusChallenge.carName
        : PARKING_HIDDEN_CARS[0].carName;

  const factHighlightNums =
    showFactHint && currentFactQ && "highlightNums" in currentFactQ
      ? (currentFactQ as BasicParkingQuestion).highlightNums
      : [];

  return (
    <div className="relative w-full min-w-0 space-y-3.5 overflow-x-hidden">
      {/* Three.js Lightweight Garden Sparkles */}
      <MissionGardenCanvas3D correctBurstKey={burstKey} />

      {/* Top Tabs & Mute/Streak Bar */}
      <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab("soal")}
            className={`min-h-[40px] cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition active:scale-95 sm:px-3 sm:text-xs ${
              activeTab === "soal"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            🚗 50 Soal
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("fakta")}
            className={`min-h-[40px] cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition active:scale-95 sm:px-3 sm:text-xs ${
              activeTab === "fakta"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            🧠 Cek Fakta
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bonus")}
            className={`min-h-[40px] cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition active:scale-95 sm:px-3 sm:text-xs ${
              activeTab === "bonus"
                ? "bg-amber-500 text-white shadow-sm"
                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
            }`}
          >
            🎮 Game Bonus
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {streak > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-extrabold text-orange-800 ring-1 ring-orange-200">
              <Flame className="size-3.5 text-orange-500" />
              Streak {streak}
            </span>
          ) : (
            <span className="text-[11px] font-bold text-slate-500 sm:hidden">
              Parkir Mobil 1–20
            </span>
          )}
          <button
            type="button"
            onClick={() => setLocalMuted((m) => !m)}
            aria-label={effectiveMuted ? "Nyalakan suara" : "Matikan suara"}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 active:scale-95"
          >
            {effectiveMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
        </div>
      </div>

      {/* Three.js Compact 3D Car Showcase */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-b from-sky-50 to-emerald-50/70 shadow-xs">
        <div className="h-18 w-full sm:h-28">
          <RoadCar3D
            carColor={PARKING_CAR_STYLE[showcaseColor].roadColor}
            carName={showcaseName}
            driveTrigger={driveTrigger}
          />
        </div>
      </div>

      {/* ==================== TAB 1: 50 SOAL (10 RONDE x 5) ==================== */}
      {activeTab === "soal" && currentQ && (
        <div className="relative z-10 space-y-3.5">
          {/* Round Selector Pills (R1-R10, all unlocked!) */}
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <span>
                Ronde {currentRound}/10 • Soal {qIdx + 1}/50
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 ring-1 ring-emerald-200">
                {solvedCount}/50 Selesai ({stage1Pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-500 ease-out"
                style={{ width: `${stage1Pct}%` }}
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pt-1 pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {Array.from({ length: 10 }, (_, r) => {
                const start = r * QUESTIONS_PER_ROUND;
                const roundQs = questions50.slice(start, start + QUESTIONS_PER_ROUND);
                const roundDone = roundQs.every((rq) => solvedIds.includes(rq.id));
                const isActiveRound = currentRound === r + 1;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => goToQuestion(start)}
                    className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
                      isActiveRound
                        ? "bg-indigo-600 text-white shadow-xs"
                        : roundDone
                          ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    R{r + 1} {roundDone ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5x4 Parking Grid (1-20) */}
          <div className="grid w-full min-w-0 grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-2 sm:gap-2.5 sm:p-3.5">
            {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
              const isTarget = num === currentQ.targetNum;
              const decoyColor = decoyMap.get(num);
              const isNeighborHint =
                showHint && (num === currentQ.targetNum - 1 || num === currentQ.targetNum + 1);

              if (isTarget) {
                if (qStatus === "correct") {
                  return (
                    <div
                      key={num}
                      className="animate-pop-in relative flex h-11 items-center justify-center overflow-hidden rounded-xl border-2 border-emerald-500 bg-emerald-50 font-mono text-sm font-extrabold text-emerald-800 shadow-sm sm:h-14 sm:text-lg"
                    >
                      <span className="animate-shine-sweep pointer-events-none absolute inset-y-0 w-10 bg-white/60" />
                      {num}
                    </div>
                  );
                }
                const style = PARKING_CAR_STYLE[currentQ.carColor];
                return (
                  <div
                    key={qStatus === "wrong" ? `target-${shakeKey}` : `target-${num}`}
                    className={`animate-target-pulse-glow relative flex h-11 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-indigo-500 ring-2 ring-indigo-300 sm:h-14 ${
                      style.bg
                    } ${qStatus === "wrong" ? "animate-gentle-shake" : ""}`}
                  >
                    <div
                      className={`transition-all duration-400 ${
                        drivingOut ? "translate-x-10 scale-90 opacity-0" : ""
                      }`}
                    >
                      <ParkingCarSvg color={currentQ.carColor} className="h-4 w-7 sm:h-6 sm:w-11" />
                    </div>
                    <span className="text-[9px] leading-none font-extrabold text-indigo-700">?</span>
                  </div>
                );
              }

              if (decoyColor) {
                const dStyle = PARKING_CAR_STYLE[decoyColor];
                return (
                  <div
                    key={num}
                    className={`flex h-11 flex-col items-center justify-center rounded-xl border ${dStyle.bg} ${dStyle.border} opacity-85 sm:h-14`}
                  >
                    <ParkingCarSvg color={decoyColor} className="h-4 w-7 sm:h-6 sm:w-10" />
                  </div>
                );
              }

              return (
                <div
                  key={num}
                  className={`flex h-11 items-center justify-center rounded-xl border font-mono text-xs font-extrabold transition-all duration-200 sm:h-14 sm:text-base ${
                    isNeighborHint
                      ? "scale-105 border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300 shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 shadow-xs"
                  }`}
                >
                  {num}
                </div>
              );
            })}
          </div>

          {/* Question & Answer Card */}
          <div className="animate-slide-fade-in space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ParkingCarSvg color={currentQ.carColor} className="h-6 w-10 shrink-0" />
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                  {currentQ.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
                  showHint
                    ? "bg-amber-400 text-amber-950"
                    : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                }`}
              >
                <Lightbulb className="size-3.5" />
                Petunjuk
              </button>
            </div>

            {showHint && (
              <p className="animate-slide-fade-in rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
                💡 {currentQ.hintText}
              </p>
            )}

            {/* 4 Quick Touch-Friendly Choices */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {currentQ.options.map((optNum) => {
                const isSelected = selectedOpt === optNum;
                const isCorrectOpt = optNum === currentQ.targetNum;
                let cls =
                  "border-indigo-200 bg-white text-indigo-800 hover:-translate-y-0.5 hover:border-indigo-500 hover:bg-indigo-50";
                if (qStatus === "correct" && isCorrectOpt) {
                  cls = "animate-pop-in border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-200";
                } else if (qStatus === "wrong" && isSelected) {
                  cls = "animate-gentle-shake border-amber-500 bg-amber-50 text-amber-800 ring-2 ring-amber-200";
                }
                return (
                  <button
                    key={optNum}
                    type="button"
                    disabled={qStatus === "correct"}
                    onClick={() => handleAnswerStage1(optNum)}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-2 font-mono text-lg font-extrabold shadow-xs transition-all duration-150 active:scale-95 disabled:cursor-default ${cls}`}
                  >
                    {optNum}
                  </button>
                );
              })}
            </div>

            {/* Optional Manual Input */}
            {qStatus !== "correct" && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && guessInput.trim() !== "") {
                      handleAnswerStage1(Number(guessInput));
                    }
                  }}
                  placeholder="Atau ketik angka 1–20"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-center font-mono text-base font-extrabold text-slate-900 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (guessInput.trim() !== "") handleAnswerStage1(Number(guessInput));
                  }}
                  className="h-11 shrink-0 cursor-pointer rounded-xl bg-indigo-600 px-5 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
                >
                  Cek
                </button>
              </div>
            )}

            {/* Feedback & "Tahukah Kamu?" */}
            {qStatus === "wrong" && (
              <div className="animate-slide-fade-in flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                <span>Hampir tepat! Coba lihat angka di kiri dan kanannya lagi ya.</span>
              </div>
            )}

            {qStatus === "correct" && (
              <div className="animate-slide-fade-in space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <div className="space-y-1 text-xs leading-relaxed sm:text-sm">
                    <p className="font-extrabold text-emerald-800">
                      Benar! Nomor parkirnya adalah {currentQ.targetNum}! 🎉
                    </p>
                    <p className="font-medium text-emerald-800/90">
                      <strong>Tahukah Kamu?</strong> {currentQ.didYouKnow}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {qIdx < TOTAL_QUESTIONS - 1 ? (
                    <button
                      type="button"
                      onClick={() => goToQuestion(qIdx + 1)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95"
                    >
                      {isEndOfRound ? `Lanjut Ronde ${currentRound + 1}` : "Soal Berikutnya"}
                      <ChevronRight className="size-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab("fakta")}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
                    >
                      Lanjut ke Cek Fakta
                      <ChevronRight className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("bonus")}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-600 active:scale-95"
                  >
                    <Gamepad2 className="size-4" />
                    Main Game Bonus
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CEK FAKTA ==================== */}
      {activeTab === "fakta" && currentFactQ && (
        <div className="animate-slide-fade-in relative z-10 space-y-3.5">
          {/* Reference 5x4 Grid */}
          <div className="grid w-full min-w-0 grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-2 sm:gap-2.5 sm:p-3.5">
            {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
              const car = PARKING_HIDDEN_CARS.find((c) => c.number === num);
              const isHighlighted = factHighlightNums.includes(num);
              const showCar = car && (isBasic ? [3, 5, 7, 13].includes(num) : true);
              return (
                <div
                  key={num}
                  className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border font-mono text-xs leading-none font-extrabold transition sm:h-13 sm:text-sm ${
                    isHighlighted
                      ? "scale-105 border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-300"
                      : showCar
                        ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {showCar && <ParkingCarSvg color={car.color} className="h-4 w-7" />}
                  <span>{num}</span>
                </div>
              );
            })}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-700">
                Cek Fakta {factIdx + 1} / {activeBonusQuestions.length}
              </span>
              <div className="flex items-center gap-2">
                {isBasic && (
                  <button
                    type="button"
                    onClick={() => setShowFactHint((h) => !h)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                      showFactHint
                        ? "bg-amber-400 text-amber-950"
                        : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                    }`}
                  >
                    <Lightbulb className="size-3.5" />
                    Petunjuk
                  </button>
                )}
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold ${
                    BONUS_BADGE_STYLE[currentFactQ.logicBadge] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {currentFactQ.logicBadge}
                </span>
              </div>
            </div>

            <p className="text-sm font-bold leading-snug text-slate-900 sm:text-base">
              {currentFactQ.prompt}
            </p>

            {showFactHint && "hintText" in currentFactQ && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
                💡 {(currentFactQ as BasicParkingQuestion).hintText}
              </p>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {currentFactQ.options.map((opt) => {
                const isSelected = selectedFactId === opt.id;
                const isCorrectOpt = opt.id === currentFactQ.correctOptionId;
                let btnClass =
                  "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-50/40";
                if (factStatus === "correct" && isCorrectOpt) {
                  btnClass = "animate-pop-in border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
                } else if (factStatus === "wrong" && isSelected) {
                  btnClass = "animate-gentle-shake border-amber-500 bg-amber-50 ring-2 ring-amber-200";
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={factStatus === "correct"}
                    onClick={() => handleSelectFact(opt.id)}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 p-3 text-center transition-all active:scale-95 disabled:cursor-default ${btnClass}`}
                  >
                    {opt.carColor && (
                      <ParkingCarSvg color={opt.carColor} className="h-5 w-9 shrink-0" />
                    )}
                    <span className="text-sm font-extrabold text-slate-900">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {factStatus !== "idle" && (
              <div
                className={`animate-slide-fade-in rounded-xl border p-3.5 ${
                  factStatus === "correct"
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {factStatus === "correct" ? (
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
                  )}
                  <div className="flex-1 space-y-2">
                    <p className="text-xs font-medium leading-relaxed text-slate-800 sm:text-sm">
                      {factStatus === "wrong" && isBasic
                        ? "Belum tepat, yuk cek tabel angka di atas lagi!"
                        : currentFactQ.explanation}
                    </p>
                    {factStatus === "wrong" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFactId(null);
                          setFactStatus("idle");
                        }}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
                      >
                        <RotateCcw className="size-3.5" />
                        Coba Lagi
                      </button>
                    )}
                    {factStatus === "correct" && factIdx + 1 < activeBonusQuestions.length && (
                      <button
                        type="button"
                        onClick={() => {
                          setFactIdx((i) => i + 1);
                          setSelectedFactId(null);
                          setFactStatus("idle");
                          setShowFactHint(false);
                        }}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Lanjut
                        <ChevronRight className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: GAME BONUS (3 RONDE x 5 TANTANGAN) ==================== */}
      {activeTab === "bonus" && currentBonusChallenge && (
        <div className="animate-slide-fade-in relative z-10 space-y-3.5">
          {/* Bonus Header & Round Selector */}
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Trophy className="size-4 shrink-0 text-amber-600" />
                <span className="text-xs font-extrabold text-amber-950">
                  Parkir Cepat! • R{bonusRound + 1}/3 ({bonusStepInRound + 1}/5)
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
                Skor: {bonusScore}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setBonusRound(r);
                    setBonusStepInRound(0);
                    setBonusPickedNum(null);
                    setBonusChallengeStatus("idle");
                    setShowMiniHint(false);
                    setBonusRoundDone(false);
                  }}
                  className={`min-h-[34px] flex-1 cursor-pointer rounded-lg px-2.5 text-[11px] font-extrabold transition sm:flex-none ${
                    bonusRound === r
                      ? "bg-amber-500 text-white shadow-xs"
                      : "bg-white text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  }`}
                >
                  Ronde {r + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Clue Card */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5">
            <div className="flex items-center gap-2.5">
              <ParkingCarSvg color={currentBonusChallenge.carColor} className="h-7 w-11 shrink-0" />
              <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                {currentBonusChallenge.clueText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMiniHint((h) => !h)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900 hover:bg-amber-200"
            >
              <Lightbulb className="size-3.5" />
              Petunjuk
            </button>
          </div>

          {showMiniHint && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
              💡 {currentBonusChallenge.hintText}
            </p>
          )}

          {/* Tap-to-Park 5x4 Grid */}
          <div className="grid w-full min-w-0 grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-2.5 sm:gap-2.5 sm:p-3.5">
            {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
              const isTarget = num === currentBonusChallenge.targetNum;
              const isPicked = num === bonusPickedNum;
              const isHintSpot =
                showMiniHint && currentBonusChallenge.highlightHintNums.includes(num);

              let cellCls =
                "border-slate-200 bg-white text-slate-800 hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-50";
              if (bonusChallengeStatus === "correct" && isTarget) {
                cellCls =
                  "animate-pop-in border-emerald-500 bg-emerald-100 text-emerald-900 ring-2 ring-emerald-300";
              } else if (bonusChallengeStatus === "wrong" && isPicked) {
                cellCls =
                  "animate-gentle-shake border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-200";
              } else if (isHintSpot) {
                cellCls = "border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300";
              }

              return (
                <button
                  key={isPicked && bonusChallengeStatus === "wrong" ? `${num}-${shakeKey}` : num}
                  type="button"
                  disabled={bonusChallengeStatus === "correct"}
                  onClick={() => handleBonusGridTap(num)}
                  className={`flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 font-mono text-sm font-extrabold shadow-xs transition-all active:scale-95 disabled:cursor-default sm:h-14 sm:text-base ${cellCls}`}
                >
                  {bonusChallengeStatus === "correct" && isTarget ? (
                    <ParkingCarSvg
                      color={currentBonusChallenge.carColor}
                      className="h-5 w-9"
                    />
                  ) : (
                    num
                  )}
                </button>
              );
            })}
          </div>

          {bonusChallengeStatus === "correct" && !bonusRoundDone && (
            <div className="animate-slide-fade-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <span className="text-xs font-extrabold text-emerald-800 sm:text-sm">
                Tepat sekali! +10 Poin! 🚗💨
              </span>
              <button
                type="button"
                onClick={() => {
                  setBonusStepInRound((s) => s + 1);
                  setBonusPickedNum(null);
                  setBonusChallengeStatus("idle");
                  setShowMiniHint(false);
                }}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
              >
                Tantangan Berikutnya
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}

          {bonusRoundDone && (
            <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
              <div className="flex items-center gap-2 font-extrabold text-emerald-800">
                <Sparkles className="size-5 text-emerald-600" />
                <span>Ronde {bonusRound + 1} Game Bonus Selesai! Total Skor: {bonusScore}</span>
              </div>
              {bonusRound < BONUS_ROUNDS - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setBonusRound((r) => r + 1);
                    setBonusStepInRound(0);
                    setBonusPickedNum(null);
                    setBonusChallengeStatus("idle");
                    setShowMiniHint(false);
                    setBonusRoundDone(false);
                  }}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-600"
                >
                  Main Ronde {bonusRound + 2}
                  <ChevronRight className="size-4" />
                </button>
              ) : (
                <p className="text-xs font-bold text-emerald-800">
                  Luar biasa! Kamu menuntaskan seluruh 3 ronde Game Bonus Parkir Cepat! 🏆
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
