import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type DirArrow = "↑" | "↓" | "←" | "→";

interface MoveBlock {
  dir: DirArrow;
  steps: number;
}

interface TurtleOption {
  label: "a" | "b" | "c";
  blocks: MoveBlock[];
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface TurtleLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface GambarKodeLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  blocks: MoveBlock[];
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: TurtleLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

interface GambarKodeQuestion {
  id: string;
  blocks: MoveBlock[];
  options: TurtleOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

const DIR_VEC: Record<DirArrow, { dx: number; dy: number }> = {
  "→": { dx: 1, dy: 0 },
  "←": { dx: -1, dy: 0 },
  "↑": { dx: 0, dy: -1 },
  "↓": { dx: 0, dy: 1 },
};

const OPPOSITE_DIR: Record<DirArrow, DirArrow> = {
  "→": "←",
  "←": "→",
  "↑": "↓",
  "↓": "↑",
};

const ROTATE_90: Record<DirArrow, DirArrow> = {
  "→": "↓",
  "↓": "←",
  "←": "↑",
  "↑": "→",
};

const MIRROR_X: Record<DirArrow, DirArrow> = {
  "→": "←",
  "←": "→",
  "↑": "↑",
  "↓": "↓",
};

const MIRROR_Y: Record<DirArrow, DirArrow> = {
  "→": "→",
  "←": "←",
  "↑": "↓",
  "↓": "↑",
};

function computePoints(blocks: MoveBlock[]): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  for (const b of blocks) {
    x += DIR_VEC[b.dir].dx * b.steps;
    y += DIR_VEC[b.dir].dy * b.steps;
    pts.push({ x, y });
  }
  return pts;
}

function normalizedShapeSignature(blocks: MoveBlock[]): string {
  const pts = computePoints(blocks);
  let minX = Infinity;
  let minY = Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
  }
  return pts.map((p) => `${p.x - minX},${p.y - minY}`).join("|");
}

function formatPythonTurtle(blocks: MoveBlock[]): string {
  const tupleStr = blocks.map((b) => `("${b.dir}",${b.steps})`).join(",");
  return `turtle([${tupleStr}])  # selesai!`;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): GambarKodeQuestion {
  const blocks: MoveBlock[] = [
    { dir: "→", steps: 3 },
    { dir: "↑", steps: 4 },
    { dir: "←", steps: 5 },
  ];
  return {
    id: "gk-34-1",
    blocks,
    options: [
      { label: "a", blocks },
      {
        label: "b",
        blocks: [
          { dir: "←", steps: 3 },
          { dir: "↑", steps: 4 },
          { dir: "→", steps: 5 },
        ],
      },
      {
        label: "c",
        blocks: [
          { dir: "↓", steps: 3 },
          { dir: "→", steps: 4 },
          { dir: "↑", steps: 5 },
        ],
      },
    ],
    correctLabel: "a",
    pythonToast: formatPythonTurtle(blocks),
  };
}

function generateGambarKodeQuestions(grade: GradeLevel): GambarKodeQuestion[] {
  const list: GambarKodeQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add(normalizedShapeSignature(q1.blocks));
  }

  const seed = grade === "1-2" ? 19022 : grade === "3-4" ? 39022 : 59022;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const dirs: DirArrow[] = ["↑", "↓", "←", "→"];
  let guard = 0;

  while (list.length < 20 && guard < 6000) {
    guard += 1;

    const blockCount =
      grade === "1-2" ? 2 : grade === "3-4" ? 3 : rng() < 0.5 ? 4 : 5;
    const minStep = grade === "5-6" ? 1 : 2;
    const maxStep = grade === "1-2" ? 4 : 5;

    const blocks: MoveBlock[] = [];
    let prevDir: DirArrow | null = null;
    for (let i = 0; i < blockCount; i++) {
      // Turn 90 degrees each step so every segment is clearly visible
      const lastDir = prevDir;
      const allowedDirs: DirArrow[] = lastDir
        ? dirs.filter((d) => d !== lastDir && d !== OPPOSITE_DIR[lastDir])
        : dirs;
      const dir: DirArrow = allowedDirs[randInt(0, allowedDirs.length - 1)];
      const steps = randInt(minStep, maxStep);
      blocks.push({ dir, steps });
      prevDir = dir;
    }

    const correctSig = normalizedShapeSignature(blocks);
    if (seen.has(correctSig)) continue;

    // Build candidate distractors based on grade difficulty
    const candidates: MoveBlock[][] = [];
    if (grade === "1-2") {
      candidates.push(
        blocks.map((b) => ({ ...b, dir: MIRROR_X[b.dir] })),
        blocks.map((b) => ({ ...b, dir: MIRROR_Y[b.dir] })),
        blocks.map((b) => ({ ...b, dir: ROTATE_90[b.dir] })),
        blocks.map((b) => ({ ...b, dir: OPPOSITE_DIR[b.dir] })),
      );
    } else if (grade === "3-4") {
      candidates.push(
        blocks.map((b) => ({ ...b, dir: MIRROR_X[b.dir] })),
        blocks.map((b) => ({ ...b, dir: ROTATE_90[b.dir] })),
        [...blocks].reverse(),
        blocks.map((b, idx) =>
          idx === 0 ? { ...b, dir: MIRROR_Y[b.dir] } : b,
        ),
      );
    } else {
      // Grade 5-6: subtle distractors (1 direction flipped or 1 step length altered)
      for (let idx = 0; idx < blocks.length; idx++) {
        candidates.push(
          blocks.map((b, i) =>
            i === idx ? { ...b, dir: OPPOSITE_DIR[b.dir] } : b,
          ),
        );
        const altSteps = blocks[idx].steps >= 3 ? blocks[idx].steps - 2 : blocks[idx].steps + 2;
        candidates.push(
          blocks.map((b, i) => (i === idx ? { ...b, steps: altSteps } : b)),
        );
      }
      candidates.push(blocks.map((b) => ({ ...b, dir: MIRROR_X[b.dir] })));
    }

    const pickedDistractors: MoveBlock[][] = [];
    const usedSigs = new Set<string>([correctSig]);

    for (const cand of shuffleDeterministic(candidates, guard + list.length)) {
      const cSig = normalizedShapeSignature(cand);
      if (!usedSigs.has(cSig)) {
        usedSigs.add(cSig);
        pickedDistractors.push(cand);
        if (pickedDistractors.length === 2) break;
      }
    }

    if (pickedDistractors.length < 2) continue;

    const rawChoices = shuffleDeterministic(
      [
        { blocks, isCorrect: true },
        { blocks: pickedDistractors[0], isCorrect: false },
        { blocks: pickedDistractors[1], isCorrect: false },
      ],
      guard * 13 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: TurtleOption[] = rawChoices.map((item, idx) => {
      const lbl = labels[idx];
      if (item.isCorrect) correctLabel = lbl;
      return { label: lbl, blocks: item.blocks };
    });

    seen.add(correctSig);
    list.push({
      id: `gk-${grade}-${list.length + 1}`,
      blocks,
      options,
      correctLabel,
      pythonToast: formatPythonTurtle(blocks),
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, GambarKodeQuestion[]> = {
  "1-2": generateGambarKodeQuestions("1-2"),
  "3-4": generateGambarKodeQuestions("3-4"),
  "5-6": generateGambarKodeQuestions("5-6"),
};

const TAHAP_2_TURTLE_LOGIC_QUESTIONS: GambarKodeLogicQuestion[] = [
  {
    id: "gk-logic-1",
    keyword: "DAN",
    blocks: [
      { dir: "→", steps: 3 },
      { dir: "↑", steps: 4 },
      { dir: "←", steps: 5 },
    ],
    questionParts: [
      { text: "Dapat Bintang Emas jika ada arah ↑ " },
      { text: "DAN", badge: "DAN" },
      { text: " total panjang garis >= 10. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, tidak ada arah ↑" },
      { label: "c", text: "Tidak, panjang < 10" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek apakah ada blok ↑ dan hitung total panjang garisnya (3 + 4 + 5 = 12)!",
    pythonToast: '("↑" in arah) and (total >= 10)  # True!',
  },
  {
    id: "gk-logic-2",
    keyword: "DAN",
    blocks: [
      { dir: "↑", steps: 2 },
      { dir: "←", steps: 3 },
    ],
    questionParts: [
      { text: "Jalur lolos seleksi jika panjang > 6 " },
      { text: "DAN", badge: "DAN" },
      { text: " berakhir ke arah ←. Apakah jalur ini lolos?" },
    ],
    options: [
      { label: "a", text: "Ya, lolos" },
      { label: "b", text: "Tidak, karena panjangnya hanya 5 (tidak > 6)" },
      { label: "c", text: "Tidak, karena tidak berakhir ke ←" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Total panjang: 2 + 3 = 5.",
    pythonToast: '(5 > 6) and (akhir == "←")  # False!',
  },
  {
    id: "gk-logic-3",
    keyword: "ATAU",
    blocks: [
      { dir: "→", steps: 4 },
      { dir: "↓", steps: 2 },
    ],
    questionParts: [
      { text: "Lampu hijau menyala jika jalur memakai ← " },
      { text: "ATAU", badge: "ATAU" },
      { text: " panjang total >= 6. Apakah lampu menyala?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena tidak ada ←" },
      { label: "b", text: "Ya, menyala (karena panjang totalnya 6!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Hitung panjang total: 4 + 2 = 6.",
    pythonToast: '("←" in arah) or (6 >= 6)  # True!',
  },
  {
    id: "gk-logic-4",
    keyword: "JANJI",
    blocks: [
      { dir: "→", steps: 3 },
      { dir: "↑", steps: 4 },
      { dir: "←", steps: 5 },
    ],
    promiseText:
      "Jika instruksi memiliki minimal 3 blok arah, maka Robot memberi 1 Stiker Kuas.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Stiker Kuas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Menghapus garis" },
    ],
    correctLabel: "a",
    wrongHint:
      "Hitung jumlah blok arah di atas: ada 3 blok, jadi syarat minimal 3 terpenuhi!",
    pythonToast: "if len(blok) >= 3: beri_stiker()  # True!",
  },
  {
    id: "gk-logic-5",
    keyword: "JANJI",
    blocks: [
      { dir: "→", steps: 3 },
      { dir: "↑", steps: 4 },
      { dir: "←", steps: 5 },
    ],
    promiseText:
      "Jika jalur memiliki 4 belokan atau lebih, maka kamu mendapat Bonus Mahkota.",
    factSuffix:
      "Instruksi [→ 3] [↑ 4] [← 5] hanya punya 2 belokan, dan kamu tidak mendapat Bonus Mahkota.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena jalurnya hanya memiliki 2 belokan (kurang dari 4)",
      },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika belokan >= 4. Karena hanya ada 2 belokan, janji tidak dilanggar!",
    pythonToast: "belokan >= 4  # False, janji tetap aman!",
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

interface TurtleSvgProps {
  blocks: MoveBlock[];
  strokeColor?: string;
  animateDraw?: boolean;
  compact?: boolean;
}

const TurtlePathSvg: React.FC<TurtleSvgProps> = ({
  blocks,
  strokeColor = "#1e3a8a",
  animateDraw = false,
  compact = false,
}) => {
  const width = compact ? 92 : 140;
  const height = compact ? 64 : 104;
  const pad = compact ? 12 : 18;

  const rawPts = computePoints(blocks);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of rawPts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min(
    (width - pad * 2) / spanX,
    (height - pad * 2) / spanY,
  );

  const offsetX = (width - spanX * scale) / 2 - minX * scale;
  const offsetY = (height - spanY * scale) / 2 - minY * scale;

  const scaledPts = rawPts.map((p) => ({
    x: Number((p.x * scale + offsetX).toFixed(2)),
    y: Number((p.y * scale + offsetY).toFixed(2)),
  }));

  const pointsAttr = scaledPts.map((p) => `${p.x},${p.y}`).join(" ");
  const startPt = scaledPts[0];
  const endPt = scaledPts[scaledPts.length - 1];
  const firstDir = blocks[0]?.dir ?? "→";
  const tickLen = compact ? 4 : 6;
  const isFirstHorizontal = firstDir === "→" || firstDir === "←";

  let totalLength = 0;
  for (let i = 1; i < scaledPts.length; i++) {
    const dx = scaledPts[i].x - scaledPts[i - 1].x;
    const dy = scaledPts[i].y - scaledPts[i - 1].y;
    totalLength += Math.hypot(dx, dy);
  }
  const dashLen = Math.max(1, Math.ceil(totalLength + 4));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={compact ? "h-16 w-24" : "h-28 w-full max-w-[170px]"}
      aria-hidden="true"
    >
      {/* Faint background guide when animating live draw */}
      {animateDraw && (
        <polyline
          points={pointsAttr}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth={compact ? 3 : 4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Main path */}
      <polyline
        points={pointsAttr}
        fill="none"
        stroke={strokeColor}
        strokeWidth={compact ? 3 : 4}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={
          animateDraw
            ? {
                strokeDasharray: dashLen,
                strokeDashoffset: 0,
                animation: "turtleDraw 0.9s ease-out forwards",
              }
            : undefined
        }
      />

      {/* Start marker: perpendicular short bar | + dot */}
      <line
        x1={isFirstHorizontal ? startPt.x : startPt.x - tickLen}
        y1={isFirstHorizontal ? startPt.y - tickLen : startPt.y}
        x2={isFirstHorizontal ? startPt.x : startPt.x + tickLen}
        y2={isFirstHorizontal ? startPt.y + tickLen : startPt.y}
        stroke="#ef4444"
        strokeWidth={compact ? 2.2 : 2.8}
        strokeLinecap="round"
      />
      <circle
        cx={startPt.x}
        cy={startPt.y}
        r={compact ? 2.5 : 3.4}
        fill="#ef4444"
      />

      {/* End marker */}
      <circle
        cx={endPt.x}
        cy={endPt.y}
        r={compact ? 2.2 : 3}
        fill={animateDraw ? "#10b981" : strokeColor}
      />
    </svg>
  );
};

interface GambarKodeMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const GambarKodeMission: React.FC<GambarKodeMissionProps> = ({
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
    return scores["gambar-kode"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_TURTLE_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_TURTLE_LOGIC_QUESTIONS[stepIdx - stage1Count]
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

  const handleSelectOption = (opt: TurtleOption) => {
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
        "Mulai dari garis kecil penanda awal |, lalu ikuti arah panah pertama!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: TurtleLogicOption) => {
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
      saveGameBestScore("gambar-kode", score);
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
      <style>{`
        @keyframes turtleDraw {
          from { stroke-dashoffset: 600; }
          to { stroke-dashoffset: 0; }
        }
      `}</style>
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Stage Stepper */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
            !isStage2 && !completedAll
              ? "border-sky-400 bg-sky-100 text-sky-900 shadow-xs ring-2 ring-sky-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Gambar Kode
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
      <div className="rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-sky-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-emerald-500 transition-all duration-500"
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
                key={`gk-dot-${qIdx + 1}`}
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
                        : "bg-sky-600 text-white ring-2 ring-sky-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-sky-200/70"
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
            🐢
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Gambar Kode Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca jalur Turtle Graphics dengan{" "}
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
          {/* Tahap 2 Card: Blue Blocks + Small SVG Preview + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_TURTLE_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-5">
              {/* Blue Instruction Blocks */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentLogicQ.blocks.map((blk, bIdx) => (
                  <div
                    key={bIdx}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-sm font-black shadow-sm transition-all sm:text-base ${
                      isSolvedStep
                        ? "border-amber-500 bg-emerald-500 text-white ring-2 ring-amber-300"
                        : "border-blue-700 bg-gradient-to-b from-blue-500 to-blue-600 text-white"
                    }`}
                  >
                    <span>{blk.dir}</span>
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-white/25 px-1 text-xs font-black">
                      {blk.steps}
                    </span>
                  </div>
                ))}
              </div>

              {/* Small SVG Polyline Preview */}
              <div
                className={`rounded-2xl border-2 bg-white px-3 py-1.5 shadow-inner transition-all duration-300 ${
                  isSolvedStep
                    ? "border-amber-400 bg-emerald-50/60 ring-4 ring-amber-300/70"
                    : "border-purple-200"
                }`}
              >
                <TurtlePathSvg
                  blocks={currentLogicQ.blocks}
                  strokeColor={isSolvedStep ? "#059669" : "#1e3a8a"}
                  animateDraw={isSolvedStep}
                  compact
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
          {/* Mini Example Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-slate-700">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-900">
                Contoh
              </span>
              <span>Titik merah + garis</span>
              <code className="rounded bg-white px-1.5 py-0.5 font-mono font-black text-rose-600">
                |
              </code>
              <span>= awal pena</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1 shadow-xs">
              <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-black text-white">
                → 2
              </span>
              <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-black text-white">
                ↑ 2
              </span>
              <span className="text-slate-400">=</span>
              <TurtlePathSvg
                blocks={[
                  { dir: "→", steps: 2 },
                  { dir: "↑", steps: 2 },
                ]}
                compact
              />
            </div>
          </div>

          {/* Puzzle Coding Blocks */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/80 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Gambar Kode (Turtle)
              </span>
              <span className="text-xs font-bold text-slate-500">
                Pilih gambar jalur yang sesuai!
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
              {currentQ.blocks.map((blk, bIdx) => (
                <div
                  key={bIdx}
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-b-4 px-3.5 py-2 text-base font-black shadow-sm transition-all sm:text-lg ${
                    isSolvedStep
                      ? "border-emerald-600 bg-emerald-500 text-white"
                      : "border-blue-700 bg-gradient-to-b from-blue-500 to-blue-600 text-white"
                  }`}
                >
                  <span>{blk.dir}</span>
                  <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-white/25 px-1.5 text-sm font-black">
                    {blk.steps}
                  </span>
                </div>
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

          {/* 3 Turtle SVG Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-sky-300 hover:bg-sky-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-sky-400 border-b-4 bg-sky-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[128px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-sky-100 text-sky-800 group-hover:bg-sky-200"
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

                  <TurtlePathSvg
                    blocks={opt.blocks}
                    strokeColor={isCorrectChosen ? "#059669" : "#1e3a8a"}
                    animateDraw={isCorrectChosen}
                  />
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
