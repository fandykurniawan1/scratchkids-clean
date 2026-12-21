import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { FRUIT_SCALE_QUESTIONS, getFruitItem, type FruitScaleQuestion } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface FruitScaleMissionProps {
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

function sumWeights(keys: string[]): number {
  return keys.reduce((acc, k) => acc + (getFruitItem(k)?.id ?? 0), 0);
}

export function FruitScaleMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: FruitScaleMissionProps) {
  const [cardsState, setCardsState] = useState<Record<string, ScaleCardState>>(() => {
    const initial: Record<string, ScaleCardState> = {};
    for (const q of FRUIT_SCALE_QUESTIONS) {
      initial[q.id] = { value: "", status: "idle", hint: null, shakeKey: 0 };
    }
    return initial;
  });

  const completedRef = useRef(false);

  const solvedCount = FRUIT_SCALE_QUESTIONS.filter(
    (q) => cardsState[q.id]?.status === "solved",
  ).length;
  const allSolved = solvedCount === FRUIT_SCALE_QUESTIONS.length;

  useEffect(() => {
    if (allSolved && !completedRef.current) {
      completedRef.current = true;
      onAllSolved();
    }
  }, [allSolved, onAllSolved]);

  const handleCheck = (q: FruitScaleQuestion) => {
    const st = cardsState[q.id];
    if (!st || st.status === "solved") return;

    const trimmed = st.value.trim();
    if (trimmed === "") {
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

    const numeric = Number(trimmed);
    if (numeric === q.answer) {
      playNodeClickSound(soundMuted);
      setCardsState((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          status: "solved",
          hint: null,
        },
      }));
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
          status: "wrong",
          hint: friendlyHint,
          shakeKey: prev[q.id].shakeKey + 1,
        },
      }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-slate-600">
        <span>Timbangan terselesaikan:</span>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {solvedCount} / {FRUIT_SCALE_QUESTIONS.length} Kartu
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {FRUIT_SCALE_QUESTIONS.map((q, idx) => {
          const st = cardsState[q.id];
          const leftTotal = sumWeights(q.leftKeys);
          const rightTotal = sumWeights(q.rightKeys);

          // Tilt beam based on left vs right weight comparison
          const tiltDeg = leftTotal > rightTotal ? -6 : leftTotal < rightTotal ? 6 : 0;
          const isSolved = st.status === "solved";
          const isWrong = st.status === "wrong";

          return (
            <div
              key={q.id}
              className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-white p-4 transition ${
                isSolved
                  ? "border-emerald-400 shadow-sm"
                  : isWrong
                    ? "border-amber-300 shadow-xs"
                    : "border-slate-200 shadow-xs"
              }`}
            >
              {/* Card number & balance scale */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600">
                    Soal {idx + 1}
                  </span>
                  {isSolved && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                      <CheckCircle2 className="size-3.5" />
                      Benar!
                    </span>
                  )}
                </div>

                {/* Two-Pan Balance Scale Illustration */}
                <div className="relative flex flex-col items-center rounded-2xl bg-gradient-to-b from-sky-50/70 to-amber-50/50 px-3 pt-4 pb-3">
                  {/* Tilting Beam + Two Pans */}
                  <div
                    style={{ transform: `rotate(${tiltDeg}deg)` }}
                    className={`relative flex w-full items-end justify-between gap-2 px-1 transition-transform duration-500 ${
                      isSolved ? "animate-float" : ""
                    }`}
                  >
                    {/* Left Pan */}
                    <div className="flex flex-1 flex-col items-center">
                      <div className="flex min-h-12 flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                        {q.leftKeys.map((k, i) => {
                          const fruit = getFruitItem(k);
                          return fruit ? (
                            <CodeIcon key={`${q.id}-l-${k}-${i}`} item={fruit} size="md" />
                          ) : null;
                        })}
                      </div>
                      <div className="h-1.5 w-16 rounded-b-full bg-amber-400" />
                    </div>

                    {/* Right Pan */}
                    <div className="flex flex-1 flex-col items-center">
                      <div className="flex min-h-12 flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                        {q.rightKeys.map((k, i) => {
                          const fruit = getFruitItem(k);
                          return fruit ? (
                            <CodeIcon key={`${q.id}-r-${k}-${i}`} item={fruit} size="md" />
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

              {/* Input + Check Button */}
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
                    className={`h-11 w-20 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${
                      isSolved
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : isWrong
                          ? "border-amber-400 bg-amber-50 text-amber-900"
                          : "border-slate-300 bg-slate-50 text-slate-900 focus:border-indigo-500 focus:bg-white"
                    }`}
                  />
                  {!isSolved && (
                    <button
                      type="button"
                      onClick={() => handleCheck(q)}
                      className="h-11 cursor-pointer rounded-xl bg-indigo-600 px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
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
    </div>
  );
}
