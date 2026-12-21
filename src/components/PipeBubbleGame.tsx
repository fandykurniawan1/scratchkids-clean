import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CODE_TABLE, getCodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeTableBar } from "@/components/CodeTableBar";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound, playSplashSound, playWinSound } from "@/lib/soundEffects";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";

interface PipeChallenge {
  id: string;
  leftItemId: number;
  rightItemId: number;
  operator: "+" | "-";
  resultItemId: number;
}

const BASE_CHALLENGES: PipeChallenge[] = [
  { id: "pb-1", leftItemId: 2, rightItemId: 1, operator: "+", resultItemId: 3 }, // Ember + Payung = Gayung
  { id: "pb-2", leftItemId: 4, rightItemId: 5, operator: "+", resultItemId: 9 }, // Jas Hujan + Selang = Bebek
  { id: "pb-3", leftItemId: 3, rightItemId: 6, operator: "+", resultItemId: 9 }, // Gayung + Bola = Bebek
  { id: "pb-4", leftItemId: 9, rightItemId: 8, operator: "-", resultItemId: 1 }, // Bebek - Handuk = Payung
  { id: "pb-5", leftItemId: 7, rightItemId: 5, operator: "-", resultItemId: 2 }, // Shower - Selang = Ember
  { id: "pb-6", leftItemId: 8, rightItemId: 3, operator: "-", resultItemId: 5 }, // Handuk - Gayung = Selang
];

function shuffleChallenges(items: PipeChallenge[]): PipeChallenge[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type SlotKey = "left" | "right" | "result";

const COIN_COLORS: Record<number, string> = {
  1: "from-violet-400 to-indigo-600 ring-violet-200",
  2: "from-sky-400 to-blue-600 ring-sky-200",
  3: "from-cyan-400 to-teal-600 ring-cyan-200",
  4: "from-amber-400 to-orange-500 ring-amber-200",
  5: "from-rose-400 to-red-600 ring-rose-200",
  6: "from-emerald-400 to-green-600 ring-emerald-200",
  7: "from-indigo-400 to-purple-600 ring-indigo-200",
  8: "from-pink-400 to-rose-500 ring-pink-200",
  9: "from-yellow-400 to-amber-500 ring-yellow-200",
};

export function PipeBubbleGame() {
  const navigate = useNavigate();

  const [challenges, setChallenges] = useState<PipeChallenge[]>(() =>
    shuffleChallenges(BASE_CHALLENGES),
  );
  const [roundIdx, setRoundIdx] = useState(0);
  const [slots, setSlots] = useState<Record<SlotKey, number | null>>({
    left: null,
    right: null,
    result: null,
  });
  const [activeSlot, setActiveSlot] = useState<SlotKey>("left");
  const [wrongSlots, setWrongSlots] = useState<SlotKey[]>([]);
  const [roundStatus, setRoundStatus] = useState<"playing" | "wrong" | "success">("playing");
  const [hintMessage, setHintMessage] = useState<string | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [hintActiveThisRound, setHintActiveThisRound] = useState(false);

  const [bestScore, setBestScore] = useState<number>(
    () => loadGameBestScores()["pipa-gelembung"] ?? 0,
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [gameFinished, setGameFinished] = useState(false);
  const [showReward3D, setShowReward3D] = useState(false);

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const challenge = challenges[roundIdx] ?? challenges[0];
  const leftItem = getCodeItem(challenge.leftItemId);
  const rightItem = getCodeItem(challenge.rightItemId);
  const resultItem = getCodeItem(challenge.resultItemId);

  const highlightedIds = useMemo(() => {
    if (!hintActiveThisRound) return [];
    return [challenge.leftItemId, challenge.rightItemId];
  }, [hintActiveThisRound, challenge.leftItemId, challenge.rightItemId]);

  const toggleMute = () => {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const placeCoinInSlot = (slotKey: SlotKey, num: number) => {
    if (roundStatus === "success") return;
    playNodeClickSound(soundMuted);

    setSlots((prev) => {
      const next = { ...prev, [slotKey]: num };
      // Auto-advance activeSlot to next empty slot
      if (slotKey === "left" && next.right === null) setActiveSlot("right");
      else if (slotKey === "right" && next.result === null) setActiveSlot("result");
      else if (next.left === null) setActiveSlot("left");
      else if (next.right === null) setActiveSlot("right");
      else if (next.result === null) setActiveSlot("result");
      return next;
    });

    setWrongSlots((prev) => prev.filter((s) => s !== slotKey));
    if (roundStatus === "wrong") {
      setRoundStatus("playing");
      setHintMessage(null);
    }
  };

  const handleCoinClick = (num: number) => {
    if (roundStatus === "success") return;
    const targetSlot: SlotKey =
      slots[activeSlot] === null
        ? activeSlot
        : slots.left === null
          ? "left"
          : slots.right === null
            ? "right"
            : slots.result === null
              ? "result"
              : activeSlot;

    placeCoinInSlot(targetSlot, num);
  };

  const handleSlotClick = (slotKey: SlotKey) => {
    if (roundStatus === "success") return;
    if (slots[slotKey] !== null) {
      // Remove coin from slot
      playNodeClickSound(soundMuted);
      setSlots((prev) => ({ ...prev, [slotKey]: null }));
      setActiveSlot(slotKey);
      setWrongSlots((prev) => prev.filter((s) => s !== slotKey));
    } else {
      setActiveSlot(slotKey);
    }
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0 || hintActiveThisRound || roundStatus === "success") return;
    playNodeClickSound(soundMuted);
    setHintsLeft((h) => h - 1);
    setHintActiveThisRound(true);
  };

  const handleCheckAndMerge = () => {
    if (roundStatus === "success") return;

    if (slots.left === null || slots.right === null || slots.result === null) {
      setHintMessage("Pasang koin angka di ketiga kotak terlebih dahulu ya!");
      return;
    }

    const wrong: SlotKey[] = [];
    if (slots.left !== challenge.leftItemId) wrong.push("left");
    if (slots.right !== challenge.rightItemId) wrong.push("right");
    if (slots.result !== challenge.resultItemId) wrong.push("result");

    if (wrong.length === 0) {
      // Correct!
      playSplashSound(soundMuted);
      const earned = 100 * combo;
      setScore((s) => s + earned);
      setCombo((c) => c + 1);
      setRoundStatus("success");
      setWrongSlots([]);
      setHintMessage(null);
    } else {
      // Wrong
      playLockedSound(soundMuted);
      setRoundStatus("wrong");
      setWrongSlots(wrong);
      setCombo(1);
      setMistakes((m) => m + 1);

      if (wrong.includes("left") && leftItem) {
        setHintMessage(`Cek lagi kode angka untuk ${leftItem.name} di tabel atas ya!`);
      } else if (wrong.includes("right") && rightItem) {
        setHintMessage(`Cek lagi kode angka untuk ${rightItem.name} di tabel atas ya!`);
      } else {
        setHintMessage("Hampir tepat! Cek lagi hasil hitungannya di kotak ketiga ya!");
      }
    }
  };

  const handleNextRound = () => {
    if (roundIdx + 1 < challenges.length) {
      setRoundIdx((i) => i + 1);
      setSlots({ left: null, right: null, result: null });
      setActiveSlot("left");
      setWrongSlots([]);
      setRoundStatus("playing");
      setHintMessage(null);
      setHintActiveThisRound(false);
    } else {
      // Game Finished!
      const saved = saveGameBestScore("pipa-gelembung", score);
      setBestScore(saved.bestScore);
      setIsNewBest(saved.isNewBest);
      setGameFinished(true);
      setShowReward3D(true);
      playWinSound(soundMuted, true);
    }
  };

  const handlePlayAgain = () => {
    playNodeClickSound(soundMuted);
    setChallenges(shuffleChallenges(BASE_CHALLENGES));
    setRoundIdx(0);
    setSlots({ left: null, right: null, result: null });
    setActiveSlot("left");
    setWrongSlots([]);
    setRoundStatus("playing");
    setHintMessage(null);
    setScore(0);
    setCombo(1);
    setMistakes(0);
    setHintsLeft(2);
    setHintActiveThisRound(false);
    setIsNewBest(false);
    setGameFinished(false);
    setShowReward3D(false);
  };

  const earnedStars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-12">
      <RewardStar3D
        active={showReward3D}
        label={isNewBest ? `Rekor Baru! Skor ${score}` : `Ronde Selesai! Skor ${score}`}
        onComplete={() => setShowReward3D(false)}
      />

      {/* GAME HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/game")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Menu Game</span>
          </button>

          <div>
            <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
              Pipa Gelembung Kode
            </h1>
            <p className="text-[11px] font-semibold text-slate-500">
              Ronde {roundIdx + 1} / {challenges.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Combo Pill */}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 ${
              combo > 1
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <Flame className={`size-3.5 ${combo > 1 ? "text-orange-500" : "text-slate-400"}`} />
            Combo x{combo}
          </span>

          {/* Score Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200">
            <Sparkles className="size-3.5" />
            <span>{score}</span>
          </span>

          {/* Best Score Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3.5 text-amber-500" />
            <span>Best {Math.max(bestScore, score)}</span>
          </span>

          {/* Hint Button */}
          <button
            type="button"
            disabled={hintsLeft <= 0 || hintActiveThisRound || roundStatus === "success" || gameFinished}
            onClick={handleUseHint}
            title="Sorot kode benda di tabel atas"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="size-3.5" />
            <span>Hint ({hintsLeft})</span>
          </button>

          {/* Mute Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={soundMuted ? "Nyalakan suara" : "Matikan suara"}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100"
          >
            {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
        </div>
      </header>

      {/* COMPACT CODE TABLE 1-9 */}
      <CodeTableBar
        items={CODE_TABLE}
        title="Tabel Kode Benda Air 1–9"
        highlightedIds={highlightedIds}
      />

      {gameFinished ? (
        /* ROUND COMPLETE SUMMARY */
        <section className="rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex justify-center gap-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`size-10 sm:size-12 ${
                  s <= earnedStars
                    ? "fill-amber-400 text-amber-500 drop-shadow-sm"
                    : "fill-slate-200 text-slate-300"
                }`}
              />
            ))}
          </div>

          {isNewBest && (
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-800">
              <Trophy className="size-3.5" />
              Rekor Skor Baru!
            </span>
          )}

          <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Hebat! Semua Pipa Gelembung Tuntas!
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Total Skor: <strong className="text-indigo-600">{score}</strong> • Skor Terbaik:{" "}
            <strong className="text-slate-900">{bestScore}</strong>
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-orange-600"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>

            <button
              type="button"
              onClick={() => navigate("/game")}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Kembali ke Menu Game
            </button>
          </div>
        </section>
      ) : (
        /* ACTIVE PIPE & COIN ARENA */
        <section className="space-y-5 rounded-3xl border border-sky-200 bg-gradient-to-b from-sky-50/90 via-cyan-50/70 to-white p-4 shadow-sm sm:p-6">
          {/* Pipe & Two Bubbles */}
          <div className="relative mx-auto flex max-w-xl flex-col items-center justify-center py-3">
            <div className="relative flex w-full items-center justify-between px-2 sm:px-6">
              {/* Translucent Connecting Pipe */}
              <div
                aria-hidden="true"
                className="absolute top-1/2 right-12 left-12 h-8 -translate-y-1/2 rounded-full border-2 border-sky-300/80 bg-gradient-to-b from-white/80 to-sky-200/70 shadow-inner"
              />

              {/* Left Item Bubble */}
              <div
                className={`relative z-10 flex flex-col items-center transition-all duration-500 ${
                  roundStatus === "success"
                    ? "translate-x-16 scale-50 opacity-0 sm:translate-x-28"
                    : ""
                }`}
              >
                <div className="flex size-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-white to-sky-100 shadow-lg sm:size-24">
                  {leftItem && <CodeIcon item={leftItem} size="lg" />}
                </div>
                <span className="mt-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-extrabold text-slate-800 shadow-xs ring-1 ring-sky-200">
                  {leftItem?.name}
                </span>
              </div>

              {/* Center Operator OR Pop/Splash Result */}
              <div className="relative z-20 flex flex-col items-center">
                {roundStatus === "success" && resultItem ? (
                  <div className="relative flex flex-col items-center animate-bounce" style={{ animationDuration: "1.4s" }}>
                    {/* Splash water droplets */}
                    <span className="pointer-events-none absolute -top-3 -left-5 text-lg">💦</span>
                    <span className="pointer-events-none absolute -top-3 -right-5 text-lg">✨</span>
                    <div className="flex size-24 items-center justify-center rounded-full border-4 border-emerald-300 bg-gradient-to-br from-amber-50 to-emerald-100 shadow-xl ring-4 ring-white">
                      <CodeIcon item={resultItem} size="lg" />
                    </div>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white shadow-md">
                      <CheckCircle2 className="size-3.5" />
                      = {challenge.resultItemId} {resultItem.name}!
                    </span>
                  </div>
                ) : (
                  <div className="flex size-12 items-center justify-center rounded-full border-4 border-white bg-amber-400 text-2xl font-extrabold text-white shadow-md sm:size-14">
                    {challenge.operator === "-" ? "−" : "+"}
                  </div>
                )}
              </div>

              {/* Right Item Bubble */}
              <div
                className={`relative z-10 flex flex-col items-center transition-all duration-500 ${
                  roundStatus === "success"
                    ? "-translate-x-16 scale-50 opacity-0 sm:-translate-x-28"
                    : ""
                }`}
              >
                <div className="flex size-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-white to-sky-100 shadow-lg sm:size-24">
                  {rightItem && <CodeIcon item={rightItem} size="lg" />}
                </div>
                <span className="mt-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-extrabold text-slate-800 shadow-xs ring-1 ring-sky-200">
                  {rightItem?.name}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Drop/Tap Slots */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {(["left", "right", "result"] as SlotKey[]).map((slotKey, idx) => {
              const val = slots[slotKey];
              const isSelected = activeSlot === slotKey && roundStatus !== "success";
              const isWrong = wrongSlots.includes(slotKey);

              return (
                <div key={slotKey} className="flex items-center gap-2 sm:gap-3">
                  {idx === 1 && (
                    <span className="text-xl font-extrabold text-slate-600">
                      {challenge.operator === "-" ? "−" : "+"}
                    </span>
                  )}
                  {idx === 2 && <span className="text-xl font-extrabold text-slate-600">=</span>}

                  <button
                    type="button"
                    onClick={() => handleSlotClick(slotKey)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dropped = Number(e.dataTransfer.getData("text/plain"));
                      if (dropped >= 1 && dropped <= 9) {
                        placeCoinInSlot(slotKey, dropped);
                      }
                    }}
                    aria-label={`Slot ${slotKey}`}
                    className={`flex size-14 cursor-pointer items-center justify-center rounded-2xl border-2 text-xl font-extrabold transition sm:size-16 ${
                      isWrong ? "animate-gentle-shake border-amber-500 bg-amber-50" : ""
                    } ${
                      roundStatus === "success" && val !== null
                        ? `border-emerald-400 bg-gradient-to-b ${COIN_COLORS[val]} text-white shadow-md ring-2 ring-emerald-200`
                        : val !== null
                          ? `border-white bg-gradient-to-b ${COIN_COLORS[val]} text-white shadow-md ring-2 ring-indigo-200 hover:scale-105`
                          : isSelected
                            ? "border-dashed border-indigo-500 bg-indigo-50 text-indigo-400 ring-2 ring-indigo-200"
                            : "border-dashed border-slate-300 bg-white text-slate-300 hover:border-sky-400"
                    }`}
                  >
                    {val !== null ? val : "_"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Friendly Hint / Feedback */}
          {hintMessage && (
            <p className="text-center text-xs font-bold text-amber-700 sm:text-sm">{hintMessage}</p>
          )}

          {/* Action Button */}
          <div className="flex justify-center">
            {roundStatus === "success" ? (
              <button
                type="button"
                onClick={handleNextRound}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 active:scale-95"
              >
                {roundIdx + 1 < challenges.length ? "Lanjut Ronde Berikutnya" : "Lihat Hasil Akhir"}
                <ChevronRight className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckAndMerge}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-orange-600 active:scale-95"
              >
                <Sparkles className="size-4" />
                Cek &amp; Gabungkan!
              </button>
            )}
          </div>

          {/* Coin Tray 1-9 (Tap or Drag-and-Drop) */}
          <div className="rounded-2xl border border-slate-200 bg-white/90 p-3.5 shadow-inner sm:p-4">
            <p className="mb-2.5 text-center text-[11px] font-bold text-slate-500">
              Ketuk atau seret koin angka 1–9 ke dalam kotak di atas (ketuk kotak terisi untuk
              mengeluarkan)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {CODE_TABLE.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable={roundStatus !== "success"}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", String(item.id));
                  }}
                  onClick={() => handleCoinClick(item.id)}
                  disabled={roundStatus === "success"}
                  className={`flex size-12 cursor-grab items-center justify-center rounded-full bg-gradient-to-b ${COIN_COLORS[item.id]} text-lg font-extrabold text-white shadow-md ring-2 transition hover:-translate-y-0.5 hover:scale-105 active:cursor-grabbing active:scale-95 disabled:cursor-default disabled:opacity-60 sm:size-13`}
                >
                  {item.id}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
