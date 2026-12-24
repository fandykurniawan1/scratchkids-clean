import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Delete,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { loadGameBestScores, saveGameBestScore, type GameId } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

export interface CipherEntryItem {
  letter: string;
  label: string;
}

export interface CipherWordItem {
  id: string;
  letters: string[];
  word: string;
}

export interface CipherBonusItem {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}

interface WordCipherMissionProps {
  gameId: GameId;
  tableTitle: string;
  entries: CipherEntryItem[];
  words: CipherWordItem[];
  bonusQuestions: CipherBonusItem[];
  reflectionBanner: ReactNode;
  renderSymbol: (letter: string, className?: string) => ReactNode;
  showSecretSentenceBanner?: boolean;
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const BONUS_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  "Negasi • Cek Fakta": "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  "Aturan DAN": "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
  "Pola Huruf": "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
};

export function WordCipherMission({
  gameId,
  tableTitle,
  entries,
  words,
  bonusQuestions,
  reflectionBanner,
  renderSymbol,
  showSecretSentenceBanner = false,
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: WordCipherMissionProps) {
  const activeWords = gradeLevel === "1-2" ? words.slice(0, 4) : words;
  const activeBonusQuestions = (
    gradeLevel === "1-2" ? bonusQuestions.slice(0, 2) : bonusQuestions
  ).map((bq, qIdx) =>
    gradeLevel === "5-6"
      ? { ...bq, options: shuffleDeterministic(bq.options, qIdx + 149) }
      : bq,
  );

  const [stage, setStage] = useState<"words" | "bonus">("words");
  const [wordIdx, setWordIdx] = useState(0);
  const [solvedWordIds, setSolvedWordIds] = useState<string[]>([]);
  const [slots, setSlots] = useState<(string | null)[]>(() =>
    Array.from({ length: activeWords[0]?.letters.length ?? 4 }, () => null),
  );
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [wrongSlotIndices, setWrongSlotIndices] = useState<number[]>([]);
  const [wordStatus, setWordStatus] = useState<"playing" | "wrong" | "correct">("playing");
  const [wordHint, setWordHint] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()[gameId] ?? 0);
  const [showSentenceBurst, setShowSentenceBurst] = useState(false);

  // Stage 2: Bonus Logic Questions
  const [bonusIdx, setBonusIdx] = useState(0);
  const [selectedBonusId, setSelectedBonusId] = useState<string | null>(null);
  const [bonusStatus, setBonusStatus] = useState<"idle" | "correct" | "wrong">("idle");

  const challenge = activeWords[wordIdx] ?? activeWords[0];
  const wordLen = challenge.letters.length;
  const allSlotsFilled = slots.length === wordLen && slots.every((s) => s !== null);
  const isLastWord = wordIdx === activeWords.length - 1;

  const initSlotsForIndex = useCallback(
    (idx: number) => {
      const len = activeWords[idx]?.letters.length ?? 4;
      setSlots(Array.from({ length: len }, () => null));
      setActiveSlotIdx(0);
      setWrongSlotIndices([]);
      setWordStatus("playing");
      setWordHint(null);
    },
    [activeWords],
  );

  const handlePlaceLetter = useCallback(
    (char: string) => {
      if (stage !== "words" || wordStatus === "correct") return;
      const lower = char.toLowerCase();
      if (!/^[a-z]$/.test(lower)) return;

      playNodeClickSound(soundMuted);
      setWordStatus("playing");
      setWordHint(null);

      setSlots((prev) => {
        const next = [...prev];
        const targetIdx =
          prev[activeSlotIdx] === null
            ? activeSlotIdx
            : prev.findIndex((s) => s === null) !== -1
              ? prev.findIndex((s) => s === null)
              : activeSlotIdx;
        next[targetIdx] = lower;

        const nextEmpty = next.findIndex((s, i) => s === null && i > targetIdx);
        if (nextEmpty !== -1) {
          setActiveSlotIdx(nextEmpty);
        } else {
          const anyEmpty = next.findIndex((s) => s === null);
          if (anyEmpty !== -1) setActiveSlotIdx(anyEmpty);
          else setActiveSlotIdx(Math.min(next.length - 1, targetIdx + 1));
        }

        setWrongSlotIndices((w) => w.filter((idx) => idx !== targetIdx));
        return next;
      });
    },
    [stage, wordStatus, activeSlotIdx, soundMuted],
  );

  const handleBackspace = useCallback(() => {
    if (stage !== "words" || wordStatus === "correct") return;
    setWordStatus("playing");
    setWordHint(null);

    setSlots((prev) => {
      const next = [...prev];
      if (next[activeSlotIdx] !== null) {
        next[activeSlotIdx] = null;
        return next;
      }
      for (let i = activeSlotIdx - 1; i >= 0; i--) {
        if (next[i] !== null) {
          next[i] = null;
          setActiveSlotIdx(i);
          break;
        }
      }
      return next;
    });
  }, [stage, wordStatus, activeSlotIdx]);

  const handleCheckWord = useCallback(() => {
    if (stage !== "words" || wordStatus === "correct" || !allSlotsFilled) return;

    const wrongIndices: number[] = [];
    challenge.letters.forEach((expectedLetter, idx) => {
      if (slots[idx] !== expectedLetter) {
        wrongIndices.push(idx);
      }
    });

    if (wrongIndices.length === 0) {
      playNodeClickSound(soundMuted);
      setWordStatus("correct");
      setWrongSlotIndices([]);
      setWordHint(null);
      setScore((s) => s + 100 * combo);
      setCombo((c) => c + 1);
      setSolvedWordIds((prev) => (prev.includes(challenge.id) ? prev : [...prev, challenge.id]));
      if (isLastWord && showSecretSentenceBanner) {
        setShowSentenceBurst(true);
      }
    } else {
      playLockedSound(soundMuted);
      onWrongAttempt();
      setWordStatus("wrong");
      setWrongSlotIndices(wrongIndices);
      setShakeKey((k) => k + 1);
      setCombo(1);
      setActiveSlotIdx(wrongIndices[0]);
      setWordHint(
        `Kotak ke-${wrongIndices.map((i) => i + 1).join(", ")} belum tepat — cek simbolnya di tabel atas ya!`,
      );
    }
  }, [
    stage,
    wordStatus,
    allSlotsFilled,
    challenge.id,
    challenge.letters,
    slots,
    soundMuted,
    combo,
    isLastWord,
    showSecretSentenceBanner,
    onWrongAttempt,
  ]);

  // Laptop keyboard support for Stage 1
  useEffect(() => {
    if (stage !== "words") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Enter") {
        if (wordStatus === "correct") {
          if (isLastWord) {
            setStage("bonus");
          } else {
            const nextIdx = wordIdx + 1;
            setWordIdx(nextIdx);
            initSlotsForIndex(nextIdx);
          }
        } else if (allSlotsFilled) {
          handleCheckWord();
        }
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handlePlaceLetter(e.key);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    stage,
    wordStatus,
    isLastWord,
    wordIdx,
    allSlotsFilled,
    handleBackspace,
    handleCheckWord,
    handlePlaceLetter,
    initSlotsForIndex,
  ]);

  const handleNextWordOrBonus = () => {
    playNodeClickSound(soundMuted);
    if (isLastWord) {
      setStage("bonus");
    } else {
      const nextIdx = wordIdx + 1;
      setWordIdx(nextIdx);
      initSlotsForIndex(nextIdx);
    }
  };

  // Stage 2 handlers
  const bonusQ = activeBonusQuestions[bonusIdx];
  const isLastBonus = bonusIdx === activeBonusQuestions.length - 1;

  const handleCheckBonus = () => {
    if (!selectedBonusId || bonusStatus === "correct" || !bonusQ) return;
    if (selectedBonusId === bonusQ.correctOptionId) {
      playNodeClickSound(soundMuted);
      setBonusStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => c + 1);
      if (isLastBonus) {
        const saved = saveGameBestScore(gameId, nextScore);
        setBestScore(saved.bestScore);
      }
    } else {
      playLockedSound(soundMuted);
      setBonusStatus("wrong");
      setCombo(1);
      onWrongAttempt();
    }
  };

  const handleNextBonusOrFinish = () => {
    if (isLastBonus) {
      const saved = saveGameBestScore(gameId, score);
      setBestScore(saved.bestScore);
      onAllSolved();
    } else {
      setBonusIdx((i) => i + 1);
      setSelectedBonusId(null);
      setBonusStatus("idle");
    }
  };

  const allWordsSolved = solvedWordIds.length === activeWords.length;

  return (
    <div className="space-y-4">
      {showSecretSentenceBanner && (
        <RewardStar3D
          active={showSentenceBurst}
          label="Kalimat Rahasia Terbuka!"
          onComplete={() => setShowSentenceBurst(false)}
        />
      )}

      {/* Score & Combo Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {stage === "words"
            ? `Kata ${wordIdx + 1} / ${activeWords.length}`
            : `Bonus Logika ${bonusIdx + 1} / ${activeBonusQuestions.length}`}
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

      {/* Glossy Reference Table (grid-cols-4 sm:grid-cols-8) */}
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-b from-indigo-50/70 to-white p-3 shadow-xs">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
          {tableTitle}
        </p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {entries.map((entry) => (
            <div
              key={entry.letter}
              title={entry.label}
              className="flex flex-col items-center rounded-xl border border-slate-200 border-b-[3px] border-b-indigo-200 bg-white p-2 text-center shadow-xs"
            >
              {renderSymbol(entry.letter, "size-9 sm:size-10")}
              <span className="mt-1 inline-flex size-6 items-center justify-center rounded-full bg-indigo-600 font-mono text-xs font-extrabold text-white shadow-xs">
                {entry.letter}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Secret Sentence Banner (used in Sandi Cupcake) */}
      {showSecretSentenceBanner && (
        <div
          className={`rounded-2xl border p-3.5 transition-all ${
            allWordsSolved
              ? "border-amber-300 bg-gradient-to-r from-amber-50 via-rose-50 to-emerald-50 shadow-sm"
              : "border-rose-200 bg-rose-50/60"
          }`}
        >
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
            Kalimat Rahasia
          </p>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {activeWords.map((w) => {
              const unlocked = solvedWordIds.includes(w.id);
              return (
                <span
                  key={w.id}
                  className={`rounded-xl px-3 py-1 font-mono text-sm font-extrabold transition-all sm:text-base ${
                    unlocked
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "border border-dashed border-rose-300 bg-white/80 text-rose-300"
                  }`}
                >
                  {unlocked ? w.word : "____"}
                </span>
              );
            })}
          </div>
          {allWordsSolved && (
            <p className="mt-2 text-xs font-extrabold text-emerald-700 sm:text-sm">
              ✨ Kalimat lengkap: &quot;{activeWords.map((w) => w.word).join(" ")}&quot;
            </p>
          )}
        </div>
      )}

      {stage === "words" ? (
        <>
          {/* Word Translation Card */}
          <div className="rounded-2xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/80 to-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                {challenge.letters.map((symLetter, idx) => (
                  <div
                    key={`${challenge.id}-sym-${idx}`}
                    className={`flex size-14 items-center justify-center rounded-2xl border-2 border-sky-200 bg-white p-1.5 shadow-sm transition-all duration-700 sm:size-16 ${
                      wordStatus === "correct"
                        ? "scale-105 border-emerald-400 bg-emerald-50"
                        : ""
                    }`}
                  >
                    {renderSymbol(symLetter, "size-10 sm:size-11")}
                  </div>
                ))}
              </div>

              <span className="px-1 text-2xl font-extrabold text-slate-600">=</span>

              {/* Letter Boxes */}
              <div key={shakeKey} className="flex items-center gap-1.5 sm:gap-2">
                {slots.map((val, idx) => {
                  const isWrong = wrongSlotIndices.includes(idx);
                  const isActive = activeSlotIdx === idx && wordStatus !== "correct";
                  return (
                    <button
                      key={`${challenge.id}-slot-${idx}`}
                      type="button"
                      disabled={wordStatus === "correct"}
                      onClick={() => {
                        if (val !== null) {
                          setSlots((prev) => {
                            const next = [...prev];
                            next[idx] = null;
                            return next;
                          });
                        }
                        setActiveSlotIdx(idx);
                        setWrongSlotIndices((w) => w.filter((i) => i !== idx));
                      }}
                      aria-label={`Kotak huruf ke-${idx + 1}`}
                      className={`flex size-12 cursor-pointer items-center justify-center rounded-xl border-2 border-b-4 font-mono text-xl font-extrabold uppercase transition sm:size-14 sm:text-2xl ${
                        isWrong
                          ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900 ring-2 ring-amber-300"
                          : wordStatus === "correct"
                            ? "scale-105 border-emerald-500 border-b-emerald-700 bg-emerald-500 text-white shadow-md"
                            : isActive
                              ? "border-indigo-500 border-b-indigo-700 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-300"
                              : val !== null
                                ? "border-sky-400 border-b-sky-600 bg-white text-slate-900"
                                : "border-dashed border-slate-300 bg-slate-50 text-slate-300"
                      }`}
                    >
                      {val ?? "_"}
                    </button>
                  );
                })}
              </div>
            </div>

            {wordHint && (
              <p className="mt-3 text-center text-xs font-bold text-amber-700 sm:text-sm">
                {wordHint}
              </p>
            )}

            {wordStatus === "correct" && (
              <div className="mt-3 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  Hebat! Kata &quot;{challenge.word}&quot; benar!
                </span>
              </div>
            )}
          </div>

          {/* Sticky Letter Tray + Primary CTA */}
          <div className="sticky bottom-0 z-20 space-y-2.5 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {wordStatus !== "correct" ? (
              <>
                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9 sm:gap-2">
                  {entries.map((entry) => (
                    <button
                      key={entry.letter}
                      type="button"
                      onClick={() => handlePlaceLetter(entry.letter)}
                      className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-b-[3px] border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 font-mono text-lg font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95"
                    >
                      {entry.letter}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Hapus huruf"
                    className="col-span-2 flex min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-xl border-b-[3px] border-slate-400 bg-gradient-to-b from-slate-100 to-slate-200 text-xs font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-200 active:translate-y-0.5 sm:col-span-1"
                  >
                    <Delete className="size-4" />
                    <span className="sm:hidden">Hapus</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!allSlotsFilled}
                  onClick={handleCheckWord}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:hover:translate-y-0"
                >
                  {allSlotsFilled ? "Cek Kata" : `Isi semua ${wordLen} kotak huruf dulu ya!`}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleNextWordOrBonus}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
              >
                {isLastWord ? "Lanjut ke Soal Logika Bonus" : "Lanjut Kata Berikutnya"}
                <ChevronRight className="size-4" />
              </button>
            )}
          </div>
        </>
      ) : (
        /* STAGE 2: 3 BONUS LOGIC QUESTIONS */
        <div className="space-y-4">
          {reflectionBanner}

          {bonusQ && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  Soal Bonus {bonusIdx + 1} / {activeBonusQuestions.length}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                    BONUS_BADGE_STYLE[bonusQ.logicBadge] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {bonusQ.logicBadge}
                </span>
              </div>

              <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
                {bonusQ.prompt}
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {bonusQ.options.map((opt) => {
                  const isSelected = selectedBonusId === opt.id;
                  const isCorrectOpt = opt.id === bonusQ.correctOptionId;
                  const isTrueFalse = opt.id === "true" || opt.id === "false";

                  let btnClass =
                    "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";

                  if (isTrueFalse && bonusStatus === "idle" && !isSelected) {
                    btnClass =
                      opt.id === "true"
                        ? "border-2 border-emerald-200 border-b-4 border-b-emerald-400 bg-gradient-to-b from-emerald-50 to-white text-emerald-900"
                        : "border-2 border-rose-200 border-b-4 border-b-rose-400 bg-gradient-to-b from-rose-50 to-white text-rose-900";
                  }

                  if (bonusStatus === "correct" && isCorrectOpt) {
                    btnClass =
                      "border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200";
                  } else if (bonusStatus === "wrong" && isSelected) {
                    btnClass =
                      "border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-50 text-amber-900 ring-4 ring-amber-200";
                  } else if (isSelected) {
                    btnClass =
                      "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={bonusStatus === "correct"}
                      onClick={() => {
                        setSelectedBonusId(opt.id);
                        if (bonusStatus === "wrong") setBonusStatus("idle");
                      }}
                      className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl p-3.5 text-center shadow-sm transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-default ${btnClass}`}
                    >
                      {isTrueFalse && (
                        <span
                          className={`inline-flex size-6 items-center justify-center rounded-full ${
                            opt.id === "true"
                              ? "bg-emerald-500 text-white"
                              : "bg-rose-500 text-white"
                          }`}
                        >
                          {opt.id === "true" ? (
                            <Check className="size-3.5 stroke-[3]" />
                          ) : (
                            <X className="size-3.5 stroke-[3]" />
                          )}
                        </span>
                      )}
                      <span className="font-mono text-base font-extrabold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {bonusStatus !== "idle" && bonusQ && (
            <div
              className={`rounded-2xl border p-4 ${
                bonusStatus === "correct"
                  ? "border-emerald-200 bg-emerald-50/85"
                  : "border-amber-200 bg-amber-50/85"
              }`}
            >
              <div className="flex items-start gap-3">
                {bonusStatus === "correct" ? (
                  <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="mt-0.5 size-6 shrink-0 text-amber-600" />
                )}
                <p className="text-sm leading-relaxed text-slate-800">{bonusQ.explanation}</p>
              </div>
            </div>
          )}

          {/* Sticky Primary CTA for Stage 2 */}
          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {bonusStatus === "idle" ? (
              <div className="space-y-1.5">
                {!selectedBonusId && (
                  <p className="text-center text-xs font-semibold text-slate-500">
                    Pilih salah satu jawaban di atas dulu ya!
                  </p>
                )}
                <button
                  type="button"
                  disabled={!selectedBonusId}
                  onClick={handleCheckBonus}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none"
                >
                  Cek Jawaban
                </button>
              </div>
            ) : bonusStatus === "wrong" ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedBonusId(null);
                  setBonusStatus("idle");
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
              >
                <RotateCcw className="size-4" />
                Coba Jawab Lagi
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextBonusOrFinish}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
              >
                {isLastBonus ? (
                  <>
                    <Sparkles className="size-4" />
                    Selesai &amp; Ambil Bintang!
                  </>
                ) : (
                  <>
                    Lanjut Soal Berikutnya
                    <ChevronRight className="size-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
