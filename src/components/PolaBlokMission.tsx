import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type BlockKey = "T" | "Z" | "O" | "U" | "L";

const BLOCK_MATRICES: Record<BlockKey, number[][]> = {
  T: [
    [1, 1, 1],
    [0, 1, 0],
  ],
  Z: [
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  U: [
    [1, 0, 1],
    [1, 1, 1],
  ],
  L: [
    [1, 0],
    [1, 0],
    [1, 1],
  ],
};

interface BlockOption {
  label: "a" | "b" | "c";
  items: BlockKey[];
}

interface BlockPatternQuestion {
  id: string;
  title: string;
  cycleLength: number;
  sequence: (BlockKey | null)[];
  options: BlockOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
}

const QUESTIONS_K12: BlockPatternQuestion[] = [
  {
    id: "bp-12-1",
    title: "Blok T dan O",
    cycleLength: 2,
    sequence: ["T", "O", "T", "O", null],
    options: [
      { label: "a", items: ["T"] },
      { label: "b", items: ["O"] },
      { label: "c", items: ["U"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["T"] ✓',
  },
  {
    id: "bp-12-2",
    title: "Dua Kotak Satu U",
    cycleLength: 3,
    sequence: ["O", "O", "U", "O", "O", null],
    options: [
      { label: "a", items: ["O"] },
      { label: "b", items: ["U"] },
      { label: "c", items: ["T"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikut == ["U"] ✓',
  },
  {
    id: "bp-12-3",
    title: "Langkah T dan Z",
    cycleLength: 2,
    sequence: ["T", "Z", "T", null, "T", "Z"],
    options: [
      { label: "a", items: ["T"] },
      { label: "b", items: ["O"] },
      { label: "c", items: ["Z"] },
    ],
    correctLabel: "c",
    toastCode: 'pola_berikut == ["Z"] ✓',
  },
  {
    id: "bp-12-4",
    title: "Trio Blok",
    cycleLength: 3,
    sequence: ["U", "T", "O", "U", "T", null],
    options: [
      { label: "a", items: ["O"] },
      { label: "b", items: ["T"] },
      { label: "c", items: ["U"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["O"] ✓',
  },
];

const QUESTIONS_K34: BlockPatternQuestion[] = [
  {
    id: "bp-34-1",
    title: "Kuartet Tetris",
    cycleLength: 4,
    sequence: ["T", "Z", "O", "U", "T", "Z", null, null],
    options: [
      { label: "a", items: ["O", "U"] },
      { label: "b", items: ["T", "O"] },
      { label: "c", items: ["O", "Z"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["O", "U"] ✓',
  },
  {
    id: "bp-34-2",
    title: "Putaran O-T-U",
    cycleLength: 3,
    sequence: ["O", "T", "U", "O", "T", null, null],
    options: [
      { label: "a", items: ["O", "U"] },
      { label: "b", items: ["U", "O"] },
      { label: "c", items: ["T", "U"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikut == ["U", "O"] ✓',
  },
  {
    id: "bp-34-3",
    title: "Kotak Kembar",
    cycleLength: 4,
    sequence: ["Z", "O", "O", "T", "Z", "O", null, null],
    options: [
      { label: "a", items: ["Z", "T"] },
      { label: "b", items: ["T", "O"] },
      { label: "c", items: ["O", "T"] },
    ],
    correctLabel: "c",
    toastCode: 'pola_berikut == ["O", "T"] ✓',
  },
  {
    id: "bp-34-4",
    title: "Siklus U-Z-T",
    cycleLength: 3,
    sequence: ["U", "Z", "T", "U", "Z", null, null],
    options: [
      { label: "a", items: ["T", "U"] },
      { label: "b", items: ["U", "T"] },
      { label: "c", items: ["T", "Z"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["T", "U"] ✓',
  },
  {
    id: "bp-34-5",
    title: "Dua T di Awal",
    cycleLength: 4,
    sequence: ["T", "T", "U", "Z", "T", "T", null, null],
    options: [
      { label: "a", items: ["Z", "U"] },
      { label: "b", items: ["U", "Z"] },
      { label: "c", items: ["T", "Z"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikut == ["U", "Z"] ✓',
  },
];

const QUESTIONS_K56: BlockPatternQuestion[] = [
  {
    id: "bp-56-1",
    title: "Lima Blok Lengkap",
    cycleLength: 5,
    sequence: ["T", "Z", "O", "U", "L", "T", "Z", null, null, null],
    options: [
      { label: "a", items: ["O", "U", "L"] },
      { label: "b", items: ["O", "L", "U"] },
      { label: "c", items: ["U", "O", "L"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["O", "U", "L"] ✓',
  },
  {
    id: "bp-56-2",
    title: "Rantai Blok L",
    cycleLength: 4,
    sequence: ["L", "O", "Z", "T", "L", "O", null, null, "L", "O"],
    options: [
      { label: "a", items: ["Z", "T"] },
      { label: "b", items: ["T", "Z"] },
      { label: "c", items: ["Z", "L"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["Z", "T"] ✓',
  },
  {
    id: "bp-56-3",
    title: "Gerbang Kembar",
    cycleLength: 5,
    sequence: ["U", "U", "L", "Z", "O", "U", "U", null, null, null],
    options: [
      { label: "a", items: ["L", "Z", "O"] },
      { label: "b", items: ["L", "O", "Z"] },
      { label: "c", items: ["Z", "L", "O"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["L", "Z", "O"] ✓',
  },
  {
    id: "bp-56-4",
    title: "Putaran 5 Bentuk",
    cycleLength: 5,
    sequence: ["Z", "T", "L", "U", "O", "Z", null, null, null, "O"],
    options: [
      { label: "a", items: ["T", "L", "U"] },
      { label: "b", items: ["T", "U", "L"] },
      { label: "c", items: ["L", "T", "U"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["T", "L", "U"] ✓',
  },
  {
    id: "bp-56-5",
    title: "Blok L Kembar",
    cycleLength: 5,
    sequence: ["O", "L", "L", "T", "Z", "O", null, null, null, "Z"],
    options: [
      { label: "a", items: ["L", "L", "T"] },
      { label: "b", items: ["L", "T", "L"] },
      { label: "c", items: ["T", "L", "L"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikut == ["L", "L", "T"] ✓',
  },
];

function PolyominoBlock({
  shape,
  size = "md",
}: {
  shape: BlockKey;
  size?: "sm" | "md";
}) {
  const matrix = BLOCK_MATRICES[shape];
  const cellSize = size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3 sm:h-3.5 sm:w-3.5";

  return (
    <div
      className="inline-flex flex-col gap-[2px]"
      aria-label={`Blok ${shape}`}
    >
      {matrix.map((row, rIdx) => (
        <div key={rIdx} className="flex gap-[2px]">
          {row.map((cell, cIdx) => (
            <span
              key={cIdx}
              className={`${cellSize} rounded-[2px] ${
                cell === 1 ? "bg-[#111111]" : "bg-transparent"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

const CYCLE_RING_CLASSES = [
  "border-emerald-400 bg-emerald-50/70",
  "border-sky-400 bg-sky-50/70",
  "border-violet-400 bg-violet-50/70",
];

interface PolaBlokMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBlokMission: React.FC<PolaBlokMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["pola-blok"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeQuestions = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 73);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const currentQ = activeQuestions[stepIdx];
  const totalSteps = activeQuestions.length;

  const playTone = useCallback(
    (type: "good" | "bad" | "win") => {
      if (soundMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playNote = (
          freq: number,
          start: number,
          duration: number,
          wave: OscillatorType = "triangle",
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + duration + 0.02);
        };

        if (type === "good") {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.18);
          playNote(783.99, now + 0.2, 0.22);
        } else if (type === "bad") {
          playNote(240, now, 0.15, "sawtooth");
          playNote(195, now + 0.12, 0.18, "sawtooth");
        } else {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.14);
          playNote(783.99, now + 0.2, 0.16);
          playNote(1046.5, now + 0.32, 0.32);
        }
      } catch {
        // Ignore WebAudio failures
      }
    },
    [soundMuted],
  );

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ) return null;

  const winningItems =
    currentQ.options.find((o) => o.label === currentQ.correctLabel)?.items ?? [];

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(label);

    if (label === currentQ.correctLabel) {
      setWrongLabel(null);
      setHintText(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.toastCode);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(label);
      setMistakes((m) => m + 1);
      setHintText(
        "Amati urutan bentuk blok dari kiri sampai sebelum mulai mengulang lagi!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setHintText(null);
      setToastMsg(null);
    } else {
      const score = Math.max(400, 1000 - mistakes * 80);
      saveGameBestScore("pola-blok", score);
      setBestScore((prev) => Math.max(prev, score));
      setCompletedAll(true);
      setCelebrateTrigger((c) => c + 1);
      playTone("win");
    }
  };

  const handleReplay = () => {
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setHintText(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  let missingCounter = 0;

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-slate-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-indigo-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-slate-700 via-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-indigo-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🧱
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Pola Blok Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jeli membaca urutan blok berulang dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0 ? "sempurna tanpa salah!" : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50 active:translate-y-1"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={() => onAllSolved?.()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-105 active:translate-y-1"
            >
              <Check className="h-5 w-5" />
              Selesai &amp; Ambil Bintang!
            </button>
          </div>
        </div>
      ) : (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Block Sequence Card */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Siklus {currentQ.cycleLength} Blok!
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-center gap-2.5">
              {currentQ.sequence.map((block, idx) => {
                const isMissing = block === null;
                const filledBlock =
                  isMissing && isSolvedStep
                    ? winningItems[missingCounter++]
                    : block;
                const cycleIdx = Math.floor(idx / currentQ.cycleLength);
                const showCycleBorder = isSolvedStep || gradeLevel === "1-2";

                return (
                  <div
                    key={idx}
                    className={`flex min-h-[54px] min-w-[50px] items-center justify-center rounded-2xl border-2 p-2 shadow-xs transition-all ${
                      showCycleBorder
                        ? `border-dashed ${CYCLE_RING_CLASSES[cycleIdx % CYCLE_RING_CLASSES.length]}`
                        : isMissing
                          ? "animate-pulse border-b-4 border-amber-500 bg-amber-50"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    {filledBlock ? (
                      <div className={isMissing && isSolvedStep ? "animate-pop-in" : ""}>
                        <PolyominoBlock shape={filledBlock} size="md" />
                      </div>
                    ) : (
                      <span className="text-xl font-black text-amber-700">?</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono">{toastMsg}</code>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {hintText}
            </div>
          )}

          {/* 3 Choices */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses =
                  "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt.label)}
                  className={`group flex min-h-[60px] flex-col items-center gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isCorrectChosen && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
                    {opt.items.map((block, i) => (
                      <div
                        key={i}
                        className="flex min-h-[42px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-1.5"
                      >
                        <PolyominoBlock shape={block} size="sm" />
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {isSolvedStep && (
            <div className="sticky bottom-0 z-10 pt-1">
              <button
                type="button"
                onClick={handleNextStep}
                className="animate-pop-in flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:translate-y-1"
                style={{ touchAction: "manipulation" }}
              >
                {stepIdx + 1 < totalSteps
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
