import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, RotateCcw, Ruler, Sparkles, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { adaptThreeOptions, type GradeLevel } from "@/lib/gradeLevel";

type ObjectKind = "pensil" | "kuas" | "penghapus" | "spidol" | "pita" | "krayon";

interface MeasureOption {
  label: "a" | "b" | "c";
  cm: number;
}

interface MeasureQuestion {
  id: string;
  title: string;
  itemName: string;
  kind: ObjectKind;
  startCm: number;
  endCm: number;
  answerCm: number;
  options: MeasureOption[];
  correctLabel: "a" | "b" | "c";
}

interface RulerPreviewItem {
  label: string;
  kind: ObjectKind;
  startCm: number;
  endCm: number;
}

interface LogicStage2Option {
  label: "a" | "b" | "c";
  text: string;
}

interface LogicStage2Question {
  id: string;
  title: string;
  keywordKind: "DAN" | "ATAU" | "JIKA";
  rulers: RulerPreviewItem[];
  ruleBox?: string;
  prompt: string;
  options: LogicStage2Option[];
  correctLabel: "a" | "b" | "c";
  pythonToast: string;
  hint: string;
}

const MEASURE_QUESTIONS: MeasureQuestion[] = [
  {
    id: "up-1",
    title: "Pensil Oranye",
    itemName: "Pensil oranye",
    kind: "pensil",
    startCm: 4,
    endCm: 10,
    answerCm: 6,
    options: [
      { label: "a", cm: 10 },
      { label: "b", cm: 4 },
      { label: "c", cm: 6 },
    ],
    correctLabel: "c",
  },
  {
    id: "up-2",
    title: "Kuas Biru",
    itemName: "Kuas biru",
    kind: "kuas",
    startCm: 2,
    endCm: 7,
    answerCm: 5,
    options: [
      { label: "a", cm: 5 },
      { label: "b", cm: 7 },
      { label: "c", cm: 2 },
    ],
    correctLabel: "a",
  },
  {
    id: "up-3",
    title: "Penghapus Pink",
    itemName: "Penghapus pink",
    kind: "penghapus",
    startCm: 3,
    endCm: 6,
    answerCm: 3,
    options: [
      { label: "a", cm: 6 },
      { label: "b", cm: 3 },
      { label: "c", cm: 9 },
    ],
    correctLabel: "b",
  },
  {
    id: "up-4",
    title: "Spidol Hijau",
    itemName: "Spidol hijau",
    kind: "spidol",
    startCm: 1,
    endCm: 9,
    answerCm: 8,
    options: [
      { label: "a", cm: 9 },
      { label: "b", cm: 7 },
      { label: "c", cm: 8 },
    ],
    correctLabel: "c",
  },
  {
    id: "up-5",
    title: "Pita Ungu",
    itemName: "Pita ungu",
    kind: "pita",
    startCm: 5,
    endCm: 10,
    answerCm: 5,
    options: [
      { label: "a", cm: 10 },
      { label: "b", cm: 5 },
      { label: "c", cm: 4 },
    ],
    correctLabel: "b",
  },
];

const STAGE2_QUESTIONS: LogicStage2Question[] = [
  {
    id: "up-6",
    title: "Kotak Syarat Ganda",
    keywordKind: "DAN",
    rulers: [
      { label: "Pensil", kind: "pensil", startCm: 4, endCm: 10 },
      { label: "Krayon", kind: "krayon", startCm: 0, endCm: 2 },
    ],
    ruleBox: "Panjang benda harus >= 5 cm DAN <= 8 cm.",
    prompt: "Benda mana yang boleh masuk kotak?",
    options: [
      { label: "a", text: "Pensil (6 cm)" },
      { label: "b", text: "Krayon (2 cm)" },
      { label: "c", text: "Keduanya lolos" },
    ],
    correctLabel: "a",
    pythonToast: "(6 >= 5) and (6 <= 8)  # True!",
    hint: "Ingat: aturan DAN butuh kedua syarat terpenuhi! Cek apakah 6 cm ada di antara 5 dan 8.",
  },
  {
    id: "up-7",
    title: "Syarat Hadiah",
    keywordKind: "DAN",
    rulers: [
      { label: "Kuas", kind: "kuas", startCm: 2, endCm: 7 },
      { label: "Penghapus", kind: "penghapus", startCm: 3, endCm: 6 },
    ],
    ruleBox: "Syarat hadiah: Kuas = 5 cm DAN Penghapus = 4 cm.",
    prompt: "Apakah syarat hadiah terpenuhi?",
    options: [
      { label: "a", text: "Ya, terpenuhi" },
      { label: "b", text: "Tidak, karena Penghapus hanya 3 cm" },
      { label: "c", text: "Tidak, karena Kuas salah" },
    ],
    correctLabel: "b",
    pythonToast: "(5 == 5) and (3 == 4)  # False!",
    hint: "Ingat: aturan DAN butuh KEDUANYA benar! Cek panjang Penghapus (6 - 3 = 3 cm).",
  },
  {
    id: "up-8",
    title: "Pilih Salah Satu",
    keywordKind: "ATAU",
    rulers: [
      { label: "Spidol", kind: "spidol", startCm: 1, endCm: 9 },
      { label: "Pita", kind: "pita", startCm: 5, endCm: 10 },
    ],
    ruleBox: "Dapat bintang jika Spidol >= 7 cm ATAU Pita >= 7 cm.",
    prompt: "Apakah kamu mendapat bintang?",
    options: [
      { label: "a", text: "Ya, dapat bintang (Spidol 8 cm sudah cukup!)" },
      { label: "b", text: "Tidak, karena Pita hanya 5 cm" },
      { label: "c", text: "Harus keduanya >= 7 cm" },
    ],
    correctLabel: "a",
    pythonToast: "(8 >= 7) or (5 >= 7)  # True!",
    hint: "Ingat: aturan ATAU cukup SALAH SATU benar! Spidol 8 cm sudah >= 7 cm.",
  },
  {
    id: "up-9",
    title: "Janji Stiker Emas",
    keywordKind: "JIKA",
    rulers: [{ label: "Pensil", kind: "pensil", startCm: 4, endCm: 10 }],
    ruleBox: "Janji Robot: JIKA pensil lebih panjang dari 5 cm, MAKA saya memberi 1 Stiker Emas.",
    prompt: "Apa yang harus dilakukan Robot?",
    options: [
      { label: "a", text: "Memberi 1 Stiker Emas (janji ditepati!)" },
      { label: "b", text: "Tidak memberi stiker" },
      { label: "c", text: "Memotong pensil" },
    ],
    correctLabel: "a",
    pythonToast: "if panjang_pensil > 5: beri_stiker()  # True!",
    hint: "Panjang pensil adalah 10 - 4 = 6 cm. Karena 6 > 5, syarat JIKA terpenuhi!",
  },
  {
    id: "up-10",
    title: "Cek Janji Robot",
    keywordKind: "JIKA",
    rulers: [{ label: "Pita", kind: "pita", startCm: 5, endCm: 10 }],
    ruleBox: "Janji Robot: JIKA pita lebih dari 6 cm, MAKA dapat Bonus Bintang. Fakta: tidak dapat bonus.",
    prompt: "Apakah Robot mengingkari janjinya?",
    options: [
      { label: "a", text: "Ya, Robot ingkar janji" },
      { label: "b", text: "Tidak, karena panjang pita hanya 5 cm (belum memenuhi syarat)" },
      { label: "c", text: "Tidak tahu" },
    ],
    correctLabel: "b",
    pythonToast: "5 > 6 == False  # janji tetap aman!",
    hint: "Panjang pita hanya 10 - 5 = 5 cm (tidak lebih dari 6 cm), jadi janji tidak dilanggar.",
  },
];

const RULER_LEFT = 25;
const PX_PER_CM = 39;

function RulerObjectSvg({
  kind,
  x1,
  x2,
}: {
  kind: ObjectKind;
  x1: number;
  x2: number;
}) {
  const w = Math.max(20, x2 - x1);

  if (kind === "krayon") {
    const tipW = Math.min(18, w * 0.22);
    const bodyW = Math.max(12, w - tipW);
    return (
      <g>
        <rect x={x1} y={36} width={bodyW} height={22} rx={3} fill="#ef4444" stroke="#991b1b" strokeWidth="1.8" />
        <rect x={x1 + 6} y={40} width={Math.max(8, bodyW - 12)} height={14} rx={2} fill="#fca5a5" opacity={0.6} />
        <polygon points={`${x1 + bodyW},36 ${x2},47 ${x1 + bodyW},58`} fill="#dc2626" stroke="#991b1b" strokeWidth="1.6" />
      </g>
    );
  }

  if (kind === "pensil") {
    const tipW = Math.min(22, w * 0.16);
    const eraserW = Math.min(16, w * 0.12);
    const bodyW = Math.max(10, w - tipW - eraserW);
    return (
      <g>
        <rect x={x1} y={36} width={eraserW} height={22} rx={4} fill="#fda4af" stroke="#be123c" strokeWidth="1.8" />
        <rect x={x1 + eraserW - 3} y={36} width={7} height={22} fill="#cbd5e1" stroke="#475569" strokeWidth="1.4" />
        <rect x={x1 + eraserW + 4} y={36} width={bodyW - 4} height={22} fill="#fb923c" stroke="#c2410c" strokeWidth="1.8" />
        <line x1={x1 + eraserW + 4} y1={43} x2={x1 + eraserW + bodyW} y2={43} stroke="#fed7aa" strokeWidth="2" />
        <polygon points={`${x1 + eraserW + bodyW},36 ${x2},47 ${x1 + eraserW + bodyW},58`} fill="#fde68a" stroke="#92400e" strokeWidth="1.6" />
        <polygon points={`${x2 - 6},44 ${x2},47 ${x2 - 6},50`} fill="#1e293b" />
      </g>
    );
  }

  if (kind === "kuas") {
    const bristleW = Math.min(34, w * 0.25);
    const ferruleW = 14;
    const handleW = Math.max(16, w - bristleW - ferruleW);
    return (
      <g>
        <rect x={x1} y={40} width={handleW} height={14} rx={7} fill="#3b82f6" stroke="#1d4ed8" strokeWidth="1.8" />
        <rect x={x1 + handleW} y={38} width={ferruleW} height={18} rx={2} fill="#e2e8f0" stroke="#475569" strokeWidth="1.6" />
        <path
          d={`M ${x1 + handleW + ferruleW} 36 Q ${x2 - 4} 34 ${x2} 47 Q ${x2 - 4} 60 ${x1 + handleW + ferruleW} 58 Z`}
          fill="#1d4ed8"
          stroke="#1e3a8a"
          strokeWidth="1.8"
        />
      </g>
    );
  }

  if (kind === "penghapus") {
    const sleeveW = w * 0.55;
    return (
      <g>
        <rect x={x1} y={34} width={w} height={26} rx={5} fill="#f9a8d4" stroke="#db2777" strokeWidth="1.8" />
        <rect x={x1 + w - sleeveW} y={34} width={sleeveW} height={26} rx={4} fill="#fdf2f8" stroke="#be185d" strokeWidth="1.8" />
        <line x1={x1 + w - sleeveW + 8} y1={47} x2={x2 - 8} y2={47} stroke="#f472b6" strokeWidth="3" strokeLinecap="round" />
      </g>
    );
  }

  if (kind === "spidol") {
    const capW = Math.min(36, w * 0.24);
    const bodyW = Math.max(20, w - capW);
    return (
      <g>
        <rect x={x1} y={36} width={bodyW} height={22} rx={5} fill="#f8fafc" stroke="#15803d" strokeWidth="1.8" />
        <rect x={x1 + 10} y={41} width={Math.max(12, bodyW - 22)} height={12} rx={3} fill="#22c55e" />
        <rect x={x1 + bodyW} y={34} width={capW} height={26} rx={5} fill="#16a34a" stroke="#14532d" strokeWidth="1.8" />
      </g>
    );
  }

  // pita ungu
  return (
    <g>
      <rect x={x1} y={37} width={w} height={20} rx={4} fill="#a855f7" stroke="#6b21a8" strokeWidth="1.8" />
      <line x1={x1 + 6} y1={47} x2={x2 - 6} y2={47} stroke="#e9d5ff" strokeWidth="2.5" strokeDasharray="8 6" />
    </g>
  );
}

function MiniRulerCard({ item }: { item: RulerPreviewItem }) {
  const x1 = RULER_LEFT + item.startCm * PX_PER_CM;
  const x2 = RULER_LEFT + item.endCm * PX_PER_CM;
  const len = item.endCm - item.startCm;

  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-2.5 shadow-xs">
      <div className="mb-1 flex items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
        <span>{item.label}</span>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-900">
          {item.startCm} → {item.endCm} ({len} cm)
        </span>
      </div>
      <svg viewBox="0 0 440 120" className="h-auto w-full select-none">
        <line x1={x1} y1={60} x2={x1} y2={76} stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 3" />
        <line x1={x2} y1={60} x2={x2} y2={76} stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 3" />
        <RulerObjectSvg kind={item.kind} x1={x1} x2={x2} />
        <rect x={10} y={76} width={420} height={38} rx={6} fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
        {Array.from({ length: 11 }, (_, cmVal) => {
          const x = RULER_LEFT + cmVal * PX_PER_CM;
          return (
            <g key={cmVal}>
              <line x1={x} y1={76} x2={x} y2={92} stroke="#713f12" strokeWidth="2" />
              <text x={x} y={107} textAnchor="middle" fill="#713f12" fontSize="12" fontWeight="800">
                {cmVal}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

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

interface UkurPanjangMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

const STAGE1_K12_QUESTIONS: MeasureQuestion[] = [
  {
    id: "up-12-1",
    title: "Pensil Oranye",
    itemName: "Pensil oranye",
    kind: "pensil",
    startCm: 0,
    endCm: 6,
    answerCm: 6,
    options: [
      { label: "a", cm: 4 },
      { label: "b", cm: 6 },
      { label: "c", cm: 8 },
    ],
    correctLabel: "b",
  },
  {
    id: "up-12-2",
    title: "Kuas Biru",
    itemName: "Kuas biru",
    kind: "kuas",
    startCm: 0,
    endCm: 5,
    answerCm: 5,
    options: [
      { label: "a", cm: 5 },
      { label: "b", cm: 3 },
      { label: "c", cm: 7 },
    ],
    correctLabel: "a",
  },
  {
    id: "up-12-3",
    title: "Penghapus Pink",
    itemName: "Penghapus pink",
    kind: "penghapus",
    startCm: 0,
    endCm: 3,
    answerCm: 3,
    options: [
      { label: "a", cm: 5 },
      { label: "b", cm: 6 },
      { label: "c", cm: 3 },
    ],
    correctLabel: "c",
  },
  {
    id: "up-12-4",
    title: "Spidol Hijau",
    itemName: "Spidol hijau",
    kind: "spidol",
    startCm: 0,
    endCm: 8,
    answerCm: 8,
    options: [
      { label: "a", cm: 8 },
      { label: "b", cm: 6 },
      { label: "c", cm: 10 },
    ],
    correctLabel: "a",
  },
];

export const UkurPanjangMission: React.FC<UkurPanjangMissionProps> = ({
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
  const [hintText, setHintText] = useState<string | null>(null);
  const [showChallengeHintBtn, setShowChallengeHintBtn] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["ukur-panjang"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const activeStage1Questions = (
    gradeLevel === "1-2" ? STAGE1_K12_QUESTIONS : MEASURE_QUESTIONS
  ).map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 109);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const activeStage2Questions = (
    gradeLevel === "1-2" ? STAGE2_QUESTIONS.slice(0, 3) : STAGE2_QUESTIONS
  ).map((item, qIdx) => {
    const adapted = adaptThreeOptions(item.options, item.correctLabel, gradeLevel, qIdx + 131);
    return {
      ...item,
      options: adapted.options,
      correctLabel: adapted.correctLabel,
    };
  });

  const totalQuestions = activeStage1Questions.length + activeStage2Questions.length;
  const globalStepIdx = (stage === 1 ? 0 : activeStage1Questions.length) + stepIdx;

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

  const currentStage1Q = stage === 1 ? activeStage1Questions[stepIdx] : null;
  const currentStage2Q = stage === 2 ? activeStage2Questions[stepIdx] : null;

  const handleSelectOption = (label: "a" | "b" | "c") => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(label);

    if (stage === 1 && currentStage1Q) {
      if (label === currentStage1Q.correctLabel) {
        setWrongLabel(null);
        setHintText(null);
        setShowChallengeHintBtn(false);
        setIsSolvedStep(true);
        setToastMsg(
          `panjang = akhir - awal  # ${currentStage1Q.endCm} - ${currentStage1Q.startCm} = ${currentStage1Q.answerCm}`,
        );
        setBurstTrigger((c) => c + 1);
        playTone("good");
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        const msg =
          gradeLevel === "1-2"
            ? "Lihat ujung kanan benda di atas penggaris!"
            : "Perhatikan: benda tidak dimulai dari 0! Hitung selisih angka akhir dikurangi angka awal.";
        if (gradeLevel === "5-6") {
          setShowChallengeHintBtn(true);
          setHintText(null);
        } else {
          setHintText(msg);
        }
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
        setShowChallengeHintBtn(false);
        setIsSolvedStep(true);
        setToastMsg(currentStage2Q.pythonToast);
        setBurstTrigger((c) => c + 1);
        playTone("good");
      } else {
        setWrongLabel(label);
        setMistakes((m) => m + 1);
        if (gradeLevel === "5-6") {
          setShowChallengeHintBtn(true);
          setHintText(null);
        } else {
          setHintText(currentStage2Q.hint);
        }
        playTone("bad");
        onWrongAttempt?.();
        window.setTimeout(() => {
          setWrongLabel((prev) => (prev === label ? null : prev));
        }, 650);
      }
    }
  };

  const handleNextStep = () => {
    setShowChallengeHintBtn(false);
    if (stage === 1) {
      if (stepIdx + 1 < activeStage1Questions.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      } else {
        setStage(2);
        setStepIdx(0);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      }
    } else {
      if (stepIdx + 1 < activeStage2Questions.length) {
        setStepIdx((i) => i + 1);
        setSelectedLabel(null);
        setWrongLabel(null);
        setIsSolvedStep(false);
        setHintText(null);
        setToastMsg(null);
      } else {
        const score = Math.max(400, 1200 - mistakes * 80);
        saveGameBestScore("ukur-panjang", score);
        setBestScore((prev) => Math.max(prev, score));
        setCompletedAll(true);
        setCelebrateTrigger((c) => c + 1);
        playTone("win");
      }
    }
  };

  const handleReplay = () => {
    setStage(1);
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setHintText(null);
    setToastMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const solvedSoFar = completedAll
    ? totalQuestions
    : globalStepIdx + (isSolvedStep ? 1 : 0);
  const progressPct = Math.round((solvedSoFar / totalQuestions) * 100);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* 2-Stage Stepper + Progress */}
      <div className="space-y-2.5 rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-amber-50/70 to-emerald-50 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1 && !completedAll
                  ? "bg-sky-600 text-white shadow-xs"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {(stage === 2 || completedAll) && <Check className="h-3.5 w-3.5" />}
              Tahap 1: Ukur Penggaris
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
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-100 bg-white px-2.5 py-1 text-slate-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {solvedSoFar} / {totalQuestions} Soal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-100 bg-white px-2.5 py-1 text-sky-700 shadow-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestScore > 0 ? bestScore : "Baru"}
            </span>
          </div>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full border border-sky-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 via-white to-sky-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-100 text-3xl shadow-inner">
            📏
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Tahap 1 &amp; Tahap 2 Tuntas!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu sudah menguasai pengukuran <code className="font-mono font-bold text-indigo-700">akhir - awal</code> serta aturan{" "}
            <strong>DAN</strong>, <strong>ATAU</strong>, dan <strong>Janji</strong> dengan{" "}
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
      ) : stage === 1 && currentStage1Q ? (
        <div key={currentStage1Q.id} className="animate-slide-fade-in space-y-4">
          {stepIdx === 0 && gradeLevel === "1-2" && (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-xs font-bold text-emerald-900">
              <Ruler className="h-4 w-4 text-emerald-600" />
              <span>💡 Mode Dasar: Semua benda dimulai dari angka 0!</span>
            </div>
          )}
          {stepIdx === 0 && gradeLevel !== "1-2" && (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs font-bold text-amber-900">
              <Ruler className="h-4 w-4 text-amber-600" />
              <span>
                Contoh: 🖍️ Krayon merah dari <strong>0</strong> → <strong>2</strong> ={" "}
                <strong>2 cm</strong>
              </span>
            </div>
          )}

          {/* Ruler Arena */}
          {(() => {
            const x1 = RULER_LEFT + currentStage1Q.startCm * PX_PER_CM;
            const x2 = RULER_LEFT + currentStage1Q.endCm * PX_PER_CM;
            const midX = (x1 + x2) / 2;

            return (
              <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/60 to-white p-3.5 shadow-md sm:p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    Soal {globalStepIdx + 1} • {currentStage1Q.title}
                  </span>
                  {isSolvedStep && (
                    <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                      <Check className="h-3.5 w-3.5" />
                      {currentStage1Q.endCm} - {currentStage1Q.startCm} = {currentStage1Q.answerCm} cm
                    </span>
                  )}
                </div>

                <div className="w-full overflow-hidden">
                  <svg
                    viewBox="0 0 440 155"
                    className="mx-auto h-auto w-full max-w-[520px] select-none"
                    aria-label={`Penggaris mengukur ${currentStage1Q.itemName} dari ${currentStage1Q.startCm} cm sampai ${currentStage1Q.endCm} cm`}
                  >
                    <line
                      x1={x1}
                      y1={60}
                      x2={x1}
                      y2={84}
                      stroke={isSolvedStep ? "#10b981" : "#94a3b8"}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <line
                      x1={x2}
                      y1={60}
                      x2={x2}
                      y2={84}
                      stroke={isSolvedStep ? "#10b981" : "#94a3b8"}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />

                    {isSolvedStep && (
                      <g className="animate-pop-in">
                        <line
                          x1={x1}
                          y1={20}
                          x2={x2}
                          y2={20}
                          stroke="#10b981"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                        <line x1={x1} y1={14} x2={x1} y2={26} stroke="#10b981" strokeWidth="3" />
                        <line x1={x2} y1={14} x2={x2} y2={26} stroke="#10b981" strokeWidth="3" />
                        <rect x={midX - 42} y={3} width={84} height={18} rx={9} fill="#10b981" />
                        <text x={midX} y={15} textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">
                          {currentStage1Q.endCm} - {currentStage1Q.startCm} = {currentStage1Q.answerCm} cm
                        </text>
                      </g>
                    )}

                    <RulerObjectSvg kind={currentStage1Q.kind} x1={x1} x2={x2} />

                    <rect
                      x={10}
                      y={84}
                      width={420}
                      height={58}
                      rx={8}
                      fill="#fde047"
                      stroke="#ca8a04"
                      strokeWidth="2.5"
                    />
                    <rect x={12} y={86} width={416} height={8} rx={4} fill="#fef08a" opacity={0.7} />

                    {Array.from({ length: 21 }, (_, idx) => {
                      const cmVal = idx * 0.5;
                      const x = RULER_LEFT + cmVal * PX_PER_CM;
                      const isMajor = idx % 2 === 0;
                      return (
                        <g key={idx}>
                          <line
                            x1={x}
                            y1={84}
                            x2={x}
                            y2={isMajor ? 108 : 98}
                            stroke="#713f12"
                            strokeWidth={isMajor ? 2.2 : 1.4}
                            strokeLinecap="round"
                          />
                          {isMajor && (
                            <text x={x} y={128} textAnchor="middle" fill="#713f12" fontSize="14" fontWeight="800">
                              {cmVal}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            );
          })()}

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono">{toastMsg}</code>
            </div>
          )}

          {showChallengeHintBtn && !hintText && !isSolvedStep && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setHintText(
                    "Perhatikan: benda tidak dimulai dari 0! Hitung selisih angka akhir dikurangi angka awal.",
                  )
                }
                className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 shadow-xs hover:bg-amber-100"
              >
                💡 Lihat Petunjuk
              </button>
            </div>
          )}

          {hintText && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {hintText}
            </div>
          )}

          {/* Stage 1 Choices */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {currentStage1Q.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentStage1Q.correctLabel;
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
                cardClasses =
                  "border-sky-400 border-b-4 bg-sky-50";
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
                            : "bg-sky-100 text-sky-800 group-hover:bg-sky-200"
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
                    {opt.cm} <span className="text-sm font-bold text-slate-500">cm</span>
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
                {stepIdx + 1 < activeStage1Questions.length
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lanjut ke Tahap 2: Aturan DAN, ATAU & Janji ➡️"}
              </button>
            </div>
          )}
        </div>
      ) : currentStage2Q ? (
        <div key={currentStage2Q.id} className="animate-slide-fade-in space-y-4">
          {/* Mini Rulers + Rule Card */}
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

            <div
              className={`grid gap-2.5 ${
                currentStage2Q.rulers.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {currentStage2Q.rulers.map((r, i) => (
                <MiniRulerCard key={i} item={r} />
              ))}
            </div>

            {currentStage2Q.ruleBox && (
              <div className="rounded-2xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
                {renderRuleWithBadges(currentStage2Q.ruleBox)}
              </div>
            )}

            <p className="text-sm font-extrabold text-slate-900 sm:text-base">
              {currentStage2Q.prompt}
            </p>
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <code className="font-mono">{toastMsg}</code>
            </div>
          )}

          {showChallengeHintBtn && !hintText && !isSolvedStep && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setHintText(currentStage2Q.hint)}
                className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 shadow-xs hover:bg-amber-100"
              >
                💡 Lihat Petunjuk
              </button>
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
                {stepIdx + 1 < activeStage2Questions.length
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
