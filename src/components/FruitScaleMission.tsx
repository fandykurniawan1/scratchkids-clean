import { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { FRUIT_SCALE_QUESTIONS, getFruitItem, type FruitScaleQuestion } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { FruitScale3D } from "@/components/three/FruitScale3D";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";
import type { GradeLevel } from "@/lib/gradeLevel";

interface FruitScaleMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const EXTRA_CHALLENGE_SCALE_QUESTIONS: FruitScaleQuestion[] = [
  {
    id: "fs-extra-1",
    leftKeys: ["nanas", "nanas", "jeruk"],
    operator: "-",
    rightKeys: ["stroberi"],
    answer: 11,
    stepText: "2 Nanas (5+5) + 1 Jeruk (3) − 1 Stroberi (2) = 13 − 2 = 11",
  },
  {
    id: "fs-extra-2",
    leftKeys: ["apel", "apel", "naga"],
    operator: "-",
    rightKeys: ["pisang"],
    answer: 8,
    stepText: "2 Apel (3+3) + 1 Buah Naga (6) − 1 Pisang (4) = 12 − 4 = 8",
  },
];

interface ScaleCardState {
  value: string;
  status: "idle" | "wrong" | "solved";
  hint: string | null;
  shakeKey: number;
}

function sumWeights(keys: string[]): number {
  return keys.reduce((acc, k) => acc + (getFruitItem(k)?.id ?? 0), 0);
}

export function FruitScaleMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: FruitScaleMissionProps) {
  const activeQuestions =
    gradeLevel === "1-2"
      ? FRUIT_SCALE_QUESTIONS.slice(0, 5)
      : gradeLevel === "5-6"
        ? [...FRUIT_SCALE_QUESTIONS, ...EXTRA_CHALLENGE_SCALE_QUESTIONS]
        : FRUIT_SCALE_QUESTIONS;

  const [cardsState, setCardsState] = useState<Record<string, ScaleCardState>>(() => {
    const initial: Record<string, ScaleCardState> = {};
    for (const q of activeQuestions) {
      initial[q.id] = { value: "", status: "idle", hint: null, shakeKey: 0 };
    }
    return initial;
  });

  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [burstTrigger, setBurstTrigger] = useState(0);

  const solvedCount = activeQuestions.filter(
    (q) => cardsState[q.id]?.status === "solved",
  ).length;
  const allSolved = solvedCount === activeQuestions.length;

  const activeQ = activeQuestions[activeCardIdx] ?? activeQuestions[0];
  const activeState = cardsState[activeQ.id];
  const activeLeftWeight = sumWeights(activeQ.leftKeys);
  const activeRightWeight = sumWeights(activeQ.rightKeys);

  const handleCheck = (q: FruitScaleQuestion, explicitVal?: number) => {
    const st = cardsState[q.id];
    if (!st || st.status === "solved") return;

    const raw = explicitVal !== undefined ? String(explicitVal) : st.value.trim();
    if (raw === "") {
      setCardsState((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          status: "wrong",
          hint: "Isi angka hasil hitungannya dulu ya!",
          shakeKey: prev[q.id].shakeKey + 1,
        },
      }));
      return;
    }

    const numeric = Number(raw);
    if (numeric === q.answer) {
      playNodeClickSound(soundMuted);
      setBurstTrigger((b) => b + 1);

      setCardsState((prev) => {
        const nextState: Record<string, ScaleCardState> = {
          ...prev,
          [q.id]: {
            ...prev[q.id],
            value: String(numeric),
            status: "solved",
            hint: null,
          },
        };
        const nextUnsolvedIdx = activeQuestions.findIndex(
          (item) => nextState[item.id]?.status !== "solved",
        );
        if (nextUnsolvedIdx !== -1) {
          setActiveCardIdx(nextUnsolvedIdx);
        }
        return nextState;
      });
    } else {
      playLockedSound(soundMuted);
      onWrongAttempt();
      const leftTotal = sumWeights(q.leftKeys);
      const rightTotal = sumWeights(q.rightKeys);
      const friendlyHint =
        q.operator === "-"
          ? `Coba hitung dulu total berat di piring kiri (${leftTotal} − ${rightTotal}) ya!`
          : "Coba hitung dulu total berat di piring kiri lalu tambah piring kanan ya!";

      setCardsState((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          value: String(numeric),
          status: "wrong",
          hint: friendlyHint,
          shakeKey: prev[q.id].shakeKey + 1,
        },
      }));
    }
  };

  return (
    <div className="space-y-4">
      {/* 3D Low-Poly Balance Scale Stage */}
      <FruitScale3D
        leftWeight={activeLeftWeight}
        rightWeight={activeRightWeight}
        burstTrigger={burstTrigger}
        activeLabel={`Soal ${activeCardIdx + 1} • Timbangan Buah 3D`}
      />

      <div className="flex items-center justify-between text-xs font-bold text-slate-600">
        <span>Timbangan terselesaikan:</span>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800 ring-1 ring-amber-200">
          {solvedCount} / {activeQuestions.length} Kartu
        </span>
      </div>

      {/* Warm Pastel Fruit Scale Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {activeQuestions.map((q, idx) => {
          const st = cardsState[q.id];
          const leftTotal = sumWeights(q.leftKeys);
          const rightTotal = sumWeights(q.rightKeys);

          const tiltDeg = leftTotal > rightTotal ? -6 : leftTotal < rightTotal ? 6 : 0;
          const isSolved = st.status === "solved";
          const isWrong = st.status === "wrong";
          const isActive = idx === activeCardIdx && !isSolved;

          return (
            <div
              key={q.id}
              onClick={() => {
                if (!isSolved) setActiveCardIdx(idx);
              }}
              className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 p-4 transition-all ${
                isSolved
                  ? "border-emerald-400 bg-gradient-to-b from-emerald-50/70 to-white shadow-sm"
                  : isActive
                    ? "border-indigo-500 bg-gradient-to-b from-amber-50/90 via-orange-50/50 to-white shadow-md ring-4 ring-indigo-200/70"
                    : isWrong
                      ? "cursor-pointer border-amber-400 bg-gradient-to-b from-amber-50/60 to-white shadow-xs"
                      : "cursor-pointer border-amber-200 bg-gradient-to-b from-amber-50/40 to-white shadow-xs hover:border-indigo-300"
              }`}
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">
                    Soal {idx + 1}
                  </span>
                  {isSolved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                      <CheckCircle2 className="size-3.5" />
                      Benar!
                    </span>
                  ) : isActive ? (
                    <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      Sedang Diisi
                    </span>
                  ) : null}
                </div>

                {/* Two-Pan Balance Scale Illustration with Big Fruit Icons */}
                <div className="relative flex flex-col items-center rounded-2xl bg-gradient-to-b from-sky-50/60 to-amber-50/60 px-3 pt-4 pb-3">
                  <div
                    style={{ transform: `rotate(${tiltDeg}deg)` }}
                    className={`relative flex w-full items-end justify-between gap-2 px-1 transition-transform duration-500 ${
                      isSolved ? "animate-float" : ""
                    }`}
                  >
                    {/* Left Pan */}
                    <div className="flex flex-1 flex-col items-center">
                      <div className="flex min-h-14 flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                        {q.leftKeys.map((k, i) => {
                          const fruit = getFruitItem(k);
                          return fruit ? (
                            <CodeIcon key={`${q.id}-l-${k}-${i}`} item={fruit} size="lg" />
                          ) : null;
                        })}
                      </div>
                      <div className="h-1.5 w-16 rounded-b-full bg-amber-400" />
                    </div>

                    {/* Right Pan */}
                    <div className="flex flex-1 flex-col items-center">
                      <div className="flex min-h-14 flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                        {q.rightKeys.map((k, i) => {
                          const fruit = getFruitItem(k);
                          return fruit ? (
                            <CodeIcon key={`${q.id}-r-${k}-${i}`} item={fruit} size="lg" />
                          ) : null;
                        })}
                      </div>
                      <div className="h-1.5 w-16 rounded-b-full bg-amber-400" />
                    </div>

                    {/* Center Beam Line */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute right-10 bottom-0 left-10 -z-10 h-1.5 rounded-full bg-slate-500"
                    />
                  </div>

                  {/* Scale Pivot & Cream Operator Box */}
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
                    value={st.value}
                    aria-label={`Jawaban timbangan ${idx + 1}`}
                    onFocus={() => setActiveCardIdx(idx)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                      setCardsState((prev) => ({
                        ...prev,
                        [q.id]: {
                          ...prev[q.id],
                          value: val,
                          status: prev[q.id].status === "wrong" ? "idle" : prev[q.id].status,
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
                          ? "border-amber-400 bg-amber-50 text-amber-900"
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
                  <p className="text-center text-xs font-semibold text-amber-700">{st.hint}</p>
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

      {/* Algebra / Variable Reflection Note */}
      {allSolved && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-sm leading-relaxed font-medium">
              Keren! Di koding dan aljabar, setiap buah seperti ini disebut{" "}
              <strong>Variabel</strong>. Perhatikan juga: Apel dan Jeruk sama-sama bernilai{" "}
              <strong>3</strong>, jadi nilainya bisa saling menggantikan!
            </p>
          </div>
        </div>
      )}

      {/* Sticky Quick Number Coins + Single Primary CTA */}
      <div className="sticky bottom-0 z-20 space-y-2.5 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {!allSolved ? (
          <>
            <p className="text-center text-xs font-extrabold text-indigo-700">
              Ketuk angka cepat untuk Soal {activeCardIdx + 1}:
            </p>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleCheck(activeQ, num)}
                  className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-b-[3px] border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 font-mono text-base font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95"
                >
                  {num}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!activeState?.value.trim()}
              onClick={() => handleCheck(activeQ)}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:hover:translate-y-0"
            >
              {activeState?.value.trim()
                ? `Cek Jawaban Soal ${activeCardIdx + 1}`
                : "Ketuk koin angka atau isi kotak di atas dulu ya!"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onAllSolved}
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
