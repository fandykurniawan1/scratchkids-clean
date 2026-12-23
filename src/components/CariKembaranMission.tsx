import { useState } from "react";
import { Check, Flame, Shuffle, Sparkles, Trophy } from "lucide-react";
import {
  TWIN_ANIMALS,
  TWIN_MATCH_ROWS,
  type TwinAnimalItem,
  type TwinMatchRow,
} from "@/data/logicData";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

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
      {/* Tail */}
      <path d="M10 30L4 23L13 24L8 34L10 30Z" fill={wingColor} />
      {/* Body */}
      <ellipse cx="32" cy="34" rx="18" ry="16" fill={bodyColor} stroke="#334155" strokeWidth="2.2" />
      {/* Crest */}
      <path d="M30 18C29 12 34 10 36 15C38 11 41 13 38 18" fill={wingColor} stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      {/* Wing */}
      <ellipse cx="27" cy="36" rx="9" ry="6.5" transform="rotate(-10 27 36)" fill={wingColor} stroke="#334155" strokeWidth="1.8" />
      {/* Eye */}
      <circle cx="40" cy="28" r="3.2" fill="#0F172A" />
      <circle cx="41" cy="27" r="1.1" fill="#FFFFFF" />
      {/* Cheek */}
      <circle cx="37" cy="34" r="2.6" fill="#FDA4AF" opacity="0.7" />
      {/* Beak */}
      <polygon points="48,30 58,33 48,37" fill="#FBBF24" stroke="#92400E" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Legs */}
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

  // Distinct hue-rotate filter for same-shape, different-color decoys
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

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateExtraChallengeRows(): TwinMatchRow[] {
  const configs: { targetId: string; decoyId: string; others: string[] }[] = [
    { targetId: "pink-bird", decoyId: "blue-bird", others: ["chick", "turtle"] },
    { targetId: "chick", decoyId: "blue-chick", others: ["hedgehog", "caterpillar"] },
    { targetId: "turtle", decoyId: "orange-turtle", others: ["pink-bird", "chick"] },
    { targetId: "caterpillar", decoyId: "purple-caterpillar", others: ["hedgehog", "turtle"] },
    { targetId: "pink-bird", decoyId: "blue-bird", others: ["caterpillar", "hedgehog"] },
  ];

  return shuffleArray(configs).map((cfg, idx) => {
    // Include TWO identical targets + 1 same-shape different-color decoy + 2 other animals
    const options = shuffleArray([cfg.targetId, cfg.targetId, cfg.decoyId, ...cfg.others]);
    return {
      id: `extra-${idx}-${Date.now()}`,
      targetId: cfg.targetId,
      optionIds: options,
    };
  });
}

export function CariKembaranMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: CariKembaranMissionProps) {
  const [rows, setRows] = useState<TwinMatchRow[]>(() => {
    if (gradeLevel === "1-2") {
      return TWIN_MATCH_ROWS.map((row) => {
        const distractors = row.optionIds.filter((id) => id !== row.targetId).slice(0, 2);
        const targetIdx = row.optionIds.indexOf(row.targetId);
        const reduced =
          targetIdx % 2 === 0
            ? [row.targetId, ...distractors]
            : [distractors[0], row.targetId, distractors[1]];
        return { ...row, optionIds: reduced };
      });
    }
    if (gradeLevel === "5-6") {
      return TWIN_MATCH_ROWS.map((row, rIdx) => ({
        ...row,
        optionIds: shuffleDeterministic(row.optionIds, rIdx + 19),
      }));
    }
    return TWIN_MATCH_ROWS;
  });
  const [isExtraMode, setIsExtraMode] = useState(false);
  const [solvedRowIds, setSolvedRowIds] = useState<string[]>([]);
  const [solvedChoiceKey, setSolvedChoiceKey] = useState<Record<string, number>>({});
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [shakeRowId, setShakeRowId] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["cari-kembaran"] ?? 0,
  );

  const allSolved = solvedRowIds.length === rows.length;

  const handleOptionClick = (row: TwinMatchRow, optionId: string, optionIdx: number) => {
    // Prevent duplicate scoring on already-solved rows
    if (solvedRowIds.includes(row.id)) return;

    const targetItem = TWIN_ANIMALS[row.targetId];
    const chosenItem = TWIN_ANIMALS[optionId];
    if (!targetItem || !chosenItem) return;

    // Strict == check: BOTH shape AND color must match!
    const isExactMatch =
      chosenItem.shape === targetItem.shape && chosenItem.color === targetItem.color;

    if (isExactMatch) {
      playNodeClickSound(soundMuted);
      setWrongMsg(null);
      setShakeRowId(null);

      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => c + 1);
      setSolvedChoiceKey((prev) => ({ ...prev, [row.id]: optionIdx }));

      const nextSolved = [...solvedRowIds, row.id];
      setSolvedRowIds(nextSolved);

      if (nextSolved.length === rows.length) {
        const saved = saveGameBestScore("cari-kembaran", nextScore);
        setBestScore(saved.bestScore);
      }
    } else {
      playLockedSound(soundMuted);
      onWrongAttempt();
      setCombo(1);
      setShakeRowId(row.id);
      setShakeKey((k) => k + 1);
      setWrongMsg("Belum sama persis, cek lagi bentuk & warnanya ya!");
    }
  };

  const handleStartExtraMode = () => {
    playNodeClickSound(soundMuted);
    setIsExtraMode(true);
    setRows(generateExtraChallengeRows());
    setSolvedRowIds([]);
    setSolvedChoiceKey({});
    setWrongMsg(null);
    setShakeRowId(null);
  };

  return (
    <div className="space-y-4">
      {/* Progress & Score Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 ring-1 ring-emerald-200">
          {solvedRowIds.length} / {rows.length} Kembaran Ditemukan
        </span>

        <div className="flex items-center gap-1.5">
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

      {isExtraMode && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-bold text-indigo-800">
          ✨ Tantangan Ekstra: Awas ada hewan yang bentuknya sama tapi warnanya beda!
        </div>
      )}

      {/* 5 Rows: TARGET Left + 5 Glossy Animal Buttons Right */}
      <div className="space-y-3">
        {rows.map((row) => {
          const targetItem = TWIN_ANIMALS[row.targetId];
          const isRowSolved = solvedRowIds.includes(row.id);
          const isShaking = shakeRowId === row.id;

          if (!targetItem) return null;

          return (
            <div
              key={isShaking ? `${row.id}-${shakeKey}` : row.id}
              className={`flex flex-col gap-2.5 rounded-2xl border-2 p-3 transition sm:flex-row sm:items-center sm:gap-3 ${
                isRowSolved
                  ? "border-emerald-400 bg-emerald-50/60 shadow-sm"
                  : isShaking
                    ? "animate-gentle-shake border-amber-400 bg-amber-50/50"
                    : "border-slate-200 bg-white shadow-xs"
              }`}
            >
              {/* Glossy TARGET Card */}
              <div className="flex shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-indigo-300 border-b-4 border-b-indigo-400 bg-gradient-to-b from-indigo-50 to-white px-3 py-2 shadow-sm sm:w-28 sm:flex-col sm:gap-1">
                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                  TARGET
                </span>
                <TwinAnimalIcon item={targetItem} />
              </div>

              {/* 5 Glossy Animal Option Buttons */}
              <div className="grid flex-1 grid-cols-5 gap-1.5 sm:gap-2">
                {row.optionIds.map((optId, optIdx) => {
                  const optItem = TWIN_ANIMALS[optId];
                  if (!optItem) return null;

                  const isChosenCorrect = isRowSolved && solvedChoiceKey[row.id] === optIdx;

                  return (
                    <button
                      key={`${row.id}-opt-${optIdx}`}
                      type="button"
                      disabled={isRowSolved}
                      onClick={() => handleOptionClick(row, optId, optIdx)}
                      aria-label={optItem.name}
                      className={`relative flex min-h-[56px] cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 p-1.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:translate-y-0.5 active:scale-95 disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:scale-100 ${
                        isChosenCorrect
                          ? "scale-105 border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-100 to-amber-50 ring-4 ring-emerald-300"
                          : isRowSolved
                            ? "border-slate-200 border-b-slate-300 bg-slate-50 opacity-55"
                            : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 hover:border-indigo-400"
                      }`}
                    >
                      <TwinAnimalIcon item={optItem} />
                      {isChosenCorrect && (
                        <span className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                          <Check className="size-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {wrongMsg && (
        <p className="text-center text-xs font-bold text-amber-700 sm:text-sm">{wrongMsg}</p>
      )}

      {/* Python == Explanation & Extra Challenge Button */}
      {allSolved && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Keren! Mencari gambar yang sama persis di dalam barisan seperti ini di Python
              ditulis dengan operator{" "}
              <code className="rounded bg-white/90 px-1.5 py-0.5 font-mono text-xs font-bold text-indigo-700">
                ==
              </code>
              , misalnya{" "}
              <code className="rounded bg-white/90 px-1.5 py-0.5 font-mono text-xs font-bold text-indigo-700">
                if hewan == target:
              </code>
              .
            </p>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleStartExtraMode}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <Shuffle className="size-4" />
              Tantangan Ekstra (Acak)
            </button>
          </div>
        </div>
      )}

      {/* Sticky Primary CTA */}
      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {!allSolved ? (
          <div className="space-y-1">
            <p className="text-center text-xs font-semibold text-slate-500">
              Temukan semua {rows.length} kembaran hewan di atas dulu ya!
            </p>
            <button
              type="button"
              disabled
              className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border-b-4 border-slate-300 bg-slate-200 px-5 py-2.5 text-sm font-extrabold text-slate-500"
            >
              Selesai &amp; Ambil Bintang!
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              const saved = saveGameBestScore("cari-kembaran", score);
              setBestScore(saved.bestScore);
              onAllSolved();
            }}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <Sparkles className="size-4" />
            Selesai &amp; Ambil Bintang!
          </button>
        )}
      </div>
    </div>
  );
}
