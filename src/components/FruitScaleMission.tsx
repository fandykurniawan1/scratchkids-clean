import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  FRUIT_SCALE_QUESTIONS,
  fruitWeightTable,
  getFruitItem,
  type FruitScaleQuestion,
} from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { FruitScale3D } from "@/components/three/FruitScale3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface FruitScaleMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

interface ScaleCardState {
  value: string;
  status: "idle" | "wrong" | "solved";
  hint: string | null;
  shakeKey: number;
}

const FRUIT_KEYS = fruitWeightTable.map((f) => f.key);
const HEAVY_FRUIT_KEYS = fruitWeightTable.filter((f) => f.id >= 4).map((f) => f.key);
const LIGHT_FRUIT_KEYS = fruitWeightTable.filter((f) => f.id <= 3).map((f) => f.key);
const MID_FRUIT_KEYS = fruitWeightTable.filter((f) => f.id <= 4).map((f) => f.key);
const CONFETTI_COLORS = ["#10b981", "#fbbf24", "#6366f1", "#f472b6", "#38bdf8", "#fb923c"];
const CARDS_PER_ROUND = 5;

function sumWeights(keys: string[]): number {
  return keys.reduce((acc, k) => acc + (getFruitItem(k)?.id ?? 0), 0);
}

function seededPick<T>(arr: readonly T[], seed: number): T {
  const idx = Math.abs(seed * 9301 + 49297) % arr.length;
  return arr[idx];
}

function build50FruitScaleQuestions(grade: GradeLevel): FruitScaleQuestion[] {
  const list: FruitScaleQuestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (
    id: string,
    leftKeys: string[],
    operator: "+" | "-",
    rightKeys: string[],
  ): boolean => {
    if (leftKeys.length === 0 || rightKeys.length === 0) return false;
    const leftItems = leftKeys.map((k) => getFruitItem(k));
    const rightItems = rightKeys.map((k) => getFruitItem(k));
    if (
      leftItems.some((item) => !item || typeof item.id !== "number") ||
      rightItems.some((item) => !item || typeof item.id !== "number")
    ) {
      return false;
    }

    const l = sumWeights(leftKeys);
    const r = sumWeights(rightKeys);
    const ans = operator === "+" ? l + r : l - r;
    if (ans < 1) return false;
    const sig = `${[...leftKeys].sort().join(",")}|${operator}|${[...rightKeys].sort().join(",")}`;
    if (seen.has(sig)) return false;
    seen.add(sig);
    const leftText = leftItems.map((it) => `${it!.name}(${it!.id})`).join(" + ");
    const rightText = rightItems.map((it) => `${it!.name}(${it!.id})`).join(" + ");
    list.push({
      id,
      leftKeys,
      operator,
      rightKeys,
      answer: ans,
      stepText: `${leftText} ${operator === "-" ? "−" : "+"} ${rightText} = ${ans}`,
    });
    return true;
  };

  if (grade === "1-2") {
    // 1-15 (Mudah): 1 buah kiri vs 1 buah kanan
    let salt = 0;
    while (list.length < 15 && salt < 600) {
      salt += 1;
      const i = list.length;
      const l = seededPick(FRUIT_KEYS, 100 + i * 7 + salt * 3);
      const r = seededPick(FRUIT_KEYS, 200 + i * 11 + salt * 5);
      const op: "+" | "-" = (i + salt) % 3 === 2 ? "-" : "+";
      if (op === "-" && sumWeights([l]) <= sumWeights([r])) continue;
      if (sumWeights([l]) + sumWeights([r]) > 10 && op === "+") continue;
      pushUnique(`fs-12-${i + 1}`, [l], op, [r]);
    }
    // 16-35 (Sedang): 1 buah besar kiri vs 2 buah kecil kanan
    salt = 0;
    while (list.length < 35 && salt < 800) {
      salt += 1;
      const i = list.length;
      const l = seededPick(HEAVY_FRUIT_KEYS, 300 + i * 13 + salt);
      const r1 = seededPick(LIGHT_FRUIT_KEYS, 400 + i * 17 + salt * 2);
      const r2 = seededPick(MID_FRUIT_KEYS, 500 + i * 19 + salt * 3);
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      if (op === "-" && sumWeights([l]) <= sumWeights([r1, r2])) continue;
      pushUnique(`fs-12-${i + 1}`, [l], op, [r1, r2]);
    }
    // 36-50 (Susah): 2 buah kiri vs 2 buah kanan
    salt = 0;
    while (list.length < 50 && salt < 1000) {
      salt += 1;
      const i = list.length;
      const l1 = seededPick(FRUIT_KEYS, 600 + i * 7 + salt);
      const l2 = seededPick(FRUIT_KEYS, 700 + i * 11 + salt * 2);
      const r1 = seededPick(LIGHT_FRUIT_KEYS, 800 + i * 13 + salt * 3);
      const r2 = seededPick(MID_FRUIT_KEYS, 900 + i * 17 + salt * 4);
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "-" : "+";
      const total = op === "+" ? sumWeights([l1, l2, r1, r2]) : sumWeights([l1, l2]) - sumWeights([r1, r2]);
      if (total < 1 || total > 12) continue;
      pushUnique(`fs-12-${i + 1}`, [l1, l2], op, [r1, r2]);
    }
    return list;
  }

  if (grade === "3-4") {
    // Pertahankan soal inti awal + generator hingga 50 unik
    FRUIT_SCALE_QUESTIONS.forEach((q, idx) => {
      pushUnique(`fs-34-${idx + 1}`, q.leftKeys, q.operator, q.rightKeys);
    });
    let salt = 0;
    while (list.length < 15 && salt < 600) {
      salt += 1;
      const i = list.length;
      const l1 = seededPick(FRUIT_KEYS, 110 + i * 7 + salt);
      const r1 = seededPick(FRUIT_KEYS, 210 + i * 11 + salt * 2);
      const r2 = seededPick(FRUIT_KEYS, 310 + i * 13 + salt * 3);
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      const total = op === "+" ? sumWeights([l1, r1, r2]) : sumWeights([l1]) - sumWeights([r1, r2]);
      if (total < 5 || total > 14) continue;
      pushUnique(`fs-34-${i + 1}`, [l1], op, [r1, r2]);
    }
    salt = 0;
    while (list.length < 35 && salt < 900) {
      salt += 1;
      const i = list.length;
      const l1 = seededPick(FRUIT_KEYS, 410 + i * 7 + salt);
      const l2 = seededPick(FRUIT_KEYS, 510 + i * 11 + salt * 2);
      const r1 = seededPick(FRUIT_KEYS, 610 + i * 13 + salt * 3);
      const r2 = seededPick(FRUIT_KEYS, 710 + i * 17 + salt * 4);
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      const total = op === "+" ? sumWeights([l1, l2, r1, r2]) : sumWeights([l1, l2]) - sumWeights([r1, r2]);
      if (total < 1 || total > 18) continue;
      pushUnique(`fs-34-${i + 1}`, [l1, l2], op, [r1, r2]);
    }
    salt = 0;
    while (list.length < 50 && salt < 1200) {
      salt += 1;
      const i = list.length;
      const l1 = seededPick(FRUIT_KEYS, 810 + i * 7 + salt);
      const l2 = seededPick(FRUIT_KEYS, 910 + i * 11 + salt * 2);
      const l3 = seededPick(LIGHT_FRUIT_KEYS, 1010 + i * 13 + salt * 3);
      const r1 = seededPick(FRUIT_KEYS, 1110 + i * 17 + salt * 4);
      const r2 = seededPick(FRUIT_KEYS, 1210 + i * 19 + salt * 5);
      const total = sumWeights([l1, l2, l3]) - sumWeights([r1, r2]);
      if (total < 1 || total > 16) continue;
      pushUnique(`fs-34-${i + 1}`, [l1, l2, l3], "-", [r1, r2]);
    }
    return list;
  }

  // Kelas 5-6 (Tantangan)
  let salt = 0;
  while (list.length < 15 && salt < 700) {
    salt += 1;
    const i = list.length;
    const l1 = seededPick(FRUIT_KEYS, 130 + i * 7 + salt);
    const l2 = seededPick(FRUIT_KEYS, 230 + i * 11 + salt * 2);
    const r1 = seededPick(FRUIT_KEYS, 330 + i * 13 + salt * 3);
    const r2 = seededPick(FRUIT_KEYS, 430 + i * 17 + salt * 4);
    pushUnique(`fs-56-${i + 1}`, [l1, l2], (i + salt) % 2 === 0 ? "+" : "-", [r1, r2]);
  }
  salt = 0;
  while (list.length < 35 && salt < 1000) {
    salt += 1;
    const i = list.length;
    const l1 = seededPick(FRUIT_KEYS, 530 + i * 7 + salt);
    const l2 = seededPick(FRUIT_KEYS, 630 + i * 11 + salt * 2);
    const l3 = seededPick(FRUIT_KEYS, 730 + i * 13 + salt * 3);
    const r1 = seededPick(FRUIT_KEYS, 830 + i * 17 + salt * 4);
    const total = sumWeights([l1, l2, l3, r1]);
    if (total < 10 || total > 24) continue;
    pushUnique(`fs-56-${i + 1}`, [l1, l2, l3], "+", [r1]);
  }
  salt = 0;
  while (list.length < 50 && salt < 1200) {
    salt += 1;
    const i = list.length;
    const l1 = seededPick(FRUIT_KEYS, 930 + i * 7 + salt);
    const l2 = seededPick(FRUIT_KEYS, 1030 + i * 11 + salt * 2);
    const l3 = seededPick(FRUIT_KEYS, 1130 + i * 13 + salt * 3);
    const r1 = seededPick(FRUIT_KEYS, 1230 + i * 17 + salt * 4);
    const r2 = seededPick(FRUIT_KEYS, 1330 + i * 19 + salt * 5);
    const diff = sumWeights([l1, l2, l3]) - sumWeights([r1, r2]);
    if (diff < 1 || diff > 20) continue;
    pushUnique(`fs-56-${i + 1}`, [l1, l2, l3], "-", [r1, r2]);
  }
  return list;
}

type BalanceChallenge =
  | { round: 1; left: string[]; right: string[]; answer: "left" | "right" | "equal" }
  | { round: 2; fruitKey: string; options: number[] }
  | { round: 3; left: string[]; trayKeys: string[] };

function build15BalanceChallenges(): BalanceChallenge[] {
  const out: BalanceChallenge[] = [];
  // Ronde 1 (5 soal): Mana Lebih Berat?
  const r1: Array<[string[], string[], "left" | "right" | "equal"]> = [
    [["buah_naga"], ["stroberi"], "left"],
    [["stroberi"], ["nanas"], "right"],
    [["apel"], ["jeruk"], "equal"],
    [["pisang", "stroberi"], ["nanas"], "left"], // 6 vs 5
    [["apel", "apel"], ["buah_naga"], "equal"], // 6 vs 6
  ];
  r1.forEach(([left, right, answer]) => out.push({ round: 1, left, right, answer }));

  // Ronde 2 (5 soal): Tebak Berat Buah
  ["nanas", "stroberi", "buah_naga", "pisang", "apel"].forEach((fruitKey, i) => {
    const w = getFruitItem(fruitKey)!.id;
    const distractors = shuffleDeterministic(
      [2, 3, 4, 5, 6].filter((n) => n !== w),
      701 + i * 13,
    ).slice(0, 3);
    out.push({
      round: 2,
      fruitKey,
      options: shuffleDeterministic([w, ...distractors], 750 + i * 17),
    });
  });

  // Ronde 3 (5 soal): Seimbangkan Timbangan!
  const r3: Array<{ left: string[]; trayKeys: string[] }> = [
    { left: ["buah_naga"], trayKeys: ["stroberi", "pisang", "nanas"] }, // 6 = 2 + 4
    { left: ["nanas"], trayKeys: ["stroberi", "apel", "buah_naga"] }, // 5 = 2 + 3
    { left: ["pisang", "stroberi"], trayKeys: ["apel", "jeruk", "nanas"] }, // 6 = 3 + 3
    { left: ["nanas", "apel"], trayKeys: ["buah_naga", "stroberi", "pisang"] }, // 8 = 6 + 2
    { left: ["buah_naga", "apel"], trayKeys: ["nanas", "pisang", "stroberi"] }, // 9 = 5 + 4
  ];
  r3.forEach((item) => out.push({ round: 3, ...item }));

  return out;
}

function FruitBalanceBonusGame({
  soundMuted,
  onBurst,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onBackToMission: () => void;
}) {
  const challenges = useMemo(() => build15BalanceChallenges(), []);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [rightTray, setRightTray] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["timbangan-buah"] ?? 0,
  );

  const c = challenges[idx];
  const progressPct = Math.round(((idx + (status === "correct" ? 1 : 0)) / challenges.length) * 100);

  const markCorrect = () => {
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    setStatus("correct");
    setScore((s) => s + 100 + Math.min(nextStreak, 5) * 20);
    onBurst();
    playStreakChimeSound(soundMuted, nextStreak);
  };

  const markWrong = () => {
    playSoftBoopSound(soundMuted);
    setStreak(0);
    setStatus("wrong");
  };

  const handleNext = () => {
    if (idx + 1 < challenges.length) {
      setIdx((i) => i + 1);
      setPicked(null);
      setRightTray([]);
      setStatus("idle");
    } else {
      const saved = saveGameBestScore("timbangan-buah", Math.max(score, 500));
      setBestScore(saved.bestScore);
      playWinSound(soundMuted, true);
      setDone(true);
    }
  };

  if (done) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-sm">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI_COLORS.map((color, cIdx) => (
            <span
              key={`fb-conf-${cIdx}`}
              style={{
                left: `${10 + cIdx * 15}%`,
                backgroundColor: color,
                animationDelay: `${cIdx * 0.08}s`,
              }}
              className="animate-confetti-fall absolute top-0 h-3 w-2.5 rounded-xs"
            />
          ))}
        </div>
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-center gap-2">
            {[0, 1, 2].map((sIdx) => (
              <span
                key={`fb-s-${sIdx}`}
                style={{ animationDelay: `${sIdx * 0.16}s` }}
                className="animate-star-reveal text-3xl"
              >
                ⭐
              </span>
            ))}
          </div>
          <h3 className="text-xl font-extrabold text-slate-900">
            Hebat! Timbangan Buah Seimbang Sempurna! ⚖️
          </h3>
          <p className="text-sm font-semibold text-slate-600">
            Skor: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
            <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setPicked(null);
                setRightTray([]);
                setStatus("idle");
                setScore(0);
                setStreak(0);
                setDone(false);
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onBackToMission}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700"
            >
              Kembali ke Misi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!c) return null;

  return (
    <div className="space-y-4 rounded-3xl border border-amber-200 bg-white/95 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-amber-100 px-3 py-1 font-black text-amber-900">
          ⚖️ Ronde {c.round} • Tantangan {idx + 1}/{challenges.length}
        </span>
        <div className="flex items-center gap-1.5">
          {streak >= 2 && (
            <span className="animate-pop-in rounded-full bg-orange-500 px-2.5 py-0.5 text-white">
              🔥 Streak x{streak}
            </span>
          )}
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-800 ring-1 ring-indigo-200">
            {score} ⭐
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
          style={{ width: `${Math.max(6, progressPct)}%` }}
        />
      </div>

      <div key={idx} className="animate-slide-fade-in space-y-4">
        {c.round === 1 && (
          <>
            <p className="text-center text-sm font-extrabold text-slate-900">
              Piring mana yang lebih berat?
            </p>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-3">
              <div className="flex flex-col items-center gap-1 rounded-xl bg-white p-3 shadow-xs">
                <span className="text-[11px] font-black text-slate-500">PIRING KIRI</span>
                <div className="flex flex-wrap justify-center gap-1">
                  {c.left.map((k, i) => {
                    const it = getFruitItem(k);
                    return it ? <CodeIcon key={`r1l-${i}`} item={it} size="lg" /> : null;
                  })}
                </div>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-white p-3 shadow-xs">
                <span className="text-[11px] font-black text-slate-500">PIRING KANAN</span>
                <div className="flex flex-wrap justify-center gap-1">
                  {c.right.map((k, i) => {
                    const it = getFruitItem(k);
                    return it ? <CodeIcon key={`r1r-${i}`} item={it} size="lg" /> : null;
                  })}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  { id: "left", label: "Piring Kiri" },
                  { id: "equal", label: "SAMA BERAT" },
                  { id: "right", label: "Piring Kanan" },
                ] as const
              ).map((opt) => {
                const ok = status === "correct" && opt.id === c.answer;
                const bad = status === "wrong" && picked === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setPicked(opt.id);
                      if (opt.id === c.answer) markCorrect();
                      else markWrong();
                    }}
                    className={`min-h-[60px] cursor-pointer rounded-2xl border-2 border-b-4 text-sm font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                      ok
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200"
                        : bad
                          ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                          : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {c.round === 2 && (
          <>
            {(() => {
              const it = getFruitItem(c.fruitKey);
              const expected = it?.id ?? 0;
              return (
                <>
                  <div className="animate-target-pulse-glow mx-auto flex max-w-xs flex-col items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-4 text-center">
                    <span className="rounded-full bg-sky-700 px-3 py-0.5 text-[11px] font-black text-amber-200">
                      TEBAK BERAT BUAH
                    </span>
                    {it && <CodeIcon item={it} size="xl" />}
                    <span className="text-sm font-extrabold text-slate-900">{it?.name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {c.options.map((num) => {
                      const ok = status === "correct" && num === expected;
                      const bad = status === "wrong" && picked === String(num);
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={status === "correct"}
                          onClick={() => {
                            playNodeClickSound(soundMuted);
                            setPicked(String(num));
                            if (num === expected) markCorrect();
                            else markWrong();
                          }}
                          className={`min-h-[76px] cursor-pointer rounded-2xl border-2 border-b-4 font-mono text-2xl font-black transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                            ok
                              ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200"
                              : bad
                                ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                                : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </>
        )}

        {c.round === 3 && (
          <>
            {(() => {
              const leftW = sumWeights(c.left);
              const rightW = sumWeights(rightTray);
              const tilt = leftW > rightW ? -6 : leftW < rightW ? 6 : 0;
              return (
                <>
                  <p className="text-center text-sm font-extrabold text-slate-900">
                    Ketuk buah di bawah untuk diletakkan di piring kanan agar seimbang!
                  </p>
                  <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-4">
                    <div
                      style={{ transform: `rotate(${tilt}deg)` }}
                      className="flex items-center justify-between gap-3 transition-transform duration-500"
                    >
                      <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-white p-3 shadow-xs">
                        <span className="text-[10px] font-black text-slate-500">
                          KIRI ({leftW})
                        </span>
                        <div className="flex flex-wrap justify-center gap-1">
                          {c.left.map((k, i) => {
                            const it = getFruitItem(k);
                            return it ? <CodeIcon key={`r3l-${i}`} item={it} size="md" /> : null;
                          })}
                        </div>
                      </div>
                      <span className="text-lg font-black text-slate-500">=</span>
                      <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-white p-3 shadow-xs">
                        <span className="text-[10px] font-black text-slate-500">
                          KANAN ({rightW})
                        </span>
                        <div className="flex min-h-10 flex-wrap justify-center gap-1">
                          {rightTray.map((k, i) => {
                            const it = getFruitItem(k);
                            return it ? <CodeIcon key={`r3r-${i}`} item={it} size="md" /> : null;
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {c.trayKeys.map((k) => {
                      const it = getFruitItem(k);
                      if (!it) return null;
                      const isPicked = rightTray.includes(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          disabled={status === "correct"}
                          onClick={() => {
                            playNodeClickSound(soundMuted);
                            const nextTray = isPicked
                              ? rightTray.filter((x) => x !== k)
                              : [...rightTray, k];
                            setRightTray(nextTray);
                            const nextW = sumWeights(nextTray);
                            if (nextW === leftW) {
                              markCorrect();
                            } else if (nextW > leftW) {
                              markWrong();
                            } else {
                              setStatus("idle");
                            }
                          }}
                          className={`flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-4 p-2 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                            status === "correct" && isPicked
                              ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-2 ring-emerald-200"
                              : isPicked
                                ? "border-indigo-500 border-b-indigo-700 bg-indigo-50"
                                : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                          }`}
                        >
                          <CodeIcon item={it} size="md" />
                          <span className="text-[11px] font-extrabold">
                            {it.name} ({it.id})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </>
        )}
      </div>

      {status === "correct" && (
        <div className="animate-pop-in flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-extrabold text-emerald-900">
          <span>Pintar! Timbangan seimbang sempurna!</span>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-white hover:bg-emerald-700"
          >
            {idx + 1 < challenges.length ? "Lanjut" : "Lihat Hasil"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
      {status === "wrong" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-bold text-rose-800">
          Hampir pas! Coba cek lagi berat masing-masing buah ya.
        </div>
      )}
    </div>
  );
}

export function FruitScaleMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: FruitScaleMissionProps) {
  const allQuestions = useMemo(() => build50FruitScaleQuestions(gradeLevel), [gradeLevel]);
  const totalRounds = Math.ceil(allQuestions.length / CARDS_PER_ROUND);
  const storageKey = `nalarkode:fruit-scale:solved:${gradeLevel}`;

  const [tab, setTab] = useState<"mission" | "bonus">("mission");
  const [roundIdx, setRoundIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [cardsState, setCardsState] = useState<Record<string, ScaleCardState>>({});
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const countedCorrectRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setRoundIdx(0);
    setTab("mission");
    setCardsState({});
    setActiveCardIdx(0);
    setStreak(0);
    setShowHint(false);
    countedCorrectRef.current.clear();
    try {
      const raw = window.localStorage.getItem(`nalarkode:fruit-scale:solved:${gradeLevel}`);
      setSolvedIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setSolvedIds([]);
    }
  }, [gradeLevel]);

  const roundQuestions = allQuestions.slice(
    roundIdx * CARDS_PER_ROUND,
    (roundIdx + 1) * CARDS_PER_ROUND,
  );
  const roundSolvedCount = roundQuestions.filter(
    (q) => solvedIds.includes(q.id) || cardsState[q.id]?.status === "solved",
  ).length;
  const isRoundComplete = roundSolvedCount === roundQuestions.length;

  const activeQ = roundQuestions[activeCardIdx] ?? roundQuestions[0];
  const activeState = cardsState[activeQ.id] ?? {
    value: "",
    status: "idle",
    hint: null,
    shakeKey: 0,
  };
  const activeIsSolved =
    solvedIds.includes(activeQ.id) || activeState.status === "solved";
  const activeLeftWeight = sumWeights(activeQ.leftKeys);
  const activeRightWeight = activeIsSolved
    ? activeLeftWeight
    : sumWeights(activeQ.rightKeys);

  // Dynamic 10-coin keypad that ALWAYS includes activeQ.answer (even when > 10)
  const keypadNumbers = useMemo(() => {
    const ans = activeQ.answer;
    if (ans <= 10) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const start = Math.max(1, ans - 5);
    return Array.from({ length: 10 }, (_, idx) => start + idx);
  }, [activeQ.answer]);

  const progressPct = Math.round((solvedIds.length / allQuestions.length) * 100);
  const displayStreak = Math.max(0, Math.min(streak, solvedIds.length));

  const handleCheck = (q: FruitScaleQuestion, explicitVal?: number) => {
    const st = cardsState[q.id] ?? { value: "", status: "idle", hint: null, shakeKey: 0 };
    if (solvedIds.includes(q.id) || st.status === "solved") return;

    const raw = explicitVal !== undefined ? String(explicitVal) : st.value.trim();
    if (raw === "") {
      setCardsState((prev) => ({
        ...prev,
        [q.id]: {
          ...st,
          status: "wrong",
          hint: "Isi angka hasil hitungannya dulu ya!",
          shakeKey: st.shakeKey + 1,
        },
      }));
      return;
    }

    const numeric = Number(raw);
    if (numeric === q.answer) {
      setBurstTrigger((b) => b + 1);

      if (!countedCorrectRef.current.has(q.id)) {
        countedCorrectRef.current.add(q.id);
        setStreak((prev) => {
          const next = prev + 1;
          playStreakChimeSound(soundMuted, next);
          return next;
        });
      }

      setSolvedIds((prev) => {
        if (prev.includes(q.id)) return prev;
        const next = [...prev, q.id];
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      setCardsState((prev) => {
        const nextState: Record<string, ScaleCardState> = {
          ...prev,
          [q.id]: {
            value: String(numeric),
            status: "solved",
            hint: null,
            shakeKey: st.shakeKey,
          },
        };
        const nextUnsolvedIdx = roundQuestions.findIndex(
          (item) =>
            item.id !== q.id &&
            !solvedIds.includes(item.id) &&
            nextState[item.id]?.status !== "solved",
        );
        if (nextUnsolvedIdx !== -1) {
          setActiveCardIdx(nextUnsolvedIdx);
        }
        return nextState;
      });
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      onWrongAttempt();
      const leftTotal = sumWeights(q.leftKeys);
      const rightTotal = sumWeights(q.rightKeys);
      const friendlyHint =
        gradeLevel === "1-2"
          ? "Hampir pas! Coba hitung pelan-pelan angka di bawah buah dari kiri ke kanan ya."
          : q.operator === "-"
            ? `Coba hitung dulu total berat di piring kiri (${leftTotal} − ${rightTotal}) ya!`
            : "Coba hitung dulu total berat di piring kiri lalu tambah piring kanan ya!";

      setCardsState((prev) => ({
        ...prev,
        [q.id]: {
          value: String(numeric),
          status: "wrong",
          hint: friendlyHint,
          shakeKey: st.shakeKey + 1,
        },
      }));
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4 overflow-hidden">
      {/* Mode Stepper: Misi 50 Soal <-> Game Bonus */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("mission")}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition ${
              tab === "mission"
                ? "border-amber-400 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            ⚖️ 50 Soal Timbangan
          </button>
          <button
            type="button"
            onClick={() => setTab("bonus")}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition ${
              tab === "bonus"
                ? "border-indigo-400 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-200"
                : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            Game Bonus ⚖️
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {displayStreak >= 2 && (
            <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-0.5 text-white">
              <Flame className="size-3.5" />
              Streak x{displayStreak}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3 text-amber-500" />
            {solvedIds.length} / {allQuestions.length}
          </span>
        </div>
      </div>

      {/* 3D Low-Poly Balance Scale Stage (Mission mode) */}
      {tab === "mission" && (
        <FruitScale3D
          leftWeight={activeLeftWeight}
          rightWeight={activeRightWeight}
          burstTrigger={burstTrigger}
          activeLabel={`Ronde ${roundIdx + 1} • Soal ${roundIdx * CARDS_PER_ROUND + activeCardIdx + 1} • Timbangan Buah 3D`}
        />
      )}

      {tab === "bonus" ? (
        <FruitBalanceBonusGame
          soundMuted={soundMuted}
          onBurst={() => setBurstTrigger((b) => b + 1)}
          onBackToMission={() => setTab("mission")}
        />
      ) : (
        <>
          {/* Round Progress + Free Jump R1-R10 */}
          <div className="space-y-2 rounded-2xl border border-amber-100 bg-amber-50/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
              <span className="rounded-full bg-amber-600 px-3 py-1 text-white">
                Ronde {roundIdx + 1}/{totalRounds} • Kartu {roundIdx * CARDS_PER_ROUND + 1}–
                {Math.min((roundIdx + 1) * CARDS_PER_ROUND, allQuestions.length)}
              </span>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
              >
                <Lightbulb className="size-3.5 text-amber-600" />
                Petunjuk 💡
              </button>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: totalRounds }, (_, r) => {
                const rItems = allQuestions.slice(
                  r * CARDS_PER_ROUND,
                  (r + 1) * CARDS_PER_ROUND,
                );
                const rDone = rItems.every((it) => solvedIds.includes(it.id));
                return (
                  <button
                    key={`fs-rnd-${r}`}
                    type="button"
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setRoundIdx(r);
                      const firstUnsolved = rItems.findIndex(
                        (it) => !solvedIds.includes(it.id) && cardsState[it.id]?.status !== "solved",
                      );
                      setActiveCardIdx(firstUnsolved === -1 ? 0 : firstUnsolved);
                    }}
                    className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                      roundIdx === r
                        ? "bg-amber-600 text-white shadow-xs"
                        : rDone
                          ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    R{r + 1} {rDone ? "✓" : ""}
                  </button>
                );
              })}
            </div>

            {showHint && (
              <div className="animate-slide-fade-in flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
                <Lightbulb className="size-4 shrink-0 text-amber-600" />
                <span>
                  Lihat angka di bawah tiap buah (atau tabel buah di atas), lalu hitung dari kiri
                  ke kanan ya!
                </span>
              </div>
            )}
          </div>

          {/* Warm Pastel Fruit Scale Cards Grid */}
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            {roundQuestions.map((q, idx) => {
              const st = cardsState[q.id] ?? {
                value: "",
                status: "idle",
                hint: null,
                shakeKey: 0,
              };
              const leftTotal = sumWeights(q.leftKeys);
              const rightTotal = sumWeights(q.rightKeys);
              const isSolved = solvedIds.includes(q.id) || st.status === "solved";
              const isWrong = st.status === "wrong";
              const isActive = idx === activeCardIdx && !isSolved;
              // Otomatis miring sesuai berat, mendatar seimbang (0 deg) saat jawaban benar!
              const tiltDeg = isSolved ? 0 : leftTotal > rightTotal ? -6 : leftTotal < rightTotal ? 6 : 0;

              return (
                <div
                  key={q.id}
                  onClick={() => {
                    if (!isSolved) setActiveCardIdx(idx);
                  }}
                  className={`relative flex w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border-2 p-4 transition-all ${
                    isSolved
                      ? "animate-pop-in border-emerald-400 bg-gradient-to-b from-emerald-50/80 to-white shadow-sm"
                      : isActive
                        ? "animate-target-pulse-glow border-indigo-500 bg-gradient-to-b from-amber-50/90 via-orange-50/50 to-white shadow-md ring-4 ring-indigo-200/70"
                        : isWrong
                          ? "animate-gentle-shake cursor-pointer border-rose-400 bg-gradient-to-b from-rose-50/60 to-white shadow-xs"
                          : "cursor-pointer border-amber-200 bg-gradient-to-b from-amber-50/40 to-white shadow-xs hover:border-indigo-300"
                  }`}
                >
                  {isSolved && (
                    <span
                      aria-hidden="true"
                      className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                    />
                  )}

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">
                        Soal {roundIdx * CARDS_PER_ROUND + idx + 1}
                      </span>
                      {isSolved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="size-3.5" />
                          Seimbang!
                        </span>
                      ) : isActive ? (
                        <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          Sedang Diisi
                        </span>
                      ) : null}
                    </div>

                    {/* Two-Pan Balance Scale Illustration */}
                    <div className="relative flex flex-col items-center rounded-2xl bg-gradient-to-b from-sky-50/60 to-amber-50/60 px-3 pt-4 pb-3">
                      <div
                        style={{ transform: `rotate(${tiltDeg}deg)` }}
                        className="relative flex w-full items-end justify-between gap-2 px-1 transition-transform duration-500"
                      >
                        <div className="flex flex-1 flex-col items-center">
                          <div className="flex min-h-14 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                            {q.leftKeys.map((k, i) => {
                              const fruit = getFruitItem(k);
                              return fruit ? (
                                <div
                                  key={`${q.id}-l-${k}-${i}`}
                                  className="flex flex-col items-center gap-0.5"
                                >
                                  <CodeIcon item={fruit} size="lg" />
                                  {(gradeLevel === "1-2" || showHint) && (
                                    <span className="rounded bg-amber-100 px-1.5 font-mono text-[10px] font-black text-amber-900">
                                      {fruit.id}
                                    </span>
                                  )}
                                </div>
                              ) : null;
                            })}
                          </div>
                          <div className="h-1.5 w-16 rounded-b-full bg-amber-400" />
                        </div>

                        <div className="flex flex-1 flex-col items-center">
                          <div className="flex min-h-14 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                            {q.rightKeys.map((k, i) => {
                              const fruit = getFruitItem(k);
                              return fruit ? (
                                <div
                                  key={`${q.id}-r-${k}-${i}`}
                                  className="flex flex-col items-center gap-0.5"
                                >
                                  <CodeIcon item={fruit} size="lg" />
                                  {(gradeLevel === "1-2" || showHint) && (
                                    <span className="rounded bg-amber-100 px-1.5 font-mono text-[10px] font-black text-amber-900">
                                      {fruit.id}
                                    </span>
                                  )}
                                </div>
                              ) : null;
                            })}
                          </div>
                          <div className="h-1.5 w-16 rounded-b-full bg-amber-400" />
                        </div>

                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute right-10 bottom-0 left-10 -z-10 h-1.5 rounded-full bg-slate-500"
                        />
                      </div>

                      <div className="mt-1 flex flex-col items-center">
                        <div className="h-2.5 w-2 bg-slate-500" />
                        <div className="flex size-9 items-center justify-center rounded-xl border border-amber-300 bg-amber-100 text-lg font-extrabold text-amber-900 shadow-xs">
                          {q.operator === "-" ? "−" : "+"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Manual Numeric Input + Check */}
                  <div className="mt-3 space-y-2">
                    <div
                      key={st.shakeKey}
                      className={`flex items-center justify-center gap-2 ${
                        isWrong ? "animate-gentle-shake" : ""
                      }`}
                    >
                      <span className="text-base font-extrabold text-slate-500">=</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={isSolved}
                        value={isSolved ? String(q.answer) : st.value}
                        aria-label={`Jawaban timbangan ${idx + 1}`}
                        onFocus={() => setActiveCardIdx(idx)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                          setCardsState((prev) => ({
                            ...prev,
                            [q.id]: {
                              ...st,
                              value: val,
                              status: st.status === "wrong" ? "idle" : st.status,
                              hint: null,
                            },
                          }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCheck(q);
                        }}
                        placeholder="?"
                        className={`min-h-[48px] w-24 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${
                          isSolved
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                            : isWrong
                              ? "border-rose-400 bg-rose-50 text-rose-900"
                              : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500"
                        }`}
                      />
                      {!isSolved && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCheck(q);
                          }}
                          className="min-h-[48px] cursor-pointer rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-4 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95"
                        >
                          Cek
                        </button>
                      )}
                    </div>

                    {st.hint && (
                      <p className="text-center text-xs font-semibold text-rose-700">{st.hint}</p>
                    )}

                    {isSolved && (
                      <p className="text-center font-mono text-xs font-extrabold text-emerald-700">
                        {q.stepText} ✓
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline Quick Number Keypad (NEVER covers scale cards!) */}
          <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {!isRoundComplete ? (
              <>
                <p className="text-center text-xs font-extrabold text-indigo-700">
                  Ketuk angka cepat untuk Soal {roundIdx * CARDS_PER_ROUND + activeCardIdx + 1}:
                </p>
                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                  {keypadNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        playNodeClickSound(soundMuted);
                        handleCheck(activeQ, num);
                      }}
                      className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-b-[3px] border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 font-mono text-base font-extrabold text-white shadow-sm transition-all duration-200 hover:-translate-y-1 active:scale-95"
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-sm font-extrabold text-emerald-800">
                  <Sparkles className="size-4 text-emerald-600" />
                  <span>Ronde {roundIdx + 1} selesai!</span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setTab("bonus");
                    }}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    <Gamepad2 className="size-4" />
                    Main Game Bonus 🎮
                  </button>
                  {roundIdx + 1 < totalRounds && (
                    <button
                      type="button"
                      onClick={() => {
                        playWinSound(soundMuted, false);
                        setRoundIdx((r) => r + 1);
                        const nextRoundItems = allQuestions.slice(
                          (roundIdx + 1) * CARDS_PER_ROUND,
                          (roundIdx + 2) * CARDS_PER_ROUND,
                        );
                        const firstUnsolved = nextRoundItems.findIndex(
                          (it) => !solvedIds.includes(it.id) && cardsState[it.id]?.status !== "solved",
                        );
                        setActiveCardIdx(firstUnsolved === -1 ? 0 : firstUnsolved);
                      }}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      Lanjut Ronde {roundIdx + 2}/{totalRounds} ➡️
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onAllSolved}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    <Sparkles className="size-4" />
                    Selesai &amp; Ambil Bintang!
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
