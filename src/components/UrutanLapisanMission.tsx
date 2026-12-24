import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ShapeId =
  | "rect-white"
  | "circle-green"
  | "triangle-white"
  | "circle-blue"
  | "circle-purple"
  | "hexagon-pink"
  | "triangle-blue"
  | "star-yellow"
  | "heart-pink"
  | "square-orange"
  | "oval-purple";

interface ShapeMeta {
  id: ShapeId;
  name: string;
  fill: string;
  pastelGroup?: boolean;
}

const SHAPES: Record<ShapeId, ShapeMeta> = {
  "rect-white": { id: "rect-white", name: "Persegi Panjang", fill: "#ffffff" },
  "circle-green": { id: "circle-green", name: "Lingkaran Hijau", fill: "#4ade80" },
  "triangle-white": { id: "triangle-white", name: "Segitiga Putih", fill: "#ffffff" },
  "circle-blue": { id: "circle-blue", name: "Lingkaran Biru", fill: "#3b82f6" },
  "circle-purple": { id: "circle-purple", name: "Lingkaran Ungu", fill: "#c5c5ff", pastelGroup: true },
  "hexagon-pink": { id: "hexagon-pink", name: "Segi Enam", fill: "#e0918b", pastelGroup: true },
  "triangle-blue": { id: "triangle-blue", name: "Segitiga Biru", fill: "#60a5fa", pastelGroup: true },
  "star-yellow": { id: "star-yellow", name: "Bintang Kuning", fill: "#f9dc5c", pastelGroup: true },
  "heart-pink": { id: "heart-pink", name: "Hati Pink", fill: "#f472b6", pastelGroup: true },
  "square-orange": { id: "square-orange", name: "Persegi Oranye", fill: "#fb923c", pastelGroup: true },
  "oval-purple": { id: "oval-purple", name: "Oval Ungu", fill: "#c084fc", pastelGroup: true },
};

const ALL_SHAPE_IDS: ShapeId[] = Object.keys(SHAPES) as ShapeId[];

interface LayerOption {
  label: "a" | "b" | "c";
  order: ShapeId[]; // index 0 = topmost (front), last = bottommost (back)
}

interface LayerQuestion {
  id: string;
  targetOrder: ShapeId[];
  options: LayerOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint?: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface LayerLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface LayerLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  order: ShapeId[];
  highlightIndices: number[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: LayerLogicOption[];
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

function buildWorksheetQ1(): LayerQuestion {
  const targetOrder: ShapeId[] = ["rect-white", "circle-green", "triangle-white"];
  return {
    id: "ul-34-1",
    targetOrder,
    options: [
      { label: "a", order: ["circle-green", "rect-white", "triangle-white"] },
      { label: "b", order: ["rect-white", "triangle-white", "circle-green"] },
      { label: "c", order: ["rect-white", "circle-green", "triangle-white"] },
    ],
    correctLabel: "c",
    pythonToast:
      'layers = ["Persegi Panjang", "Lingkaran Hijau", "Segitiga Putih"]  # z-index!',
  };
}

function buildWorksheetQ2(): LayerQuestion {
  const targetOrder: ShapeId[] = ["circle-purple", "hexagon-pink", "star-yellow"];
  return {
    id: "ul-34-2",
    targetOrder,
    options: [
      { label: "a", order: ["hexagon-pink", "circle-purple", "star-yellow"] },
      { label: "b", order: ["circle-purple", "hexagon-pink", "star-yellow"] },
      { label: "c", order: ["star-yellow", "hexagon-pink", "circle-purple"] },
    ],
    correctLabel: "b",
    wrongHint:
      "Periksa bentuk mana yang menutupi bentuk lainnya — ujung bintang kuning harus berada di belakang segi enam!",
    pythonToast:
      'z_index = ["lingkaran_ungu", "segi_enam", "bintang_kuning"]',
  };
}

function generateLayerQuestions(grade: GradeLevel): LayerQuestion[] {
  const list: LayerQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add(q1.targetOrder.join(","));

    const q2 = buildWorksheetQ2();
    list.push(q2);
    seen.add(q2.targetOrder.join(","));
  }

  const seed = grade === "1-2" ? 15077 : grade === "3-4" ? 35077 : 55077;
  const rng = createSeededRng(seed);

  const shapePool =
    grade === "1-2"
      ? (["circle-blue", "triangle-white", "star-yellow", "heart-pink", "circle-green", "square-orange", "hexagon-pink"] as ShapeId[])
      : grade === "3-4"
        ? ALL_SHAPE_IDS
        : (["hexagon-pink", "circle-purple", "triangle-blue", "star-yellow", "heart-pink", "square-orange", "oval-purple", "circle-green", "rect-white"] as ShapeId[]);

  let guard = 0;
  while (list.length < 20 && guard < 4000) {
    guard += 1;

    const layerCount =
      grade === "1-2" ? 2 : grade === "3-4" ? 3 : rng() < 0.5 ? 3 : 4;

    const picked = shuffleDeterministic(shapePool, guard + list.length * 9).slice(
      0,
      layerCount,
    );
    const sig = picked.join(",");
    if (seen.has(sig)) continue;

    // Build distinct wrong permutations
    const candidates: ShapeId[][] = [];
    if (layerCount === 2) {
      candidates.push([picked[1], picked[0]]);
      // Need a 2nd distractor for 2-layer: swap + replace bottom or reverse
      const altShape = shapePool.find((s) => !picked.includes(s))!;
      candidates.push([picked[1], altShape]);
    } else if (layerCount === 3) {
      // Swap 0 & 1, swap 1 & 2, reverse
      candidates.push(
        [picked[1], picked[0], picked[2]],
        [picked[0], picked[2], picked[1]],
        [picked[2], picked[1], picked[0]],
      );
    } else {
      // 4 layers: subtle swaps on middle-bottom pairs
      candidates.push(
        [picked[0], picked[1], picked[3], picked[2]],
        [picked[0], picked[2], picked[1], picked[3]],
        [picked[1], picked[0], picked[2], picked[3]],
      );
    }

    const uniqueWrong: ShapeId[][] = [];
    const usedOrders = new Set<string>([sig]);
    for (const cand of candidates) {
      const cSig = cand.join(",");
      if (!usedOrders.has(cSig)) {
        usedOrders.add(cSig);
        uniqueWrong.push(cand);
        if (uniqueWrong.length === 2) break;
      }
    }
    if (uniqueWrong.length < 2) continue;

    const rawChoices = shuffleDeterministic(
      [
        { order: picked, isCorrect: true },
        { order: uniqueWrong[0], isCorrect: false },
        { order: uniqueWrong[1], isCorrect: false },
      ],
      guard * 13 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: LayerOption[] = rawChoices.map((ch, idx) => {
      if (ch.isCorrect) correctLabel = labels[idx];
      return { label: labels[idx], order: ch.order };
    });

    seen.add(sig);
    list.push({
      id: `ul-${grade}-${list.length + 1}`,
      targetOrder: picked,
      options,
      correctLabel,
      pythonToast: `layers = [${picked.map((s) => `"${SHAPES[s].name}"`).join(", ")}]  # [0] paling atas!`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, LayerQuestion[]> = {
  "1-2": generateLayerQuestions("1-2"),
  "3-4": generateLayerQuestions("3-4"),
  "5-6": generateLayerQuestions("5-6"),
};

const TAHAP_2_LAYER_LOGIC_QUESTIONS: LayerLogicQuestion[] = [
  {
    id: "ul-logic-1",
    keyword: "DAN",
    order: ["rect-white", "circle-green", "triangle-white"],
    highlightIndices: [0, 2],
    questionParts: [
      { text: "Dapat Bintang Emas jika Persegi Panjang paling atas " },
      { text: "DAN", badge: "DAN" },
      { text: " Segitiga paling bawah. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, Persegi Panjang bukan paling atas" },
      { label: "c", text: "Tidak, Segitiga bukan paling bawah" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek lapisan paling kiri (atas) dan paling kanan (bawah) pada urutan di atas!",
    pythonToast:
      '(atas == "Persegi Panjang") and (bawah == "Segitiga")  # True!',
  },
  {
    id: "ul-logic-2",
    keyword: "DAN",
    order: ["circle-green", "triangle-white", "square-orange"],
    highlightIndices: [0, 2],
    questionParts: [
      { text: "Lapisan valid jika Lingkaran paling atas " },
      { text: "DAN", badge: "DAN" },
      { text: " Persegi di tengah. Apakah valid?" },
    ],
    options: [
      { label: "a", text: "Ya, valid" },
      {
        label: "b",
        text: "Tidak, karena Persegi ada di paling bawah (bukan di tengah)",
      },
      { label: "c", text: "Tidak, karena Lingkaran di bawah" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Cek posisi Persegi Oranye.",
    pythonToast:
      '(atas == "Lingkaran") and (tengah == "Persegi")  # False!',
  },
  {
    id: "ul-logic-3",
    keyword: "ATAU",
    order: ["star-yellow", "heart-pink", "circle-blue"],
    highlightIndices: [0],
    questionParts: [
      { text: "Lampu hijau menyala jika Hati paling atas " },
      { text: "ATAU", badge: "ATAU" },
      { text: " Bintang paling atas. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena Hati bukan paling atas" },
      { label: "b", text: "Ya, menyala (karena Bintang paling atas!)" },
      { label: "c", text: "Harus keduanya paling atas" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar!",
    pythonToast:
      '(atas == "Hati") or (atas == "Bintang")  # True!',
  },
  {
    id: "ul-logic-4",
    keyword: "JANJI",
    order: ["rect-white", "circle-green", "triangle-white"],
    highlightIndices: [2],
    promiseText:
      "Jika Segitiga ada di lapisan paling bawah, maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Menghapus Segitiga" },
    ],
    correctLabel: "a",
    wrongHint:
      "Lihat lapisan paling kanan (paling bawah): apakah benar Segitiga ada di sana?",
    pythonToast: 'if bawah == "Segitiga": beri_stiker()  # True!',
  },
  {
    id: "ul-logic-5",
    keyword: "JANJI",
    order: ["rect-white", "circle-green", "triangle-white"],
    highlightIndices: [0, 1, 2],
    promiseText:
      "Jika ada 4 lapis atau lebih, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Urutan hanya memiliki 3 lapis, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena hanya ada 3 lapis (belum >= 4)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika jumlah lapisan 4 atau lebih. Karena hanya 3 lapis, janji tidak dilanggar!",
    pythonToast: "jumlah_lapis >= 4  # False, janji tetap aman!",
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

function renderShapeSvgElement(
  shape: ShapeId,
  cx: number,
  cy: number,
  scale = 1,
) {
  const fill = SHAPES[shape].fill;
  const stroke = "#1e293b";
  const sw = 2.4;

  switch (shape) {
    case "rect-white":
      return (
        <rect
          x={cx - 15 * scale}
          y={cy - 26 * scale}
          width={30 * scale}
          height={52 * scale}
          rx={3 * scale}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "square-orange":
      return (
        <rect
          x={cx - 20 * scale}
          y={cy - 20 * scale}
          width={40 * scale}
          height={40 * scale}
          rx={5 * scale}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "circle-green":
    case "circle-blue":
    case "circle-purple":
      return (
        <circle
          cx={cx}
          cy={cy}
          r={22 * scale}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "hexagon-pink": {
      const r = 23 * scale;
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 6 + (i * Math.PI) / 3;
        pts.push(
          `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`,
        );
      }
      return (
        <polygon
          points={pts.join(" ")}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    case "oval-purple":
      return (
        <ellipse
          cx={cx}
          cy={cy}
          rx={25 * scale}
          ry={16 * scale}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "triangle-white":
    case "triangle-blue": {
      const topY = cy - 23 * scale;
      const botY = cy + 19 * scale;
      const halfW = 24 * scale;
      return (
        <polygon
          points={`${cx},${topY} ${cx + halfW},${botY} ${cx - halfW},${botY}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    case "star-yellow": {
      const rOuter = 24 * scale;
      const rInner = 10.5 * scale;
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? rOuter : rInner;
        pts.push(
          `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`,
        );
      }
      return (
        <polygon
          points={pts.join(" ")}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    case "heart-pink": {
      const s = scale * 0.95;
      return (
        <path
          d={`M ${cx} ${cy + 19 * s} C ${cx - 28 * s} ${cy + 2 * s}, ${cx - 24 * s} ${cy - 22 * s}, ${cx} ${cy - 8 * s} C ${cx + 24 * s} ${cy - 22 * s}, ${cx + 28 * s} ${cy + 2 * s}, ${cx} ${cy + 19 * s} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
  }
}

const SingleShapeBadge: React.FC<{ shape: ShapeId }> = ({ shape }) => (
  <svg viewBox="0 0 64 64" className="h-11 w-11 sm:h-12 sm:w-12" aria-hidden="true">
    {renderShapeSvgElement(shape, 32, 32, 0.9)}
  </svg>
);

// Offsets per shape index in the option so every overlapping pair is clearly visible
const LAYER_ANCHORS: Array<{ cx: number; cy: number }> = [
  { cx: 48, cy: 50 },
  { cx: 64, cy: 44 },
  { cx: 74, cy: 58 },
  { cx: 58, cy: 62 },
];

const StackedLayersSvg: React.FC<{
  order: ShapeId[];
  compact?: boolean;
}> = ({ order, compact = false }) => {
  // SVG draws later elements on top: reverse order so order[0] is drawn last (on top)
  const renderOrder = order
    .map((shape, zIdx) => ({
      shape,
      anchor: LAYER_ANCHORS[zIdx % LAYER_ANCHORS.length],
    }))
    .reverse();

  return (
    <svg
      viewBox="0 0 124 102"
      className={compact ? "h-16 w-20" : "h-28 w-full max-w-[155px]"}
      aria-hidden="true"
    >
      {renderOrder.map((item, idx) => (
        <g key={`${item.shape}-${idx}`}>
          {renderShapeSvgElement(item.shape, item.anchor.cx, item.anchor.cy, 0.92)}
        </g>
      ))}
    </svg>
  );
};

interface UrutanLapisanMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const UrutanLapisanMission: React.FC<UrutanLapisanMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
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
    return scores["urutan-lapisan"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_LAYER_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_LAYER_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const handleSelectOption = (opt: LayerOption) => {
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
        currentQ.wrongHint ??
          "Ingat! Objek paling kiri berada di lapisan paling atas (depan), objek paling kanan di paling bawah (belakang).",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: LayerLogicOption) => {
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
      saveGameBestScore("urutan-lapisan", score);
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
              ? "border-teal-400 bg-teal-100 text-teal-900 shadow-xs ring-2 ring-teal-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Urutan Lapisan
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
      <div className="rounded-2xl border-2 border-teal-100 bg-gradient-to-r from-teal-50 via-sky-50/70 to-emerald-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-teal-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 via-sky-500 to-emerald-500 transition-all duration-500"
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
                key={`ul-dot-${qIdx + 1}`}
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
                        : "bg-teal-600 text-white ring-2 ring-teal-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-teal-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-teal-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-teal-200 bg-teal-100 text-3xl shadow-inner">
            🗂️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Urutan Lapisan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menguasai konsep <code className="font-mono">z-index</code>{" "}
            dengan{" "}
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
          {/* Tahap 2 Card: Small Stacked SVG + Layer Chips + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-teal-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_LAYER_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-5">
              {/* Small Stacked SVG Diagram */}
              <div
                className={`rounded-2xl border-2 bg-white px-3 py-1.5 shadow-inner transition-all duration-300 ${
                  isSolvedStep
                    ? "border-amber-400 bg-amber-50/60 ring-4 ring-amber-300/70"
                    : "border-purple-200"
                }`}
              >
                <StackedLayersSvg order={currentLogicQ.order} compact />
              </div>

              {/* Layer Order Chips */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {currentLogicQ.order.map((shape, idx) => {
                  const isGold =
                    isSolvedStep &&
                    currentLogicQ.highlightIndices.includes(idx);
                  return (
                    <React.Fragment key={`${shape}-${idx}`}>
                      <div
                        className={`flex flex-col items-center gap-0.5 rounded-xl border-2 px-2.5 py-1.5 transition-all duration-300 ${
                          isGold
                            ? "animate-pop-in scale-105 border-amber-500 bg-amber-200/80 ring-4 ring-amber-300/70"
                            : "border-teal-200 bg-white"
                        }`}
                      >
                        <span className="text-[9px] font-black uppercase text-teal-800">
                          {idx === 0
                            ? "Atas"
                            : idx === currentLogicQ.order.length - 1
                              ? "Bawah"
                              : "Tengah"}
                        </span>
                        <span className="text-[11px] font-extrabold text-slate-800">
                          {SHAPES[shape].name}
                        </span>
                      </div>
                      {idx < currentLogicQ.order.length - 1 && (
                        <span className="text-sm font-black text-teal-600">
                          →
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}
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
          {/* Mini Example Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-slate-700">
            <div className="flex items-center gap-1.5">
              <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-900">
                Contoh
              </span>
              <span>Kiri = Depan (paling atas) ✅</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 shadow-xs">
              <SingleShapeBadge shape="circle-blue" />
              <span className="text-slate-400">→</span>
              <SingleShapeBadge shape="triangle-white" />
              <span className="text-slate-400">=</span>
              <StackedLayersSvg
                order={["circle-blue", "triangle-white"]}
                compact
              />
            </div>
          </div>

          {/* Target Layer Sequence Card */}
          <div className="rounded-3xl border-2 border-teal-200 bg-gradient-to-b from-teal-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-xs font-black text-teal-900">
                Soal {stepIdx + 1} • Urutan Lapisan (z-index)
              </span>
              <span className="text-xs font-bold text-slate-500">
                Paling Atas → Paling Bawah
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {currentQ.targetOrder.map((shape, idx) => (
                <React.Fragment key={`${shape}-${idx}`}>
                  <div className="flex flex-col items-center gap-1 rounded-2xl border-2 border-teal-200 bg-white px-3 py-2 shadow-xs">
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-black text-teal-800">
                      {idx === 0
                        ? "Paling Atas"
                        : idx === currentQ.targetOrder.length - 1
                          ? "Paling Bawah"
                          : `Tengah ${idx}`}
                    </span>
                    <SingleShapeBadge shape={shape} />
                    <span className="text-[11px] font-extrabold text-slate-700">
                      {SHAPES[shape].name}
                    </span>
                  </div>
                  {idx < currentQ.targetOrder.length - 1 && (
                    <span className="text-lg font-black text-teal-600">→</span>
                  )}
                </React.Fragment>
              ))}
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

          {/* 3 Stacked Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-teal-300 hover:bg-teal-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-teal-400 border-b-4 bg-teal-50";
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
                            : "bg-teal-100 text-teal-800 group-hover:bg-teal-200"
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
                    <StackedLayersSvg order={opt.order} />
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
