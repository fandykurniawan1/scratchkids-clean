import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import {
  DEFAULT_ROAD_TRACKS,
  ROAD_LOGIC_QUESTIONS,
  type CarColor,
  type NumberRoadTrack,
} from "@/data/logicData";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { RoadCar3D } from "@/components/three/RoadCar3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

interface JalanAngkaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;

const CAR_CONFIGS: { color: CarColor; carName: string }[] = [
  { color: "green", carName: "Mobil Hijau" },
  { color: "orange", carName: "Mobil Oranye" },
  { color: "pink", carName: "Mobil Pink" },
  { color: "yellow", carName: "Mobil Kuning" },
  { color: "red", carName: "Mobil Merah" },
];

const CAR_FILL: Record<
  CarColor,
  { body: string; roof: string; badge: string; cardBg: string; softBorder: string; ring: string }
> = {
  green: {
    body: "#22C55E",
    roof: "#86EFAC",
    badge: "bg-emerald-100 text-emerald-800",
    cardBg: "bg-gradient-to-r from-emerald-50/90 to-green-50/70",
    softBorder: "border-emerald-200",
    ring: "ring-2 ring-emerald-400 shadow-md",
  },
  orange: {
    body: "#F97316",
    roof: "#FDBA74",
    badge: "bg-orange-100 text-orange-800",
    cardBg: "bg-gradient-to-r from-orange-50/90 to-amber-50/70",
    softBorder: "border-orange-200",
    ring: "ring-2 ring-orange-400 shadow-md",
  },
  pink: {
    body: "#EC4899",
    roof: "#F9A8D4",
    badge: "bg-pink-100 text-pink-800",
    cardBg: "bg-gradient-to-r from-pink-50/90 to-rose-50/70",
    softBorder: "border-pink-200",
    ring: "ring-2 ring-pink-400 shadow-md",
  },
  yellow: {
    body: "#EAB308",
    roof: "#FDE047",
    badge: "bg-amber-100 text-amber-800",
    cardBg: "bg-gradient-to-r from-amber-50/90 to-yellow-50/70",
    softBorder: "border-amber-200",
    ring: "ring-2 ring-amber-400 shadow-md",
  },
  red: {
    body: "#EF4444",
    roof: "#FCA5A5",
    badge: "bg-rose-100 text-rose-800",
    cardBg: "bg-gradient-to-r from-rose-50/90 to-red-50/70",
    softBorder: "border-rose-200",
    ring: "ring-2 ring-rose-400 shadow-md",
  },
};

const LOGIC_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  "Negasi • BUKAN": "bg-rose-100 text-rose-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
  "Aturan ATAU": "bg-sky-100 text-sky-800",
  "Aturan Janji • JIKA → MAKA": "bg-purple-100 text-purple-800",
  "Tebak Misteri": "bg-amber-100 text-amber-800",
};

function MiniCarSvg({ color, className = "w-11 h-7" }: { color: CarColor; className?: string }) {
  const palette = CAR_FILL[color];
  return (
    <svg viewBox="0 0 64 40" fill="none" className={`${className} max-w-full h-auto`} aria-hidden="true">
      <path d="M16 18L22 7H42L48 18H16Z" fill={palette.roof} stroke="#1E293B" strokeWidth="2" />
      <path d="M23 10H31V17H19L23 10Z" fill="#E0F2FE" />
      <path d="M33 10H40L44 17H33V10Z" fill="#E0F2FE" />
      <rect x="6" y="17" width="52" height="14" rx="6" fill={palette.body} stroke="#1E293B" strokeWidth="2" />
      <circle cx="54" cy="23" r="2.5" fill="#FEF08A" />
      <circle cx="18" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="18" cy="32" r="2.3" fill="#CBD5E1" />
      <circle cx="46" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="46" cy="32" r="2.3" fill="#CBD5E1" />
    </svg>
  );
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function seededInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function build50RoadTracks(grade: GradeLevel): NumberRoadTrack[] {
  const baseSeed = grade === "1-2" ? 20101 : grade === "3-4" ? 20301 : 20501;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const tracks: NumberRoadTrack[] = [];

  const pushUnique = (t: NumberRoadTrack): boolean => {
    const sig = `${t.values.join(",")}|${t.missingIndex}`;
    if (seen.has(sig)) return false;
    seen.add(sig);
    tracks.push(t);
    return true;
  };

  // Preserve the 5 default tracks in Round 1 for 3-4/5-6 and first 3 for 1-2
  const initialDefaults =
    grade === "1-2" ? DEFAULT_ROAD_TRACKS.slice(0, 3) : DEFAULT_ROAD_TRACKS;
  for (const dt of initialDefaults) {
    pushUnique(dt);
  }

  let guard = 0;
  while (tracks.length < 50 && guard < 4000) {
    guard++;
    const idx = tracks.length;
    const qNum = idx + 1;
    const isEasy = qNum <= 15;
    const isMedium = qNum > 15 && qNum <= 35;

    let delta = 1;
    let start = 2;
    let missingIndex: 0 | 1 | 2 = 1;

    if (grade === "1-2") {
      if (isEasy) {
        delta = 1;
        start = seededInt(rng, 1, 9);
        missingIndex = seededInt(rng, 1, 2) as 1 | 2;
      } else if (isMedium) {
        delta = guard % 2 === 0 ? 1 : 2;
        start = seededInt(rng, 1, 14);
        missingIndex = seededInt(rng, 0, 2) as 0 | 1 | 2;
      } else {
        delta = guard % 3 === 0 ? -1 : 2;
        start = delta < 0 ? seededInt(rng, 5, 18) : seededInt(rng, 2, 18);
        missingIndex = seededInt(rng, 0, 1) as 0 | 1;
      }
    } else if (grade === "3-4") {
      if (isEasy) {
        delta = guard % 2 === 0 ? 1 : 2;
        start = seededInt(rng, 1, 18);
        missingIndex = seededInt(rng, 0, 2) as 0 | 1 | 2;
      } else if (isMedium) {
        const deltas = [2, 3, -2];
        delta = deltas[guard % deltas.length];
        start = delta < 0 ? seededInt(rng, 8, 30) : seededInt(rng, 2, 28);
        missingIndex = seededInt(rng, 0, 2) as 0 | 1 | 2;
      } else {
        const deltas = [3, 4, -2, -3];
        delta = deltas[guard % deltas.length];
        start = delta < 0 ? seededInt(rng, 10, 45) : seededInt(rng, 3, 40);
        missingIndex = seededInt(rng, 0, 1) as 0 | 1;
      }
    } else {
      if (isEasy) {
        const deltas = [2, 3, -2];
        delta = deltas[guard % deltas.length];
        start = delta < 0 ? seededInt(rng, 10, 35) : seededInt(rng, 5, 35);
        missingIndex = seededInt(rng, 0, 2) as 0 | 1 | 2;
      } else if (isMedium) {
        const deltas = [4, 5, -3, -4];
        delta = deltas[guard % deltas.length];
        start = delta < 0 ? seededInt(rng, 15, 65) : seededInt(rng, 5, 60);
        missingIndex = seededInt(rng, 0, 2) as 0 | 1 | 2;
      } else {
        const deltas = [5, 6, 7, -4, -5];
        delta = deltas[guard % deltas.length];
        start = delta < 0 ? seededInt(rng, 20, 85) : seededInt(rng, 10, 75);
        missingIndex = seededInt(rng, 0, 1) as 0 | 1;
      }
    }

    const v0 = start;
    const v1 = start + delta;
    const v2 = start + delta * 2;
    if (v0 < 0 || v1 < 0 || v2 < 0) continue;

    const cfg = CAR_CONFIGS[idx % CAR_CONFIGS.length];
    pushUnique({
      id: `ja-${grade}-${qNum}`,
      carName: cfg.carName,
      color: cfg.color,
      values: [v0, v1, v2],
      missingIndex,
      stepDelta: delta,
    });
  }

  return tracks;
}

function generateRandomTracks(): NumberRoadTrack[] {
  return CAR_CONFIGS.map((cfg, idx) => {
    const delta = idx % 2 === 0 ? 2 : -1;
    const start = delta === 2 ? 2 + idx * 2 : 9 - idx;
    const v0 = start;
    const v1 = start + delta;
    const v2 = start + delta * 2;
    const missingIndex = (idx % 2 === 0 ? 1 : 0) as 0 | 1;
    return {
      id: `rand-${idx}`,
      carName: cfg.carName,
      color: cfg.color,
      values: [v0, v1, v2],
      missingIndex,
      stepDelta: delta,
    };
  });
}

/* ==========================================================================
 * MINI-GAME BONUS: Balapan Jalan Angka! 🚗 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface RoadBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  track?: NumberRoadTrack;
  showAllTracks?: boolean;
  hintText?: string;
  options: Array<{
    id: string;
    label: string;
    carColor?: CarColor;
    isCorrect: boolean;
  }>;
}

function buildRoadBonusChallenges(): RoadBonusChallenge[] {
  const challenges: RoadBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat — ketuk angka yang hilang pada jalur mobil
  for (let i = 0; i < 5; i++) {
    const cfg = CAR_CONFIGS[i];
    const start = i + 2;
    const delta = i % 2 === 0 ? 1 : 2;
    const values: [number, number, number] = [start, start + delta, start + delta * 2];
    const missingIdx = (i % 2 === 0 ? 2 : 1) as 1 | 2;
    const ans = values[missingIdx];
    const opts = shuffleDeterministic(
      [
        { id: `r1-${i}-0`, label: `${ans}`, isCorrect: true },
        { id: `r1-${i}-1`, label: `${ans + 1}`, isCorrect: false },
        { id: `r1-${i}-2`, label: `${Math.max(1, ans - 2)}`, isCorrect: false },
      ],
      14100 + i * 19,
    );
    challenges.push({
      id: `jab-1-${i + 1}`,
      round: 1,
      prompt: `Ketuk angka yang hilang di jalan ${cfg.carName}!`,
      track: {
        id: `b-r1-${i}`,
        carName: cfg.carName,
        color: cfg.color,
        values,
        missingIndex: missingIdx,
        stepDelta: delta,
      },
      options: opts,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat — BENAR atau SALAH
  for (let i = 0; i < 5; i++) {
    const t = DEFAULT_ROAD_TRACKS[i % DEFAULT_ROAD_TRACKS.length];
    const isFactTrue = i % 2 === 0;
    const claimedDelta = isFactTrue ? t.stepDelta : t.stepDelta + 2;
    challenges.push({
      id: `jab-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Angka pada ${t.carName} bertambah +${claimedDelta} setiap langkah?`,
      track: t,
      options: [
        { id: "true", label: "BENAR", isCorrect: isFactTrue },
        { id: "false", label: "SALAH", isCorrect: !isFactTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur — 1 dari 4 kartu mobil + Petunjuk 💡
  const round3Specs: Array<{
    prompt: string;
    winnerColor: CarColor;
    hint: string;
  }> = [
    {
      prompt: "Pilih mobil yang jalurnya dimulai dari angka paling kecil (2)!",
      winnerColor: "green",
      hint: "Lihat angka pertama setiap mobil di Peta 5 Jalur, cari yang dimulai dari 2!",
    },
    {
      prompt: "Pilih mobil yang angka terakhirnya paling besar (10)!",
      winnerColor: "red",
      hint: "Lihat angka ke-3 paling kanan di setiap jalur mobil!",
    },
    {
      prompt: "Pilih mobil yang memiliki angka 4, 5, dan 6!",
      winnerColor: "pink",
      hint: "Cari jalur yang urutannya tepat 4 → 5 → 6!",
    },
    {
      prompt: "Pilih mobil yang memiliki angka 3, 4, dan 5!",
      winnerColor: "orange",
      hint: "Cari jalur yang dimulai dari angka 3!",
    },
    {
      prompt: "Pilih mobil yang memiliki angka 6, 7, dan 8!",
      winnerColor: "yellow",
      hint: "Cari jalur yang dimulai dari angka 6!",
    },
  ];
  for (let i = 0; i < 5; i++) {
    const spec = round3Specs[i];
    const others = shuffleDeterministic(
      CAR_CONFIGS.filter((c) => c.color !== spec.winnerColor),
      14300 + i * 23,
    );
    const winnerCfg = CAR_CONFIGS.find((c) => c.color === spec.winnerColor)!;
    const opts = shuffleDeterministic(
      [
        { id: `r3-${i}-0`, label: winnerCfg.carName, carColor: winnerCfg.color, isCorrect: true },
        { id: `r3-${i}-1`, label: others[0].carName, carColor: others[0].color, isCorrect: false },
        { id: `r3-${i}-2`, label: others[1].carName, carColor: others[1].color, isCorrect: false },
        { id: `r3-${i}-3`, label: others[2].carName, carColor: others[2].color, isCorrect: false },
      ],
      14350 + i * 29,
    );
    challenges.push({
      id: `jab-3-${i + 1}`,
      round: 3,
      prompt: spec.prompt,
      showAllTracks: true,
      hintText: spec.hint,
      options: opts,
    });
  }

  return challenges;
}

const CONFETTI_PIECES = [
  { left: "10%", color: "#f59e0b", delay: "0s" },
  { left: "24%", color: "#10b981", delay: "0.15s" },
  { left: "40%", color: "#3b82f6", delay: "0.08s" },
  { left: "58%", color: "#ec4899", delay: "0.22s" },
  { left: "74%", color: "#8b5cf6", delay: "0.12s" },
  { left: "88%", color: "#f97316", delay: "0.25s" },
];

function JalanAngkaBonusGame({
  soundMuted,
  onBurst,
  onCelebrate,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onCelebrate: () => void;
  onBackToMission: () => void;
}) {
  const { prefersReducedMotion } = useAnimation3D();
  const challenges = useMemo(() => buildRoadBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const ch = challenges[step];
  if (!ch) return null;

  const roundLabel =
    ch.round === 1
      ? "Ronde 1 • Cocok Cepat"
      : ch.round === 2
        ? "Ronde 2 • Detektif Cepat"
        : "Ronde 3 • Tantangan Campur";

  const handleTapOption = (opt: { id: string; isCorrect: boolean }) => {
    if (solved) return;
    if (opt.isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setSolved(true);
      setPickedId(opt.id);
      playStreakChimeSound(soundMuted, nextStreak);
      onBurst();
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongId(opt.id);
      window.setTimeout(() => setWrongId((prev) => (prev === opt.id ? null : prev)), 320);
    }
  };

  const handleNext = () => {
    setShowHint(false);
    if (step + 1 >= challenges.length) {
      const finalScore = Math.max(score, 600);
      saveGameBestScore("jalan-angka", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedId(null);
      setWrongId(null);
      setSolved(false);
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`jab-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
          <Trophy className="size-9" />
        </div>
        <h3 className="text-lg font-black text-slate-900">
          Hebat! Game Bonus Jalan Angka Selesai! 🎮
        </h3>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          Semua 3 ronde (15 tantangan cepat) berhasil kamu selesaikan!
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-black text-amber-900">
          <Sparkles className="size-4 text-amber-500" />
          Skor Game Bonus: {Math.max(score, 600)}
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => {
              setStep(0);
              setScore(0);
              setStreak(0);
              setPickedId(null);
              setWrongId(null);
              setSolved(false);
              setFinished(false);
              setShowHint(false);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-indigo-700 bg-indigo-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-105"
          >
            <RotateCcw className="size-4" />
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onBackToMission}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-105"
          >
            Kembali ke Misi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-100 px-3 py-1 font-black text-indigo-900">
          {roundLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
              streak > 1
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <Flame className="size-3.5" />
            {streak}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
            <Sparkles className="mr-1 inline size-3.5" />
            {score}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
            {step + 1} / {challenges.length}
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
        <div
          style={{ width: `${Math.round(((step + (solved ? 1 : 0)) / challenges.length) * 100)}%` }}
          className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-500 transition-all duration-500 ease-out"
        />
      </div>

      <div className="space-y-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-white to-amber-50/40 p-3.5 text-center shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-600">
            Amati jalur angka mobil di bawah
          </span>
          {ch.hintText && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                showHint
                  ? "border-amber-400 bg-amber-100 text-amber-900"
                  : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
              }`}
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
            </button>
          )}
        </div>

        {showHint && ch.hintText && (
          <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
            <Lightbulb className="size-4 shrink-0 text-amber-600" />
            <span>{ch.hintText}</span>
          </div>
        )}

        {ch.track && (
          <div className="mx-auto max-w-xs rounded-2xl border border-indigo-200 bg-white p-3 shadow-xs">
            <div className="mb-2 flex items-center justify-center gap-2">
              <MiniCarSvg color={ch.track.color} className="h-6 w-10" />
              <span className="text-xs font-extrabold text-slate-800">{ch.track.carName}</span>
            </div>
            <div className="flex items-center justify-center gap-3">
              {ch.track.values.map((v, vIdx) => {
                const isMissing = ch.round === 1 && vIdx === ch.track!.missingIndex && !solved;
                return (
                  <span
                    key={`jab-v-${vIdx}`}
                    className={`flex size-11 items-center justify-center rounded-full border-2 font-mono text-base font-black ${
                      isMissing
                        ? "border-amber-500 bg-amber-50 text-amber-700"
                        : "border-sky-300 bg-sky-50 text-slate-900"
                    }`}
                  >
                    {isMissing ? "?" : v}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {ch.showAllTracks && (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-5">
            {DEFAULT_ROAD_TRACKS.map((t) => {
              const palette = CAR_FILL[t.color];
              return (
                <div
                  key={`jab-ref-${t.id}`}
                  className={`flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 sm:flex-col ${palette.cardBg} ${palette.softBorder}`}
                >
                  <div className="flex items-center gap-1">
                    <MiniCarSvg color={t.color} className="h-4 w-7" />
                    <span className="text-[10px] font-extrabold text-slate-800">{t.carName}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {t.values.map((val, vi) => (
                      <span
                        key={vi}
                        className="inline-flex size-5 items-center justify-center rounded-full bg-white font-mono text-[10px] font-extrabold text-indigo-700"
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-sm font-extrabold text-slate-900 sm:text-base">{ch.prompt}</p>
      </div>

      <div
        className={`grid w-full min-w-0 gap-2.5 ${
          ch.options.length === 2
            ? "grid-cols-2"
            : ch.options.length === 4
              ? "grid-cols-2 sm:grid-cols-4"
              : "grid-cols-1 sm:grid-cols-3"
        }`}
      >
        {ch.options.map((opt) => {
          const isPicked = solved && pickedId === opt.id;
          const isWrong = wrongId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={solved}
              onClick={() => handleTapOption(opt)}
              className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-[5px] p-3 text-sm font-extrabold transition-all duration-200 ${
                isPicked
                  ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                  : isWrong
                    ? "border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                    : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-indigo-400 active:scale-95"
              } ${isWrong && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
            >
              {isPicked && !prefersReducedMotion && (
                <span
                  aria-hidden="true"
                  className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                />
              )}
              {opt.carColor && <MiniCarSvg color={opt.carColor} className="h-7 w-11" />}
              <span className="text-base font-black sm:text-lg">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {solved && (
        <div className="animate-slide-fade-in rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center text-xs font-extrabold text-emerald-900 sm:text-sm">
          Hebat! Jawabanmu tepat sekali!
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {solved ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
          >
            {step + 1 >= challenges.length ? "Lihat Hasil Game Bonus 🎉" : "Tantangan Berikutnya ➡️"}
          </button>
        ) : (
          <p className="text-center text-xs font-semibold text-slate-500">
            Ketuk kartu jawaban yang benar di atas ya!
          </p>
        )}
      </div>
    </div>
  );
}

export function JalanAngkaMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: JalanAngkaMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const [stage, setStage] = useState<"roads" | "logic" | "bonus">("roads");
  const [isRandomMode, setIsRandomMode] = useState(false);
  const [tracks, setTracks] = useState<NumberRoadTrack[]>(() => build50RoadTracks(gradeLevel));
  const [currentRound, setCurrentRound] = useState(1);
  const [activeTrackIdx, setActiveTrackIdx] = useState(0);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:jalan-angka:solved:${gradeLevel}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [roadHint, setRoadHint] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [numericInput, setNumericInput] = useState("");
  const [driveTrigger, setDriveTrigger] = useState(0);

  // Stage 2: 6 Logic Questions
  const [logicIdx, setLogicIdx] = useState(0);
  const [selectedLogicId, setSelectedLogicId] = useState<string | null>(null);
  const [logicStatus, setLogicStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [logicShaking, setLogicShaking] = useState<string | null>(null);
  const [logicFinished, setLogicFinished] = useState(false);
  const [showMapPanel, setShowMapPanel] = useState(() => gradeLevel !== "5-6");
  const [logicDriveTrigger, setLogicDriveTrigger] = useState(0);
  const [stage2CarColor, setStage2CarColor] = useState<CarColor>("green");

  // Streak, score, Three.js bursts
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const countedCorrectRef = useRef<Set<string>>(new Set());
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["jalan-angka"] ?? 0);

  useEffect(() => {
    if (!isRandomMode) {
      try {
        window.localStorage.setItem(
          `nalarkode:jalan-angka:solved:${gradeLevel}`,
          JSON.stringify(solvedS1Ids),
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [gradeLevel, solvedS1Ids, isRandomMode]);

  const totalRounds = Math.ceil(tracks.length / QUESTIONS_PER_ROUND);
  const roundStartIdx = (currentRound - 1) * QUESTIONS_PER_ROUND;
  const roundTracks = tracks.slice(roundStartIdx, roundStartIdx + QUESTIONS_PER_ROUND);
  const activeTrack = roundTracks[activeTrackIdx] ?? roundTracks[0] ?? tracks[0];
  const allRoundTracksSolved = roundTracks.every((t) => solvedS1Ids.includes(t.id));

  const coinChoices = useMemo(() => {
    if (!activeTrack) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const expected = activeTrack.values[activeTrack.missingIndex];
    if (!isRandomMode && expected >= 1 && expected <= 10) {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    }
    const set = new Set<number>([expected]);
    roundTracks.forEach((t) => set.add(t.values[t.missingIndex]));
    for (let offset = 1; set.size < 10 && offset <= 15; offset++) {
      if (expected - offset >= 0) set.add(expected - offset);
      if (set.size < 10) set.add(expected + offset);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [isRandomMode, activeTrack, roundTracks]);

  const registerCorrect = (itemId: string, isFinalCelebration: boolean) => {
    if (!countedCorrectRef.current.has(itemId)) {
      countedCorrectRef.current.add(itemId);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const nextScore = score + 100 * Math.min(5, nextStreak);
      setScore(nextScore);
      playStreakChimeSound(soundMuted, nextStreak);
      const saved = saveGameBestScore("jalan-angka", nextScore);
      setBestScore(saved.bestScore);
    } else {
      playStreakChimeSound(soundMuted, Math.max(1, streak));
    }

    if (isFinalCelebration) {
      setCelebrateKey((k) => k + 1);
      playWinSound(soundMuted, false);
    } else {
      setBurstKey((k) => k + 1);
    }
  };

  const submitTrackAnswer = (num: number) => {
    if (!activeTrack || solvedS1Ids.includes(activeTrack.id)) return;
    const expected = activeTrack.values[activeTrack.missingIndex];

    if (num === expected) {
      setRoadHint(null);
      setShowHint(false);
      setNumericInput("");
      setDriveTrigger((d) => d + 1);
      const nextSolved = solvedS1Ids.includes(activeTrack.id)
        ? solvedS1Ids
        : [...solvedS1Ids, activeTrack.id];
      setSolvedS1Ids(nextSolved);
      registerCorrect(`track-${activeTrack.id}`, false);

      const nextInRound = roundTracks.findIndex((t) => !nextSolved.includes(t.id));
      if (nextInRound !== -1) {
        window.setTimeout(() => {
          setActiveTrackIdx(nextInRound);
        }, 650);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      onWrongAttempt();
      setWrongShakeKey((k) => k + 1);
      setRoadHint("Hampir benar! Coba cek lagi pelan-pelan ya.");
    }
  };

  const handleStartRandomMode = () => {
    playNodeClickSound(soundMuted);
    setIsRandomMode(true);
    setTracks(generateRandomTracks());
    setCurrentRound(1);
    setActiveTrackIdx(0);
    setSolvedS1Ids([]);
    setRoadHint(null);
    setShowHint(false);
    setNumericInput("");
    setStage("roads");
  };

  const currentLogicQ = ROAD_LOGIC_QUESTIONS[logicIdx];
  const logicProgressPct = Math.round(
    ((logicIdx + (logicStatus === "correct" ? 1 : 0)) / ROAD_LOGIC_QUESTIONS.length) * 100,
  );
  const stage2CarNameMap: Record<CarColor, string> = {
    green: "Mobil Hijau",
    orange: "Mobil Oranye",
    pink: "Mobil Pink",
    yellow: "Mobil Kuning",
    red: "Mobil Merah",
  };

  const handleSelectLogicOption = (optId: string, optColor?: CarColor) => {
    if (logicStatus === "correct" || logicFinished || !currentLogicQ) return;
    setSelectedLogicId(optId);
    if (optColor) setStage2CarColor(optColor);

    if (optId === currentLogicQ.correctOptionId) {
      setLogicStatus("correct");
      setLogicDriveTrigger((d) => d + 1);
      const isFinalQ = logicIdx === ROAD_LOGIC_QUESTIONS.length - 1;
      registerCorrect(`logic-${currentLogicQ.id}`, isFinalQ);
      if (isFinalQ) {
        setLogicFinished(true);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setLogicStatus("wrong");
      setStreak(0);
      setLogicShaking(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setLogicShaking((prev) => (prev === optId ? null : prev));
      }, 320);
    }
  };

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-0.5 sm:p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 w-full min-w-0 overflow-x-hidden space-y-3 sm:space-y-4">
        {/* Stage & Bonus Game Stepper (all unlocked) */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setStage("roads");
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              stage === "roads"
                ? "border-amber-400 bg-amber-100 text-amber-900 ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage !== "roads" && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Jalur Mobil
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setStage("logic");
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              stage === "logic"
                ? "border-purple-400 bg-purple-100 text-purple-900 ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: 6 Soal Logika
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setStage("bonus");
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              stage === "bonus"
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 ring-2 ring-indigo-200"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            🎮 Game Bonus
          </button>
        </div>

        {stage === "bonus" ? (
          <JalanAngkaBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onCelebrate={() => setCelebrateKey((k) => k + 1)}
            onBackToMission={() => {
              setStage("roads");
              setBestScore(loadGameBestScores()["jalan-angka"] ?? 0);
            }}
          />
        ) : stage === "logic" && currentLogicQ ? (
          <div className="space-y-4">
            <RoadCar3D
              carColor={stage2CarColor}
              carName={stage2CarNameMap[stage2CarColor]}
              driveTrigger={logicDriveTrigger}
            />

            {/* Top Reference Panel: PETA 5 JALUR MOBIL */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                  PETA 5 JALUR MOBIL
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                      showHint
                        ? "border-amber-400 bg-amber-100 text-amber-900"
                        : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                    }`}
                  >
                    <Lightbulb className="size-3.5 text-amber-500" />
                    {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMapPanel((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 shadow-xs ring-1 ring-indigo-200 transition hover:bg-indigo-50"
                  >
                    {showMapPanel ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    {showMapPanel ? "Sembunyikan Peta ▴" : "Lihat Peta ▾"}
                  </button>
                </div>
              </div>

              {showHint && (
                <div className="animate-slide-fade-in mb-2 flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
                </div>
              )}

              {showMapPanel && (
                <div className="grid max-h-[120px] grid-cols-1 gap-1.5 overflow-y-auto sm:max-h-none sm:grid-cols-5 sm:gap-2">
                  {DEFAULT_ROAD_TRACKS.map((t) => {
                    const palette = CAR_FILL[t.color];
                    const hideMissingOnQ1 =
                      logicIdx === 0 && logicStatus !== "correct" && t.color === "green";
                    const isHighlighted =
                      (logicIdx === 0 && t.color === "green") ||
                      (logicIdx === 1 &&
                        (t.color === "orange" || t.color === "pink" || t.color === "yellow")) ||
                      showHint;

                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition sm:flex-col sm:text-center ${
                          palette.cardBg
                        } ${palette.softBorder} ${isHighlighted ? palette.ring : "shadow-xs"}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <MiniCarSvg color={t.color} className="h-5 w-8 shrink-0" />
                          <span className="text-[11px] font-extrabold text-slate-800">
                            {t.carName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {t.values.map((val, vIdx) => {
                            const isMasked = hideMissingOnQ1 && vIdx === t.missingIndex;
                            return (
                              <span
                                key={`${t.id}-ref-${vIdx}`}
                                className={`inline-flex size-6 items-center justify-center rounded-full font-mono text-[11px] font-extrabold shadow-xs ${
                                  isMasked
                                    ? "animate-pulse bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                                    : "bg-white text-indigo-700 ring-1 ring-slate-200"
                                }`}
                              >
                                {isMasked ? "?" : val}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
                <span>
                  Tahap 2 • Soal Logika {logicIdx + 1} / {ROAD_LOGIC_QUESTIONS.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                      streak > 1
                        ? "bg-orange-50 text-orange-700 ring-orange-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                    }`}
                  >
                    <Flame className="size-3.5" />
                    {streak}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                      LOGIC_BADGE_STYLE[currentLogicQ.logicBadge] ?? "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {currentLogicQ.logicBadge}
                  </span>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${logicProgressPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500 ease-out"
                />
              </div>
            </div>

            <div
              key={currentLogicQ.id}
              className="animate-slide-fade-in rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
            >
              <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
                {currentLogicQ.prompt}
              </p>

              <div className="mt-4 grid w-full min-w-0 gap-3 sm:grid-cols-2">
                {currentLogicQ.options.map((opt) => {
                  const isSelected = selectedLogicId === opt.id;
                  const isCorrectOpt = opt.id === currentLogicQ.correctOptionId;
                  const isTrueFalse = logicIdx === 0;
                  const isShaking = logicShaking === opt.id;

                  let btnClass = "";
                  if (isTrueFalse) {
                    const isTrueBtn = opt.id === "true";
                    btnClass = isTrueBtn
                      ? "border-b-4 border-emerald-700 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-md"
                      : "border-b-4 border-rose-700 bg-gradient-to-b from-rose-400 to-rose-500 text-white shadow-md";
                    if (logicStatus === "correct" && isCorrectOpt) {
                      btnClass += " animate-pop-in ring-4 ring-emerald-200";
                    } else if (logicStatus === "wrong" && isSelected) {
                      btnClass += " ring-4 ring-amber-300";
                    }
                  } else {
                    const carPalette = opt.carColor ? CAR_FILL[opt.carColor] : null;
                    btnClass = `border-2 border-b-4 ${
                      carPalette
                        ? `${carPalette.cardBg} ${carPalette.softBorder} border-b-slate-300`
                        : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50"
                    } text-slate-900 shadow-md`;

                    if (logicStatus === "correct" && isCorrectOpt) {
                      btnClass =
                        "animate-pop-in border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-950 ring-4 ring-emerald-200 shadow-md";
                    } else if (logicStatus === "wrong" && isSelected) {
                      btnClass =
                        "border-2 border-rose-400 border-b-4 border-b-rose-600 bg-rose-50 text-rose-950 ring-4 ring-rose-200 shadow-md";
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={logicStatus === "correct"}
                      onClick={() => handleSelectLogicOption(opt.id, opt.carColor)}
                      className={`relative flex min-h-[88px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-2xl p-4 text-center transition-all duration-200 hover:-translate-y-1 active:scale-95 disabled:cursor-default disabled:hover:translate-y-0 ${btnClass} ${
                        isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""
                      }`}
                    >
                      {logicStatus === "correct" && isCorrectOpt && !prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                        />
                      )}
                      {isTrueFalse ? (
                        opt.id === "true" ? (
                          <Check className="size-5 stroke-[3]" />
                        ) : (
                          <X className="size-5 stroke-[3]" />
                        )
                      ) : (
                        opt.carColor && (
                          <MiniCarSvg color={opt.carColor} className="h-7 w-11 shrink-0" />
                        )
                      )}
                      <span className="text-base font-extrabold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {logicStatus !== "idle" && !logicFinished && (
              <div
                className={`animate-slide-fade-in rounded-2xl border p-4 ${
                  logicStatus === "correct"
                    ? "border-emerald-200 bg-emerald-50/85"
                    : "border-rose-200 bg-rose-50/85"
                }`}
              >
                <div className="flex items-start gap-3">
                  {logicStatus === "correct" ? (
                    <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 size-6 shrink-0 text-rose-600" />
                  )}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <h3
                        className={`text-sm font-extrabold sm:text-base ${
                          logicStatus === "correct" ? "text-emerald-900" : "text-rose-900"
                        }`}
                      >
                        {logicStatus === "correct"
                          ? "Hebat! Kamu berhasil menyelesaikan misi penutup Level 1!"
                          : "Hampir benar! Coba cek lagi pelan-pelan ya."}
                      </h3>
                      {(!isBasic || logicStatus === "correct") && (
                        <p
                          className={`mt-1 text-sm leading-relaxed ${
                            logicStatus === "correct" ? "text-emerald-900/90" : "text-rose-900/90"
                          }`}
                        >
                          {currentLogicQ.explanation}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {logicStatus === "wrong" && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLogicId(null);
                            setLogicStatus("idle");
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-600"
                        >
                          <RotateCcw className="size-3.5" />
                          Coba Jawab Lagi
                        </button>
                      )}

                      {logicStatus === "correct" && logicIdx + 1 < ROAD_LOGIC_QUESTIONS.length && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowHint(false);
                            setLogicIdx((i) => i + 1);
                            setSelectedLogicId(null);
                            setLogicStatus("idle");
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                        >
                          Soal Berikutnya
                          <ChevronRight className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {logicFinished && (
              <div className="animate-pop-in space-y-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-center">
                <p className="text-sm font-black text-emerald-900 sm:text-base">
                  Hebat! Kamu berhasil menyelesaikan misi penutup Level 1!
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setStage("bonus");
                    }}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    <Gamepad2 className="size-4" />
                    Main Game Bonus 🎮
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const bonus = gradeLevel === "5-6" ? 150 : 0;
                      const finalScore = Math.max(score, 500) + bonus;
                      const saved = saveGameBestScore("jalan-angka", finalScore);
                      setBestScore(saved.bestScore);
                      try {
                        window.localStorage.setItem(
                          `nalarkode:jalan-angka:stage2:${gradeLevel}`,
                          JSON.stringify({ done: true, score: finalScore }),
                        );
                      } catch {
                        // Ignore storage errors
                      }
                      onAllSolved();
                    }}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    Lanjut ➡️
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5 sm:space-y-4">
            {/* Round & Progress Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <div className="flex flex-wrap items-center gap-1.5">
                {!isRandomMode ? (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
                    Ronde {currentRound}/{totalRounds} • Soal {roundStartIdx + 1}–
                    {Math.min(roundStartIdx + QUESTIONS_PER_ROUND, tracks.length)}
                  </span>
                ) : (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
                    Mode Tantangan Acak (+2 / −1)
                  </span>
                )}
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800 ring-1 ring-emerald-200">
                  {solvedS1Ids.length} / {tracks.length} Jalur
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                    streak > 1
                      ? "bg-orange-50 text-orange-700 ring-orange-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  <Flame className="size-3.5" />
                  {streak}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
                  <Trophy className="size-3.5 text-amber-500" />
                  Best {Math.max(bestScore, score)}
                </span>
              </div>
            </div>

            {/* 10-Round Quick Jump Strip */}
            {!isRandomMode && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {Array.from({ length: totalRounds }, (_, rIdx) => {
                  const roundNum = rIdx + 1;
                  const isActiveRound = roundNum === currentRound;
                  const rTracks = tracks.slice(
                    rIdx * QUESTIONS_PER_ROUND,
                    (rIdx + 1) * QUESTIONS_PER_ROUND,
                  );
                  const roundDone =
                    rTracks.length > 0 && rTracks.every((rt) => solvedS1Ids.includes(rt.id));
                  return (
                    <button
                      key={`round-pill-${roundNum}`}
                      type="button"
                      onClick={() => {
                        setCurrentRound(roundNum);
                        setActiveTrackIdx(0);
                        setRoadHint(null);
                        setShowHint(false);
                      }}
                      className={`min-h-[28px] cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        isActiveRound
                          ? "border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                          : roundDone
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      R{roundNum}
                    </button>
                  );
                })}
              </div>
            )}

            <RoadCar3D
              carColor={activeTrack.color}
              carName={activeTrack.carName}
              driveTrigger={driveTrigger}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-700">
                {isBasic
                  ? `Angka berapa yang hilang di jalan ${activeTrack.carName}?`
                  : `Lengkapi angka yang hilang pada jalur ${activeTrack.carName}:`}
              </span>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition sm:text-xs ${
                  showHint
                    ? "border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                    : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                }`}
              >
                <Lightbulb className="size-3.5 text-amber-500" />
                {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
              </button>
            </div>

            {showHint && (
              <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                <Lightbulb className="size-4 shrink-0 text-amber-600" />
                <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
              </div>
            )}

            {/* Asphalt Road Track Cards for Current Round */}
            <div className="space-y-3">
              {roundTracks.map((track, idx) => {
                const isSolved = solvedS1Ids.includes(track.id);
                const isActive = idx === activeTrackIdx && !isSolved;
                const palette = CAR_FILL[track.color];

                return (
                  <div
                    key={track.id}
                    onClick={() => {
                      if (!isSolved) {
                        setActiveTrackIdx(idx);
                        setRoadHint(null);
                      }
                    }}
                    className={`relative rounded-2xl border-2 p-3 transition-all sm:p-4 ${
                      isSolved
                        ? "border-emerald-300 bg-gradient-to-r from-emerald-50/80 to-teal-50/60"
                        : isActive
                          ? `${palette.cardBg} border-indigo-500 shadow-lg ring-4 ring-indigo-200/80`
                          : `${palette.cardBg} cursor-pointer border-slate-200/90 opacity-90 hover:border-indigo-300 hover:opacity-100`
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${palette.badge}`}
                      >
                        {track.carName}
                      </span>
                      {isSolved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="size-3.5" />
                          Melaju!
                        </span>
                      ) : isActive ? (
                        <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-xs">
                          Sedang Dipilih
                        </span>
                      ) : null}
                    </div>

                    <div className="relative mx-auto flex max-w-md items-center justify-between pt-5 pb-2">
                      <div
                        aria-hidden="true"
                        className="absolute right-6 left-6 top-[56%] h-7 -translate-y-1/2 rounded-full bg-slate-700 shadow-inner"
                      >
                        <div className="mx-3 mt-3 border-t-2 border-dashed border-white/80" />
                      </div>

                      <div
                        className={`pointer-events-none absolute top-[56%] z-20 -translate-x-1/2 -translate-y-[105%] transition-all duration-1000 ease-in-out ${
                          isSolved ? "left-[84%] sm:left-[86%]" : "left-1/2"
                        }`}
                      >
                        <MiniCarSvg color={track.color} className="h-7 w-11 drop-shadow-md" />
                      </div>

                      {track.values.map((val, stopIdx) => {
                        const isMissing = stopIdx === track.missingIndex;
                        const showValue = !isMissing || isSolved;

                        return (
                          <div
                            key={`${track.id}-stop-${stopIdx}`}
                            className={`relative z-10 flex size-12 items-center justify-center rounded-full border-2 border-b-4 font-mono text-lg font-extrabold shadow-md transition sm:size-13 ${
                              isMissing && isSolved
                                ? "animate-pop-in scale-110 border-emerald-600 border-b-emerald-800 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white"
                                : isMissing && isActive
                                  ? `${
                                      wrongShakeKey > 0 && !prefersReducedMotion
                                        ? "animate-gentle-shake"
                                        : !prefersReducedMotion
                                          ? "animate-target-pulse-glow"
                                          : ""
                                    } border-indigo-400 border-b-indigo-600 bg-gradient-to-b from-white to-indigo-100 text-indigo-700 ring-2 ring-indigo-300`
                                  : isMissing
                                    ? "border-slate-300 border-b-slate-400 bg-gradient-to-b from-white to-slate-100 text-slate-400"
                                    : showHint && isActive
                                      ? "border-amber-400 border-b-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-200"
                                      : "border-sky-300 border-b-sky-500 bg-gradient-to-b from-white to-sky-50 text-slate-900"
                            }`}
                          >
                            {showValue ? val : "?"}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {roadHint && (
              <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-900 sm:text-sm">
                <HelpCircle className="size-4 shrink-0 text-rose-600" />
                <span>{roadHint}</span>
              </div>
            )}

            {!allRoundTracksSolved && (
              <div className="space-y-3 rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-sm sm:p-4">
                <p className="text-center text-xs font-extrabold text-indigo-700 sm:text-sm">
                  Pilih angka untuk {activeTrack.carName}:
                </p>

                <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                  {coinChoices.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => submitTrackAnswer(num)}
                      className="flex h-11 cursor-pointer items-center justify-center rounded-xl border-b-[3px] border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 font-mono text-base font-extrabold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:translate-y-0.5 active:scale-95"
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={numericInput}
                    onChange={(e) =>
                      setNumericInput(e.target.value.replace(/[^0-9-]/g, "").slice(0, 3))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && numericInput.trim() !== "") {
                        submitTrackAnswer(Number(numericInput));
                      }
                    }}
                    placeholder="Ketik angka..."
                    className="h-10 w-40 rounded-xl border-2 border-slate-300 bg-white px-3 text-center font-mono text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 sm:w-44"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (numericInput.trim() !== "") {
                        submitTrackAnswer(Number(numericInput));
                      }
                    }}
                    className="h-10 cursor-pointer rounded-xl border-b-2 border-indigo-800 bg-indigo-600 px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
                  >
                    Cek
                  </button>
                </div>
              </div>
            )}

            {allRoundTracksSolved && (
              <div className="animate-slide-fade-in space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold">
                      Hebat! Ronde {currentRound} tuntas! Semua mobil melaju!
                    </p>
                    {isBasic ? (
                      <p className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                        <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                        Urutan angka yang bertambah teratur seperti jalan mobil ini di Python disebut{" "}
                        <strong>Loop (Perulangan)</strong>!
                      </p>
                    ) : (
                      <p className="text-sm leading-relaxed font-medium">
                        Melengkapi urutan angka dengan pola teratur adalah dasar dari{" "}
                        <strong>Perulangan (Loop)</strong> di Python, misalnya{" "}
                        <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                          range(2, 5)
                        </code>
                        !
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {!isRandomMode && currentRound < totalRounds ? (
                    <button
                      type="button"
                      onClick={() => {
                        playNodeClickSound(soundMuted);
                        setCurrentRound((r) => r + 1);
                        setActiveTrackIdx(0);
                        setRoadHint(null);
                        setShowHint(false);
                      }}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
                    >
                      Lanjut Ronde {currentRound + 1} / {totalRounds}
                      <ChevronRight className="size-4" />
                    </button>
                  ) : !isRandomMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        playNodeClickSound(soundMuted);
                        setShowHint(false);
                        setStage("logic");
                      }}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
                    >
                      Lanjut Tahap 2: 6 Soal Logika
                      <ChevronRight className="size-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartRandomMode}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                      <Shuffle className="size-4" />
                      Acak Jalur Lagi
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
