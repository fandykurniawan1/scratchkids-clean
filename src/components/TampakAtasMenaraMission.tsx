import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type RingColorId =
  | "merah"
  | "kuning"
  | "hijau"
  | "biru"
  | "putih"
  | "ungu"
  | "oranye";

interface RingColorMeta {
  id: RingColorId;
  name: string;
  hex: string;
}

const RING_COLORS: Record<RingColorId, RingColorMeta> = {
  merah: { id: "merah", name: "Merah", hex: "#ef4444" },
  kuning: { id: "kuning", name: "Kuning", hex: "#fde047" },
  hijau: { id: "hijau", name: "Hijau", hex: "#16a34a" },
  biru: { id: "biru", name: "Biru", hex: "#3b82f6" },
  putih: { id: "putih", name: "Putih", hex: "#ffffff" },
  ungu: { id: "ungu", name: "Ungu", hex: "#a855f7" },
  oranye: { id: "oranye", name: "Oranye", hex: "#fb923c" },
};

const ALL_COLOR_IDS: RingColorId[] = Object.keys(RING_COLORS) as RingColorId[];

interface TopViewOption {
  label: "a" | "b" | "c";
  rings: RingColorId[]; // index 0 = innermost (top), last = outermost (bottom)
}

interface TowerQuestion {
  id: string;
  rings: RingColorId[]; // top -> bottom
  options: TopViewOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface TowerLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface TowerLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  rings: RingColorId[];
  highlightIndices: number[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: TowerLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): TowerQuestion {
  const rings: RingColorId[] = ["merah", "merah", "putih", "hijau", "kuning"];
  return {
    id: "tam-34-1",
    rings,
    options: [
      { label: "a", rings: ["merah", "merah", "putih", "hijau", "kuning"] },
      { label: "b", rings: ["hijau", "merah", "putih", "merah", "kuning"] },
      { label: "c", rings: ["merah", "merah", "hijau", "putih", "kuning"] },
    ],
    correctLabel: "a",
    pythonToast:
      'tampak_atas = ["merah", "merah", "putih", "hijau", "kuning"]',
  };
}

function generateTowerQuestions(grade: GradeLevel): TowerQuestion[] {
  const list: TowerQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add(q1.rings.join(","));
  }

  const seed = grade === "1-2" ? 14088 : grade === "3-4" ? 34088 : 54088;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 5000) {
    guard += 1;

    const ringCount =
      grade === "1-2"
        ? 3
        : grade === "3-4"
          ? rng() < 0.5
            ? 4
            : 5
          : rng() < 0.5
            ? 5
            : 6;

    let rings: RingColorId[] = [];
    if (grade === "1-2") {
      // 3 distinct colors
      rings = shuffleDeterministic(ALL_COLOR_IDS, guard + list.length * 7).slice(
        0,
        3,
      );
    } else {
      // Allow 1-2 repeated colors for 4-6 rings
      const shuffled = shuffleDeterministic(
        ALL_COLOR_IDS,
        guard + list.length * 7,
      );
      rings = Array.from({ length: ringCount }, (_, i) =>
        i < ringCount - 1
          ? shuffled[i % shuffled.length]
          : shuffled[randInt(0, Math.min(3, shuffled.length - 1))],
      );
      rings = shuffleDeterministic(rings, guard * 3 + list.length);
    }

    const sig = rings.join(",");
    if (seen.has(sig)) continue;

    // Generate 2 visually distinct distractors
    const candidates: RingColorId[][] = [];
    if (grade === "1-2") {
      candidates.push(
        [...rings].reverse(),
        [rings[1], rings[0], rings[2]],
        [rings[0], rings[2], rings[1]],
      );
    } else {
      // Swap adjacent differing pairs (especially middle pairs for 5-6)
      for (let i = 1; i < rings.length - 1; i++) {
        if (rings[i] !== rings[i + 1]) {
          const copy = [...rings];
          [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
          candidates.push(copy);
        }
      }
      for (let i = 0; i < rings.length - 1; i++) {
        if (rings[i] !== rings[i + 1]) {
          const copy = [...rings];
          [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
          candidates.push(copy);
        }
      }
      candidates.push([...rings].reverse());
    }

    const uniqueWrong: RingColorId[][] = [];
    const used = new Set<string>([sig]);
    for (const cand of candidates) {
      const cSig = cand.join(",");
      if (!used.has(cSig)) {
        used.add(cSig);
        uniqueWrong.push(cand);
        if (uniqueWrong.length === 2) break;
      }
    }
    if (uniqueWrong.length < 2) continue;

    const rawChoices = shuffleDeterministic(
      [
        { rings, isCorrect: true },
        { rings: uniqueWrong[0], isCorrect: false },
        { rings: uniqueWrong[1], isCorrect: false },
      ],
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: TopViewOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], rings: ch.rings };
    });

    seen.add(sig);
    list.push({
      id: `tam-${grade}-${list.length + 1}`,
      rings,
      options,
      correctLabel,
      pythonToast: `tampak_atas = [${rings.map((c) => `"${c}"`).join(", ")}]`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, TowerQuestion[]> = {
  "1-2": generateTowerQuestions("1-2"),
  "3-4": generateTowerQuestions("3-4"),
  "5-6": generateTowerQuestions("5-6"),
};

const TAHAP_2_TOWER_LOGIC_QUESTIONS: TowerLogicQuestion[] = [
  {
    id: "tam-logic-1",
    keyword: "DAN",
    rings: ["merah", "merah", "putih", "hijau", "kuning"],
    highlightIndices: [0, 4],
    questionParts: [
      { text: "Dapat Bintang Emas jika lingkaran paling dalam Merah " },
      { text: "DAN", badge: "DAN" },
      { text: " paling luar Kuning. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, paling dalam bukan Merah" },
      { label: "c", text: "Tidak, paling luar bukan Kuning" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek cincin paling atas (dalam) dan cincin paling bawah (luar) pada menara!",
    pythonToast: '(dalam == "Merah") and (luar == "Kuning")  # True!',
  },
  {
    id: "tam-logic-2",
    keyword: "DAN",
    rings: ["biru", "putih", "hijau", "kuning"],
    highlightIndices: [0, 3],
    questionParts: [
      { text: "Menara lolos syarat jika paling dalam Biru " },
      { text: "DAN", badge: "DAN" },
      { text: " paling luar Hijau. Apakah lolos?" },
    ],
    options: [
      { label: "a", text: "Ya, lolos" },
      {
        label: "b",
        text: "Tidak, karena paling luar adalah Kuning (bukan Hijau)",
      },
      { label: "c", text: "Tidak, karena paling dalam bukan Biru" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek cincin paling bawah (luar).",
    pythonToast: '(dalam == "Biru") and (luar == "Hijau")  # False!',
  },
  {
    id: "tam-logic-3",
    keyword: "ATAU",
    rings: ["ungu", "putih", "hijau", "oranye"],
    highlightIndices: [1],
    questionParts: [
      { text: "Lampu menyala jika ada cincin Merah " },
      { text: "ATAU", badge: "ATAU" },
      { text: " ada cincin Putih. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena tidak ada Merah" },
      { label: "b", text: "Ya, menyala (karena ada cincin Putih!)" },
      { label: "c", text: "Harus ada keduanya" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar!",
    pythonToast: '("Merah" in cincin) or ("Putih" in cincin)  # True!',
  },
  {
    id: "tam-logic-4",
    keyword: "JANJI",
    rings: ["merah", "merah", "putih", "hijau", "kuning"],
    highlightIndices: [0, 1, 2, 3, 4],
    promiseText:
      "Jika menara memiliki 5 cincin, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengurangi 1 cincin" },
    ],
    correctLabel: "a",
    wrongHint:
      "Hitung jumlah cincin pada menara di atas: ada 5 cincin!",
    pythonToast: "if len(cincin) == 5: beri_stiker()  # True!",
  },
  {
    id: "tam-logic-5",
    keyword: "JANJI",
    rings: ["merah", "putih", "hijau", "kuning"],
    highlightIndices: [0],
    promiseText:
      "Jika cincin paling dalam berwarna Biru, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Cincin paling dalam berwarna Merah, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena cincin paling dalam berwarna Merah, bukan Biru",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika cincin paling dalam berwarna Biru. Karena warnanya Merah, janji tidak dilanggar!",
    pythonToast: 'dalam == "Biru"  # False, janji tetap aman!',
  },
];

function renderKeywordBadge(keyword: LogicKeyword) {
  if (keyword === "DAN") {
    return (
      <span className="mx-1 inline-flex items-center rounded-lg bg-blue-600 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
        DAN
      </span>
    );
  }
  if (keyword === "ATAU") {
    return (
      <span className="mx-1 inline-flex items-center rounded-lg bg-purple-600 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
        ATAU
      </span>
    );
  }
  return (
    <span className="mx-1 inline-flex items-center rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-black tracking-wide text-white shadow-xs">
      JIKA... MAKA...
    </span>
  );
}

const TowerSideSvg: React.FC<{
  rings: RingColorId[];
  compact?: boolean;
  highlightIndices?: number[];
}> = ({ rings, compact = false, highlightIndices = [] }) => {
  const count = rings.length;
  const ringHeight = 18;
  const gap = 2;
  const topPad = 20;
  const baseHeight = 12;
  const totalHeight = topPad + count * (ringHeight + gap) + baseHeight + 10;
  const cx = 90;

  return (
    <svg
      viewBox={`0 0 180 ${totalHeight}`}
      className={compact ? "mx-auto h-24 w-32" : "mx-auto h-36 w-44 sm:h-40 sm:w-48"}
      aria-hidden="true"
    >
      {/* Center wooden/gray peg */}
      <rect
        x={cx - 6}
        y={6}
        width={12}
        height={totalHeight - 16}
        rx={5}
        fill="#cbd5e1"
        stroke="#1e293b"
        strokeWidth={2}
      />
      {/* Rings from top (narrowest) to bottom (widest) */}
      {rings.map((colorId, idx) => {
        const minW = 46;
        const maxW = 148;
        const width =
          count === 1
            ? maxW
            : minW + ((maxW - minW) * idx) / Math.max(1, count - 1);
        const y = topPad + idx * (ringHeight + gap);
        const isGold = highlightIndices.includes(idx);
        return (
          <rect
            key={`${colorId}-${idx}`}
            x={cx - width / 2}
            y={y}
            width={width}
            height={ringHeight}
            rx={ringHeight / 2}
            fill={RING_COLORS[colorId].hex}
            stroke={isGold ? "#f59e0b" : "#1e293b"}
            strokeWidth={isGold ? 4 : 2.2}
          />
        );
      })}
      {/* Base */}
      <rect
        x={cx - 78}
        y={topPad + count * (ringHeight + gap) + 2}
        width={156}
        height={baseHeight}
        rx={6}
        fill="#94a3b8"
        stroke="#1e293b"
        strokeWidth={2.2}
      />
    </svg>
  );
};

const TopViewSvg: React.FC<{
  rings: RingColorId[];
  sizeClass?: string;
}> = ({ rings, sizeClass = "h-28 w-28 sm:h-32 sm:w-32" }) => {
  const count = rings.length;
  const maxR = 46;
  const minR = 13;

  // Draw outermost first (largest index) to innermost (index 0)
  const layers = rings
    .map((colorId, idx) => {
      const r =
        count === 1
          ? maxR
          : minR + ((maxR - minR) * idx) / Math.max(1, count - 1);
      return { colorId, r };
    })
    .reverse();

  return (
    <svg viewBox="0 0 104 104" className={sizeClass} aria-hidden="true">
      {layers.map((layer, idx) => (
        <circle
          key={`${layer.colorId}-${idx}`}
          cx={52}
          cy={52}
          r={layer.r}
          fill={RING_COLORS[layer.colorId].hex}
          stroke="#1e293b"
          strokeWidth={2.1}
        />
      ))}
      {/* Center peg tip */}
      <circle
        cx={52}
        cy={52}
        r={5}
        fill="#cbd5e1"
        stroke="#1e293b"
        strokeWidth={1.8}
      />
    </svg>
  );
};

interface TampakAtasMenaraMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TampakAtasMenaraMission: React.FC<
  TampakAtasMenaraMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["tampak-atas-menara"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_TOWER_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_TOWER_LOGIC_QUESTIONS[stepIdx - stage1Count]
    : null;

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
          gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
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
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ && !currentLogicQ) return null;

  const handleSelectOption = (opt: TopViewOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        "Ingat! Cincin paling atas selalu menjadi lingkaran paling dalam, dan yang paling bawah paling luar.",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: TowerLogicOption) => {
    if (!currentLogicQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentLogicQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentLogicQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(currentLogicQ.wrongHint);
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("tampak-atas-menara", score);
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
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Stage Stepper */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            !isStage2 && !completedAll
              ? "border-indigo-400 bg-indigo-100 text-indigo-900 shadow-xs ring-2 ring-indigo-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Tampak Atas Menara
        </span>
        <span className="text-slate-400">→</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            completedAll
              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
              : isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          {completedAll && <Check className="h-3.5 w-3.5" />}
          Tahap 2: Aturan DAN, ATAU &amp; Janji
        </span>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-10 gap-1">
          {Array.from({ length: totalSteps }, (_, qIdx) => {
            const done =
              completedAll ||
              qIdx < stepIdx ||
              (qIdx === stepIdx && isSolvedStep);
            const current = !completedAll && qIdx === stepIdx;
            const isLogicDot = qIdx >= stage1Count;
            return (
              <span
                key={`tam-dot-${qIdx + 1}`}
                title={
                  isLogicDot
                    ? `Tahap 2 • Soal ${qIdx - stage1Count + 1}`
                    : `Tahap 1 • Soal ${qIdx + 1}`
                }
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? isLogicDot
                        ? "bg-purple-600 text-white ring-2 ring-purple-300"
                        : "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-indigo-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-sky-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-sky-200 bg-sky-100 text-3xl shadow-inner">
            🎯
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Tampak Atas Menara!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu bisa membayangkan menara 3D dari atas dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0
                ? "sempurna tanpa salah!"
                : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>
          {gradeLevel === "5-6" && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-4 py-1.5 text-xs font-black text-amber-900 shadow-xs">
              <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
              Bonus Bintang Tantangan (+150 Skor)!
            </div>
          )}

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
      ) : isStage2 && currentLogicQ ? (
        <div key={currentLogicQ.id} className="animate-slide-fade-in space-y-4">
          {/* Tahap 2 Card: Small Tower + Concentric Preview + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_TOWER_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <div
                className={`rounded-2xl border-2 bg-white p-2 shadow-inner transition-all duration-300 ${
                  isSolvedStep
                    ? "border-amber-400 bg-amber-50/60 ring-4 ring-amber-300/70"
                    : "border-purple-200"
                }`}
              >
                <TowerSideSvg
                  rings={currentLogicQ.rings}
                  compact
                  highlightIndices={
                    isSolvedStep ? currentLogicQ.highlightIndices : []
                  }
                />
              </div>
              <div
                className={`rounded-2xl border-2 bg-white p-2 shadow-inner transition-all duration-300 ${
                  isSolvedStep
                    ? "border-amber-400 bg-amber-50/60 ring-4 ring-amber-300/70"
                    : "border-purple-200"
                }`}
              >
                <TopViewSvg
                  rings={currentLogicQ.rings}
                  sizeClass="h-20 w-20 sm:h-24 sm:w-24"
                />
              </div>
            </div>

            {currentLogicQ.promiseText && (
              <div className="mt-3 rounded-2xl border-2 border-amber-200 bg-amber-50/90 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs">
                <span className="mr-1.5 inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                  JANJI ROBOT
                </span>
                {currentLogicQ.promiseText}
                {currentLogicQ.factSuffix && (
                  <span className="mt-1 block text-xs font-extrabold text-slate-700">
                    Fakta: {currentLogicQ.factSuffix}
                  </span>
                )}
              </div>
            )}

            <p className="mt-3 text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
              {currentLogicQ.questionParts.map((part, pIdx) =>
                part.badge ? (
                  <React.Fragment key={pIdx}>
                    {renderKeywordBadge(part.badge)}
                  </React.Fragment>
                ) : (
                  <span key={pIdx}>{part.text}</span>
                ),
              )}
            </p>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Logic Choice Cards */}
          <div className="grid grid-cols-1 gap-3">
            {currentLogicQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentLogicQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-purple-300 hover:bg-purple-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses =
                  "border-purple-400 border-b-4 bg-purple-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectLogicOption(opt)}
                  className={`group flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black uppercase ${
                      isCorrectChosen
                        ? "bg-emerald-500 text-white"
                        : isWrongChosen
                          ? "bg-rose-500 text-white"
                          : "bg-purple-100 text-purple-800 group-hover:bg-purple-200"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="flex-1 text-sm font-extrabold text-slate-800 sm:text-base">
                    {opt.text}
                  </span>
                  {isCorrectChosen && (
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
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
      ) : currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Tower Card with Eye Icon */}
          <div className="rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-sky-50/70 to-white p-4 shadow-md">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {stepIdx + 1} • Tampak Atas Menara
              </span>
              <span className="text-xs font-bold text-slate-500">
                Atas = Dalam • Bawah = Luar
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <div className="mb-1 inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-100 px-3 py-0.5 text-sm font-black text-sky-900 shadow-xs">
                <span>👁 ↓</span>
                <span className="text-xs">Lihat dari Atas</span>
              </div>

              {isSolvedStep ? (
                <div className="animate-pop-in rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-3 shadow-inner">
                  <TopViewSvg rings={currentQ.rings} sizeClass="h-32 w-32" />
                </div>
              ) : (
                <TowerSideSvg rings={currentQ.rings} />
              )}
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Concentric Top-View Option Cards */}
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
                cardClasses = "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[132px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div
                    className={
                      isCorrectChosen ? "animate-pop-in scale-105" : ""
                    }
                  >
                    <TopViewSvg rings={opt.rings} />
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
                  ? stepIdx + 1 === stage1Count
                    ? "Lanjut ke Tahap 2: Logika ➡️"
                    : "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
