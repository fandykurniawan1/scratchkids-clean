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

interface ToyItem {
  id: string;
  name: string;
  emoji: string;
  row: number;
  col: number;
}

interface ToyOption {
  label: "a" | "b" | "c";
  id: string;
  name: string;
  emoji: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface ToyLogicOption {
  label: "a" | "b" | "c";
  text: string;
}

interface CariMainanLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  gridSize: number;
  start: { row: number; col: number };
  blocks: MoveBlock[];
  pathCells: Array<{ row: number; col: number; blockIdx: number }>;
  toys: ToyItem[];
  highlightBlocks: number[];
  highlightToyId?: string;
  promiseText?: string;
  factSuffix?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: ToyLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

interface CariMainanQuestion {
  id: string;
  gridSize: number;
  start: { row: number; col: number };
  blocks: MoveBlock[];
  pathCells: Array<{ row: number; col: number; blockIdx: number }>;
  toys: ToyItem[];
  rocks: Array<{ row: number; col: number }>;
  options: ToyOption[];
  correctLabel: "a" | "b" | "c";
  targetToy: ToyItem;
  pythonToast: string;
}

const TOY_POOL: Array<{ id: string; name: string; emoji: string }> = [
  { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰" },
  { id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️" },
  { id: "alat-masak", name: "Alat Masak", emoji: "🍳" },
  { id: "bola", name: "Bola Sepak", emoji: "⚽" },
  { id: "yoyo", name: "Yoyo", emoji: "🪀" },
  { id: "beruang", name: "Boneka Beruang", emoji: "🧸" },
  { id: "mobil", name: "Mobil Mainan", emoji: "🚗" },
  { id: "robot", name: "Robot Mini", emoji: "🤖" },
];

const DIR_DELTAS: Record<DirArrow, { dr: number; dc: number; label: string }> = {
  "↑": { dr: -1, dc: 0, label: "Atas" },
  "↓": { dr: 1, dc: 0, label: "Bawah" },
  "←": { dr: 0, dc: -1, label: "Kiri" },
  "→": { dr: 0, dc: 1, label: "Kanan" },
};

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function tracePath(
  start: { row: number; col: number },
  blocks: MoveBlock[],
  gridSize: number,
  rockSet?: Set<string>,
): Array<{ row: number; col: number; blockIdx: number }> | null {
  let r = start.row;
  let c = start.col;
  const cells: Array<{ row: number; col: number; blockIdx: number }> = [
    { row: r, col: c, blockIdx: -1 },
  ];
  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const { dir, steps } = blocks[bIdx];
    const { dr, dc } = DIR_DELTAS[dir];
    for (let s = 0; s < steps; s++) {
      r += dr;
      c += dc;
      if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) {
        return null;
      }
      if (rockSet && rockSet.has(`${r},${c}`)) {
        return null;
      }
      cells.push({ row: r, col: c, blockIdx: bIdx });
    }
  }
  return cells;
}

function formatPythonBlocks(blocks: MoveBlock[], targetName: string): string {
  const tupleStr = blocks.map((b) => `("${b.dir}",${b.steps})`).join(",");
  return `gerak([${tupleStr}]) == "${targetName}"`;
}

function buildWorksheetQ1(): CariMainanQuestion {
  const start = { row: 3, col: 3 };
  const blocks: MoveBlock[] = [
    { dir: "↑", steps: 1 },
    { dir: "←", steps: 2 },
    { dir: "↑", steps: 2 },
    { dir: "→", steps: 1 },
  ];
  const pathCells = tracePath(start, blocks, 4)!;
  const toys: ToyItem[] = [
    { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 0 },
    { id: "alat-masak", name: "Alat Masak", emoji: "🍳", row: 0, col: 2 },
    { id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️", row: 2, col: 0 },
    { id: "beruang", name: "Boneka Beruang", emoji: "🧸", row: 1, col: 3 },
  ];
  const targetToy = toys[1];
  return {
    id: "cm-34-1",
    gridSize: 4,
    start,
    blocks,
    pathCells,
    toys,
    rocks: [],
    options: [
      { label: "a", id: "kelinci", name: "Boneka Kelinci", emoji: "🐰" },
      { label: "b", id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️" },
      { label: "c", id: "alat-masak", name: "Alat Masak", emoji: "🍳" },
    ],
    correctLabel: "c",
    targetToy,
    pythonToast: formatPythonBlocks(blocks, targetToy.name),
  };
}

function generateCariMainanQuestions(grade: GradeLevel): CariMainanQuestion[] {
  const list: CariMainanQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "3-4") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("3,3|↑1,←2,↑2,→1");
  }

  const gridSize = grade === "1-2" ? 3 : grade === "3-4" ? 4 : 5;
  const toyCount = grade === "1-2" ? 3 : grade === "3-4" ? 4 : 5;
  const minBlocks = grade === "1-2" ? 2 : grade === "3-4" ? 3 : 4;
  const maxBlocks = grade === "1-2" ? 3 : grade === "3-4" ? 4 : 5;
  const maxStep = grade === "5-6" ? 3 : 2;
  const rockCount = grade === "5-6" ? 3 : 0;

  const seed = grade === "1-2" ? 21011 : grade === "3-4" ? 43011 : 65011;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const dirs: DirArrow[] = ["↑", "↓", "←", "→"];
  let guard = 0;

  while (list.length < 20 && guard < 6000) {
    guard += 1;

    const start = {
      row: randInt(0, gridSize - 1),
      col: randInt(0, gridSize - 1),
    };

    const blockCount = randInt(minBlocks, maxBlocks);
    const blocks: MoveBlock[] = [];
    let curR = start.row;
    let curC = start.col;
    let prevDir: DirArrow | null = null;
    let validChain = true;

    for (let b = 0; b < blockCount; b++) {
      const candidateMoves: MoveBlock[] = [];
      for (const dir of dirs) {
        // Avoid immediate backtracking on consecutive blocks
        if (
          (prevDir === "↑" && dir === "↓") ||
          (prevDir === "↓" && dir === "↑") ||
          (prevDir === "←" && dir === "→") ||
          (prevDir === "→" && dir === "←")
        ) {
          continue;
        }
        const { dr, dc } = DIR_DELTAS[dir];
        for (let s = 1; s <= maxStep; s++) {
          const nr = curR + dr * s;
          const nc = curC + dc * s;
          if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
            candidateMoves.push({ dir, steps: s });
          }
        }
      }
      if (candidateMoves.length === 0) {
        validChain = false;
        break;
      }
      const chosen = candidateMoves[randInt(0, candidateMoves.length - 1)];
      blocks.push(chosen);
      curR += DIR_DELTAS[chosen.dir].dr * chosen.steps;
      curC += DIR_DELTAS[chosen.dir].dc * chosen.steps;
      prevDir = chosen.dir;
    }

    if (!validChain) continue;
    if (curR === start.row && curC === start.col) continue;

    const sig = `${start.row},${start.col}|${blocks
      .map((b) => `${b.dir}${b.steps}`)
      .join(",")}`;
    if (seen.has(sig)) continue;

    const pathCells = tracePath(start, blocks, gridSize);
    if (!pathCells) continue;

    const pathSet = new Set(pathCells.map((p) => `${p.row},${p.col}`));

    // Build free cells for placing distractor toys and rocks
    const freeCells: Array<{ row: number; col: number }> = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (r === curR && c === curC) continue;
        if (r === start.row && c === start.col) continue;
        freeCells.push({ row: r, col: c });
      }
    }

    const shuffledFree = shuffleDeterministic(freeCells, guard + list.length);

    // Place rocks only on cells NOT on the valid path
    const rocks: Array<{ row: number; col: number }> = [];
    const rockSet = new Set<string>();
    const nonPathFree = shuffledFree.filter(
      (cell) => !pathSet.has(`${cell.row},${cell.col}`),
    );
    if (nonPathFree.length < rockCount + (toyCount - 1)) {
      // Fall back to any non-start, non-target free cells for toys if path covered many cells
      if (shuffledFree.length < toyCount - 1) continue;
    }

    for (let rk = 0; rk < rockCount && rk < nonPathFree.length; rk++) {
      const cell = nonPathFree[rk];
      rocks.push(cell);
      rockSet.add(`${cell.row},${cell.col}`);
    }

    // Double-check path avoids all rocks
    if (!tracePath(start, blocks, gridSize, rockSet)) continue;

    const toyPoolShuffled = shuffleDeterministic(
      TOY_POOL,
      guard * 7 + list.length,
    );
    const chosenToyDefs = toyPoolShuffled.slice(0, toyCount);

    const toyCellsPool = shuffledFree.filter(
      (cell) => !rockSet.has(`${cell.row},${cell.col}`),
    );
    if (toyCellsPool.length < toyCount - 1) continue;

    const targetDef = chosenToyDefs[0];
    const targetToy: ToyItem = {
      ...targetDef,
      row: curR,
      col: curC,
    };

    const toys: ToyItem[] = [targetToy];
    for (let ti = 1; ti < toyCount; ti++) {
      const pos = toyCellsPool[ti - 1];
      toys.push({
        ...chosenToyDefs[ti],
        row: pos.row,
        col: pos.col,
      });
    }

    const rawOptions = shuffleDeterministic(
      [
        { ...targetToy, isCorrect: true },
        { ...toys[1], isCorrect: false },
        { ...toys[2], isCorrect: false },
      ],
      guard * 11 + list.length,
    );

    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: ToyOption[] = rawOptions.map((item, idx) => {
      const lbl = labels[idx];
      if (item.isCorrect) correctLabel = lbl;
      return {
        label: lbl,
        id: item.id,
        name: item.name,
        emoji: item.emoji,
      };
    });

    seen.add(sig);
    list.push({
      id: `cm-${grade}-${list.length + 1}`,
      gridSize,
      start,
      blocks,
      pathCells,
      toys,
      rocks,
      options,
      correctLabel,
      targetToy,
      pythonToast: formatPythonBlocks(blocks, targetToy.name),
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, CariMainanQuestion[]> = {
  "1-2": generateCariMainanQuestions("1-2"),
  "3-4": generateCariMainanQuestions("3-4"),
  "5-6": generateCariMainanQuestions("5-6"),
};

function makeLogicQuestionPath(
  start: { row: number; col: number },
  blocks: MoveBlock[],
  gridSize: number,
) {
  return tracePath(start, blocks, gridSize) ?? [{ ...start, blockIdx: -1 }];
}

const TAHAP_2_TOY_LOGIC_QUESTIONS: CariMainanLogicQuestion[] = [
  {
    id: "cm-logic-1",
    keyword: "DAN",
    gridSize: 4,
    start: { row: 3, col: 0 },
    blocks: [
      { dir: "→", steps: 1 },
      { dir: "↑", steps: 2 },
      { dir: "→", steps: 2 },
    ],
    pathCells: makeLogicQuestionPath(
      { row: 3, col: 0 },
      [
        { dir: "→", steps: 1 },
        { dir: "↑", steps: 2 },
        { dir: "→", steps: 2 },
      ],
      4,
    ),
    toys: [
      { id: "yoyo", name: "Yoyo", emoji: "🪀", row: 1, col: 3 },
      { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 0 },
      { id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️", row: 2, col: 2 },
    ],
    highlightBlocks: [0, 1, 2],
    highlightToyId: "yoyo",
    questionParts: [
      { text: "Dapat Bintang Emas jika total langkah >= 5 " },
      { text: "DAN", badge: "DAN" },
      { text: " sampai di Yoyo. Apakah dapat Bintang Emas?" },
    ],
    options: [
      { label: "a", text: "Ya, dapat Bintang Emas (keduanya benar!)" },
      { label: "b", text: "Tidak, langkah kurang dari 5" },
      { label: "c", text: "Tidak, tidak sampai di Yoyo" },
    ],
    correctLabel: "a",
    wrongHint:
      "Hitung total langkah (1 + 2 + 2 = 5) dan cek apakah karakter berhenti di Yoyo!",
    pythonToast: '(total_langkah >= 5) and (tujuan == "Yoyo")  # True!',
  },
  {
    id: "cm-logic-2",
    keyword: "DAN",
    gridSize: 4,
    start: { row: 3, col: 3 },
    blocks: [
      { dir: "↑", steps: 1 },
      { dir: "←", steps: 2 },
      { dir: "↑", steps: 2 },
      { dir: "→", steps: 1 },
    ],
    pathCells: makeLogicQuestionPath(
      { row: 3, col: 3 },
      [
        { dir: "↑", steps: 1 },
        { dir: "←", steps: 2 },
        { dir: "↑", steps: 2 },
        { dir: "→", steps: 1 },
      ],
      4,
    ),
    toys: [
      { id: "alat-masak", name: "Alat Masak", emoji: "🍳", row: 0, col: 2 },
      { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 0 },
      { id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️", row: 2, col: 0 },
    ],
    highlightBlocks: [0, 1, 2, 3],
    highlightToyId: "alat-masak",
    questionParts: [
      { text: "Hadiah terbuka jika sampai di Alat Masak " },
      { text: "DAN", badge: "DAN" },
      { text: " total langkah <= 5. Apakah hadiah terbuka?" },
    ],
    options: [
      { label: "a", text: "Ya, hadiah terbuka" },
      { label: "b", text: "Tidak, karena total langkahnya 6 (bukan <= 5)" },
      { label: "c", text: "Tidak, karena tujuannya salah" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar! Hitung total langkahnya: 1 + 2 + 2 + 1 = 6.",
    pythonToast: '(tujuan == "Alat Masak") and (6 <= 5)  # False!',
  },
  {
    id: "cm-logic-3",
    keyword: "ATAU",
    gridSize: 3,
    start: { row: 2, col: 1 },
    blocks: [{ dir: "↑", steps: 1 }],
    pathCells: makeLogicQuestionPath(
      { row: 2, col: 1 },
      [{ dir: "↑", steps: 1 }],
      3,
    ),
    toys: [
      { id: "bola-pantai", name: "Bola Pantai", emoji: "🏖️", row: 1, col: 1 },
      { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 2 },
      { id: "yoyo", name: "Yoyo", emoji: "🪀", row: 2, col: 0 },
    ],
    highlightBlocks: [0],
    highlightToyId: "bola-pantai",
    questionParts: [
      { text: "Dapat Stiker jika sampai di Boneka Kelinci " },
      { text: "ATAU", badge: "ATAU" },
      { text: " Bola Pantai. Apakah dapat Stiker?" },
    ],
    options: [
      { label: "a", text: "Tidak, karena bukan Boneka Kelinci" },
      { label: "b", text: "Ya, dapat Stiker (sampai di Bola Pantai!)" },
      { label: "c", text: "Harus sampai di keduanya" },
    ],
    correctLabel: "b",
    wrongHint:
      "DAN butuh kedua syarat benar, sedangkan ATAU cukup salah satu benar!",
    pythonToast: '(tujuan == "Kelinci") or (tujuan == "Bola")  # True!',
  },
  {
    id: "cm-logic-4",
    keyword: "JANJI",
    gridSize: 4,
    start: { row: 3, col: 3 },
    blocks: [
      { dir: "↑", steps: 1 },
      { dir: "←", steps: 2 },
      { dir: "↑", steps: 2 },
      { dir: "→", steps: 1 },
    ],
    pathCells: makeLogicQuestionPath(
      { row: 3, col: 3 },
      [
        { dir: "↑", steps: 1 },
        { dir: "←", steps: 2 },
        { dir: "↑", steps: 2 },
        { dir: "→", steps: 1 },
      ],
      4,
    ),
    toys: [
      { id: "alat-masak", name: "Alat Masak", emoji: "🍳", row: 0, col: 2 },
      { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 0 },
    ],
    highlightBlocks: [2],
    promiseText:
      "Jika anak memilih blok ↑ 2, maka anak mendapat 1 Kunci Biru.",
    questionParts: [{ text: "Apa yang harus dilakukan Robot?" }],
    options: [
      { label: "a", text: "Memberi 1 Kunci Biru (janji ditepati!)" },
      { label: "b", text: "Tidak memberi kunci" },
      { label: "c", text: "Menghapus blok arah" },
    ],
    correctLabel: "a",
    wrongHint:
      "Cek daftar blok arah di atas: apakah ada blok [↑ 2]? Jika ada, janji harus ditepati!",
    pythonToast: 'if ("↑", 2) in blok: beri_kunci()  # True!',
  },
  {
    id: "cm-logic-5",
    keyword: "JANJI",
    gridSize: 4,
    start: { row: 3, col: 0 },
    blocks: [
      { dir: "→", steps: 1 },
      { dir: "↑", steps: 2 },
      { dir: "→", steps: 2 },
    ],
    pathCells: makeLogicQuestionPath(
      { row: 3, col: 0 },
      [
        { dir: "→", steps: 1 },
        { dir: "↑", steps: 2 },
        { dir: "→", steps: 2 },
      ],
      4,
    ),
    toys: [
      { id: "yoyo", name: "Yoyo", emoji: "🪀", row: 1, col: 3 },
      { id: "kelinci", name: "Boneka Kelinci", emoji: "🐰", row: 0, col: 0 },
    ],
    highlightBlocks: [],
    highlightToyId: "yoyo",
    promiseText:
      "Jika jalur sampai di Boneka Kelinci, maka kamu mendapat 2 Bintang Bonus.",
    factSuffix:
      "Jalur berakhir di Yoyo, dan kamu tidak mendapat Bintang Bonus.",
    questionParts: [{ text: "Apakah Robot mengingkari janjinya?" }],
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      {
        label: "b",
        text: "Tidak, karena jalurnya berakhir di Yoyo, bukan Boneka Kelinci",
      },
      { label: "c", text: "Harus dapat 1 bintang" },
    ],
    correctLabel: "b",
    wrongHint:
      "Janji hanya berlaku jika jalur sampai di Boneka Kelinci. Karena berhenti di Yoyo, Robot tidak ingkar janji!",
    pythonToast: 'tujuan == "Kelinci"  # False, janji tetap aman!',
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

interface CariMainanMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const CariMainanMission: React.FC<CariMainanMissionProps> = ({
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
  const [walkIndex, setWalkIndex] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["cari-mainan"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + TAHAP_2_TOY_LOGIC_QUESTIONS.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? TAHAP_2_TOY_LOGIC_QUESTIONS[stepIdx - stage1Count]
    : null;

  const playTone = useCallback(
    (type: "good" | "bad" | "win" | "step") => {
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

        if (type === "step") {
          playNote(440, now, 0.07);
        } else if (type === "good") {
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
    setWalkIndex(0);
    setFeedbackMsg(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    if (!isSolvedStep || !currentQ) return;
    if (walkIndex >= currentQ.pathCells.length - 1) return;
    const timer = window.setTimeout(() => {
      setWalkIndex((prev) => prev + 1);
      playTone("step");
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isSolvedStep, walkIndex, currentQ, playTone]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ && !currentLogicQ) return null;

  const activePathNode = isSolvedStep
    ? currentQ
      ? currentQ.pathCells[Math.min(walkIndex, currentQ.pathCells.length - 1)]
      : currentLogicQ!.pathCells[currentLogicQ!.pathCells.length - 1]
    : currentQ
      ? currentQ.pathCells[0]
      : currentLogicQ!.pathCells[0];
  const activeBlockIdx = isSolvedStep ? activePathNode.blockIdx : -1;

  const handleSelectOption = (opt: ToyOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setWalkIndex(0);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(
        "Ayo hitung kotaknya satu per satu mulai dari posisi karakter!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: ToyLogicOption) => {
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
      setWalkIndex(0);
      setFeedbackMsg(null);
      setToastMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("cari-mainan", score);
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
    setWalkIndex(0);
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
              ? "border-sky-400 bg-sky-100 text-sky-900 shadow-xs ring-2 ring-sky-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Cari Mainan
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
                key={`cm-dot-${qIdx + 1}`}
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
            🧸
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Mainan Berhasil Ditemukan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membaca blok arah koding dengan{" "}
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
          {/* Tahap 2 Mini-Grid + Blocks + Question */}
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {TAHAP_2_TOY_LOGIC_QUESTIONS.length}
              </span>
              {renderKeywordBadge(currentLogicQ.keyword)}
            </div>

            {/* Blocks Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentLogicQ.blocks.map((blk, bIdx) => {
                const isGoldHighlight =
                  isSolvedStep && currentLogicQ.highlightBlocks.includes(bIdx);
                return (
                  <div
                    key={bIdx}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-sm font-black shadow-sm transition-all duration-300 sm:text-base ${
                      isGoldHighlight
                        ? "animate-pop-in scale-110 border-amber-500 bg-amber-300 text-amber-950 ring-4 ring-amber-300/70"
                        : "border-blue-700 bg-gradient-to-b from-blue-500 to-blue-600 text-white"
                    }`}
                  >
                    <span>{blk.dir}</span>
                    <span
                      className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1 text-xs font-black ${
                        isGoldHighlight
                          ? "bg-amber-100 text-amber-950"
                          : "bg-white/25 text-white"
                      }`}
                    >
                      {blk.steps}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Compact Mini-Grid */}
            <div className="mt-3 flex justify-center">
              <div
                className="grid gap-1 rounded-2xl border-2 border-purple-200 bg-purple-50/70 p-1.5 shadow-inner"
                style={{
                  gridTemplateColumns: `repeat(${currentLogicQ.gridSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from(
                  { length: currentLogicQ.gridSize * currentLogicQ.gridSize },
                  (_, cellIndex) => {
                    const row = Math.floor(
                      cellIndex / currentLogicQ.gridSize,
                    );
                    const col = cellIndex % currentLogicQ.gridSize;
                    const toy = currentLogicQ.toys.find(
                      (t) => t.row === row && t.col === col,
                    );
                    const isStart =
                      currentLogicQ.start.row === row &&
                      currentLogicQ.start.col === col;
                    const onPath = currentLogicQ.pathCells.some(
                      (p) => p.row === row && p.col === col,
                    );
                    const isEnd =
                      currentLogicQ.pathCells[
                        currentLogicQ.pathCells.length - 1
                      ].row === row &&
                      currentLogicQ.pathCells[
                        currentLogicQ.pathCells.length - 1
                      ].col === col;
                    const isGoldToy =
                      isSolvedStep &&
                      toy &&
                      currentLogicQ.highlightToyId === toy.id;

                    return (
                      <div
                        key={`mini-${row}-${col}`}
                        className={`relative flex h-11 w-11 items-center justify-center rounded-lg border text-xl transition-all duration-300 sm:h-12 sm:w-12 sm:text-2xl ${
                          isGoldToy
                            ? "animate-pop-in scale-105 border-amber-500 bg-amber-300 ring-4 ring-amber-300/70"
                            : isEnd
                              ? "border-emerald-400 bg-emerald-50"
                              : onPath
                                ? "border-sky-300 bg-sky-50"
                                : "border-white bg-white"
                        }`}
                      >
                        {toy && <span title={toy.name}>{toy.emoji}</span>}
                        {isStart && !toy && (
                          <span title="Karakter Mulai">👧🏽</span>
                        )}
                      </div>
                    );
                  },
                )}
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
          {/* Puzzle Coding Blocks */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/80 to-white p-4 shadow-md">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-900">
                Soal {stepIdx + 1} • Cari Mainan ({currentQ.gridSize}×
                {currentQ.gridSize})
              </span>
              {gradeLevel === "5-6" && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 ring-1 ring-amber-200">
                  🪨 Hindari Batu Rintangan
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentQ.blocks.map((blk, bIdx) => {
                const isRunning = isSolvedStep && activeBlockIdx === bIdx;
                const isDoneBlock = isSolvedStep && activeBlockIdx > bIdx;
                return (
                  <div key={bIdx} className="flex flex-col items-center gap-1">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-2 text-base font-black shadow-sm transition-all duration-200 sm:text-lg ${
                        isRunning
                          ? "scale-110 border-amber-500 bg-amber-400 text-slate-950 ring-4 ring-amber-200"
                          : isDoneBlock
                            ? "border-emerald-600 bg-emerald-500 text-white"
                            : "border-blue-700 bg-gradient-to-b from-blue-500 to-blue-600 text-white"
                      }`}
                    >
                      <span>{blk.dir}</span>
                      <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-white/25 px-1.5 text-sm font-black">
                        {blk.steps}
                      </span>
                    </div>
                    {gradeLevel === "1-2" && (
                      <span className="text-[11px] font-extrabold text-slate-600">
                        {DIR_DELTAS[blk.dir].label} {blk.steps}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Interactive Grid */}
            <div className="mt-4 flex justify-center">
              <div
                className="grid gap-1.5 rounded-2xl border-2 border-sky-200 bg-sky-100/70 p-2 shadow-inner"
                style={{
                  gridTemplateColumns: `repeat(${currentQ.gridSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from(
                  { length: currentQ.gridSize * currentQ.gridSize },
                  (_, cellIndex) => {
                    const row = Math.floor(cellIndex / currentQ.gridSize);
                    const col = cellIndex % currentQ.gridSize;
                    const toy = currentQ.toys.find(
                      (t) => t.row === row && t.col === col,
                    );
                    const isRock = currentQ.rocks.some(
                      (rk) => rk.row === row && rk.col === col,
                    );
                    const isStart =
                      currentQ.start.row === row && currentQ.start.col === col;
                    const isCharacterHere =
                      activePathNode.row === row && activePathNode.col === col;
                    const visitedStepIndex = isSolvedStep
                      ? currentQ.pathCells.findIndex(
                          (p, pIdx) =>
                            pIdx <= walkIndex && p.row === row && p.col === col,
                        )
                      : -1;
                    const isArrivedTarget =
                      isSolvedStep &&
                      walkIndex >= currentQ.pathCells.length - 1 &&
                      currentQ.targetToy.row === row &&
                      currentQ.targetToy.col === col;

                    const cellSize =
                      currentQ.gridSize === 5
                        ? "h-12 w-12 text-xl sm:h-14 sm:w-14 sm:text-2xl"
                        : "h-14 w-14 text-2xl sm:h-16 sm:w-16 sm:text-3xl";

                    return (
                      <div
                        key={`${row}-${col}`}
                        className={`relative flex items-center justify-center rounded-xl border-2 transition-all duration-200 ${cellSize} ${
                          isArrivedTarget
                            ? "animate-pop-in border-emerald-500 bg-emerald-100 ring-4 ring-emerald-300"
                            : isCharacterHere
                              ? "border-amber-500 bg-amber-100 ring-2 ring-amber-300"
                              : visitedStepIndex >= 0
                                ? "border-sky-300 bg-sky-50"
                                : isRock
                                  ? "border-slate-300 bg-slate-200/90"
                                  : "border-white bg-white shadow-xs"
                        }`}
                      >
                        {isRock && (
                          <span aria-label="Batu rintangan">🪨</span>
                        )}
                        {toy && !isCharacterHere && (
                          <span title={toy.name}>{toy.emoji}</span>
                        )}
                        {isCharacterHere && (
                          <span
                            className="animate-bounce select-none"
                            title="Karakter"
                          >
                            👧🏽
                          </span>
                        )}
                        {isStart && !isCharacterHere && (
                          <span className="text-[10px] font-black uppercase text-sky-500">
                            Start
                          </span>
                        )}
                        {isArrivedTarget && toy && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs text-white shadow">
                            ✓
                          </span>
                        )}
                      </div>
                    );
                  },
                )}
              </div>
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

          {/* 3 Toy Choice Cards */}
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
                  className={`group flex min-h-[64px] flex-col items-center gap-1.5 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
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

                  <div className="text-3xl leading-none">{opt.emoji}</div>
                  <div className="text-xs font-extrabold text-slate-800">
                    {opt.name}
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
