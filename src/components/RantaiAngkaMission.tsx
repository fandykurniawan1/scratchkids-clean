import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronRight, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ChainOption {
  label: "a" | "b" | "c";
  value: number;
}

interface ChainQuestion {
  id: string;
  title: string;
  startValue: number;
  ops: string[];
  values: number[];
  options: ChainOption[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
}

const QUESTIONS_K12: ChainQuestion[] = [
  {
    id: "ra-12-1",
    title: "Rantai 3 Langkah",
    startValue: 5,
    ops: ["+2", "-3", "+2"],
    values: [5, 7, 4, 6],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 7 },
      { label: "c", value: 8 },
    ],
    correctLabel: "a",
    pythonToast: "x = 5; x += 2; x -= 3; x += 2  # x == 6",
  },
  {
    id: "ra-12-2",
    title: "Tambah Lalu Kurang",
    startValue: 3,
    ops: ["+3", "-2"],
    values: [3, 6, 4],
    options: [
      { label: "a", value: 5 },
      { label: "b", value: 4 },
      { label: "c", value: 6 },
    ],
    correctLabel: "b",
    pythonToast: "x = 3; x += 3; x -= 2  # x == 4",
  },
  {
    id: "ra-12-3",
    title: "Naik Terus",
    startValue: 4,
    ops: ["+1", "+2"],
    values: [4, 5, 7],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 8 },
      { label: "c", value: 7 },
    ],
    correctLabel: "c",
    pythonToast: "x = 4; x += 1; x += 2  # x == 7",
  },
  {
    id: "ra-12-4",
    title: "Kurang Lalu Tambah",
    startValue: 8,
    ops: ["-3", "+1"],
    values: [8, 5, 6],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 5 },
      { label: "c", value: 7 },
    ],
    correctLabel: "a",
    pythonToast: "x = 8; x -= 3; x += 1  # x == 6",
  },
];

const QUESTIONS_K34: ChainQuestion[] = [
  {
    id: "ra-34-1",
    title: "Rantai 5 → ?",
    startValue: 5,
    ops: ["+2", "-3", "+2"],
    values: [5, 7, 4, 6],
    options: [
      { label: "a", value: 6 },
      { label: "b", value: 7 },
      { label: "c", value: 8 },
    ],
    correctLabel: "a",
    pythonToast: "x = 5; x += 2; x -= 3; x += 2  # x == 6",
  },
  {
    id: "ra-34-2",
    title: "Rantai 10 → ?",
    startValue: 10,
    ops: ["+5", "-4", "+3"],
    values: [10, 15, 11, 14],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 14 },
      { label: "c", value: 16 },
    ],
    correctLabel: "b",
    pythonToast: "x = 10; x += 5; x -= 4; x += 3  # x == 14",
  },
  {
    id: "ra-34-3",
    title: "Rantai 12 → ?",
    startValue: 12,
    ops: ["-5", "+4", "-3"],
    values: [12, 7, 11, 8],
    options: [
      { label: "a", value: 9 },
      { label: "b", value: 10 },
      { label: "c", value: 8 },
    ],
    correctLabel: "c",
    pythonToast: "x = 12; x -= 5; x += 4; x -= 3  # x == 8",
  },
  {
    id: "ra-34-4",
    title: "Rantai 4 Langkah",
    startValue: 6,
    ops: ["+4", "+2", "-5", "+3"],
    values: [6, 10, 12, 7, 10],
    options: [
      { label: "a", value: 10 },
      { label: "b", value: 9 },
      { label: "c", value: 11 },
    ],
    correctLabel: "a",
    pythonToast: "x = 6; x += 4; x += 2; x -= 5; x += 3  # x == 10",
  },
  {
    id: "ra-34-5",
    title: "Rantai 15 → ?",
    startValue: 15,
    ops: ["-6", "+5", "-4"],
    values: [15, 9, 14, 10],
    options: [
      { label: "a", value: 11 },
      { label: "b", value: 10 },
      { label: "c", value: 12 },
    ],
    correctLabel: "b",
    pythonToast: "x = 15; x -= 6; x += 5; x -= 4  # x == 10",
  },
];

const QUESTIONS_K56: ChainQuestion[] = [
  {
    id: "ra-56-1",
    title: "Campuran + × −",
    startValue: 4,
    ops: ["+3", "×2", "-4", "+2"],
    values: [4, 7, 14, 10, 12],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 10 },
      { label: "c", value: 14 },
    ],
    correctLabel: "a",
    pythonToast: "x = 4; x += 3; x *= 2; x -= 4; x += 2  # x == 12",
  },
  {
    id: "ra-56-2",
    title: "Campuran × − ÷ +",
    startValue: 10,
    ops: ["×2", "-6", "÷2", "+5"],
    values: [10, 20, 14, 7, 12],
    options: [
      { label: "a", value: 12 },
      { label: "b", value: 11 },
      { label: "c", value: 13 },
    ],
    correctLabel: "a",
    pythonToast: "x = 10; x *= 2; x -= 6; x //= 2; x += 5  # x == 12",
  },
  {
    id: "ra-56-3",
    title: "Campuran + ÷ × −",
    startValue: 6,
    ops: ["+2", "÷2", "×3", "-5"],
    values: [6, 8, 4, 12, 7],
    options: [
      { label: "a", value: 7 },
      { label: "b", value: 8 },
      { label: "c", value: 9 },
    ],
    correctLabel: "a",
    pythonToast: "x = 6; x += 2; x //= 2; x *= 3; x -= 5  # x == 7",
  },
  {
    id: "ra-56-4",
    title: "Kembali ke 20",
    startValue: 20,
    ops: ["-8", "÷2", "+4", "×2"],
    values: [20, 12, 6, 10, 20],
    options: [
      { label: "a", value: 20 },
      { label: "b", value: 18 },
      { label: "c", value: 22 },
    ],
    correctLabel: "a",
    pythonToast: "x = 20; x -= 8; x //= 2; x += 4; x *= 2  # x == 20",
  },
  {
    id: "ra-56-5",
    title: "Mulai dari 3",
    startValue: 3,
    ops: ["×3", "+3", "÷2", "+4"],
    values: [3, 9, 12, 6, 10],
    options: [
      { label: "a", value: 10 },
      { label: "b", value: 9 },
      { label: "c", value: 11 },
    ],
    correctLabel: "a",
    pythonToast: "x = 3; x *= 3; x += 3; x //= 2; x += 4  # x == 10",
  },
];

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function formatPythonToast(start: number, ops: string[], answer: number): string {
  const parts = [`x = ${start}`];
  for (const op of ops) {
    if (op.startsWith("+")) parts.push(`x += ${op.slice(1)}`);
    else if (op.startsWith("-")) parts.push(`x -= ${op.slice(1)}`);
    else if (op.startsWith("×")) parts.push(`x *= ${op.slice(1)}`);
    else if (op.startsWith("÷")) parts.push(`x //= ${op.slice(1)}`);
  }
  return `${parts.join("; ")}  # x == ${answer}`;
}

function buildUniqueOptions(
  answer: number,
  deltas: number[],
  rng: () => number,
): { options: ChainOption[]; correctLabel: "a" | "b" | "c" } {
  const distractors: number[] = [];
  const shuffledDeltas = [...deltas].sort(() => rng() - 0.5);
  for (const d of shuffledDeltas) {
    const candidate = answer + d;
    if (candidate >= 0 && candidate !== answer && !distractors.includes(candidate)) {
      distractors.push(candidate);
      if (distractors.length === 2) break;
    }
  }
  let fallbackOffset = 1;
  while (distractors.length < 2) {
    const cand = answer + fallbackOffset;
    if (cand !== answer && !distractors.includes(cand)) {
      distractors.push(cand);
    }
    fallbackOffset += 1;
  }

  const rawVals = shuffleDeterministic([answer, distractors[0], distractors[1]], Math.floor(rng() * 1000) + answer);
  const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
  let correctLabel: "a" | "b" | "c" = "a";
  const options: ChainOption[] = rawVals.map((v, idx) => {
    const lbl = labels[idx];
    if (v === answer) correctLabel = lbl;
    return { label: lbl, value: v };
  });
  return { options, correctLabel };
}

function generateChainQuestionsForGrade(grade: GradeLevel): ChainQuestion[] {
  const base =
    grade === "1-2"
      ? [...QUESTIONS_K12]
      : grade === "5-6"
        ? [...QUESTIONS_K56]
        : [...QUESTIONS_K34];

  const seenSignatures = new Set(
    base.map((q) => `${q.startValue}:${q.ops.join(",")}`),
  );

  const seed = grade === "1-2" ? 12020 : grade === "3-4" ? 34020 : 56020;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (base.length < 20 && guard < 2000) {
    guard += 1;
    let startValue = 5;
    const ops: string[] = [];
    const values: number[] = [];

    if (grade === "1-2") {
      startValue = randInt(2, 10);
      const stepCount = rng() < 0.5 ? 2 : 3;
      let cur = startValue;
      values.push(cur);
      let valid = true;

      for (let s = 0; s < stepCount; s++) {
        const mag = randInt(1, 4);
        const tryAdd = rng() < 0.55;
        if (tryAdd && cur + mag <= 20) {
          cur += mag;
          ops.push(`+${mag}`);
        } else if (cur - mag >= 1) {
          cur -= mag;
          ops.push(`-${mag}`);
        } else if (cur + mag <= 20) {
          cur += mag;
          ops.push(`+${mag}`);
        } else {
          valid = false;
          break;
        }
        values.push(cur);
      }

      if (!valid) continue;
      const sig = `${startValue}:${ops.join(",")}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      const answer = values[values.length - 1];
      const { options, correctLabel } = buildUniqueOptions(answer, [-2, -1, 1, 2, 3], rng);
      base.push({
        id: `ra-12-${base.length + 1}`,
        title: `Rantai ${base.length + 1} (${stepCount} Langkah)`,
        startValue,
        ops,
        values,
        options,
        correctLabel,
        pythonToast: formatPythonToast(startValue, ops, answer),
      });
    } else if (grade === "3-4") {
      startValue = randInt(5, 20);
      const stepCount = rng() < 0.5 ? 3 : 4;
      let cur = startValue;
      values.push(cur);
      let valid = true;

      for (let s = 0; s < stepCount; s++) {
        const mag = randInt(2, 8);
        const tryAdd = rng() < 0.5;
        if (tryAdd && cur + mag <= 50) {
          cur += mag;
          ops.push(`+${mag}`);
        } else if (cur - mag >= 1) {
          cur -= mag;
          ops.push(`-${mag}`);
        } else if (cur + mag <= 50) {
          cur += mag;
          ops.push(`+${mag}`);
        } else {
          valid = false;
          break;
        }
        values.push(cur);
      }

      if (!valid) continue;
      const sig = `${startValue}:${ops.join(",")}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      const answer = values[values.length - 1];
      const { options, correctLabel } = buildUniqueOptions(answer, [-3, -2, -1, 1, 2, 3], rng);
      base.push({
        id: `ra-34-${base.length + 1}`,
        title: `Rantai ${base.length + 1} (${stepCount} Langkah)`,
        startValue,
        ops,
        values,
        options,
        correctLabel,
        pythonToast: formatPythonToast(startValue, ops, answer),
      });
    } else {
      // Kelas 5-6: 4 steps with +, -, ×2, ×3, ÷2 (even check before ÷2, all values in 1..80)
      startValue = randInt(3, 24);
      let cur = startValue;
      values.push(cur);
      let valid = true;

      for (let s = 0; s < 4; s++) {
        const candidates: { op: string; next: number }[] = [];
        const addVal = randInt(2, 9);
        if (cur + addVal <= 80) candidates.push({ op: `+${addVal}`, next: cur + addVal });
        const subVal = randInt(2, 9);
        if (cur - subVal >= 1) candidates.push({ op: `-${subVal}`, next: cur - subVal });
        if (cur * 2 <= 80) candidates.push({ op: "×2", next: cur * 2 });
        if (cur * 3 <= 80) candidates.push({ op: "×3", next: cur * 3 });
        if (cur % 2 === 0 && cur / 2 >= 1) candidates.push({ op: "÷2", next: cur / 2 });

        if (candidates.length === 0) {
          valid = false;
          break;
        }
        // Prefer variety so we don't just repeat + / -
        const chosen = candidates[Math.floor(rng() * candidates.length)];
        cur = chosen.next;
        ops.push(chosen.op);
        values.push(cur);
      }

      if (!valid) continue;
      const sig = `${startValue}:${ops.join(",")}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      const answer = values[values.length - 1];
      const { options, correctLabel } = buildUniqueOptions(answer, [-2, -1, 1, 2], rng);
      base.push({
        id: `ra-56-${base.length + 1}`,
        title: `Rantai Tantangan ${base.length + 1}`,
        startValue,
        ops,
        values,
        options,
        correctLabel,
        pythonToast: formatPythonToast(startValue, ops, answer),
      });
    }
  }

  return base;
}

const GENERATED_BY_GRADE: Record<GradeLevel, ChainQuestion[]> = {
  "1-2": generateChainQuestionsForGrade("1-2"),
  "3-4": generateChainQuestionsForGrade("3-4"),
  "5-6": generateChainQuestionsForGrade("5-6"),
};

interface ChainStage2Option {
  label: "a" | "b" | "c";
  text: string;
}

interface ChainStage2Question {
  id: string;
  title: string;
  keywordKind: "DAN" | "ATAU" | "JIKA";
  values: number[];
  ops: string[];
  ruleBox: string;
  prompt: string;
  options: ChainStage2Option[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
  hint: string;
}

const STAGE2_QUESTIONS: ChainStage2Question[] = [
  {
    id: "ra2-1",
    title: "Pintu Rahasia",
    keywordKind: "DAN",
    values: [5, 7, 4, 6],
    ops: ["+2", "-3", "+2"],
    ruleBox: "Pintu terbuka jika hasil akhir genap DAN lebih dari 4.",
    prompt: "Apakah pintu terbuka?",
    options: [
      { label: "a", text: "Ya, pintu terbuka (6 genap dan > 4)" },
      { label: "b", text: "Tidak, karena bukan genap" },
      { label: "c", text: "Tidak, karena <= 4" },
    ],
    correctLabel: "a",
    pythonToast: "(6 % 2 == 0) and (6 > 4)  # True!",
    hint: "Hasil akhirnya 6. Angka 6 adalah bilangan genap dan lebih dari 4, jadi kedua syarat DAN terpenuhi!",
  },
  {
    id: "ra2-2",
    title: "Syarat Bonus",
    keywordKind: "DAN",
    values: [10, 15, 11, 14],
    ops: ["+5", "-4", "+3"],
    ruleBox: "Dapat bonus jika hasil akhir > 10 DAN < 14.",
    prompt: "Apakah dapat bonus?",
    options: [
      { label: "a", text: "Ya, dapat bonus" },
      { label: "b", text: "Tidak, karena hasilnya tepat 14 (bukan < 14)" },
      { label: "c", text: "Tidak, karena <= 10" },
    ],
    correctLabel: "b",
    pythonToast: "(14 > 10) and (14 < 14)  # False!",
    hint: "DAN butuh KEDUANYA benar! 14 > 10 benar, tapi 14 < 14 salah.",
  },
  {
    id: "ra2-3",
    title: "Lampu Hijau",
    keywordKind: "ATAU",
    values: [8, 5, 7],
    ops: ["-3", "+2"],
    ruleBox: "Lampu hijau menyala jika hasil akhir sama dengan 10 ATAU angka ganjil.",
    prompt: "Apakah lampu menyala?",
    options: [
      { label: "a", text: "Tidak, karena bukan 10" },
      { label: "b", text: "Ya, menyala (7 adalah angka ganjil!)" },
      { label: "c", text: "Harus keduanya benar" },
    ],
    correctLabel: "b",
    pythonToast: "(7 == 10) or (7 % 2 == 1)  # True!",
    hint: "ATAU cukup salah satu syarat benar! 7 adalah angka ganjil, jadi lampu menyala!",
  },
  {
    id: "ra2-4",
    title: "Bintang Emas Robot",
    keywordKind: "JIKA",
    values: [4, 7, 14, 12],
    ops: ["+3", "×2", "-2"],
    ruleBox: "Janji Robot: JIKA hasil akhir rantai lebih dari 10, MAKA Robot memberi 1 Bintang Emas.",
    prompt: "Apa yang harus dilakukan Robot?",
    options: [
      { label: "a", text: "Memberi 1 Bintang Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi bintang" },
      { label: "c", text: "Mengurangi angka" },
    ],
    correctLabel: "a",
    pythonToast: "if x > 10: beri_bintang()  # True, x == 12!",
    hint: "Hasil akhirnya 12 (> 10), sehingga syarat JIKA terpenuhi dan Robot memberi 1 Bintang Emas!",
  },
  {
    id: "ra2-5",
    title: "Cek Janji Robot",
    keywordKind: "JIKA",
    values: [12, 7, 11],
    ops: ["-5", "+4"],
    ruleBox: "Janji Robot: JIKA hasil akhir rantai lebih dari 15, MAKA kamu mendapat Bonus Mahkota. Fakta: tidak dapat mahkota.",
    prompt: "Apakah Robot mengingkari janjinya?",
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      { label: "b", text: "Tidak, karena hasil akhirnya 11 (belum lebih dari 15)" },
      { label: "c", text: "Harus dapat setengah mahkota" },
    ],
    correctLabel: "b",
    pythonToast: "11 > 15  # False, janji tetap aman!",
    hint: "Hasil akhirnya 11 (belum > 15), jadi syarat JIKA belum terpenuhi dan janji tetap aman!",
  },
];

function renderRuleWithBadges(text: string) {
  const parts = text.split(/(DAN|ATAU|JIKA|MAKA)/g);
  return parts.map((part, idx) => {
    if (part === "DAN") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-sky-100 px-1.5 py-0.5 text-xs font-black text-sky-800 ring-1 ring-sky-300"
        >
          DAN
        </span>
      );
    }
    if (part === "ATAU") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-purple-100 px-1.5 py-0.5 text-xs font-black text-purple-800 ring-1 ring-purple-300"
        >
          ATAU
        </span>
      );
    }
    if (part === "JIKA" || part === "MAKA") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-black text-amber-900 ring-1 ring-amber-300"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const KEYWORD_BADGE: Record<"DAN" | "ATAU" | "JIKA", { label: string; cls: string }> = {
  DAN: { label: "Aturan DAN (and)", cls: "bg-sky-100 text-sky-800 ring-1 ring-sky-300" },
  ATAU: { label: "Aturan ATAU (or)", cls: "bg-purple-100 text-purple-800 ring-1 ring-purple-300" },
  JIKA: { label: "Aturan JIKA... MAKA...", cls: "bg-amber-100 text-amber-900 ring-1 ring-amber-300" },
};

interface RantaiAngkaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const RantaiAngkaMission: React.FC<RantaiAngkaMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(null);
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [revealedUpTo, setRevealedUpTo] = useState(0);
  const [hintText, setHintText] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["rantai-angka"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const rawQuestions = GENERATED_BY_GRADE[gradeLevel];

  const activeStage1 = rawQuestions.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 241);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const activeStage2 = STAGE2_QUESTIONS.map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 271);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const totalSteps = activeStage1.length + activeStage2.length;
  const globalStepIdx = (stage === 1 ? 0 : activeStage1.length) + stepIdx;
  const currentQ = stage === 1 ? activeStage1[stepIdx] : null;
  const currentStage2Q = stage === 2 ? activeStage2[stepIdx] : null;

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
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(label);

    if (stage === 1 && currentQ) {
      if (label === currentQ.correctLabel) {
        setWrongLabel(null);
        setHintText(null);
        setIsSolvedStep(true);
        setToastMsg(currentQ.pythonToast);
        setBurstTrigger((c) => c + 1);
        playTone("good");

        if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
        setRevealedUpTo(0);
        let cur = 0;
        revealTimerRef.current = window.setInterval(() => {
          cur += 1;
          setRevealedUpTo(cur);
          if (cur >= currentQ.values.length - 1 && revealTimerRef.current) {
            window.clearInterval(revealTimerRef.current);
          }
        }, 220);
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        setHintText("Hitung satu per satu dari lingkaran paling kiri sampai tanda `?`!");
        playTone("bad");
        onWrongAttempt?.();
        window.setTimeout(() => {
          setWrongLabel((prev) => (prev === label ? null : prev));
        }, 650);
      }
    } else if (stage === 2 && currentStage2Q) {
      if (label === currentStage2Q.correctLabel) {
        setWrongLabel(null);
        setHintText(null);
        setIsSolvedStep(true);
        setToastMsg(currentStage2Q.pythonToast);
        setBurstTrigger((c) => c + 1);
        playTone("good");
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        setHintText(currentStage2Q.hint);
        playTone("bad");
        onWrongAttempt?.();
        window.setTimeout(() => {
          setWrongLabel((prev) => (prev === label ? null : prev));
        }, 650);
      }
    }
  };

  const handleNextStep = () => {
    if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
    if (stage === 1) {
      if (stepIdx + 1 < activeStage1.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setRevealedUpTo(0);
        setHintText(null);
        setToastMsg(null);
      } else {
        setStage(2);
        setStepIdx(0);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setRevealedUpTo(0);
        setHintText(null);
        setToastMsg(null);
      }
    } else {
      if (stepIdx + 1 < activeStage2.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      } else {
        const score = Math.max(400, 1200 - mistakes * 80);
        saveGameBestScore("rantai-angka", score);
        setBestScore((prev) => Math.max(prev, score));
        setCompletedAll(true);
        setCelebrateTrigger((c) => c + 1);
        playTone("win");
      }
    }
  };

  const handleReplay = () => {
    if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
    setStage(1);
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setRevealedUpTo(0);
    setHintText(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const solvedSoFar = completedAll
    ? totalSteps
    : globalStepIdx + (isSolvedStep ? 1 : 0);
  const progressPct = Math.round((solvedSoFar / totalSteps) * 100);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* 2-Stage Stepper + Progress */}
      <div className="space-y-2.5 rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-sky-50 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1 && !completedAll
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {(stage === 2 || completedAll) && <Check className="h-3.5 w-3.5" />}
              Tahap 1: Rantai Angka
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                completedAll
                  ? "bg-emerald-100 text-emerald-800"
                  : stage === 2
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-500 ring-1 ring-slate-200"
              }`}
            >
              {completedAll && <Check className="h-3.5 w-3.5" />}
              Tahap 2: Aturan DAN, ATAU &amp; Janji
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white px-2.5 py-1 text-slate-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {solvedSoFar} / {totalSteps} Soal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white px-2.5 py-1 text-amber-800 shadow-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestScore > 0 ? bestScore : "Baru"}
            </span>
          </div>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-amber-200 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {stage === 1 && !completedAll && (
          <div className="grid grid-cols-10 gap-1">
            {activeStage1.map((qItem, qIdx) => {
              const done = qIdx < stepIdx || (qIdx === stepIdx && isSolvedStep);
              const current = qIdx === stepIdx;
              return (
                <span
                  key={qItem.id}
                  title={`Soal ${qIdx + 1}`}
                  className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                    done
                      ? "bg-emerald-500 text-white"
                      : current
                        ? "bg-amber-500 text-white ring-2 ring-amber-300"
                        : "bg-white/80 text-slate-400 ring-1 ring-amber-200/70"
                  }`}
                >
                  {qIdx + 1}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-amber-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-100 text-3xl shadow-inner">
            🔗
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Rantai Angka Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu sudah paham cara variabel berubah langkah demi langkah dengan{" "}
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
      ) : stage === 1 && currentQ ? (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Number Chain Diagram */}
          <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                Soal {stepIdx + 1} • {currentQ.title}
              </span>
              {isSolvedStep && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  Tepat!
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 py-2 sm:gap-2">
              {currentQ.values.map((val, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === currentQ.values.length - 1;
                const isRevealed = isFirst || (isSolvedStep && idx <= revealedUpTo);

                return (
                  <React.Fragment key={idx}>
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-full border-[3px] text-lg font-black shadow-sm transition-all sm:h-14 sm:w-14 sm:text-xl ${
                        isSolvedStep && idx <= revealedUpTo && !isFirst
                          ? "animate-pop-in border-emerald-600 bg-emerald-100 text-emerald-900"
                          : isLast
                            ? "animate-pulse border-slate-800 bg-[#fde68a] text-amber-800"
                            : "border-slate-800 bg-[#fde68a] text-slate-900"
                      }`}
                    >
                      {isRevealed ? val : isLast ? "?" : ""}
                    </div>

                    {idx < currentQ.ops.length && (
                      <div className="flex flex-col items-center">
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-black text-indigo-800 ring-1 ring-indigo-300">
                          {currentQ.ops[idx]}
                        </span>
                        <ArrowRight className="mt-0.5 h-4 w-4 text-slate-600" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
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

          {/* 3 Choices */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-amber-300 hover:bg-amber-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses =
                  "border-amber-400 border-b-4 bg-amber-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt.label)}
                  className={`group flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-amber-100 text-amber-800 group-hover:bg-amber-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isCorrectChosen && (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <span className="text-xl font-black text-slate-900 sm:text-2xl">
                    {opt.value}
                  </span>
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
                {stepIdx + 1 < activeStage1.length
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lanjut ke Tahap 2: Aturan DAN, ATAU & Janji ➡️"}
              </button>
            </div>
          )}
        </div>
      ) : currentStage2Q ? (
        <div key={currentStage2Q.id} className="animate-slide-fade-in space-y-4">
          <div className="space-y-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 to-white p-4 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {globalStepIdx + 1} • {currentStage2Q.title}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-black ${
                  KEYWORD_BADGE[currentStage2Q.keywordKind].cls
                }`}
              >
                {KEYWORD_BADGE[currentStage2Q.keywordKind].label}
              </span>
            </div>

            {/* Small Yellow Circle Chain Diagram */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/50 p-2.5 sm:gap-2">
              {currentStage2Q.values.map((val, idx) => {
                const isFinal = idx === currentStage2Q.values.length - 1;
                return (
                  <React.Fragment key={idx}>
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-black shadow-xs transition-all sm:h-11 sm:w-11 sm:text-base ${
                        isFinal && isSolvedStep
                          ? "animate-pop-in scale-110 border-amber-500 bg-amber-200 text-amber-950 ring-2 ring-amber-400 shadow-md"
                          : isFinal
                            ? "border-slate-800 bg-[#fde68a] text-indigo-900 ring-2 ring-amber-300"
                            : "border-slate-800 bg-[#fde68a] text-slate-900"
                      }`}
                    >
                      {val}
                    </div>
                    {idx < currentStage2Q.ops.length && (
                      <div className="flex flex-col items-center">
                        <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-black text-indigo-800 ring-1 ring-indigo-200">
                          {currentStage2Q.ops[idx]}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
              {renderRuleWithBadges(currentStage2Q.ruleBox)}
            </div>

            <p className="text-sm font-extrabold text-slate-900 sm:text-base">
              {currentStage2Q.prompt}
            </p>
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

          {/* Stage 2 Choices */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {currentStage2Q.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentStage2Q.correctLabel;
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
                  className={`group flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 p-3 text-left shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black uppercase ${
                      isCorrectChosen
                        ? "bg-emerald-500 text-white"
                        : isWrongChosen
                          ? "bg-rose-500 text-white"
                          : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="flex-1 text-xs font-extrabold text-slate-800 sm:text-sm">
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
                {stepIdx + 1 < activeStage2.length
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
