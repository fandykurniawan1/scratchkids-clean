import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type EdgeShape =
  | "biru"
  | "kuning"
  | "ungu"
  | "oranye"
  | "cincin_hijau"
  | "cincin_merah"
  | "bintang_kuning";

interface TileEdges {
  atas: EdgeShape;
  kanan: EdgeShape;
  bawah: EdgeShape;
  kiri: EdgeShape;
}

interface EdgeOption {
  label: "a" | "b" | "c";
  edges: TileEdges;
}

interface EdgePuzzleQuestion {
  id: string;
  title: string;
  gridSize: 2 | 3;
  missingPos: [number, number];
  answerEdges: TileEdges;
  options: EdgeOption[];
  correctLabel: "a" | "b" | "c";
  toastCode: string;
}

const SHAPE_POOL: EdgeShape[] = [
  "biru",
  "kuning",
  "ungu",
  "oranye",
  "cincin_hijau",
  "cincin_merah",
  "bintang_kuning",
];

function buildConsistentGrid(
  size: 2 | 3,
  missingPos: [number, number],
  answerEdges: TileEdges,
  seed: number,
): TileEdges[][] {
  const pick = (n: number): EdgeShape => SHAPE_POOL[(n + seed) % SHAPE_POOL.length];
  const grid: TileEdges[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      atas: pick(r * 5 + c * 3 + 1),
      kanan: pick(r * 7 + c * 2 + 2),
      bawah: pick((r + 1) * 5 + c * 3 + 1),
      kiri: pick(r * 7 + (c + 1) * 2 + 4),
    })),
  );

  // Enforce shared edges horizontally and vertically
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (c > 0) {
        grid[r][c].kiri = grid[r][c - 1].kanan;
      }
      if (r > 0) {
        grid[r][c].atas = grid[r - 1][c].bawah;
      }
    }
  }

  // Stamp the target missing cell's answer edges and propagate to its neighbors
  const [mr, mc] = missingPos;
  grid[mr][mc] = { ...answerEdges };
  if (mr > 0) grid[mr - 1][mc].bawah = answerEdges.atas;
  if (mr < size - 1) grid[mr + 1][mc].atas = answerEdges.bawah;
  if (mc > 0) grid[mr][mc - 1].kanan = answerEdges.kiri;
  if (mc < size - 1) grid[mr][mc + 1].kiri = answerEdges.kanan;

  return grid;
}

const QUESTIONS_K12: EdgePuzzleQuestion[] = [
  {
    id: "ep-12-1",
    title: "Sudut Kanan Atas",
    gridSize: 2,
    missingPos: [0, 1],
    answerEdges: {
      atas: "biru",
      kanan: "kuning",
      bawah: "cincin_hijau",
      kiri: "ungu",
    },
    options: [
      {
        label: "a",
        edges: { atas: "biru", kanan: "kuning", bawah: "cincin_hijau", kiri: "ungu" },
      },
      {
        label: "b",
        edges: { atas: "oranye", kanan: "cincin_merah", bawah: "biru", kiri: "kuning" },
      },
      {
        label: "c",
        edges: { atas: "bintang_kuning", kanan: "ungu", bawah: "oranye", kiri: "biru" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-12-2",
    title: "Sudut Kiri Bawah",
    gridSize: 2,
    missingPos: [1, 0],
    answerEdges: {
      atas: "oranye",
      kanan: "bintang_kuning",
      bawah: "biru",
      kiri: "cincin_merah",
    },
    options: [
      {
        label: "a",
        edges: { atas: "ungu", kanan: "biru", bawah: "kuning", kiri: "oranye" },
      },
      {
        label: "b",
        edges: { atas: "oranye", kanan: "bintang_kuning", bawah: "biru", kiri: "cincin_merah" },
      },
      {
        label: "c",
        edges: { atas: "cincin_hijau", kanan: "oranye", bawah: "ungu", kiri: "kuning" },
      },
    ],
    correctLabel: "b",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "b" ✓',
  },
  {
    id: "ep-12-3",
    title: "Sudut Kiri Atas",
    gridSize: 2,
    missingPos: [0, 0],
    answerEdges: {
      atas: "kuning",
      kanan: "cincin_hijau",
      bawah: "ungu",
      kiri: "biru",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_merah", kanan: "oranye", bawah: "biru", kiri: "kuning" },
      },
      {
        label: "b",
        edges: { atas: "bintang_kuning", kanan: "biru", bawah: "oranye", kiri: "ungu" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "cincin_hijau", bawah: "ungu", kiri: "biru" },
      },
    ],
    correctLabel: "c",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "c" ✓',
  },
  {
    id: "ep-12-4",
    title: "Sudut Kanan Bawah",
    gridSize: 2,
    missingPos: [1, 1],
    answerEdges: {
      atas: "cincin_merah",
      kanan: "oranye",
      bawah: "kuning",
      kiri: "bintang_kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_merah", kanan: "oranye", bawah: "kuning", kiri: "bintang_kuning" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "ungu", bawah: "cincin_hijau", kiri: "oranye" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "biru", bawah: "ungu", kiri: "cincin_merah" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
];

const QUESTIONS_K34: EdgePuzzleQuestion[] = [
  {
    id: "ep-34-1",
    title: "Kanan Atas Grid 3×3",
    gridSize: 3,
    missingPos: [0, 2],
    answerEdges: {
      atas: "biru",
      kanan: "kuning",
      bawah: "bintang_kuning",
      kiri: "cincin_hijau",
    },
    options: [
      {
        label: "a",
        edges: { atas: "bintang_kuning", kanan: "cincin_hijau", bawah: "oranye", kiri: "biru" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "ungu", bawah: "cincin_merah", kiri: "bintang_kuning" },
      },
      {
        label: "c",
        edges: { atas: "biru", kanan: "kuning", bawah: "bintang_kuning", kiri: "cincin_hijau" },
      },
    ],
    correctLabel: "c",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "c" ✓',
  },
  {
    id: "ep-34-2",
    title: "Kiri Atas Grid 3×3",
    gridSize: 3,
    missingPos: [0, 0],
    answerEdges: {
      atas: "ungu",
      kanan: "oranye",
      bawah: "cincin_merah",
      kiri: "kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "ungu", kanan: "oranye", bawah: "cincin_merah", kiri: "kuning" },
      },
      {
        label: "b",
        edges: { atas: "ungu", kanan: "biru", bawah: "cincin_hijau", kiri: "kuning" },
      },
      {
        label: "c",
        edges: { atas: "oranye", kanan: "ungu", bawah: "kuning", kiri: "cincin_merah" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-34-3",
    title: "Pusat Grid 3×3",
    gridSize: 3,
    missingPos: [1, 1],
    answerEdges: {
      atas: "cincin_hijau",
      kanan: "biru",
      bawah: "oranye",
      kiri: "bintang_kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_hijau", kanan: "ungu", bawah: "oranye", kiri: "kuning" },
      },
      {
        label: "b",
        edges: { atas: "cincin_hijau", kanan: "biru", bawah: "oranye", kiri: "bintang_kuning" },
      },
      {
        label: "c",
        edges: { atas: "biru", kanan: "cincin_hijau", bawah: "bintang_kuning", kiri: "oranye" },
      },
    ],
    correctLabel: "b",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "b" ✓',
  },
  {
    id: "ep-34-4",
    title: "Tengah Bawah Grid 3×3",
    gridSize: 3,
    missingPos: [2, 1],
    answerEdges: {
      atas: "kuning",
      kanan: "cincin_merah",
      bawah: "biru",
      kiri: "ungu",
    },
    options: [
      {
        label: "a",
        edges: { atas: "kuning", kanan: "cincin_hijau", bawah: "biru", kiri: "oranye" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "ungu", bawah: "kuning", kiri: "cincin_merah" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "cincin_merah", bawah: "biru", kiri: "ungu" },
      },
    ],
    correctLabel: "c",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "c" ✓',
  },
  {
    id: "ep-34-5",
    title: "Tengah Kanan Grid 3×3",
    gridSize: 3,
    missingPos: [1, 2],
    answerEdges: {
      atas: "bintang_kuning",
      kanan: "ungu",
      bawah: "cincin_hijau",
      kiri: "biru",
    },
    options: [
      {
        label: "a",
        edges: { atas: "bintang_kuning", kanan: "ungu", bawah: "cincin_hijau", kiri: "biru" },
      },
      {
        label: "b",
        edges: { atas: "bintang_kuning", kanan: "oranye", bawah: "cincin_merah", kiri: "biru" },
      },
      {
        label: "c",
        edges: { atas: "biru", kanan: "bintang_kuning", bawah: "ungu", kiri: "cincin_hijau" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
];

const QUESTIONS_K56: EdgePuzzleQuestion[] = [
  {
    id: "ep-56-1",
    title: "Rotasi Spasial 1",
    gridSize: 3,
    missingPos: [0, 2],
    answerEdges: {
      atas: "biru",
      kanan: "kuning",
      bawah: "bintang_kuning",
      kiri: "cincin_hijau",
    },
    options: [
      {
        label: "a",
        edges: { atas: "biru", kanan: "kuning", bawah: "bintang_kuning", kiri: "cincin_hijau" },
      },
      {
        label: "b",
        // Rotated 90° clockwise
        edges: { atas: "cincin_hijau", kanan: "biru", bawah: "kuning", kiri: "bintang_kuning" },
      },
      {
        label: "c",
        // Rotated 180°
        edges: { atas: "bintang_kuning", kanan: "cincin_hijau", bawah: "biru", kiri: "kuning" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-56-2",
    title: "Rotasi Spasial 2",
    gridSize: 3,
    missingPos: [1, 1],
    answerEdges: {
      atas: "oranye",
      kanan: "cincin_merah",
      bawah: "ungu",
      kiri: "biru",
    },
    options: [
      {
        label: "a",
        edges: { atas: "oranye", kanan: "cincin_merah", bawah: "ungu", kiri: "biru" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "oranye", bawah: "cincin_merah", kiri: "ungu" },
      },
      {
        label: "c",
        edges: { atas: "ungu", kanan: "biru", bawah: "oranye", kiri: "cincin_merah" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-56-3",
    title: "Rotasi Spasial 3",
    gridSize: 3,
    missingPos: [2, 0],
    answerEdges: {
      atas: "cincin_hijau",
      kanan: "bintang_kuning",
      bawah: "biru",
      kiri: "oranye",
    },
    options: [
      {
        label: "a",
        edges: { atas: "cincin_hijau", kanan: "bintang_kuning", bawah: "biru", kiri: "oranye" },
      },
      {
        label: "b",
        edges: { atas: "biru", kanan: "oranye", bawah: "cincin_hijau", kiri: "bintang_kuning" },
      },
      {
        label: "c",
        edges: { atas: "oranye", kanan: "cincin_hijau", bawah: "bintang_kuning", kiri: "biru" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-56-4",
    title: "Rotasi Spasial 4",
    gridSize: 3,
    missingPos: [1, 0],
    answerEdges: {
      atas: "kuning",
      kanan: "ungu",
      bawah: "cincin_merah",
      kiri: "bintang_kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "kuning", kanan: "ungu", bawah: "cincin_merah", kiri: "bintang_kuning" },
      },
      {
        label: "b",
        edges: { atas: "bintang_kuning", kanan: "kuning", bawah: "ungu", kiri: "cincin_merah" },
      },
      {
        label: "c",
        edges: { atas: "cincin_merah", kanan: "bintang_kuning", bawah: "kuning", kiri: "ungu" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
  {
    id: "ep-56-5",
    title: "Rotasi Spasial 5",
    gridSize: 3,
    missingPos: [2, 2],
    answerEdges: {
      atas: "biru",
      kanan: "cincin_hijau",
      bawah: "oranye",
      kiri: "kuning",
    },
    options: [
      {
        label: "a",
        edges: { atas: "biru", kanan: "cincin_hijau", bawah: "oranye", kiri: "kuning" },
      },
      {
        label: "b",
        edges: { atas: "oranye", kanan: "kuning", bawah: "biru", kiri: "cincin_hijau" },
      },
      {
        label: "c",
        edges: { atas: "kuning", kanan: "biru", bawah: "cincin_hijau", kiri: "oranye" },
      },
    ],
    correctLabel: "a",
    toastCode: 'cocok_tepi(atas, kanan, bawah, kiri) == "a" ✓',
  },
];

function HalfShapeMark({
  shape,
  side,
}: {
  shape: EdgeShape;
  side: "atas" | "kanan" | "bawah" | "kiri";
}) {
  const rotation =
    side === "atas"
      ? 0
      : side === "kanan"
        ? 90
        : side === "bawah"
          ? 180
          : 270;

  return (
    <g transform={`rotate(${rotation} 50 50)`}>
      {shape === "biru" && <rect x="36" y="0" width="28" height="14" rx="2" fill="#1d4ed8" />}
      {shape === "kuning" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#eab308" />}
      {shape === "ungu" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#8b5cf6" />}
      {shape === "oranye" && <path d="M 35 0 A 15 15 0 0 0 65 0 Z" fill="#fb923c" />}
      {shape === "cincin_hijau" && (
        <path
          d="M 34 0 A 16 16 0 0 0 66 0 L 58 0 A 8 8 0 0 1 42 0 Z"
          fill="#16a34a"
        />
      )}
      {shape === "cincin_merah" && (
        <path
          d="M 34 0 A 16 16 0 0 0 66 0 L 58 0 A 8 8 0 0 1 42 0 Z"
          fill="#dc2626"
        />
      )}
      {shape === "bintang_kuning" && (
        <polygon
          points="36,0 42,10 50,18 58,10 64,0"
          fill="#facc15"
          stroke="#ca8a04"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

function PuzzleTileSvg({
  edges,
  sizeClass = "h-20 w-20 sm:h-24 sm:w-24",
  highlightEdges = false,
}: {
  edges: TileEdges;
  sizeClass?: string;
  highlightEdges?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} rounded-xl border-2 ${
        highlightEdges ? "border-amber-400 bg-amber-50/40" : "border-slate-700 bg-white"
      }`}
    >
      <HalfShapeMark shape={edges.atas} side="atas" />
      <HalfShapeMark shape={edges.kanan} side="kanan" />
      <HalfShapeMark shape={edges.bawah} side="bawah" />
      <HalfShapeMark shape={edges.kiri} side="kiri" />
    </svg>
  );
}

interface PuzzleTepiMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PuzzleTepiMission: React.FC<PuzzleTepiMissionProps> = ({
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
    return scores["puzzle-tepi"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeQuestions = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 83);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
      toastCode: `cocok_tepi(atas, kanan, bawah, kiri) == "${adapted.correctLabel}" ✓`,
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

  const grid = buildConsistentGrid(
    currentQ.gridSize,
    currentQ.missingPos,
    currentQ.answerEdges,
    stepIdx + 5,
  );
  const [mr, mc] = currentQ.missingPos;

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
        "Periksa keempat sisi potongan: atas, kanan, bawah, dan kiri!",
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
      saveGameBestScore("puzzle-tepi", score);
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

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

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
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-sky-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🧩
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Puzzle Tepi Cocok Sempurna!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu berhasil mencocokkan keempat sisi puzzle dengan{" "}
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
          {/* Puzzle Grid */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {gradeLevel === "1-2" && !isSolvedStep && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  💡 Cocokkan sisi yang bersentuhan!
                </span>
              )}
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Tepat!
                </span>
              )}
            </div>

            <div className="flex justify-center">
              <div
                className={`grid gap-1.5 rounded-2xl border-2 border-slate-700 bg-slate-200 p-2 shadow-inner ${
                  currentQ.gridSize === 2 ? "grid-cols-2" : "grid-cols-3"
                }`}
              >
                {grid.flatMap((row, rIdx) =>
                  row.map((tile, cIdx) => {
                    const isMissing = rIdx === mr && cIdx === mc;
                    if (isMissing && !isSolvedStep) {
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className="relative flex h-16 w-16 animate-pulse items-center justify-center rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 sm:h-20 sm:w-20"
                        >
                          {/* Show outer-edge guides if missing cell is on outer border */}
                          <svg
                            viewBox="0 0 100 100"
                            className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
                          >
                            {mr === 0 && (
                              <HalfShapeMark shape={currentQ.answerEdges.atas} side="atas" />
                            )}
                            {mc === currentQ.gridSize - 1 && (
                              <HalfShapeMark shape={currentQ.answerEdges.kanan} side="kanan" />
                            )}
                            {mr === currentQ.gridSize - 1 && (
                              <HalfShapeMark shape={currentQ.answerEdges.bawah} side="bawah" />
                            )}
                            {mc === 0 && (
                              <HalfShapeMark shape={currentQ.answerEdges.kiri} side="kiri" />
                            )}
                          </svg>
                          <span className="relative z-10 rounded-full bg-white/90 px-2 py-0.5 text-lg font-black text-amber-700 shadow-xs">
                            ?
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className={isMissing && isSolvedStep ? "animate-pop-in" : ""}
                      >
                        <PuzzleTileSvg
                          edges={tile}
                          sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                          highlightEdges={
                            isMissing && isSolvedStep
                              ? true
                              : gradeLevel === "1-2" &&
                                Math.abs(rIdx - mr) + Math.abs(cIdx - mc) === 1
                          }
                        />
                      </div>
                    );
                  }),
                )}
              </div>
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

                  <PuzzleTileSvg edges={opt.edges} sizeClass="h-20 w-20 sm:h-24 sm:w-24" />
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
