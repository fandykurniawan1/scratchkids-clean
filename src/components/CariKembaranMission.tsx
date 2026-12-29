import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  TWIN_ANIMALS,
  TWIN_MATCH_ROWS,
  type TwinAnimalItem,
  type TwinMatchRow,
} from "@/data/logicData";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";
import { MissionGardenCanvas3D } from "@/components/three/MissionGardenCanvas3D";

const CONFETTI_COLORS = ["#10b981", "#fbbf24", "#6366f1", "#f472b6", "#38bdf8", "#fb923c"];

interface CariKembaranMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

function CuteBirdSvg({
  bodyColor,
  wingColor,
  className = "size-10",
  label,
}: {
  bodyColor: string;
  wingColor: string;
  className?: string;
  label: string;
}) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-label={label}>
      <path d="M10 30L4 23L13 24L8 34L10 30Z" fill={wingColor} />
      <ellipse cx="32" cy="34" rx="18" ry="16" fill={bodyColor} stroke="#334155" strokeWidth="2.2" />
      <path d="M30 18C29 12 34 10 36 15C38 11 41 13 38 18" fill={wingColor} stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="27" cy="36" rx="9" ry="6.5" transform="rotate(-10 27 36)" fill={wingColor} stroke="#334155" strokeWidth="1.8" />
      <circle cx="40" cy="28" r="3.2" fill="#0F172A" />
      <circle cx="41" cy="27" r="1.1" fill="#FFFFFF" />
      <circle cx="37" cy="34" r="2.6" fill="#FDA4AF" opacity="0.7" />
      <polygon points="48,30 58,33 48,37" fill="#FBBF24" stroke="#92400E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M27 50V56M37 50V56" stroke="#EA580C" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function TwinAnimalIcon({ item }: { item: TwinAnimalItem }) {
  if (item.id === "pink-bird") {
    return (
      <CuteBirdSvg
        bodyColor="#F472B6"
        wingColor="#FBCFE8"
        className="size-10 sm:size-11"
        label={item.name}
      />
    );
  }
  if (item.id === "blue-bird") {
    return (
      <CuteBirdSvg
        bodyColor="#38BDF8"
        wingColor="#BAE6FD"
        className="size-10 sm:size-11"
        label={item.name}
      />
    );
  }

  const filterClass =
    item.id === "blue-chick"
      ? "hue-rotate-[175deg] saturate-150"
      : item.id === "orange-turtle"
        ? "hue-rotate-[-75deg] saturate-150"
        : item.id === "purple-caterpillar"
          ? "hue-rotate-[165deg] saturate-150"
          : "";

  return (
    <span
      role="img"
      aria-label={item.name}
      className={`inline-block text-3xl leading-none select-none sm:text-4xl ${filterClass}`}
    >
      {item.emoji}
    </span>
  );
}

function build20TwinRows(grade: GradeLevel): TwinMatchRow[] {
  const allIds = Object.keys(TWIN_ANIMALS);
  const seed = grade === "1-2" ? 3101 : grade === "3-4" ? 4101 : 5101;
  const optCount = grade === "1-2" ? 3 : 5;

  const base: TwinMatchRow[] = TWIN_MATCH_ROWS.map((row, rIdx) => {
    if (grade === "1-2") {
      // Soal 1-5 pemanasan: pastikan pengecoh berbeda jenis hewan & warna terang agar sangat jelas
      const targetShape = TWIN_ANIMALS[row.targetId]?.shape;
      const clearDistractors = allIds.filter(
        (id) => id !== row.targetId && TWIN_ANIMALS[id]?.shape !== targetShape,
      );
      const picked =
        rIdx < 5
          ? shuffleDeterministic(clearDistractors, seed + rIdx * 17).slice(0, 2)
          : row.optionIds.filter((id) => id !== row.targetId).slice(0, 2);
      const merged = shuffleDeterministic([row.targetId, ...picked], seed + rIdx * 13);
      return { ...row, optionIds: merged };
    }
    if (grade === "5-6") {
      return {
        ...row,
        optionIds: shuffleDeterministic(row.optionIds, seed + rIdx * 19),
      };
    }
    return row;
  });

  const rows: TwinMatchRow[] = [...base];
  const pairDecoys: Array<[string, string]> = [
    ["pink-bird", "blue-bird"],
    ["blue-bird", "pink-bird"],
    ["chick", "blue-chick"],
    ["blue-chick", "chick"],
    ["turtle", "orange-turtle"],
    ["orange-turtle", "turtle"],
    ["caterpillar", "purple-caterpillar"],
    ["purple-caterpillar", "caterpillar"],
    ["hedgehog", "turtle"],
  ];

  for (let i = base.length; i < 20; i += 1) {
    const [targetId, sameShapeDecoy] = pairDecoys[i % pairDecoys.length];
    const targetShape = TWIN_ANIMALS[targetId]?.shape;
    const clearOthers = shuffleDeterministic(
      allIds.filter((id) => id !== targetId && TWIN_ANIMALS[id]?.shape !== targetShape),
      seed + i * 29,
    );
    const others = shuffleDeterministic(
      allIds.filter((id) => id !== targetId && id !== sameShapeDecoy),
      seed + i * 31,
    );
    const useClearOnly = grade === "1-2" ? i < 9 : i < 7;
    const optionPool = useClearOnly
      ? [targetId, ...clearOthers.slice(0, optCount - 1)]
      : [targetId, sameShapeDecoy, ...others.slice(0, optCount - 2)];
    rows.push({
      id: `ck-${grade}-${i + 1}`,
      targetId,
      optionIds: shuffleDeterministic(optionPool, seed + i * 47),
    });
  }

  return rows;
}

interface TwinStage2Question {
  id: string;
  tag: string;
  prompt: string;
  previewIds: string[];
  choices: Array<{ id: string; label: string; animalId?: string }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildTwinStage2Questions(grade: GradeLevel): TwinStage2Question[] {
  if (grade === "1-2") {
    return [
      {
        id: "ck-s2-1",
        tag: "Cek Fakta • Soal 1",
        prompt: "Benar atau Salah: Kedua gambar ini SAMA?",
        previewIds: ["pink-bird", "blue-bird"],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "false",
        okFeedback: "Hebat! Warnanya beda (pink dan biru), jadi tidak sama persis.",
        badFeedback: "Hampir benar! Coba lihat lagi warnanya ya — satu pink, satu biru.",
      },
      {
        id: "ck-s2-2",
        tag: "Cek Fakta • Soal 2",
        prompt: "Benar atau Salah: Kedua gambar ini SAMA?",
        previewIds: ["chick", "chick"],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Hebat! Bentuk dan warnanya sama persis!",
        badFeedback: "Hampir benar! Coba lihat lagi bentuk dan warnanya ya.",
      },
      {
        id: "ck-s2-3",
        tag: "Negasi (BUKAN) • Soal 3",
        prompt: "Mana yang BUKAN berwarna hijau?",
        previewIds: ["turtle", "caterpillar", "hedgehog"],
        choices: [
          { id: "a", label: "Kura-kura Hijau", animalId: "turtle" },
          { id: "b", label: "Ulat Hijau", animalId: "caterpillar" },
          { id: "c", label: "Landak Cokelat", animalId: "hedgehog" },
        ],
        correctId: "c",
        okFeedback: "Hebat! Landak berwarna cokelat, jadi BUKAN hijau.",
        badFeedback: "Hampir benar! Coba lihat lagi warnanya ya — cari yang bukan hijau.",
      },
      {
        id: "ck-s2-4",
        tag: "Negasi (BUKAN) • Soal 4",
        prompt: "Benar atau Salah: Anak Ayam Biru BUKAN berwarna kuning.",
        previewIds: ["blue-chick"],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Hebat! Warnanya biru, jadi memang BUKAN kuning.",
        badFeedback: "Hampir benar! Coba lihat lagi warnanya ya.",
      },
      {
        id: "ck-s2-5",
        tag: "Negasi (BUKAN) • Soal 5",
        prompt: "Mana yang BUKAN kembaran gambar di atas?",
        previewIds: ["pink-bird"],
        choices: [
          { id: "a", label: "Burung Pink", animalId: "pink-bird" },
          { id: "b", label: "Burung Biru", animalId: "blue-bird" },
          { id: "c", label: "Burung Pink", animalId: "pink-bird" },
        ],
        correctId: "b",
        okFeedback: "Hebat! Burung Biru bukan kembaran Burung Pink karena warnanya beda.",
        badFeedback: "Hampir benar! Coba lihat lagi bentuk atau warnanya ya.",
      },
    ];
  }

  const isUpper = grade === "5-6";
  return [
    {
      id: "ck-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: "Cek Fakta: Burung Pink dan Burung Biru memiliki bentuk yang sama, tetapi warnanya berbeda.",
      previewIds: ["pink-bird", "blue-bird"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Keduanya berbentuk burung, tetapi satu pink dan satu biru.",
      badFeedback: "✗ Lihat gambar: keduanya berbentuk burung dengan warna berbeda.",
    },
    {
      id: "ck-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: isUpper
        ? "Cek Fakta Ganda: Kura-kura Oranye berwarna oranye DAN berbentuk kura-kura."
        : "Cek Fakta Ganda: Anak Ayam Kuning berwarna kuning DAN berbentuk anak ayam.",
      previewIds: isUpper ? ["orange-turtle"] : ["chick"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Kedua ciri (warna DAN bentuk) sesuai dengan gambar.",
      badFeedback: "✗ Periksa warna dan bentuknya: keduanya cocok dengan gambar.",
    },
    {
      id: "ck-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih hewan yang BUKAN berwarna hijau!",
      previewIds: ["turtle", "caterpillar", "hedgehog"],
      choices: [
        { id: "a", label: "a. Kura-kura Hijau", animalId: "turtle" },
        { id: "b", label: "b. Ulat Hijau", animalId: "caterpillar" },
        { id: "c", label: "c. Landak Cokelat", animalId: "hedgehog" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Landak berwarna cokelat, jadi BUKAN berwarna hijau.",
      badFeedback: "✗ Kura-kura dan ulat berwarna hijau; cari yang BUKAN hijau.",
    },
    {
      id: "ck-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Anak Ayam Biru BUKAN berwarna kuning.",
      previewIds: ["blue-chick"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Anak Ayam Biru berwarna biru, jadi memang BUKAN kuning.",
      badFeedback: "✗ Karena warnanya biru, pernyataan 'BUKAN kuning' bernilai BENAR.",
    },
    {
      id: "ck-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih hewan yang BUKAN berwarna kuning, TETAPI berbentuk burung!",
      previewIds: ["chick", "blue-bird", "purple-caterpillar"],
      choices: [
        { id: "a", label: "a. Anak Ayam Kuning", animalId: "chick" },
        { id: "b", label: "b. Burung Biru", animalId: "blue-bird" },
        { id: "c", label: "c. Ulat Ungu", animalId: "purple-caterpillar" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Burung Biru bukan berwarna kuning DAN berbentuk burung.",
      badFeedback: "✗ Syaratnya dua: BUKAN kuning DAN berbentuk burung.",
    },
  ];
}

export function CariKembaranMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: CariKembaranMissionProps) {
  const [rows, setRows] = useState<TwinMatchRow[]>(() => build20TwinRows(gradeLevel));
  const [stage2Questions, setStage2Questions] = useState<TwinStage2Question[]>(() =>
    buildTwinStage2Questions(gradeLevel),
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [chosenOptIdx, setChosenOptIdx] = useState<number | null>(null);
  const [wrongOptIdx, setWrongOptIdx] = useState<number | null>(null);
  const [chosenS2Id, setChosenS2Id] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [showSimpleHint, setShowSimpleHint] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [streak, setStreak] = useState(0);
  const [correctBurstKey, setCorrectBurstKey] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["cari-kembaran"] ?? 0,
  );

  useEffect(() => {
    setRows(build20TwinRows(gradeLevel));
    setStage2Questions(buildTwinStage2Questions(gradeLevel));
    setStepIdx(0);
    setChosenOptIdx(null);
    setWrongOptIdx(null);
    setChosenS2Id(null);
    setStatus("idle");
    setWrongMsg(null);
    setShowSimpleHint(false);
    setScore(0);
    setCombo(1);
    setStreak(0);
  }, [gradeLevel]);

  const stage1Count = rows.length;
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentRow = !isStage2 ? rows[stepIdx] : null;
  const currentS2 = isStage2 ? stage2Questions[stepIdx - stage1Count] : null;
  const isLastStep = stepIdx === totalSteps - 1;
  const isStageEndCelebration =
    status === "correct" && (stepIdx + 1 === stage1Count || isLastStep);
  const progressPct = Math.round(
    ((stepIdx + (status === "correct" ? 1 : 0)) / totalSteps) * 100,
  );

  if (!currentRow && !currentS2) return null;

  const handleOptionClick = (optionId: string, optionIdx: number) => {
    if (!currentRow || status === "correct") return;
    playNodeClickSound(soundMuted);
    const targetItem = TWIN_ANIMALS[currentRow.targetId];
    const chosenItem = TWIN_ANIMALS[optionId];
    if (!targetItem || !chosenItem) return;

    const isExactMatch =
      chosenItem.shape === targetItem.shape && chosenItem.color === targetItem.color;

    if (isExactMatch) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setWrongOptIdx(null);
      setWrongMsg(null);
      setStatus("correct");
      setChosenOptIdx(optionIdx);
      setCorrectBurstKey((k) => k + 1);
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (stepIdx + 1 === stage1Count || isLastStep) {
        playWinSound(soundMuted, isLastStep);
      } else {
        playStreakChimeSound(soundMuted, nextStreak);
      }
    } else {
      playSoftBoopSound(soundMuted);
      onWrongAttempt();
      setCombo(1);
      setStreak(0);
      setWrongOptIdx(optionIdx);
      setStatus("wrong");
      setWrongMsg(
        gradeLevel === "1-2"
          ? "Hampir benar! Coba lihat lagi bentuk atau warnanya ya."
          : "Belum sama persis, cek lagi bentuk & warnanya ya!",
      );
    }
  };

  const handleStage2Click = (choiceId: string) => {
    if (!currentS2 || status === "correct") return;
    playNodeClickSound(soundMuted);
    setChosenS2Id(choiceId);
    if (choiceId === currentS2.correctId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus("correct");
      setWrongMsg(null);
      setCorrectBurstKey((k) => k + 1);
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLastStep) {
        playWinSound(soundMuted, true);
      } else {
        playStreakChimeSound(soundMuted, nextStreak);
      }
    } else {
      playSoftBoopSound(soundMuted);
      onWrongAttempt();
      setCombo(1);
      setStreak(0);
      setStatus("wrong");
      setWrongMsg(currentS2.badFeedback);
    }
  };

  const handleNextOrFinish = () => {
    if (isLastStep) {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const finalScore = Math.max(score, 400) + bonus;
      const saved = saveGameBestScore("cari-kembaran", finalScore);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:cari-kembaran:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score: finalScore }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    } else {
      setStepIdx((i) => i + 1);
      setChosenOptIdx(null);
      setWrongOptIdx(null);
      setChosenS2Id(null);
      setStatus("idle");
      setWrongMsg(null);
    }
  };

  const jumpToStage = (targetIdx: number) => {
    setStepIdx(targetIdx);
    setChosenOptIdx(null);
    setWrongOptIdx(null);
    setChosenS2Id(null);
    setStatus("idle");
    setWrongMsg(null);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl p-1 sm:p-2">
      {/* Lightweight Three.js Taman Hijau Particle Layer */}
      <MissionGardenCanvas3D correctBurstKey={correctBurstKey} />

      <div className="relative z-10 space-y-4">
      {/* Stage Stepper (Unlocked / Bebas Pilih) */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <button
          type="button"
          onClick={() => jumpToStage(0)}
          className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            !isStage2
              ? "border-emerald-400 bg-emerald-100 text-emerald-900 shadow-xs ring-2 ring-emerald-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {isStage2 && <Check className="h-3.5 w-3.5" />}
          Tahap 1: 20 Soal Kembaran
        </button>
        <span className="text-slate-400">→</span>
        <button
          type="button"
          onClick={() => jumpToStage(stage1Count)}
          className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            isStage2
              ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
              : "border-purple-200 bg-purple-50 text-purple-700"
          }`}
        >
          Tahap 2: Cek Fakta &amp; Negasi
        </button>
      </div>

      {/* Progress & Score Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 ring-1 ring-emerald-200">
            {isStage2
              ? `Tahap 2 • Soal ${stepIdx - stage1Count + 1} / ${stage2Questions.length}`
              : `Soal ${stepIdx + 1} / ${stage1Count}`}
          </span>

          <button
            type="button"
            onClick={() => setShowSimpleHint((v) => !v)}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold transition ${
              showSimpleHint
                ? "border-amber-400 bg-amber-100 text-amber-900"
                : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Lightbulb className="size-3.5 text-amber-600" />
            Petunjuk 💡
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {streak >= 2 && (
            <span
              key={`streak-${streak}`}
              className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-1 text-white shadow-xs"
            >
              🔥 Streak x{streak}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
              combo > 1
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <Flame className="size-3.5" />
            x{combo}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700 ring-1 ring-indigo-200">
            <Sparkles className="size-3.5" />
            {score}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3.5 text-amber-500" />
            Best {Math.max(bestScore, score)}
          </span>
        </div>
      </div>

      {/* Petunjuk Sederhana */}
      {showSimpleHint && (
        <div className="animate-slide-fade-in flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-2.5 text-xs font-bold text-amber-950 shadow-xs sm:text-sm">
          <Lightbulb className="size-4 shrink-0 text-amber-600" />
          <span>
            Lihat <strong>bentuknya</strong> dulu, lalu lihat <strong>warnanya</strong>!
          </span>
        </div>
      )}

      {/* Smooth Animated Gradient Progress Bar */}
      <div className="space-y-2">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-500 transition-all duration-500 ease-out"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
        <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
          {Array.from({ length: totalSteps }, (_, idx) => (
            <div
              key={`ck-dot-${idx}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx < stepIdx || (idx === stepIdx && status === "correct")
                  ? "bg-emerald-500"
                  : idx === stepIdx
                    ? idx >= stage1Count
                      ? "bg-purple-600"
                      : "bg-indigo-600"
                    : idx >= stage1Count
                      ? "bg-purple-100"
                      : "bg-slate-200"
              }`}
            />
          ))}
        </div>
      </div>

      {!isStage2 && currentRow ? (
        <div
          key={currentRow.id}
          className={`animate-slide-fade-in flex flex-col gap-3 rounded-2xl border-2 p-4 transition sm:flex-row sm:items-center ${
            status === "correct"
              ? "border-emerald-400 bg-emerald-50/70 shadow-sm"
              : status === "wrong"
                ? "animate-gentle-shake border-rose-300 bg-rose-50/60"
                : "border-slate-200 bg-white/95 shadow-xs"
          }`}
        >
          <div
            className={`animate-target-pulse-glow flex shrink-0 items-center justify-center gap-2.5 rounded-2xl border-2 border-b-4 px-4 py-3.5 transition-all sm:w-36 sm:flex-col sm:gap-2 ${
              status === "correct"
                ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                : "border-amber-400 border-b-amber-600 bg-gradient-to-b from-amber-50 via-white to-sky-50"
            }`}
          >
            <span className="rounded-full bg-sky-700 px-3 py-1 text-xs font-black tracking-wider text-amber-200 shadow-xs">
              {gradeLevel === "1-2" ? "CONTOH" : "TARGET"}
            </span>
            {TWIN_ANIMALS[currentRow.targetId] && (
              <TwinAnimalIcon item={TWIN_ANIMALS[currentRow.targetId]} />
            )}
          </div>

          <div
            className={`grid flex-1 gap-3 ${
              currentRow.optionIds.length === 3 ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-5"
            }`}
          >
            {currentRow.optionIds.map((optId, optIdx) => {
              const optItem = TWIN_ANIMALS[optId];
              if (!optItem) return null;
              const isChosenCorrect = status === "correct" && chosenOptIdx === optIdx;
              const isChosenWrong = status === "wrong" && wrongOptIdx === optIdx;

              return (
                <button
                  key={`${currentRow.id}-opt-${optIdx}`}
                  type="button"
                  disabled={status === "correct"}
                  onClick={() => handleOptionClick(optId, optIdx)}
                  aria-label={optItem.name}
                  className={`relative flex min-h-[88px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-b-4 p-3 shadow-sm transition-all duration-200 hover:-translate-y-1 active:scale-95 disabled:cursor-default ${
                    isChosenCorrect
                      ? "animate-pop-in scale-105 border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-100 to-amber-50 ring-4 ring-emerald-300"
                      : isChosenWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                        : status === "correct"
                          ? "border-slate-200 border-b-slate-300 bg-slate-50 opacity-55"
                          : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 hover:border-indigo-400"
                  }`}
                >
                  <TwinAnimalIcon item={optItem} />
                  {isChosenCorrect && (
                    <>
                      <span
                        aria-hidden="true"
                        className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                      />
                      <span className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                        <Check className="size-3.5 stroke-[3]" />
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : currentS2 ? (
        <div key={currentS2.id} className="animate-slide-fade-in space-y-4">
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/80 via-white to-emerald-50/40 p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                {currentS2.tag}
              </span>
            </div>
            <div className="mb-3 flex flex-wrap items-center justify-center gap-3">
              {currentS2.previewIds.map((pid) => {
                const it = TWIN_ANIMALS[pid];
                if (!it) return null;
                return (
                  <div
                    key={`p-${pid}`}
                    className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-xs"
                  >
                    <TwinAnimalIcon item={it} />
                    <span className="text-[11px] font-extrabold text-slate-700">
                      {it.name}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-center text-sm font-extrabold text-slate-900 sm:text-base">
              {currentS2.prompt}
            </p>
          </div>

          <div
            className={`grid gap-3 ${
              currentS2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
            }`}
          >
            {currentS2.choices.map((ch) => {
              const isSelected = chosenS2Id === ch.id;
              const isCorrect = status === "correct" && ch.id === currentS2.correctId;
              const isWrong = status === "wrong" && isSelected;
              const animal = ch.animalId ? TWIN_ANIMALS[ch.animalId] : null;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={status === "correct"}
                  onClick={() => handleStage2Click(ch.id)}
                  className={`relative flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {animal && <TwinAnimalIcon item={animal} />}
                  <div className="flex items-center gap-1.5 text-sm">
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
                  </div>
                  {isCorrect && (
                    <span
                      aria-hidden="true"
                      className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {status === "correct" && (
        <div className="animate-pop-in relative overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
          {isStageEndCelebration && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {CONFETTI_COLORS.map((color, idx) => (
                <span
                  key={`conf-${idx}`}
                  style={{
                    left: `${10 + idx * 15}%`,
                    backgroundColor: color,
                    animationDelay: `${idx * 0.08}s`,
                  }}
                  className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                />
              ))}
            </div>
          )}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
              <span>
                {isStage2 && currentS2
                  ? currentS2.okFeedback
                  : "Hebat! Bentuk dan warnanya sama persis!"}
              </span>
            </div>
            {isStageEndCelebration && (
              <div className="flex items-center gap-1" aria-label="Bintang pencapaian">
                {[0, 1, 2].map((sIdx) => (
                  <span
                    key={`star-rev-${sIdx}`}
                    style={{ animationDelay: `${sIdx * 0.16}s` }}
                    className="animate-star-reveal text-lg"
                  >
                    ⭐
                  </span>
                ))}
              </div>
            )}
          </div>
          {gradeLevel === "1-2" && (
            <p className="relative z-10 mt-2 rounded-xl bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
              💡 <strong>Tahukah Kamu?</strong> Di koding Python, mencari gambar yang sama persis
              ditulis dengan tanda <code className="font-mono font-bold">==</code>!
            </p>
          )}
        </div>
      )}

      {wrongMsg && status === "wrong" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-2.5 text-center text-xs font-bold text-rose-800 sm:text-sm">
          <p>{wrongMsg}</p>
          <p className="mt-1 text-[11px] font-semibold text-amber-800">
            Petunjuk beda: cek jenis hewan dan warnanya satu per satu ya!
          </p>
        </div>
      )}

      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {status === "correct" ? (
          <button
            type="button"
            onClick={handleNextOrFinish}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
          >
            {isLastStep ? (
              <>
                <Sparkles className="size-4" />
                Selesai &amp; Ambil Bintang!
              </>
            ) : stepIdx + 1 === stage1Count ? (
              <>
                Lanjut ke Tahap 2: Cek Fakta &amp; Negasi
                <ChevronRight className="size-4" />
              </>
            ) : (
              <>
                Lanjut Soal Berikutnya
                <ChevronRight className="size-4" />
              </>
            )}
          </button>
        ) : status === "wrong" ? (
          <button
            type="button"
            onClick={() => {
              setStatus("idle");
              setWrongOptIdx(null);
              setWrongMsg(null);
            }}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition"
          >
            <RotateCcw className="size-4" />
            Coba Lagi
          </button>
        ) : (
          <p className="text-center text-xs font-semibold text-slate-500">
            Pilih jawaban yang tepat di atas ya!
          </p>
        )}
      </div>
      </div>
    </div>
  );
}
