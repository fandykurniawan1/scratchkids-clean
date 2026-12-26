import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Sparkles, Trophy, RotateCcw, X } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type WeatherSymbol = "bintang" | "awan" | "matahari" | "";
type ShapeSymbol = "●" | "▲" | "■" | "";

interface WeatherOption {
  label: "a" | "b" | "c";
  grid: ShapeSymbol[][];
}

interface WeatherQuestion {
  id: number;
  title: string;
  sourceGrid: WeatherSymbol[][];
  options: WeatherOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
  hint: string;
}

const WEATHER_TO_SHAPE: Record<Exclude<WeatherSymbol, "">, ShapeSymbol> = {
  bintang: "●",
  awan: "▲",
  matahari: "■",
};

const WEATHER_QUESTIONS: WeatherQuestion[] = [
  {
    id: 1,
    title: "Kotak Cuaca Cerah",
    sourceGrid: [
      ["matahari", "awan", ""],
      ["", "bintang", "matahari"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["■", "▲", ""],
          ["", "■", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["■", "▲", ""],
          ["", "●", "■"],
        ],
      },
      {
        label: "c",
        grid: [
          ["●", "▲", ""],
          ["", "●", "■"],
        ],
      },
    ],
    correctLabel: "b",
    toastCode: 'encode_grid(cuaca_1) == "b" ✓',
    hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
  },
  {
    id: 2,
    title: "Langit Berbintang",
    sourceGrid: [
      ["bintang", "", "awan"],
      ["matahari", "awan", ""],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["●", "", "▲"],
          ["■", "▲", ""],
        ],
      },
      {
        label: "b",
        grid: [
          ["●", "", "■"],
          ["■", "▲", ""],
        ],
      },
      {
        label: "c",
        grid: [
          ["▲", "", "●"],
          ["■", "●", ""],
        ],
      },
    ],
    correctLabel: "a",
    toastCode: 'encode_grid(cuaca_2) == "a" ✓',
    hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
  },
  {
    id: 3,
    title: "Sore Berawan",
    sourceGrid: [
      ["", "matahari", "bintang"],
      ["awan", "", "bintang"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["", "●", "■"],
          ["▲", "", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["", "■", "▲"],
          ["▲", "", "●"],
        ],
      },
      {
        label: "c",
        grid: [
          ["", "■", "●"],
          ["▲", "", "●"],
        ],
      },
    ],
    correctLabel: "c",
    toastCode: 'encode_grid(cuaca_3) == "c" ✓',
    hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
  },
  {
    id: 4,
    title: "Pagi Hangat",
    sourceGrid: [
      ["awan", "bintang", "matahari"],
      ["", "matahari", ""],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["▲", "■", "●"],
          ["", "■", ""],
        ],
      },
      {
        label: "b",
        grid: [
          ["▲", "●", "■"],
          ["", "■", ""],
        ],
      },
      {
        label: "c",
        grid: [
          ["●", "▲", "■"],
          ["", "▲", ""],
        ],
      },
    ],
    correctLabel: "b",
    toastCode: 'encode_grid(cuaca_4) == "b" ✓',
    hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
  },
  {
    id: 5,
    title: "Malam & Siang",
    sourceGrid: [
      ["matahari", "matahari", ""],
      ["bintang", "awan", "bintang"],
    ],
    options: [
      {
        label: "a",
        grid: [
          ["■", "●", ""],
          ["●", "▲", "●"],
        ],
      },
      {
        label: "b",
        grid: [
          ["■", "■", ""],
          ["▲", "●", "▲"],
        ],
      },
      {
        label: "c",
        grid: [
          ["■", "■", ""],
          ["●", "▲", "●"],
        ],
      },
    ],
    correctLabel: "c",
    toastCode: 'encode_grid(cuaca_5) == "c" ✓',
    hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
  },
];

function WeatherIconSvg({
  symbol,
  size = "md",
}: {
  symbol: WeatherSymbol;
  size?: "sm" | "md";
}) {
  if (!symbol) return null;
  const cls = size === "sm" ? "h-8 w-8" : "h-10 w-10 sm:h-12 sm:w-12";

  if (symbol === "bintang") {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-label="Bintang pastel">
        <path
          d="M24 5 L29.2 16.5 L41.8 18 L32.4 26.7 L35 39.2 L24 33 L13 39.2 L15.6 26.7 L6.2 18 L18.8 16.5 Z"
          fill="#ffe066"
          stroke="#e59934"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="20.5" cy="22" r="1.6" fill="#7c4a03" />
        <circle cx="27.5" cy="22" r="1.6" fill="#7c4a03" />
        <path
          d="M21.5 26 Q24 28.5 26.5 26"
          fill="none"
          stroke="#7c4a03"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (symbol === "awan") {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-label="Awan biru muda">
        <path
          d="M14 35 H35 C39.5 35 42.5 31.8 42.5 27.6 C42.5 23.7 39.7 20.6 35.9 20.1 C34.8 14.3 29.8 10.2 23.8 10.2 C17.2 10.2 12 15.2 11.7 21.6 C8.1 22.3 5.5 25.4 5.5 29 C5.5 32.5 8.5 35 14 35 Z"
          fill="#a5d8ff"
          stroke="#4dabf7"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="24" r="1.5" fill="#1864ab" />
        <circle cx="28" cy="24" r="1.5" fill="#1864ab" />
        <path
          d="M21.5 27.5 Q24 29.8 26.5 27.5"
          fill="none"
          stroke="#1864ab"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={cls} aria-label="Matahari kuning">
      <g stroke="#f59f00" strokeWidth="2.8" strokeLinecap="round">
        <line x1="24" y1="4" x2="24" y2="8.5" />
        <line x1="24" y1="39.5" x2="24" y2="44" />
        <line x1="4" y1="24" x2="8.5" y2="24" />
        <line x1="39.5" y1="24" x2="44" y2="24" />
        <line x1="9.8" y1="9.8" x2="13" y2="13" />
        <line x1="35" y1="35" x2="38.2" y2="38.2" />
        <line x1="38.2" y1="9.8" x2="35" y2="13" />
        <line x1="13" y1="35" x2="9.8" y2="38.2" />
      </g>
      <circle
        cx="24"
        cy="24"
        r="11.5"
        fill="#ffd43b"
        stroke="#f59f00"
        strokeWidth="2.5"
      />
      <circle cx="20.5" cy="22.5" r="1.5" fill="#7c4a03" />
      <circle cx="27.5" cy="22.5" r="1.5" fill="#7c4a03" />
      <path
        d="M21 26.5 Q24 29.2 27 26.5"
        fill="none"
        stroke="#7c4a03"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShapeIconSvg({
  shape,
  size = "md",
}: {
  shape: ShapeSymbol;
  size?: "sm" | "md";
}) {
  if (!shape) return null;
  const cls =
    size === "sm" ? "h-5 w-5 sm:h-6 sm:w-6" : "h-9 w-9 sm:h-11 sm:w-11";

  if (shape === "●") {
    return (
      <svg viewBox="0 0 40 40" className={cls} aria-label="Lingkaran">
        <circle cx="20" cy="20" r="14" fill="#222052" />
      </svg>
    );
  }
  if (shape === "▲") {
    return (
      <svg viewBox="0 0 40 40" className={cls} aria-label="Segitiga">
        <polygon points="20,6 35,34 5,34" fill="#222052" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={cls} aria-label="Persegi">
      <rect x="7" y="7" width="26" height="26" rx="3" fill="#222052" />
    </svg>
  );
}

interface SandiCuacaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build20WeatherQuestions(grade: GradeLevel): WeatherQuestion[] {
  const seed = grade === "1-2" ? 4901 : grade === "3-4" ? 5901 : 6901;
  const rng = createSeededRng(seed);
  const syms: WeatherSymbol[] = ["bintang", "awan", "matahari", ""];
  const list: WeatherQuestion[] = [...WEATHER_QUESTIONS];

  for (let i = WEATHER_QUESTIONS.length; i < 20; i += 1) {
    const sourceGrid: WeatherSymbol[][] = Array.from({ length: 2 }, () =>
      Array.from({ length: 3 }, () => syms[Math.floor(rng() * syms.length)]),
    );
    if (sourceGrid.flat().every((c) => c === "")) {
      sourceGrid[0][0] = "bintang";
      sourceGrid[1][1] = "matahari";
    }
    const targetShape: ShapeSymbol[][] = sourceGrid.map((r) =>
      r.map((c) => (c === "" ? "" : WEATHER_TO_SHAPE[c])),
    );
    const mutate = (g: ShapeSymbol[][], mr: number, mc: number): ShapeSymbol[][] =>
      g.map((r, ri) =>
        r.map((v, ci) => {
          if (ri === mr && ci === mc) {
            return v === "●" ? "■" : v === "▲" ? "●" : "▲";
          }
          return v;
        }),
      );
    const d1 = mutate(targetShape, 0, Math.floor(rng() * 3));
    const d2 = mutate(targetShape, 1, Math.floor(rng() * 3));
    list.push({
      id: i + 1,
      title: `Sandi Cuaca #${i + 1}`,
      sourceGrid,
      options: [
        { label: "a", grid: targetShape },
        { label: "b", grid: d1 },
        { label: "c", grid: d2 },
      ],
      correctLabel: "a",
      toastCode: `encode_grid(cuaca_${i + 1}) == "a" ✓`,
      hint: "Periksa kamus kode: bintang = ●, awan = ▲, matahari = ■!",
    });
  }
  return list;
}

interface WeatherStage2Question {
  id: string;
  tag: string;
  prompt: string;
  choices: Array<{ id: string; label: string; shape?: ShapeSymbol; weather?: Exclude<WeatherSymbol, ""> }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

const WEATHER_STAGE2_QUESTIONS: WeatherStage2Question[] = [
  {
    id: "sc-s2-1",
    tag: "Soal 1 • Cek Fakta",
    prompt: "Cek Fakta: Pada kamus cuaca, simbol Bintang (⭐) berubah menjadi Lingkaran (●).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Di kamus kode cuaca, bintang ⭐ dipetakan menjadi ●.",
    badFeedback: "✗ Lihat kamus di atas: bintang ⭐ → ●.",
  },
  {
    id: "sc-s2-2",
    tag: "Soal 2 • Cek Fakta Ganda",
    prompt: "Cek Fakta Ganda: Awan (☁️) berubah menjadi Segitiga (▲) DAN Matahari (☀️) menjadi Persegi (■).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Keduanya tepat sesuai kamus: ☁️→▲ DAN ☀️→■.",
    badFeedback: "✗ Periksa pasangan di kamus atas: ☁️→▲ dan ☀️→■.",
  },
  {
    id: "sc-s2-3",
    tag: "Soal 3 • Negasi Dasar (BUKAN)",
    prompt: "Pilih simbol yang BUKAN berubah menjadi Persegi (■)!",
    choices: [
      { id: "a", label: "a. Matahari", weather: "matahari" },
      { id: "b", label: "b. Awan", weather: "awan" },
      { id: "c", label: "c. Kode ■", shape: "■" },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Awan (☁️) berubah menjadi Segitiga (▲), BUKAN Persegi (■).",
    badFeedback: "✗ Matahari berubah menjadi ■; cari yang BUKAN ■.",
  },
  {
    id: "sc-s2-4",
    tag: "Soal 4 • Negasi & Cek Fakta",
    prompt: "Pernyataan: Simbol Bintang (⭐) TIDAK berubah menjadi Segitiga (▲).",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Bintang berubah menjadi ●, jadi memang TIDAK menjadi ▲.",
    badFeedback: "✗ Karena ⭐→● (bukan ▲), pernyataan bernilai BENAR.",
  },
  {
    id: "sc-s2-5",
    tag: "Soal 5 • Tantangan Negasi",
    prompt: "Pilih bentuk kode yang BUKAN Lingkaran (●), TETAPI merupakan hasil dari Awan (☁️)!",
    choices: [
      { id: "a", label: "a. Lingkaran (●)", shape: "●" },
      { id: "b", label: "b. Segitiga (▲)", shape: "▲" },
      { id: "c", label: "c. Persegi (■)", shape: "■" },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Segitiga (▲) bukan ● DAN merupakan hasil kode dari Awan (☁️).",
    badFeedback: "✗ Syaratnya dua: BUKAN ● DAN merupakan kode dari Awan (☁️→▲).",
  },
];

export const SandiCuacaMission: React.FC<SandiCuacaMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [isTransforming, setIsTransforming] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["sandi-cuaca"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const baseQuestions = build20WeatherQuestions(gradeLevel);
  const activeQuestions = baseQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 1);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
      toastCode: `encode_grid(cuaca_${item.id}) == "${adapted.correctLabel}" ✓`,
    };
  });
  const currentQ = activeQuestions[stepIndex];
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
          playNote(783.99, now + 0.2, 0.24);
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

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;

    setSelectedLabel(label);

    if (label === currentQ.correctLabel) {
      setWrongLabel(null);
      setHintText(null);
      setIsTransforming(true);
      setIsSolvedStep(true);
      setToastMsg(currentQ.toastCode);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(label);
      setMistakes((m) => m + 1);
      setHintText(currentQ.hint);
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIndex + 1 < totalSteps) {
      setStepIndex((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setIsTransforming(false);
      setToastMsg(null);
      setHintText(null);
    } else {
      const score = Math.max(400, 1000 - mistakes * 80);
      saveGameBestScore("sandi-cuaca", score);
      setBestScore((prev) => Math.max(prev, score));
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    }
  };

  const handleReplay = () => {
    setStepIndex(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setIsTransforming(false);
    setToastMsg(null);
    setHintText(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIndex + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  if (stage2Mode) {
    const q2 = WEATHER_STAGE2_QUESTIONS[s2Idx];
    const isLastS2 = s2Idx === WEATHER_STAGE2_QUESTIONS.length - 1;
    return (
      <div className="relative space-y-4">
        <DecomposeSparkle3D
          burstTrigger={burstTrigger}
          celebrateTrigger={celebrateTrigger}
        />

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => setStage2Mode(false)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-emerald-800"
          >
            <Check className="h-3.5 w-3.5" />
            Tahap 1: 20 Soal Sandi Cuaca
          </button>
          <span className="text-slate-400">→</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400 bg-purple-100 px-3 py-1 text-purple-900 ring-2 ring-purple-200">
            Tahap 2: Cek Fakta &amp; Negasi
          </span>
        </div>

        <div className="space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 text-center shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
              Tahap 2 • {q2.tag}
            </span>
            <span className="text-slate-500">
              {s2Idx + 1} / {WEATHER_STAGE2_QUESTIONS.length}
            </span>
          </div>

          <div className="mx-auto grid max-w-sm grid-cols-3 gap-2 rounded-2xl border border-purple-200 bg-white p-3 shadow-xs">
            {(["bintang", "awan", "matahari"] as const).map((sym) => (
              <div
                key={`w2-${sym}`}
                className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-sky-50/60 py-2"
              >
                <span className="text-2xl leading-none">
                  {sym === "bintang" ? "⭐" : sym === "awan" ? "☁️" : "☀️"}
                </span>
                <span className="text-xs font-black text-slate-400">↓</span>
                <span className="text-xl font-black text-[#222052]">
                  {WEATHER_TO_SHAPE[sym]}
                </span>
              </div>
            ))}
          </div>

          <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
        </div>

        <div
          className={`grid gap-3 ${
            q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
          }`}
        >
          {q2.choices.map((ch) => {
            const isSelected = s2Selected === ch.id;
            const isCorrect = s2Status === "correct" && ch.id === q2.correctId;
            const isWrong = s2Status === "wrong" && isSelected;
            return (
              <button
                key={ch.id}
                type="button"
                disabled={s2Status === "correct"}
                onClick={() => {
                  setS2Selected(ch.id);
                  if (ch.id === q2.correctId) {
                    playTone("good");
                    setS2Status("correct");
                    setBurstTrigger((c) => c + 1);
                  } else {
                    playTone("bad");
                    setS2Status("wrong");
                    onWrongAttempt?.();
                  }
                }}
                className={`flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all ${
                  isCorrect
                    ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                    : isWrong
                      ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                      : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                }`}
              >
                {ch.weather && (
                  <span className="text-2xl leading-none">
                    {ch.weather === "bintang" ? "⭐" : ch.weather === "awan" ? "☁️" : "☀️"}
                  </span>
                )}
                {ch.shape && (
                  <span className="text-2xl font-black text-[#222052] leading-none">
                    {ch.shape}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                  {ch.id === "false" && <X className="size-4 text-rose-600" />}
                  <span>{ch.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {s2Status === "correct" && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
            {q2.okFeedback}
          </div>
        )}
        {s2Status === "wrong" && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-900 sm:text-sm">
            {q2.badFeedback}
          </div>
        )}

        <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
          {s2Status === "correct" ? (
            <button
              type="button"
              onClick={() => {
                if (isLastS2) {
                  const bonus = gradeLevel === "5-6" ? 150 : 0;
                  const finalScore = Math.max(400, 1000 - mistakes * 80) + bonus;
                  saveGameBestScore("sandi-cuaca", finalScore);
                  setBestScore((prev) => Math.max(prev, finalScore));
                  try {
                    window.localStorage.setItem(
                      `nalarkode:sandi-cuaca:stage2:${gradeLevel}`,
                      JSON.stringify({ done: true, score: finalScore }),
                    );
                  } catch {
                    // Ignore storage errors
                  }
                  setStage2Mode(false);
                  setCompletedAll(true);
                  setCelebrateTrigger((c) => c + 1);
                  playTone("win");
                } else {
                  setS2Idx((i) => i + 1);
                  setS2Selected(null);
                  setS2Status("idle");
                }
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
            >
              {isLastS2 ? "Lihat Hasil & Ambil Bintang!" : "Lanjut Soal Berikutnya"}
              <ChevronRight className="size-4" />
            </button>
          ) : s2Status === "wrong" ? (
            <button
              type="button"
              onClick={() => {
                setS2Selected(null);
                setS2Status("idle");
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
            >
              <RotateCcw className="size-4" />
              Coba Lagi
            </button>
          ) : (
            <p className="text-center text-xs font-semibold text-slate-500">
              Pilih jawaban di atas ya!
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400 bg-sky-100 px-3 py-1 text-sky-900 ring-2 ring-sky-200">
          Tahap 1: 20 Soal Sandi Cuaca
        </span>
        <span className="text-slate-400">→</span>
        <button
          type="button"
          onClick={() => {
            setStage2Mode(true);
            setS2Idx(0);
            setS2Selected(null);
            setS2Status("idle");
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-purple-700 hover:brightness-95"
        >
          Tahap 2: Cek Fakta &amp; Negasi
        </button>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 shadow-sm border border-indigo-100">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIndex + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-indigo-700 shadow-sm border border-indigo-100">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-white/90 p-0.5 shadow-inner border border-indigo-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-emerald-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-sky-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-3xl shadow-inner border-2 border-emerald-200">
            🌟
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Sandi Cuaca Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu berhasil mengubah simbol cuaca menjadi kode geometri dengan{" "}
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
          {/* Kamus Transformasi Simbol (Atas -> Bawah) */}
          <div className="rounded-2xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/90 to-white p-3.5 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-sky-800">
                Kamus Kode Cuaca (Atas → Bawah)
              </span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                encode(simbol)
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { weather: "bintang", shape: "●", label: "Bintang → Lingkaran" },
                  { weather: "awan", shape: "▲", label: "Awan → Segitiga" },
                  { weather: "matahari", shape: "■", label: "Matahari → Persegi" },
                ] as const
              ).map((item) => (
                <div
                  key={item.weather}
                  className="flex flex-col items-center rounded-2xl border-2 border-sky-100 bg-white p-2 shadow-sm"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50">
                    <WeatherIconSvg symbol={item.weather} size="sm" />
                  </div>
                  <span className="my-1 text-xs font-black text-slate-400">
                    ↓
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50/80">
                    <ShapeIconSvg shape={item.shape} size="sm" />
                  </div>
                  <span className="mt-1 text-center text-[11px] font-bold leading-tight text-slate-600">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Main 2x3 Source Grid */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIndex + 1} • {currentQ.title}
              </span>
              {isTransforming && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Berubah!
                </span>
              )}
            </div>

            <div className="mx-auto grid max-w-[280px] grid-cols-3 gap-2 rounded-2xl border-2 border-slate-700 bg-slate-100 p-2 shadow-inner">
              {currentQ.sourceGrid.flatMap((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const transformedShape =
                    cell && isTransforming ? WEATHER_TO_SHAPE[cell] : "";
                  return (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className={`flex aspect-square items-center justify-center rounded-xl border-2 transition-all duration-500 ${
                        transformedShape
                          ? "scale-105 border-emerald-400 bg-emerald-50 shadow-sm"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {transformedShape ? (
                        <div className="animate-pop-in">
                          <ShapeIconSvg shape={transformedShape} size="md" />
                        </div>
                      ) : (
                        <WeatherIconSvg symbol={cell} size="md" />
                      )}
                    </div>
                  );
                }),
              )}
            </div>
          </div>

          {/* Toast or Hint */}
          {gradeLevel === "1-2" && !isSolvedStep && !hintText && (
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/90 px-4 py-2 text-center text-xs font-bold text-emerald-800 shadow-xs">
              💡 Petunjuk Dasar: Cocokkan kotak satu per satu dari baris atas kiri ke kanan!
            </div>
          )}
          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs sm:text-sm font-black text-emerald-800 shadow-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono">{toastMsg}</code>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-amber-900 shadow-sm">
              💡 {hintText}
            </div>
          )}

          {/* 3 Multiple-Choice Cards (a, b, c) */}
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
                  className={`group flex min-h-[48px] flex-col items-center gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="grid w-full max-w-[156px] grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-slate-50 p-1.5">
                    {opt.grid.flatMap((row, rIdx) =>
                      row.map((cell, cIdx) => (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className="flex aspect-square items-center justify-center rounded-lg border border-slate-200 bg-white"
                        >
                          <ShapeIconSvg shape={cell} size="sm" />
                        </div>
                      )),
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sticky Next CTA once solved */}
          {isSolvedStep && (
            <div className="sticky bottom-0 z-10 pt-1">
              <button
                type="button"
                onClick={handleNextStep}
                className="animate-pop-in flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:translate-y-1"
                style={{ touchAction: "manipulation" }}
              >
                {stepIndex + 1 < totalSteps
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
