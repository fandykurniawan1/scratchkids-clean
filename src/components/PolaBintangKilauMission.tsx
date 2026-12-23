import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type BadgeId = "A" | "B" | "C" | "D";

interface BadgeOption {
  label: "a" | "b" | "c";
  items: BadgeId[];
}

interface StarSparkleQuestion {
  id: string;
  title: string;
  cycleLength: number;
  sequence: (BadgeId | null)[];
  options: BadgeOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
}

const QUESTIONS_K12: StarSparkleQuestion[] = [
  {
    id: "ssp-12-1",
    title: "Bintang & Kilau",
    cycleLength: 3,
    sequence: ["A", "B", "B", "A", "B", null, null],
    options: [
      { label: "a", items: ["B", "B"] },
      { label: "b", items: ["B", "A"] },
      { label: "c", items: ["A", "B"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
  },
  {
    id: "ssp-12-2",
    title: "Langkah Bergantian",
    cycleLength: 2,
    sequence: ["A", "B", "A", "B", null],
    options: [
      { label: "a", items: ["B"] },
      { label: "b", items: ["A"] },
      { label: "c", items: ["A", "B"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["A"] ✓',
  },
  {
    id: "ssp-12-3",
    title: "Dua Bintang Satu Kilau",
    cycleLength: 3,
    sequence: ["A", "A", "B", "A", "A", null],
    options: [
      { label: "a", items: ["A"] },
      { label: "b", items: ["B"] },
      { label: "c", items: ["A", "B"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["B"] ✓',
  },
  {
    id: "ssp-12-4",
    title: "Kilau Pembuka",
    cycleLength: 2,
    sequence: ["B", "A", "B", "A", null, null],
    options: [
      { label: "a", items: ["B", "A"] },
      { label: "b", items: ["A", "B"] },
      { label: "c", items: ["B", "B"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
  },
];

const QUESTIONS_K34: StarSparkleQuestion[] = [
  {
    id: "ssp-34-1",
    title: "Bintang & Kilau",
    cycleLength: 3,
    sequence: ["A", "B", "B", "A", "B", null, null],
    options: [
      { label: "a", items: ["B", "B"] },
      { label: "b", items: ["B", "A"] },
      { label: "c", items: ["A", "B"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
  },
  {
    id: "ssp-34-2",
    title: "Trio Langit",
    cycleLength: 3,
    sequence: ["A", "B", "C", "A", "B", null, null],
    options: [
      { label: "a", items: ["C", "A"] },
      { label: "b", items: ["A", "C"] },
      { label: "c", items: ["C", "B"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["C", "A"] ✓',
  },
  {
    id: "ssp-34-3",
    title: "Kilau & Bulan Kembar",
    cycleLength: 3,
    sequence: ["B", "C", "C", "B", "C", null, null],
    options: [
      { label: "a", items: ["B", "C"] },
      { label: "b", items: ["C", "B"] },
      { label: "c", items: ["C", "C"] },
    ],
    correctLabel: "b",
    toastCode: 'pola_berikutnya == ["C", "B"] ✓',
  },
  {
    id: "ssp-34-4",
    title: "Pola Empat Lencana",
    cycleLength: 4,
    sequence: ["A", "A", "C", "B", "A", null, null, "B"],
    options: [
      { label: "a", items: ["C", "A"] },
      { label: "b", items: ["A", "B"] },
      { label: "c", items: ["A", "C"] },
    ],
    correctLabel: "c",
    toastCode: 'pola_berikutnya == ["A", "C"] ✓',
  },
  {
    id: "ssp-34-5",
    title: "Siklus Terbalik",
    cycleLength: 3,
    sequence: ["C", "B", "A", "C", null, null, "C"],
    options: [
      { label: "a", items: ["B", "A"] },
      { label: "b", items: ["A", "B"] },
      { label: "c", items: ["B", "C"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "A"] ✓',
  },
];

const QUESTIONS_K56: StarSparkleQuestion[] = [
  {
    id: "ssp-56-1",
    title: "Rantai Bintang-Bulan",
    cycleLength: 4,
    sequence: ["A", "B", "B", "C", "A", "B", null, null, "A"],
    options: [
      { label: "a", items: ["B", "C"] },
      { label: "b", items: ["C", "B"] },
      { label: "c", items: ["B", "B"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "C"] ✓',
  },
  {
    id: "ssp-56-2",
    title: "Kuartet Lengkap",
    cycleLength: 4,
    sequence: ["D", "A", "B", "C", "D", "A", null, null, null],
    options: [
      { label: "a", items: ["B", "C", "D"] },
      { label: "b", items: ["B", "D", "C"] },
      { label: "c", items: ["C", "B", "D"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "C", "D"] ✓',
  },
  {
    id: "ssp-56-3",
    title: "Hati Kembar",
    cycleLength: 4,
    sequence: ["A", "D", "D", "B", "A", null, null, "B", "A"],
    options: [
      { label: "a", items: ["D", "D"] },
      { label: "b", items: ["D", "B"] },
      { label: "c", items: ["A", "D"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["D", "D"] ✓',
  },
  {
    id: "ssp-56-4",
    title: "Rotasi 4 Lencana",
    cycleLength: 4,
    sequence: ["C", "B", "D", "A", "C", null, null, null],
    options: [
      { label: "a", items: ["B", "D", "A"] },
      { label: "b", items: ["D", "B", "A"] },
      { label: "c", items: ["B", "A", "D"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["B", "D", "A"] ✓',
  },
  {
    id: "ssp-56-5",
    title: "Siklus 5 Lencana",
    cycleLength: 5,
    sequence: ["B", "B", "D", "C", "A", "B", "B", null, null, null],
    options: [
      { label: "a", items: ["D", "C", "A"] },
      { label: "b", items: ["D", "A", "C"] },
      { label: "c", items: ["C", "D", "A"] },
    ],
    correctLabel: "a",
    toastCode: 'pola_berikutnya == ["D", "C", "A"] ✓',
  },
];

function PastelBadgeSvg({
  badge,
  size = "md",
}: {
  badge: BadgeId;
  size?: "sm" | "md";
}) {
  const cls =
    size === "sm"
      ? "h-10 w-10"
      : "h-12 w-12 sm:h-14 sm:w-14";

  return (
    <div
      className={`flex items-center justify-center rounded-full border border-slate-700 bg-white shadow-xs ${cls}`}
      aria-label={`Lencana ${badge}`}
    >
      {badge === "A" && (
        <svg viewBox="0 0 48 48" className="h-4/5 w-4/5">
          {/* Besar kuning #f6c453 */}
          <path
            d="M17 11 L19.6 16.5 L25.6 17.3 L21.2 21.5 L22.3 27.4 L17 24.5 L11.7 27.4 L12.8 21.5 L8.4 17.3 L14.4 16.5 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Sedang ungu pastel #a9a6d9 */}
          <path
            d="M33 21 L34.7 24.6 L38.6 25.1 L35.8 27.8 L36.5 31.7 L33 29.8 L29.5 31.7 L30.2 27.8 L27.4 25.1 L31.3 24.6 Z"
            fill="#a9a6d9"
            stroke="#7e79b8"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Kecil pink #f698a5 */}
          <path
            d="M20 31 L21.2 33.4 L23.8 33.8 L21.9 35.6 L22.4 38.2 L20 36.9 L17.6 38.2 L18.1 35.6 L16.2 33.8 L18.8 33.4 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {badge === "B" && (
        <svg viewBox="0 0 48 48" className="h-4/5 w-4/5">
          {/* Besar pink #f698a5 */}
          <path
            d="M17 9 Q18.4 17.6 27 19 Q18.4 20.4 17 29 Q15.6 20.4 7 19 Q15.6 17.6 17 9 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Sedang ungu pastel #a9a6d9 */}
          <path
            d="M33 19 Q34 25 40 26 Q34 27 33 33 Q32 27 26 26 Q32 25 33 19 Z"
            fill="#a9a6d9"
            stroke="#7e79b8"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Kecil kuning #f6c453 */}
          <path
            d="M21 30 Q21.7 34.3 26 35 Q21.7 35.7 21 40 Q20.3 35.7 16 35 Q20.3 34.3 21 30 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {badge === "C" && (
        <svg viewBox="0 0 48 48" className="h-4/5 w-4/5">
          {/* Bulan sabit kuning pastel */}
          <path
            d="M28 11 C20 11 14 17 14 25 C14 33 20 38 28 38 C22.5 35.5 20.5 30.5 20.5 25 C20.5 19.5 22.5 13.8 28 11 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* 2 titik kilau biru muda */}
          <circle cx="33" cy="18" r="2.6" fill="#7dd3fc" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="35" cy="28" r="2" fill="#7dd3fc" stroke="#38bdf8" strokeWidth="1" />
        </svg>
      )}

      {badge === "D" && (
        <svg viewBox="0 0 48 48" className="h-4/5 w-4/5">
          {/* Mint */}
          <path
            d="M17 22 C17 19.5 14 18 12.2 19.8 C10.6 21.4 12.5 24.5 17 27.8 C21.5 24.5 23.4 21.4 21.8 19.8 C20 18 17 19.5 17 22 Z"
            fill="#6ee7b7"
            stroke="#10b981"
            strokeWidth="1.1"
          />
          {/* Kuning */}
          <path
            d="M32 18 C32 15.8 29.3 14.5 27.7 16.1 C26.2 17.6 28 20.3 32 23.2 C36 20.3 37.8 17.6 36.3 16.1 C34.7 14.5 32 15.8 32 18 Z"
            fill="#f6c453"
            stroke="#d99b26"
            strokeWidth="1.1"
          />
          {/* Pink */}
          <path
            d="M27 31 C27 28.8 24.3 27.5 22.7 29.1 C21.2 30.6 23 33.3 27 36.2 C31 33.3 32.8 30.6 31.3 29.1 C29.7 27.5 27 28.8 27 31 Z"
            fill="#f698a5"
            stroke="#d96b7c"
            strokeWidth="1.1"
          />
        </svg>
      )}
    </div>
  );
}

const CYCLE_RING_CLASSES = [
  "ring-2 ring-emerald-300 bg-emerald-50/70 rounded-2xl",
  "ring-2 ring-sky-300 bg-sky-50/70 rounded-2xl",
  "ring-2 ring-violet-300 bg-violet-50/70 rounded-2xl",
];

interface PolaBintangKilauMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBintangKilauMission: React.FC<PolaBintangKilauMissionProps> = ({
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
    return scores["pola-bintang-kilau"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeQuestions = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 53);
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
        "Bandingkan bentuk bintang 5-sudut dengan kilau 4-sudut dari awal deretan!",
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
      saveGameBestScore("pola-bintang-kilau", score);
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-amber-50 via-pink-50/70 to-indigo-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-400 to-indigo-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            ✨
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Pola Bintang &amp; Kilau Selesai!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Matamu sangat jeli membedakan bentuk lencana dengan{" "}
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
          {/* Badge Sequence Card */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Siklus {currentQ.cycleLength} Lencana!
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentQ.sequence.map((badge, idx) => {
                const isMissing = badge === null;
                const filledBadge =
                  isMissing && isSolvedStep
                    ? winningItems[missingCounter++]
                    : badge;
                const cycleIdx = Math.floor(idx / currentQ.cycleLength);
                const showCycleHighlight = isSolvedStep || gradeLevel === "1-2";

                return (
                  <div
                    key={idx}
                    className={`p-1 transition-all ${
                      showCycleHighlight
                        ? CYCLE_RING_CLASSES[cycleIdx % CYCLE_RING_CLASSES.length]
                        : ""
                    }`}
                  >
                    {filledBadge ? (
                      <div className={isMissing && isSolvedStep ? "animate-pop-in" : ""}>
                        <PastelBadgeSvg badge={filledBadge} size="md" />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full border-2 border-dashed border-amber-400 bg-amber-50 text-xl font-black text-amber-700 sm:h-14 sm:w-14">
                        ?
                      </div>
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
                  className={`group flex min-h-[56px] flex-col items-center gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                    {opt.items.map((badge, i) => (
                      <PastelBadgeSvg key={i} badge={badge} size="sm" />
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
