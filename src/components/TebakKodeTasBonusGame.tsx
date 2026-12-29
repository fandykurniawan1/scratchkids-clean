import { useMemo, useState } from "react";
import { Check, CheckCircle2, Flame, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { schoolCodeTable, type CodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { MissionGardenCanvas3D } from "@/components/three/MissionGardenCanvas3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

interface TebakKodeTasBonusGameProps {
  soundMuted: boolean;
  onFinishToMission?: () => void;
}

interface Round1Question {
  round: 1;
  targetId: number;
  optionIds: number[];
}

interface Round2Question {
  round: 2;
  targetId: number;
  optionIds: number[];
}

interface Round3Question {
  round: 3;
  targetSum: number;
  optionIds: number[];
}

type BonusQuestion = Round1Question | Round2Question | Round3Question;

const CONFETTI_COLORS = ["#10b981", "#fbbf24", "#6366f1", "#f472b6", "#38bdf8", "#fb923c"];

function build15BonusQuestions(): BonusQuestion[] {
  const allIds = schoolCodeTable.map((c) => c.id);
  const questions: BonusQuestion[] = [];

  // Ronde 1 (5 soal): Ketuk Benda dari angka besar
  const r1Targets = [7, 3, 5, 9, 2];
  r1Targets.forEach((targetId, idx) => {
    const distractors = shuffleDeterministic(
      allIds.filter((id) => id !== targetId),
      101 + idx * 17,
    ).slice(0, 3);
    questions.push({
      round: 1,
      targetId,
      optionIds: shuffleDeterministic([targetId, ...distractors], 201 + idx * 19),
    });
  });

  // Ronde 2 (5 soal): Ketuk Koin Angka dari gambar benda besar
  const r2Targets = [3, 6, 1, 8, 4];
  r2Targets.forEach((targetId, idx) => {
    const distractors = shuffleDeterministic(
      allIds.filter((id) => id !== targetId),
      301 + idx * 23,
    ).slice(0, 3);
    questions.push({
      round: 2,
      targetId,
      optionIds: shuffleDeterministic([targetId, ...distractors], 401 + idx * 29),
    });
  });

  // Ronde 3 (5 soal): Isi Tas Ajaib (ketuk 2 benda yang jumlahnya = targetSum)
  const r3Configs: Array<{ targetSum: number; pair: [number, number] }> = [
    { targetSum: 5, pair: [2, 3] }, // Buku (2) + Tas (3) = 5
    { targetSum: 7, pair: [3, 4] }, // Tas (3) + Bola (4) = 7
    { targetSum: 9, pair: [4, 5] }, // Bola (4) + Krayon (5) = 9
    { targetSum: 10, pair: [3, 7] }, // Tas (3) + Botol Minum (7) = 10
    { targetSum: 11, pair: [5, 6] }, // Krayon (5) + Sepatu (6) = 11
  ];
  r3Configs.forEach(({ targetSum, pair }, idx) => {
    const others = shuffleDeterministic(
      allIds.filter((id) => id !== pair[0] && id !== pair[1]),
      501 + idx * 31,
    ).slice(0, 4);
    questions.push({
      round: 3,
      targetSum,
      optionIds: shuffleDeterministic([pair[0], pair[1], ...others], 601 + idx * 37),
    });
  });

  return questions;
}

export function TebakKodeTasBonusGame({
  soundMuted,
  onFinishToMission,
}: TebakKodeTasBonusGameProps) {
  const questions = useMemo(() => build15BonusQuestions(), []);
  const [idx, setIdx] = useState(0);
  const [selectedSingle, setSelectedSingle] = useState<number | null>(null);
  const [selectedPair, setSelectedPair] = useState<number[]>([]);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [finished, setFinished] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["packing-tas"] ?? 0,
  );

  const q = questions[idx];
  const progressPct = Math.round(((idx + (status === "correct" ? 1 : 0)) / questions.length) * 100);

  const getItem = (id: number): CodeItem | undefined =>
    schoolCodeTable.find((c) => c.id === id);

  const handleSinglePick = (pickedId: number, targetId: number) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setSelectedSingle(pickedId);
    if (pickedId === targetId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus("correct");
      setScore((s) => s + 100 + Math.min(nextStreak, 5) * 20);
      setBurstKey((k) => k + 1);
      playStreakChimeSound(soundMuted, nextStreak);
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setStatus("wrong");
    }
  };

  const handlePairToggle = (pickedId: number, targetSum: number) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);

    if (selectedPair.includes(pickedId)) {
      setSelectedPair((prev) => prev.filter((id) => id !== pickedId));
      setStatus("idle");
      return;
    }

    const nextPair = selectedPair.length >= 2 ? [selectedPair[1], pickedId] : [...selectedPair, pickedId];
    setSelectedPair(nextPair);

    if (nextPair.length === 2) {
      const total = nextPair[0] + nextPair[1];
      if (total === targetSum) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setStatus("correct");
        setScore((s) => s + 150 + Math.min(nextStreak, 5) * 25);
        setBurstKey((k) => k + 1);
        playStreakChimeSound(soundMuted, nextStreak);
      } else {
        playSoftBoopSound(soundMuted);
        setStreak(0);
        setStatus("wrong");
      }
    } else {
      setStatus("idle");
    }
  };

  const handleNext = () => {
    if (idx + 1 < questions.length) {
      setIdx((i) => i + 1);
      setSelectedSingle(null);
      setSelectedPair([]);
      setStatus("idle");
    } else {
      const finalScore = Math.max(score, 500);
      const saved = saveGameBestScore("packing-tas", finalScore);
      setBestScore(saved.bestScore);
      playWinSound(soundMuted, true);
      setFinished(true);
    }
  };

  const handleRestart = () => {
    setIdx(0);
    setSelectedSingle(null);
    setSelectedPair([]);
    setStatus("idle");
    setScore(0);
    setStreak(0);
    setFinished(false);
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-sm">
        <MissionGardenCanvas3D correctBurstKey={burstKey} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI_COLORS.map((color, cIdx) => (
            <span
              key={`tas-conf-${cIdx}`}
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
                key={`tas-star-${sIdx}`}
                style={{ animationDelay: `${sIdx * 0.16}s` }}
                className="animate-star-reveal text-3xl"
              >
                ⭐
              </span>
            ))}
          </div>

          <h3 className="text-xl font-extrabold text-slate-900">
            Yeay! Tas Sekolah Penuh Kode Berhasil Terisi! 🎒
          </h3>
          <p className="text-sm font-semibold text-slate-600">
            Skor Kamu: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
            <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 shadow-xs hover:bg-slate-50"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            {onFinishToMission && (
              <button
                type="button"
                onClick={onFinishToMission}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700"
              >
                Kembali ke Misi
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!q) return null;

  const roundTitle =
    q.round === 1
      ? "Ronde 1 • Ketuk Benda"
      : q.round === 2
        ? "Ronde 2 • Ketuk Koin Angka"
        : "Ronde 3 • Isi Tas Ajaib (Pilih 2 Benda)";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-indigo-200 bg-white/95 p-4 shadow-sm sm:p-5">
      <MissionGardenCanvas3D correctBurstKey={burstKey} />

      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-100 px-3 py-1 font-black text-indigo-900">
              🎒 {roundTitle}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
              Soal {idx + 1} / {questions.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {streak >= 2 && (
              <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-1 text-white">
                <Flame className="size-3.5" />
                Streak x{streak}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3.5 text-amber-500" />
              {score} (Best {Math.max(bestScore, score)})
            </span>
          </div>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
            style={{ width: `${Math.max(6, progressPct)}%` }}
          />
        </div>

        {/* Question Card */}
        <div key={idx} className="animate-slide-fade-in space-y-4">
          {q.round === 1 && (
            <>
              <div className="animate-target-pulse-glow mx-auto flex max-w-xs flex-col items-center gap-2 rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-white p-4 text-center">
                <span className="rounded-full bg-sky-700 px-3 py-0.5 text-[11px] font-black text-amber-200">
                  CARI BENDA BERNOMOR
                </span>
                <span className="inline-flex size-16 items-center justify-center rounded-full border-b-4 border-indigo-800 bg-indigo-600 text-3xl font-black text-white shadow-md">
                  {q.targetId}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {q.optionIds.map((optId) => {
                  const item = getItem(optId);
                  if (!item) return null;
                  const isChosen = selectedSingle === optId;
                  const isCorrect = status === "correct" && optId === q.targetId;
                  const isWrong = status === "wrong" && isChosen;
                  return (
                    <button
                      key={optId}
                      type="button"
                      disabled={status === "correct"}
                      onClick={() => handleSinglePick(optId, q.targetId)}
                      className={`relative flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                          : isWrong
                            ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                            : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                      }`}
                    >
                      <CodeIcon item={item} size="lg" />
                      <span className="text-xs font-extrabold text-slate-800">{item.name}</span>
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
            </>
          )}

          {q.round === 2 && (
            <>
              {(() => {
                const targetItem = getItem(q.targetId);
                return (
                  <div className="animate-target-pulse-glow mx-auto flex max-w-xs flex-col items-center gap-2 rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-white p-4 text-center">
                    <span className="rounded-full bg-sky-700 px-3 py-0.5 text-[11px] font-black text-amber-200">
                      CARI ANGKA UNTUK BENDA INI
                    </span>
                    {targetItem && <CodeIcon item={targetItem} size="xl" />}
                    <span className="text-sm font-extrabold text-slate-900">
                      {targetItem?.name}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {q.optionIds.map((optId) => {
                  const isChosen = selectedSingle === optId;
                  const isCorrect = status === "correct" && optId === q.targetId;
                  const isWrong = status === "wrong" && isChosen;
                  return (
                    <button
                      key={optId}
                      type="button"
                      disabled={status === "correct"}
                      onClick={() => handleSinglePick(optId, q.targetId)}
                      className={`relative flex min-h-[88px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                          : isWrong
                            ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                            : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                      }`}
                    >
                      <span className="inline-flex size-12 items-center justify-center rounded-full border-b-2 border-indigo-800 bg-indigo-600 text-2xl font-black text-white shadow">
                        {optId}
                      </span>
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
            </>
          )}

          {q.round === 3 && (
            <>
              <div className="animate-target-pulse-glow mx-auto flex max-w-sm flex-col items-center gap-2 rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 to-white p-4 text-center">
                <span className="rounded-full bg-emerald-700 px-3 py-0.5 text-[11px] font-black text-white">
                  🎒 ISI TAS AJAIB • PILIH 2 BENDA
                </span>
                <p className="text-sm font-extrabold text-slate-800">
                  Jumlahkan 2 benda agar totalnya tepat:
                </p>
                <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-amber-400 text-3xl font-black text-slate-900 shadow">
                  {q.targetSum}
                </span>
                <p className="text-xs font-bold text-slate-600">
                  Terpilih:{" "}
                  {selectedPair.length === 0
                    ? "Belum ada"
                    : selectedPair
                        .map((id) => `${getItem(id)?.name ?? id} (${id})`)
                        .join(" + ")}
                  {selectedPair.length === 2
                    ? ` = ${selectedPair[0] + selectedPair[1]}`
                    : ""}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {q.optionIds.map((optId) => {
                  const item = getItem(optId);
                  if (!item) return null;
                  const isPicked = selectedPair.includes(optId);
                  const isCorrect = status === "correct" && isPicked;
                  const isWrong = status === "wrong" && isPicked;
                  return (
                    <button
                      key={optId}
                      type="button"
                      disabled={status === "correct"}
                      onClick={() => handlePairToggle(optId, q.targetSum)}
                      className={`relative flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                          : isWrong
                            ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                            : isPicked
                              ? "border-indigo-500 border-b-indigo-700 bg-indigo-50 ring-2 ring-indigo-200"
                              : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                      }`}
                    >
                      <span className="inline-flex size-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                        {item.id}
                      </span>
                      <CodeIcon item={item} size="md" />
                      <span className="text-xs font-extrabold text-slate-800">{item.name}</span>
                      {isPicked && (
                        <span className="absolute top-1.5 right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                          <Check className="size-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {status === "correct" && (
          <div className="animate-pop-in flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-extrabold text-emerald-900 sm:text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
              <span>Hebat! Pilihanmu tepat sekali!</span>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
            >
              {idx + 1 < questions.length ? "Lanjut" : "Lihat Hasil"}
              <Sparkles className="size-3.5" />
            </button>
          </div>
        )}

        {status === "wrong" && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-bold text-rose-800">
            Hampir benar! Coba cek lagi angka di tabel kode atas ya.
          </div>
        )}
      </div>
    </div>
  );
}
