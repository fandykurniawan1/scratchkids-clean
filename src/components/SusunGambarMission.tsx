import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type SceneKind = "perahu" | "rumah" | "roket" | "pohon" | "balon";

interface MatrixOption {
  label: "a" | "b" | "c";
  matrix: string[][];
}

interface SusunQuestion {
  id: string;
  title: string;
  scene: SceneKind;
  rows: number;
  cols: number;
  /** Mapping from letter ("A", "B", ...) to its true [row, col] in the 120x120 scene */
  letterToPos: Record<string, [number, number]>;
  options: MatrixOption[];
  correctLabel: "a" | "b" | "c";
  hint: string;
}

const QUESTIONS_K12: SusunQuestion[] = [
  {
    id: "sg-12-1",
    title: "Perahu Layar",
    scene: "perahu",
    rows: 2,
    cols: 2,
    letterToPos: { D: [0, 0], B: [0, 1], A: [1, 0], C: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["A", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["A", "C"],
        ],
      },
    ],
    correctLabel: "c",
    hint: "Perhatikan letak awan di atas dan ombak biru di bawah!",
  },
  {
    id: "sg-12-2",
    title: "Rumah Taman",
    scene: "rumah",
    rows: 2,
    cols: 2,
    letterToPos: { B: [0, 0], D: [0, 1], C: [1, 0], A: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["B", "D"],
          ["C", "A"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["C", "A"],
          ["B", "D"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["A", "C"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Atap merah berada di atas dan rumput hijau di bawah!",
  },
  {
    id: "sg-12-3",
    title: "Roket Angkasa",
    scene: "roket",
    rows: 2,
    cols: 2,
    letterToPos: { C: [0, 0], A: [0, 1], D: [1, 0], B: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["D", "B"],
          ["C", "A"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["C", "A"],
          ["D", "B"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
    ],
    correctLabel: "b",
    hint: "Ujung roket menunjuk ke atas dan api pendorong berada di bawah!",
  },
  {
    id: "sg-12-4",
    title: "Pohon Berbuah",
    scene: "pohon",
    rows: 2,
    cols: 2,
    letterToPos: { A: [0, 0], C: [0, 1], B: [1, 0], D: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["A", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["C", "A"],
          ["D", "B"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Daun dan apel merah berada di atas, sedangkan batang pohon di bawah!",
  },
];

const QUESTIONS_K34: SusunQuestion[] = [
  {
    id: "sg-34-1",
    title: "Perahu Layar",
    scene: "perahu",
    rows: 2,
    cols: 2,
    letterToPos: { D: [0, 0], B: [0, 1], A: [1, 0], C: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "C"],
          ["B", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["A", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["A", "C"],
        ],
      },
    ],
    correctLabel: "c",
    hint: "Perhatikan letak awan di atas dan ombak di bawah!",
  },
  {
    id: "sg-34-2",
    title: "Rumah Taman",
    scene: "rumah",
    rows: 2,
    cols: 2,
    letterToPos: { C: [0, 0], A: [0, 1], D: [1, 0], B: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["C", "A"],
          ["D", "B"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["A", "C"],
          ["D", "B"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "B"],
          ["C", "A"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Perhatikan posisi matahari di kiri atas dan pintu rumah di bawah!",
  },
  {
    id: "sg-34-3",
    title: "Roket Angkasa",
    scene: "roket",
    rows: 2,
    cols: 2,
    letterToPos: { B: [0, 0], D: [0, 1], C: [1, 0], A: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["D", "B"],
          ["C", "A"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["B", "D"],
          ["C", "A"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["C", "A"],
          ["B", "D"],
        ],
      },
    ],
    correctLabel: "b",
    hint: "Cek posisi planet di kanan atas dan api roket di bagian bawah!",
  },
  {
    id: "sg-34-4",
    title: "Pohon Berbuah",
    scene: "pohon",
    rows: 2,
    cols: 2,
    letterToPos: { D: [0, 0], C: [0, 1], A: [1, 0], B: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["C", "D"],
          ["A", "B"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["D", "C"],
          ["B", "A"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["D", "C"],
          ["A", "B"],
        ],
      },
    ],
    correctLabel: "c",
    hint: "Perhatikan posisi matahari di kanan atas dan rumput bunga di bawah!",
  },
  {
    id: "sg-34-5",
    title: "Balon Udara",
    scene: "balon",
    rows: 2,
    cols: 2,
    letterToPos: { A: [0, 0], D: [0, 1], B: [1, 0], C: [1, 1] },
    options: [
      {
        label: "a",
        matrix: [
          ["A", "D"],
          ["B", "C"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["D", "A"],
          ["B", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["A", "D"],
          ["C", "B"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Bagian atas balon bulat berwarna-warni, keranjang cokelatnya di bawah!",
  },
];

const QUESTIONS_K56: SusunQuestion[] = [
  {
    id: "sg-56-1",
    title: "Perahu Layar (2×3)",
    scene: "perahu",
    rows: 2,
    cols: 3,
    letterToPos: {
      E: [0, 0],
      B: [0, 1],
      F: [0, 2],
      C: [1, 0],
      A: [1, 1],
      D: [1, 2],
    },
    options: [
      {
        label: "a",
        matrix: [
          ["E", "B", "F"],
          ["C", "A", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["E", "F", "B"],
          ["C", "A", "D"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["E", "B", "F"],
          ["A", "C", "D"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Cocokkan ujung layar dan matahari di baris atas, lalu ombak di baris bawah!",
  },
  {
    id: "sg-56-2",
    title: "Rumah Taman (2×3)",
    scene: "rumah",
    rows: 2,
    cols: 3,
    letterToPos: {
      D: [0, 0],
      A: [0, 1],
      E: [0, 2],
      F: [1, 0],
      C: [1, 1],
      B: [1, 2],
    },
    options: [
      {
        label: "a",
        matrix: [
          ["D", "A", "E"],
          ["F", "C", "B"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["D", "A", "E"],
          ["F", "B", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["A", "D", "E"],
          ["F", "C", "B"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Amati posisi cerobong, atap tengah, dan pintu pagar di bawah!",
  },
  {
    id: "sg-56-3",
    title: "Roket Angkasa (3×3)",
    scene: "roket",
    rows: 3,
    cols: 3,
    letterToPos: {
      G: [0, 0],
      C: [0, 1],
      I: [0, 2],
      B: [1, 0],
      E: [1, 1],
      H: [1, 2],
      F: [2, 0],
      A: [2, 1],
      D: [2, 2],
    },
    options: [
      {
        label: "a",
        matrix: [
          ["G", "C", "I"],
          ["B", "E", "H"],
          ["F", "A", "D"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["G", "C", "I"],
          ["B", "H", "E"],
          ["F", "A", "D"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["G", "C", "I"],
          ["B", "E", "H"],
          ["F", "D", "A"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Periksa kolom tengah (C, E, A) yang membentuk badan roket dari moncong hingga api!",
  },
  {
    id: "sg-56-4",
    title: "Pohon Berbuah (3×3)",
    scene: "pohon",
    rows: 3,
    cols: 3,
    letterToPos: {
      E: [0, 0],
      H: [0, 1],
      B: [0, 2],
      I: [1, 0],
      A: [1, 1],
      D: [1, 2],
      C: [2, 0],
      G: [2, 1],
      F: [2, 2],
    },
    options: [
      {
        label: "a",
        matrix: [
          ["E", "H", "B"],
          ["I", "A", "D"],
          ["C", "G", "F"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["E", "B", "H"],
          ["I", "A", "D"],
          ["C", "G", "F"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["E", "H", "B"],
          ["I", "A", "D"],
          ["G", "C", "F"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Perhatikan posisi matahari di sudut kanan atas dan batang pohon di tengah bawah!",
  },
  {
    id: "sg-56-5",
    title: "Balon Udara (3×3)",
    scene: "balon",
    rows: 3,
    cols: 3,
    letterToPos: {
      F: [0, 0],
      B: [0, 1],
      H: [0, 2],
      D: [1, 0],
      I: [1, 1],
      A: [1, 2],
      G: [2, 0],
      E: [2, 1],
      C: [2, 2],
    },
    options: [
      {
        label: "a",
        matrix: [
          ["F", "B", "H"],
          ["D", "I", "A"],
          ["G", "E", "C"],
        ],
      },
      {
        label: "b",
        matrix: [
          ["F", "B", "H"],
          ["A", "I", "D"],
          ["G", "E", "C"],
        ],
      },
      {
        label: "c",
        matrix: [
          ["F", "B", "H"],
          ["D", "I", "A"],
          ["G", "C", "E"],
        ],
      },
    ],
    correctLabel: "a",
    hint: "Perhatikan garis warna balon di tengah dan posisi keranjang di baris paling bawah!",
  },
];

function SceneSvgContent({ scene }: { scene: SceneKind }) {
  if (scene === "perahu") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#bae6fd" />
        {/* Sun */}
        <circle cx="96" cy="24" r="12" fill="#fde047" stroke="#f59e0b" strokeWidth="2" />
        {/* Clouds */}
        <path d="M14 28 Q20 18 30 22 Q38 14 48 22 Q54 24 52 30 H14 Z" fill="#ffffff" />
        {/* Sail */}
        <polygon points="60,20 60,72 28,72" fill="#fb7185" stroke="#be123c" strokeWidth="2" />
        <polygon points="64,28 64,72 90,72" fill="#fef08a" stroke="#ca8a04" strokeWidth="2" />
        <rect x="59" y="18" width="4" height="58" fill="#78350f" />
        {/* Boat Hull */}
        <polygon points="24,74 96,74 82,92 38,92" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        {/* Ocean waves */}
        <path d="M0 90 Q15 84 30 90 T60 90 T90 90 T120 90 L120 120 L0 120 Z" fill="#0284c7" />
        <path d="M0 102 Q20 96 40 102 T80 102 T120 102" fill="none" stroke="#7dd3fc" strokeWidth="3" />
      </>
    );
  }

  if (scene === "rumah") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#dbeafe" />
        <circle cx="24" cy="24" r="11" fill="#fde047" />
        <rect x="0" y="88" width="120" height="32" fill="#4ade80" />
        {/* Chimney */}
        <rect x="76" y="24" width="12" height="24" fill="#9a3412" />
        {/* Roof */}
        <polygon points="20,56 60,22 100,56" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        {/* Wall */}
        <rect x="28" y="56" width="64" height="40" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        {/* Door & Window */}
        <rect x="52" y="68" width="16" height="28" rx="2" fill="#92400e" />
        <rect x="35" y="64" width="12" height="12" rx="2" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
        <rect x="73" y="64" width="12" height="12" rx="2" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
      </>
    );
  }

  if (scene === "roket") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#1e1b4b" />
        <circle cx="20" cy="22" r="2.5" fill="#fef08a" />
        <circle cx="96" cy="26" r="9" fill="#38bdf8" />
        <ellipse cx="96" cy="26" rx="14" ry="3.5" fill="none" stroke="#fde047" strokeWidth="2" />
        <circle cx="24" cy="84" r="2" fill="#ffffff" />
        {/* Rocket fins */}
        <polygon points="44,68 28,90 46,84" fill="#f97316" />
        <polygon points="76,68 92,90 74,84" fill="#f97316" />
        {/* Rocket body */}
        <path d="M60 14 C74 30 76 58 74 84 L46 84 C44 58 46 30 60 14 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M60 14 C68 24 72 34 73 40 L47 40 C48 34 52 24 60 14 Z" fill="#ef4444" />
        <circle cx="60" cy="56" r="9" fill="#38bdf8" stroke="#0284c7" strokeWidth="2.5" />
        {/* Flame */}
        <polygon points="50,84 60,112 70,84" fill="#facc15" />
        <polygon points="54,84 60,102 66,84" fill="#ef4444" />
      </>
    );
  }

  if (scene === "pohon") {
    return (
      <>
        <rect x="0" y="0" width="120" height="120" fill="#e0f2fe" />
        <circle cx="96" cy="22" r="11" fill="#fde047" />
        <rect x="0" y="92" width="120" height="28" fill="#86efac" />
        {/* Trunk */}
        <rect x="52" y="62" width="16" height="38" fill="#92400e" />
        {/* Leaves */}
        <circle cx="60" cy="44" r="28" fill="#22c55e" />
        <circle cx="38" cy="54" r="18" fill="#16a34a" />
        <circle cx="82" cy="54" r="18" fill="#16a34a" />
        {/* Apples */}
        <circle cx="48" cy="42" r="5" fill="#ef4444" />
        <circle cx="68" cy="36" r="5" fill="#ef4444" />
        <circle cx="72" cy="56" r="5" fill="#ef4444" />
        <circle cx="42" cy="58" r="5" fill="#ef4444" />
      </>
    );
  }

  // balon udara
  return (
    <>
      <rect x="0" y="0" width="120" height="120" fill="#bae6fd" />
      <path d="M10 34 Q18 24 28 28 Q36 20 44 28 H10 Z" fill="#ffffff" />
      <path d="M80 28 Q88 18 98 22 Q106 16 114 24 H80 Z" fill="#ffffff" />
      {/* Ropes */}
      <line x1="48" y1="74" x2="52" y2="90" stroke="#78350f" strokeWidth="2" />
      <line x1="72" y1="74" x2="68" y2="90" stroke="#78350f" strokeWidth="2" />
      {/* Basket */}
      <rect x="49" y="90" width="22" height="16" rx="3" fill="#b45309" stroke="#78350f" strokeWidth="2" />
      {/* Balloon */}
      <circle cx="60" cy="44" r="28" fill="#f43f5e" />
      <ellipse cx="60" cy="44" rx="16" ry="28" fill="#fbbf24" />
      <ellipse cx="60" cy="44" rx="7" ry="28" fill="#38bdf8" />
    </>
  );
}

function SlicedPieceSvg({
  scene,
  row,
  col,
  rows,
  cols,
}: {
  scene: SceneKind;
  row: number;
  col: number;
  rows: number;
  cols: number;
}) {
  const w = 120 / cols;
  const h = 120 / rows;
  const x = col * w;
  const y = row * h;
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} className="h-full w-full block">
      <SceneSvgContent scene={scene} />
    </svg>
  );
}

const PIECE_BORDER_COLORS = [
  "border-rose-400",
  "border-sky-400",
  "border-emerald-400",
  "border-amber-400",
  "border-violet-400",
  "border-orange-400",
];

interface SusunGambarMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const SusunGambarMission: React.FC<SusunGambarMissionProps> = ({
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
    return scores["susun-gambar"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const rawQuestions =
    gradeLevel === "1-2"
      ? QUESTIONS_K12
      : gradeLevel === "5-6"
        ? QUESTIONS_K56
        : QUESTIONS_K34;

  const activeQuestions = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 97);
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

  const sortedLetters = Object.keys(currentQ.letterToPos).sort();
  const winningMatrix =
    currentQ.options.find((o) => o.label === currentQ.correctLabel)?.matrix ?? [];

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(label);

    if (label === currentQ.correctLabel) {
      setWrongLabel(null);
      setHintText(null);
      setIsSolvedStep(true);
      setToastMsg(`susun == ${JSON.stringify(winningMatrix)} ✓`);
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
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setHintText(null);
      setToastMsg(null);
    } else {
      const score = Math.max(400, 1000 - mistakes * 80);
      saveGameBestScore("susun-gambar", score);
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-sky-50 via-amber-50/70 to-emerald-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-amber-400 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-sky-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            🖼️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Gambar Tersusun Utuh!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago menyusun potongan gambar ke matriks huruf dengan{" "}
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
          {/* Target Full Picture + Sliced Labeled Pieces */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Tersusun Utuh!
                </span>
              )}
            </div>

            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center">
              {/* Target Full Image (or Assembled Pieces when solved) */}
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {isSolvedStep ? "Hasil Gabungan" : "Gambar Target"}
                </span>
                {isSolvedStep ? (
                  <div
                    className={`grid overflow-hidden rounded-2xl border-2 border-emerald-500 shadow-md ${
                      currentQ.cols === 2 ? "grid-cols-2" : "grid-cols-3"
                    } h-28 w-28 sm:h-32 sm:w-32`}
                  >
                    {winningMatrix.flatMap((row, rIdx) =>
                      row.map((letter, cIdx) => {
                        const [tr, tc] = currentQ.letterToPos[letter] ?? [0, 0];
                        return (
                          <div key={`${rIdx}-${cIdx}`} className="animate-pop-in overflow-hidden">
                            <SlicedPieceSvg
                              scene={currentQ.scene}
                              row={tr}
                              col={tc}
                              rows={currentQ.rows}
                              cols={currentQ.cols}
                            />
                          </div>
                        );
                      }),
                    )}
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 120 120"
                    className="h-28 w-28 overflow-hidden rounded-2xl border-2 border-slate-700 shadow-sm sm:h-32 sm:w-32"
                  >
                    <SceneSvgContent scene={currentQ.scene} />
                  </svg>
                )}
              </div>

              {/* Labeled Pieces */}
              <div className="flex-1 space-y-1.5">
                <span className="block text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500 sm:text-left">
                  Potongan Berlabel Huruf ({currentQ.rows}×{currentQ.cols})
                </span>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  {sortedLetters.map((letter, idx) => {
                    const [tr, tc] = currentQ.letterToPos[letter];
                    const borderClass =
                      gradeLevel === "1-2"
                        ? PIECE_BORDER_COLORS[idx % PIECE_BORDER_COLORS.length]
                        : "border-slate-300";
                    return (
                      <div
                        key={letter}
                        className={`flex flex-col items-center rounded-xl border-2 bg-white p-1.5 shadow-xs ${borderClass}`}
                      >
                        <div className="h-12 w-12 overflow-hidden rounded-lg border border-slate-200 sm:h-14 sm:w-14">
                          <SlicedPieceSvg
                            scene={currentQ.scene}
                            row={tr}
                            col={tc}
                            rows={currentQ.rows}
                            cols={currentQ.cols}
                          />
                        </div>
                        <span className="mt-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-black text-white">
                          {letter}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono break-all">{toastMsg}</code>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {hintText}
            </div>
          )}

          {/* 3 Matrix Choice Cards */}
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

                  <div
                    className={`grid gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1.5 ${
                      currentQ.cols === 2 ? "grid-cols-2" : "grid-cols-3"
                    }`}
                  >
                    {opt.matrix.flatMap((row, rIdx) =>
                      row.map((letter, cIdx) => (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-black text-slate-800 sm:h-10 sm:w-10"
                        >
                          {letter}
                        </div>
                      )),
                    )}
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
