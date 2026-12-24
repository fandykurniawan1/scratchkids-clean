import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, HelpCircle, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type GridShapeId = "star" | "square" | "triangle";

interface GridShapeMeta {
  id: GridShapeId;
  name: string;
  fill: string;
}

const GRID_SHAPES: Record<GridShapeId, GridShapeMeta> = {
  star: { id: "star", name: "Bintang", fill: "#fcd34d" },
  square: { id: "square", name: "Persegi", fill: "#c4b5fd" },
  triangle: { id: "triangle", name: "Segitiga", fill: "#a5f3fc" },
};

interface GridOption {
  label: "a" | "b" | "c";
  value: number;
}

interface GridAlgebraQuestion {
  id: string;
  size: 2 | 3;
  grid: GridShapeId[][];
  rowSums: number[];
  colSums: number[];
  values: Partial<Record<GridShapeId, number>>;
  askShapes: GridShapeId[]; // 1 shape or 2 shapes (sum)
  answer: number;
  options: GridOption[];
  correctLabel: "a" | "b" | "c";
  proofRowIdx?: number;
  wrongHint?: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface GridLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface GridLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  highlightRows: number[];
  highlightCols: number[];
  highlightShapes: GridShapeId[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: GridLogicOption[];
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

function computeSums(
  grid: GridShapeId[][],
  values: Partial<Record<GridShapeId, number>>,
) {
  const size = grid.length;
  const rowSums = grid.map((row) =>
    row.reduce((sum, id) => sum + (values[id] ?? 0), 0),
  );
  const colSums = Array.from({ length: size }, (_, c) =>
    grid.reduce((sum, row) => sum + (values[row[c]] ?? 0), 0),
  );
  return { rowSums, colSums };
}

function buildWorksheetQ1(): GridAlgebraQuestion {
  const grid: GridShapeId[][] = [
    ["star", "square", "star"],
    ["triangle", "triangle", "triangle"],
    ["triangle", "square", "star"],
  ];
  const values = { star: 1, square: 2, triangle: 3 };
  const { rowSums, colSums } = computeSums(grid, values);
  return {
    id: "ag-34-1",
    size: 3,
    grid,
    rowSums,
    colSums,
    values,
    askShapes: ["square"],
    answer: 2,
    options: [
      { label: "a", value: 1 },
      { label: "b", value: 2 },
      { label: "c", value: 3 },
    ],
    correctLabel: "b",
    proofRowIdx: 0,
    wrongHint:
      "Gunakan nilai bentuk yang sudah diketahui pada baris pertama: 4 - 2 = ?!",
    pythonToast: "persegi_ungu = 4 - 2 * bintang  # 2",
  };
}

function generateGridQuestions(grade: GradeLevel): GridAlgebraQuestion[] {
  const list: GridAlgebraQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("1,2,3|square");
  }

  const seed = grade === "1-2" ? 19066 : grade === "3-4" ? 39066 : 59066;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 6000) {
    guard += 1;

    if (grade === "1-2") {
      // 2x2 grid with 2 shapes (values 1..5), at least 1 row/col has 2 identical shapes
      const shapes = shuffleDeterministic(
        ["star", "square", "triangle"] as GridShapeId[],
        guard + list.length * 7,
      ).slice(0, 2);
      const sA = shapes[0];
      const sB = shapes[1];
      const vA = randInt(1, 5);
      const vB = randInt(1, 5);
      if (vA === vB) continue;

      const askShape = list.length % 2 === 0 ? sA : sB;
      const answer = askShape === sA ? vA : vB;
      const sig = `${vA},${vB}|${sA},${sB}|${askShape}`;
      if (seen.has(sig)) continue;

      const templates: GridShapeId[][][] = [
        [
          [sA, sA],
          [sA, sB],
        ],
        [
          [sA, sB],
          [sA, sA],
        ],
        [
          [sA, sB],
          [sB, sB],
        ],
        [
          [sB, sA],
          [sB, sB],
        ],
      ];
      const grid = templates[randInt(0, templates.length - 1)];
      const values: Partial<Record<GridShapeId, number>> = {
        [sA]: vA,
        [sB]: vB,
      };
      const { rowSums, colSums } = computeSums(grid, values);

      const wrongVals = shuffleDeterministic(
        [1, 2, 3, 4, 5, 6].filter((n) => n !== answer),
        guard * 3 + list.length,
      ).slice(0, 2);

      const rawChoices = shuffleDeterministic(
        [
          { value: answer, isCorrect: true },
          { value: wrongVals[0], isCorrect: false },
          { value: wrongVals[1], isCorrect: false },
        ],
        guard * 11 + list.length,
      );
      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: GridOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], value: ch.value };
      });

      const proofRow = grid.findIndex((row) => row.includes(askShape));
      seen.add(sig);
      list.push({
        id: `ag-12-${list.length + 1}`,
        size: 2,
        grid,
        rowSums,
        colSums,
        values,
        askShapes: [askShape],
        answer,
        options,
        correctLabel,
        proofRowIdx: proofRow >= 0 ? proofRow : 0,
        pythonToast: `${GRID_SHAPES[sA].name.toLowerCase()} = ${vA}; ${GRID_SHAPES[sB].name.toLowerCase()} = ${vB}  # ${GRID_SHAPES[askShape].name} == ${answer}`,
      });
    } else {
      // 3x3 grid with 3 shapes
      const minV = grade === "3-4" ? 1 : 2;
      const maxV = grade === "3-4" ? 6 : 9;
      const vStar = randInt(minV, maxV);
      const vSquare = randInt(minV, maxV);
      const vTri = randInt(minV, maxV);
      if (vStar === vSquare || vSquare === vTri || vStar === vTri) continue;

      const values: Record<GridShapeId, number> = {
        star: vStar,
        square: vSquare,
        triangle: vTri,
      };

      const order = shuffleDeterministic(
        ["star", "square", "triangle"] as GridShapeId[],
        guard + list.length * 7,
      );
      const [s0, s1, s2] = order;

      // Always solvable step-by-step: row/col of 3×s0, row/col of s0+s1, row/col of s0+s1+s2
      const layouts: GridShapeId[][][] = [
        [
          [s0, s0, s0],
          [s0, s1, s1],
          [s1, s2, s0],
        ],
        [
          [s1, s2, s0],
          [s0, s0, s0],
          [s1, s1, s2],
        ],
        [
          [s0, s1, s0],
          [s0, s2, s1],
          [s0, s1, s2],
        ],
      ];
      const grid = layouts[randInt(0, layouts.length - 1)];
      const { rowSums, colSums } = computeSums(grid, values);

      const askTwo = grade === "5-6" && rng() < 0.45;
      const askShapes: GridShapeId[] = askTwo
        ? shuffleDeterministic(
            ["star", "square", "triangle"] as GridShapeId[],
            guard * 5,
          ).slice(0, 2)
        : [
            (["star", "square", "triangle"] as GridShapeId[])[randInt(0, 2)],
          ];

      const answer = askShapes.reduce((sum, s) => sum + values[s], 0);
      const sig = `${vStar},${vSquare},${vTri}|${askShapes.join("+")}`;
      if (seen.has(sig)) continue;

      const deltas = shuffleDeterministic(
        [-3, -2, -1, 1, 2, 3, 4],
        guard * 7 + list.length,
      );
      const wrongVals: number[] = [];
      for (const d of deltas) {
        const cand = answer + d;
        if (cand >= 1 && cand !== answer && !wrongVals.includes(cand)) {
          wrongVals.push(cand);
          if (wrongVals.length === 2) break;
        }
      }
      if (wrongVals.length < 2) continue;

      const rawChoices = shuffleDeterministic(
        [
          { value: answer, isCorrect: true },
          { value: wrongVals[0], isCorrect: false },
          { value: wrongVals[1], isCorrect: false },
        ],
        guard * 13 + list.length,
      );
      const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
      let correctLabel: "a" | "b" | "c" = "a";
      const options: GridOption[] = rawChoices.map((ch, idx) => {
        if (ch.isCorrect) correctLabel = labels[idx];
        return { label: labels[idx], value: ch.value };
      });

      const proofRow = grid.findIndex((row) =>
        askShapes.some((sh) => row.includes(sh)),
      );
      seen.add(sig);
      list.push({
        id: `ag-${grade}-${list.length + 1}`,
        size: 3,
        grid,
        rowSums,
        colSums,
        values,
        askShapes,
        answer,
        options,
        correctLabel,
        proofRowIdx: proofRow >= 0 ? proofRow : 0,
        pythonToast: `bintang, persegi, segitiga = ${vStar}, ${vSquare}, ${vTri}  # jawaban == ${answer}`,
      });
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, GridAlgebraQuestion[]> = {
  "1-2": generateGridQuestions("1-2"),
  "3-4": generateGridQuestions("3-4"),
  "5-6": generateGridQuestions("5-6"),
};

const LOGIC_GRID_SAMPLE: GridShapeId[][] = [
  ["star", "square", "star"],
  ["triangle", "triangle", "triangle"],
  ["triangle", "square", "star"],
];
const LOGIC_ROW_SUMS = [4, 9, 6];
const LOGIC_COL_SUMS = [7, 7, 5];

const TAHAP_2_GRID_LOGIC_QUESTIONS: GridLogicQuestion[] = [
  {
    id: "ag-logic-1",
    keyword: "DAN",
    highlightRows: [1],
    highlightCols: [],
    highlightShapes: ["star"],
    questionParts: [
      { text: "Dapat Bintang Emas jika nilai ⭐ == 1 " },
      { text: "DAN", badge: "DAN" },
      { text: " jumlah baris ke-2 == 9. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, nilai ⭐ bukan 1" },
      { label: "c", text: "Tidak, baris ke-2 bukan 9" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek nilai ⭐ (= 1) dan jumlah baris ke-2 (= 9) pada mini-grid di atas!",
    pythonToast: "(bintang == 1) and (baris2 == 9)  # True!",
  },
  {
    id: "ag-logic-2",
    keyword: "DAN",
    highlightRows: [2],
    highlightCols: [0],
    highlightShapes: [],
    questionParts: [
      { text: "Grid lolos uji jika kolom 1 == 7 " },
      { text: "DAN", badge: "DAN" },
      { text: " baris 3 > 7. Apakah lolos?" },
    ],
    options: [
      { label: "a", text: "Ya, lolos" },
      {
        label: "b",
        text: "Tidak, karena jumlah baris 3 hanya 6 (tidak > 7)",
      },
      { label: "c", text: "Tidak, karena kolom 1 bukan 7" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Jumlah baris 3 = 6.",
    pythonToast: "(kolom1 == 7) and (baris3 > 7)  # False!",
  },
  {
    id: "ag-logic-3",
    keyword: "ATAU",
    highlightRows: [],
    highlightCols: [],
    highlightShapes: ["triangle"],
    questionParts: [
      { text: "Lampu hijau menyala jika ⭐ == 5 " },
      { text: "ATAU", badge: "ATAU" },
      { text: " 🔺 == 3. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena ⭐ bukan 5" },
      { label: "b", text: "Ya, menyala (karena 🔺 == 3!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Nilai 🔺 = 3.",
    pythonToast: "(bintang == 5) or (segitiga == 3)  # True!",
  },
  {
    id: "ag-logic-4",
    keyword: "JANJI",
    highlightRows: [],
    highlightCols: [0, 1],
    highlightShapes: [],
    promiseText:
      "Jika kolom 1 dan kolom 2 sama besar (7 == 7), maka Robot memberi 1 Stiker Emas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Mengubah angka grid" },
    ],
    correctLabel: "a",
    wrongHint:
      "Lihat jumlah kolom 1 dan kolom 2 di bawah mini-grid: keduanya bernilai 7!",
    pythonToast: "if kolom1 == kolom2: beri_stiker()  # True!",
  },
  {
    id: "ag-logic-5",
    keyword: "JANJI",
    highlightRows: [0, 1, 2],
    highlightCols: [],
    highlightShapes: [],
    promiseText:
      "Jika ada baris yang jumlahnya lebih dari 10, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Jumlah ketiga baris adalah 4, 9, 6, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena tidak ada baris yang lebih dari 10 (tertinggi hanya 9)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika ada baris > 10. Baris tertinggi hanya 9, jadi janji tetap aman!",
    pythonToast: "max([4, 9, 6]) > 10  # False, janji tetap aman!",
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

const ShapeSvg: React.FC<{ shape: GridShapeId; sizeClass?: string }> = ({
  shape,
  sizeClass = "h-8 w-8 sm:h-9 sm:w-9",
}) => {
  const fill = GRID_SHAPES[shape].fill;
  const stroke = "#1e293b";
  return (
    <svg viewBox="0 0 48 48" className={sizeClass} aria-label={GRID_SHAPES[shape].name}>
      {shape === "square" && (
        <rect
          x={8}
          y={8}
          width={32}
          height={32}
          rx={5}
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
        />
      )}
      {shape === "triangle" && (
        <polygon
          points="24,6 42,40 6,40"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === "star" && (
        <polygon
          points="24,5 29.5,16.8 42.5,18.5 33,27.5 35.4,40.5 24,34.2 12.6,40.5 15,27.5 5.5,18.5 18.5,16.8"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

interface AljabarGridMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const AljabarGridMission: React.FC<AljabarGridMissionProps> = ({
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
  const [showHint, setShowHint] = useState(gradeLevel === "1-2");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["aljabar-grid"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_GRID_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_GRID_LOGIC_QUESTIONS[stepIdx - stage1Count]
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
    setShowHint(gradeLevel === "1-2");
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

  const handleSelectOption = (opt: GridOption) => {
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
          "Mulai dari baris atau kolom yang berisi bentuk kembar!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: GridLogicOption) => {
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
      saveGameBestScore("aljabar-grid", score);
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
              ? "border-violet-400 bg-violet-100 text-violet-900 shadow-xs ring-2 ring-violet-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Aljabar Grid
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
      <div className="rounded-2xl border-2 border-violet-100 bg-gradient-to-r from-violet-50 via-sky-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-violet-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-sky-500 to-emerald-500 transition-all duration-500"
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
                key={`ag-dot-${qIdx + 1}`}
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
                        : "bg-violet-600 text-white ring-2 ring-violet-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-violet-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-violet-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-violet-200 bg-violet-100 text-3xl shadow-inner">
            ⭐
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Aljabar Grid Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca jumlah baris &amp; kolom dengan{" "}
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
          {/* Tahap 2 Card: Shape Badges + Mini 3x3 Grid + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-violet-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_GRID_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            {/* Shape Value Badges ⭐=1, 🟪=2, 🔺=3 */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              {(
                [
                  { id: "star" as GridShapeId, val: 1 },
                  { id: "square" as GridShapeId, val: 2 },
                  { id: "triangle" as GridShapeId, val: 3 },
                ] as const
              ).map((item) => {
                const isGold =
                  isSolvedStep &&
                  currentLogicQ.highlightShapes.includes(item.id);
                return (
                  <span
                    key={item.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-black shadow-xs transition-all duration-300 ${
                      isGold
                        ? "animate-pop-in scale-110 border-amber-500 bg-amber-200/90 text-amber-950 ring-4 ring-amber-300/70"
                        : "border-violet-200 bg-white text-slate-800"
                    }`}
                  >
                    <ShapeSvg shape={item.id} sizeClass="h-4 w-4" />
                    <span>= {item.val}</span>
                  </span>
                );
              })}
            </div>

            {/* Compact Mini 3x3 Grid */}
            <div className="flex justify-center">
              <div className="inline-flex flex-col items-start gap-1 rounded-2xl border-2 border-violet-200 bg-violet-50/50 p-2.5 shadow-inner">
                {LOGIC_GRID_SAMPLE.map((row, rIdx) => {
                  const isRowGold =
                    isSolvedStep &&
                    currentLogicQ.highlightRows.includes(rIdx);
                  return (
                    <div key={rIdx} className="flex items-center gap-1">
                      {row.map((sh, cIdx) => {
                        const isColGold =
                          isSolvedStep &&
                          currentLogicQ.highlightCols.includes(cIdx);
                        const isCellGold = isRowGold || isColGold;
                        return (
                          <div
                            key={cIdx}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-300 ${
                              isCellGold
                                ? "border-amber-500 bg-amber-100 ring-2 ring-amber-300/70"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            <ShapeSvg shape={sh} sizeClass="h-6 w-6" />
                          </div>
                        );
                      })}
                      <div
                        className={`flex h-9 w-8 items-center justify-center rounded-lg text-sm font-black ring-1 transition-all duration-300 ${
                          isRowGold
                            ? "scale-105 bg-amber-300 text-amber-950 ring-amber-500"
                            : "bg-amber-100 text-amber-950 ring-amber-300"
                        }`}
                      >
                        {LOGIC_ROW_SUMS[rIdx]}
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-1 pt-0.5">
                  {LOGIC_COL_SUMS.map((sum, cIdx) => {
                    const isColGold =
                      isSolvedStep &&
                      currentLogicQ.highlightCols.includes(cIdx);
                    return (
                      <div
                        key={cIdx}
                        className={`flex h-8 w-9 items-center justify-center rounded-lg text-sm font-black ring-1 transition-all duration-300 ${
                          isColGold
                            ? "scale-105 bg-amber-300 text-amber-950 ring-amber-500"
                            : "bg-sky-100 text-sky-950 ring-sky-300"
                        }`}
                      >
                        {sum}
                      </div>
                    );
                  })}
                </div>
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
          {/* Optional Hint Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-xs font-bold text-slate-700">
            {showHint ? (
              <span>
                💡 Cari baris/kolom yang semua bentuknya sama dulu untuk menemukan
                nilai 1 bentuk!
              </span>
            ) : (
              <span className="text-slate-500">
                Butuh trik menyelesaikan grid?
              </span>
            )}
            {gradeLevel !== "1-2" && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-violet-300 bg-white px-2.5 py-1 text-xs font-black text-violet-800 shadow-xs hover:bg-violet-50"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {showHint ? "Tutup Trik" : "Lihat Petunjuk"}
              </button>
            )}
          </div>

          {/* Grid + Target Card */}
          <div className="rounded-3xl border-2 border-violet-200 bg-gradient-to-b from-white to-violet-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-900">
                Soal {stepIdx + 1} • Aljabar Grid ({currentQ.size}×
                {currentQ.size})
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-black text-sky-900">
                → + Jumlah Baris &amp; Kolom
              </span>
            </div>

            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
              {/* Matrix Grid with Right Row Sums & Bottom Col Sums */}
              <div className="inline-flex flex-col items-start gap-1.5 rounded-2xl border-2 border-violet-200 bg-violet-50/50 p-3 shadow-inner">
                <div className="mb-0.5 flex items-center gap-1 text-[11px] font-black text-violet-700">
                  <span>→ +</span>
                </div>

                {currentQ.grid.map((row, rIdx) => {
                  const isProofRow =
                    isSolvedStep && currentQ.proofRowIdx === rIdx;
                  return (
                    <div key={rIdx} className="flex items-center gap-1.5">
                      {row.map((shape, cIdx) => (
                        <div
                          key={cIdx}
                          className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 shadow-xs transition-all duration-300 sm:h-14 sm:w-14 ${
                            isProofRow
                              ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-300/80"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          <ShapeSvg shape={shape} />
                        </div>
                      ))}
                      <div
                        className={`flex h-12 w-10 items-center justify-center rounded-xl text-lg font-black ring-1 transition-all duration-300 sm:h-14 sm:w-11 ${
                          isProofRow
                            ? "scale-105 bg-emerald-300 text-emerald-950 ring-emerald-500"
                            : "bg-amber-100 text-amber-950 ring-amber-300"
                        }`}
                      >
                        {currentQ.rowSums[rIdx]}
                      </div>
                    </div>
                  );
                })}

                {/* Bottom Col Sums */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  {currentQ.colSums.map((sum, cIdx) => (
                    <div
                      key={cIdx}
                      className="flex h-10 w-12 items-center justify-center rounded-xl bg-sky-100 text-lg font-black text-sky-950 ring-1 ring-sky-300 sm:w-14"
                    >
                      {sum}
                    </div>
                  ))}
                </div>
              </div>

              {/* Target Ask Box */}
              <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-sky-300 bg-sky-50 px-5 py-4 shadow-sm">
                <span className="text-[11px] font-black uppercase tracking-wide text-sky-800">
                  Tentukan Nilainya
                </span>
                <div className="flex items-center gap-2">
                  {currentQ.askShapes.map((sh, idx) => (
                    <React.Fragment key={`${sh}-${idx}`}>
                      {idx > 0 && (
                        <span className="text-xl font-black text-sky-900">
                          +
                        </span>
                      )}
                      <ShapeSvg shape={sh} sizeClass="h-10 w-10 sm:h-11 sm:w-11" />
                    </React.Fragment>
                  ))}
                  <span className="text-2xl font-black text-sky-900">=</span>
                  <span
                    className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl border-2 px-2 text-2xl font-black transition-all ${
                      isSolvedStep
                        ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white"
                        : "animate-pulse border-slate-800 bg-[#fde68a] text-amber-900"
                    }`}
                  >
                    {isSolvedStep ? currentQ.answer : "?"}
                  </span>
                </div>
              </div>
            </div>

            {/* Revealed Shape Values on Correct */}
            {isSolvedStep && (
              <div className="animate-pop-in mt-3 flex flex-wrap items-center justify-center gap-2">
                {(Object.entries(currentQ.values) as Array<[GridShapeId, number]>).map(
                  ([shId, val]) => (
                    <span
                      key={shId}
                      className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-300 bg-emerald-50 px-3 py-1 text-sm font-black text-emerald-900 shadow-xs"
                    >
                      <ShapeSvg shape={shId} sizeClass="h-5 w-5" />
                      <span>=</span>
                      <span>{val}</span>
                    </span>
                  ),
                )}
              </div>
            )}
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

          {/* 3 Squishy 3D Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-violet-300 hover:bg-violet-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-violet-400 border-b-4 bg-violet-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[68px] flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-violet-100 text-violet-800 group-hover:bg-violet-200"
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

                  <div className="text-2xl font-black text-slate-900">
                    {opt.value}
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
