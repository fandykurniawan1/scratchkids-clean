import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Play, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type AsymShapeId =
  | "slide"
  | "house"
  | "mug"
  | "truck"
  | "teapot"
  | "tree"
  | "flag"
  | "block-f"
  | "block-l"
  | "block-7";

const ALL_SHAPES: AsymShapeId[] = [
  "slide",
  "house",
  "mug",
  "truck",
  "teapot",
  "tree",
  "flag",
  "block-f",
  "block-l",
  "block-7",
];

const ABSTRACT_SHAPES: AsymShapeId[] = ["block-f", "block-l", "block-7", "flag"];

const SHAPE_NAMES: Record<AsymShapeId, string> = {
  slide: "Perosotan",
  house: "Rumah",
  mug: "Cangkir",
  truck: "Truk",
  teapot: "Teko",
  tree: "Pohon",
  flag: "Bendera",
  "block-f": "Huruf F",
  "block-l": "Huruf L",
  "block-7": "Angka 7",
};

interface TransformState {
  deg: number; // normalized 0..359
  flipped: boolean;
}

interface StepOp {
  type: "cw" | "ccw" | "flip";
  deg?: number; // 45, 90, 135, 180
  label: string;
}

interface RotateOption {
  label: "a" | "b" | "c";
  state: TransformState;
}

interface RotateQuestion {
  id: string;
  tier: "Mudah" | "Sedang" | "Susah";
  shape: AsymShapeId;
  states: TransformState[]; // length 3 or 4
  ops: StepOp[]; // length states.length - 1
  missingIdx: number;
  answer: TransformState;
  options: RotateOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  pythonToast: string;
}

type LogicKeyword = "DAN" | "ATAU" | "JANJI";

interface RotateLogicCheck {
  label: string;
  passed: boolean;
}

interface RotateLogicOption {
  label: "a" | "b" | "c";
  state: TransformState;
  checks: RotateLogicCheck[];
}

interface RotateLogicQuestion {
  id: string;
  keyword: LogicKeyword;
  extraKeyword?: LogicKeyword;
  shape: AsymShapeId;
  caseStart?: TransformState;
  arrowColor?: "red" | "blue";
  arrowLabel?: string;
  ruleText?: string;
  questionParts: Array<{ text: string; badge?: LogicKeyword }>;
  options: RotateLogicOption[];
  correctLabel: "a" | "b" | "c";
  wrongHint: string;
  pythonToast: string;
}

function normDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

function applyOp(st: TransformState, op: StepOp): TransformState {
  if (op.type === "flip") {
    return { deg: st.deg, flipped: !st.flipped };
  }
  const delta = op.type === "cw" ? (op.deg ?? 90) : -(op.deg ?? 90);
  return { deg: normDeg(st.deg + delta), flipped: st.flipped };
}

function stateSig(st: TransformState): string {
  return `${normDeg(st.deg)}|${st.flipped ? "F" : "N"}`;
}

function statesEqual(a: TransformState, b: TransformState): boolean {
  return stateSig(a) === stateSig(b);
}

const AsymmetricShapeSvg: React.FC<{
  shape: AsymShapeId;
  deg: number;
  flipped?: boolean;
  sizeClass?: string;
  animated?: boolean;
}> = ({
  shape,
  deg,
  flipped = false,
  sizeClass = "h-14 w-14 sm:h-16 sm:w-16",
  animated = false,
}) => {
  const transformStr = `translate(50 50) rotate(${deg}) scale(${flipped ? -1 : 1} 1) translate(-50 -50)`;

  return (
    <svg
      viewBox="0 0 100 100"
      className={sizeClass}
      aria-label={`${SHAPE_NAMES[shape]} ${deg} derajat`}
    >
      <g
        transform={transformStr}
        style={
          animated
            ? { transition: "transform 650ms cubic-bezier(0.34, 1.56, 0.64, 1)" }
            : undefined
        }
      >
        {shape === "slide" && (
          <>
            {/* Ground */}
            <rect x="14" y="76" width="72" height="6" rx="3" fill="#94A3B8" />
            {/* Blue ladder on left */}
            <line x1="24" y1="24" x2="24" y2="76" stroke="#2563EB" strokeWidth="5" strokeLinecap="round" />
            <line x1="36" y1="24" x2="36" y2="76" stroke="#2563EB" strokeWidth="5" strokeLinecap="round" />
            <line x1="24" y1="36" x2="36" y2="36" stroke="#3B82F6" strokeWidth="3.5" />
            <line x1="24" y1="50" x2="36" y2="50" stroke="#3B82F6" strokeWidth="3.5" />
            <line x1="24" y1="64" x2="36" y2="64" stroke="#3B82F6" strokeWidth="3.5" />
            {/* Green slide sloping right */}
            <path
              d="M34 25 C50 28, 56 68, 82 72 L82 78 C52 76, 44 36, 34 32 Z"
              fill="#22C55E"
              stroke="#15803D"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </>
        )}

        {shape === "house" && (
          <>
            {/* Chimney on right */}
            <rect x="64" y="18" width="12" height="22" rx="2" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.2" />
            {/* Asymmetric roof */}
            <polygon points="16,48 48,20 84,48" fill="#F97316" stroke="#7C2D12" strokeWidth="2.5" strokeLinejoin="round" />
            {/* Body */}
            <rect x="24" y="48" width="52" height="34" rx="3" fill="#FEF08A" stroke="#854D0E" strokeWidth="2.5" />
            {/* Door on left, window on right */}
            <rect x="31" y="59" width="14" height="23" rx="2" fill="#B45309" />
            <rect x="54" y="56" width="14" height="12" rx="2" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" />
          </>
        )}

        {shape === "mug" && (
          <>
            {/* Handle on right */}
            <path d="M64 38 C82 38, 82 66, 64 66" fill="none" stroke="#EC4899" strokeWidth="7" strokeLinecap="round" />
            {/* Cup body */}
            <rect x="24" y="30" width="42" height="48" rx="8" fill="#F472B6" stroke="#9D174D" strokeWidth="2.5" />
            {/* Small star on left */}
            <circle cx="38" cy="52" r="7" fill="#FDE047" />
            {/* Steam */}
            <path d="M36 22 Q40 14 36 10" fill="none" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
          </>
        )}

        {shape === "truck" && (
          <>
            {/* Cargo box on left */}
            <rect x="14" y="34" width="42" height="32" rx="4" fill="#38BDF8" stroke="#0369A1" strokeWidth="2.5" />
            {/* Cab on right */}
            <path d="M56 42 L74 42 L84 54 L84 66 L56 66 Z" fill="#F59E0B" stroke="#92400E" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="60,46 72,46 78,54 60,54" fill="#E0F2FE" />
            {/* Wheels */}
            <circle cx="30" cy="70" r="9" fill="#1E293B" />
            <circle cx="30" cy="70" r="3.5" fill="#CBD5E1" />
            <circle cx="70" cy="70" r="9" fill="#1E293B" />
            <circle cx="70" cy="70" r="3.5" fill="#CBD5E1" />
          </>
        )}

        {shape === "teapot" && (
          <>
            {/* Handle on left */}
            <path d="M32 42 C14 42, 14 66, 32 66" fill="none" stroke="#7C3AED" strokeWidth="6" strokeLinecap="round" />
            {/* Spout on right */}
            <path d="M68 58 L86 38 L80 34 L64 48 Z" fill="#A78BFA" stroke="#5B21B6" strokeWidth="2.2" strokeLinejoin="round" />
            {/* Body */}
            <ellipse cx="50" cy="56" rx="22" ry="20" fill="#8B5CF6" stroke="#4C1D95" strokeWidth="2.5" />
            <circle cx="50" cy="32" r="5" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
          </>
        )}

        {shape === "tree" && (
          <>
            {/* Trunk */}
            <rect x="40" y="50" width="12" height="32" rx="3" fill="#92400E" />
            {/* Branch to right */}
            <line x1="50" y1="62" x2="72" y2="52" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
            {/* Canopy */}
            <circle cx="46" cy="36" r="20" fill="#22C55E" stroke="#15803D" strokeWidth="2.5" />
            {/* Red apple on right branch */}
            <circle cx="74" cy="48" r="7" fill="#EF4444" stroke="#991B1B" strokeWidth="2" />
          </>
        )}

        {shape === "flag" && (
          <>
            {/* Pole on left */}
            <rect x="24" y="16" width="6" height="68" rx="3" fill="#475569" />
            <circle cx="27" cy="14" r="5" fill="#FACC15" stroke="#854D0E" strokeWidth="2" />
            {/* Pennant pointing right */}
            <polygon points="30,20 82,34 30,48" fill="#EF4444" stroke="#991B1B" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="44" cy="34" r="5" fill="#FEF08A" />
          </>
        )}

        {shape === "block-f" && (
          <path
            d="M28 16 H74 V30 H44 V44 H66 V58 H44 V84 H28 Z"
            fill="#6366F1"
            stroke="#312E81"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        )}

        {shape === "block-l" && (
          <path
            d="M28 16 H46 V68 H76 V84 H28 Z"
            fill="#10B981"
            stroke="#065F46"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        )}

        {shape === "block-7" && (
          <path
            d="M24 18 H76 V32 L48 84 H31 L56 32 H24 Z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        )}
      </g>
    </svg>
  );
};

const CurvedRotateArrow: React.FC<{ op: StepOp }> = ({ op }) => {
  const isCcw = op.type === "ccw";
  const isFlip = op.type === "flip";
  return (
    <div className="flex flex-col items-center gap-0.5">
      {isFlip ? (
        <svg viewBox="0 0 44 28" className="h-6 w-9" aria-hidden="true">
          <path
            d="M8 14 H36 M14 8 L8 14 L14 20 M30 8 L36 14 L30 20"
            fill="none"
            stroke="#EF4444"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 44 28" className="h-6 w-9" aria-hidden="true">
          {isCcw ? (
            <path
              d="M34 20 C30 6, 14 6, 10 18 M8 11 L10 19 L18 17"
              fill="none"
              stroke="#EF4444"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M10 20 C14 6, 30 6, 34 18 M36 11 L34 19 L26 17"
              fill="none"
              stroke="#EF4444"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      )}
      <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-700">
        {op.label}
      </span>
    </div>
  );
};

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildWorksheetQ1(): RotateQuestion {
  const states: TransformState[] = [
    { deg: 0, flipped: false },
    { deg: 90, flipped: false },
    { deg: 180, flipped: false },
  ];
  const ops: StepOp[] = [
    { type: "cw", deg: 90, label: "↻ 90°" },
    { type: "cw", deg: 90, label: "↻ 90°" },
  ];
  const answer: TransformState = { deg: 180, flipped: false };
  return {
    id: "pb-12-1",
    tier: "Mudah",
    shape: "slide",
    states,
    ops,
    missingIdx: 2,
    answer,
    options: [
      { label: "a", state: { deg: 270, flipped: false } },
      { label: "b", state: { deg: 180, flipped: true } },
      { label: "c", state: answer },
    ],
    correctLabel: "c",
    explanationText:
      "Perosotan diputar ke kanan 90° dua kali: 0° → 90° → 180° (tanpa dicerminkan!).",
    pythonToast: "sudut = (0 + 90 + 90) % 360  # 180°, flip=False",
  };
}

function generateRotateQuestions(grade: GradeLevel): RotateQuestion[] {
  const list: RotateQuestion[] = [];
  const seen = new Set<string>();

  if (grade === "1-2") {
    const q1 = buildWorksheetQ1();
    list.push(q1);
    seen.add("slide|0|90|180|2");
  }

  const seed = grade === "1-2" ? 53011 : grade === "3-4" ? 73011 : 93011;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  let guard = 0;
  while (list.length < 20 && guard < 8000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";

    const shapePool =
      grade === "5-6" && tier === "Mudah" ? ABSTRACT_SHAPES : ALL_SHAPES;
    const shape = shapePool[randInt(0, shapePool.length - 1)];

    let startDeg = 0;
    let ops: StepOp[] = [];
    let missingIdx = 2;

    if (grade === "1-2") {
      if (tier === "Mudah") {
        startDeg = 0;
        const steps = rng() < 0.5 ? 1 : 2;
        ops = Array.from({ length: steps }, () => ({
          type: "cw" as const,
          deg: 90,
          label: "↻ 90°",
        }));
        missingIdx = ops.length;
      } else if (tier === "Sedang") {
        startDeg = 0;
        ops = [
          { type: "cw", deg: 90, label: "↻ 90°" },
          { type: "cw", deg: 90, label: "↻ 90°" },
          { type: "cw", deg: 90, label: "↻ 90°" },
        ];
        missingIdx = 3;
      } else {
        startDeg = [90, 180, 270][randInt(0, 2)];
        ops = [
          { type: "cw", deg: 90, label: "↻ 90°" },
          { type: "cw", deg: 90, label: "↻ 90°" },
        ];
        missingIdx = 2;
      }
    } else if (grade === "3-4") {
      if (tier === "Mudah") {
        startDeg = [0, 90, 180, 270][randInt(0, 3)];
        const dir = rng() < 0.5 ? "cw" : "ccw";
        ops = [
          {
            type: dir,
            deg: 90,
            label: dir === "cw" ? "↻ 90°" : "↺ 90°",
          },
          {
            type: dir,
            deg: 90,
            label: dir === "cw" ? "↻ 90°" : "↺ 90°",
          },
        ];
        missingIdx = 2;
      } else if (tier === "Sedang") {
        startDeg = [0, 90, 180, 270][randInt(0, 3)];
        const opPool: StepOp[] = [
          { type: "cw", deg: 90, label: "↻ 90°" },
          { type: "ccw", deg: 90, label: "↺ 90°" },
          { type: "cw", deg: 180, label: "↻ 180°" },
        ];
        const count = rng() < 0.5 ? 2 : 3;
        ops = Array.from({ length: count }, () => opPool[randInt(0, opPool.length - 1)]);
        missingIdx = ops.length;
      } else {
        startDeg = [0, 90, 180, 270][randInt(0, 3)];
        const d1 = rng() < 0.5 ? "cw" : "ccw";
        const d2 = rng() < 0.5 ? "cw" : "ccw";
        ops = [
          { type: d1, deg: 90, label: d1 === "cw" ? "↻ 90°" : "↺ 90°" },
          { type: d2, deg: 90, label: d2 === "cw" ? "↻ 90°" : "↺ 90°" },
        ];
        missingIdx = rng() < 0.5 ? 0 : 1;
      }
    } else {
      // Kelas 5-6
      if (tier === "Mudah") {
        startDeg = [0, 90, 180, 270][randInt(0, 3)];
        const d = [90, 180, 270][randInt(0, 2)];
        const dir = rng() < 0.5 ? "cw" : "ccw";
        ops = [
          { type: dir, deg: d, label: `${dir === "cw" ? "↻" : "↺"} ${d}°` },
          { type: "cw", deg: 90, label: "↻ 90°" },
        ];
        missingIdx = 2;
      } else if (tier === "Sedang") {
        startDeg = [0, 45, 90, 135][randInt(0, 3)];
        const stepD = rng() < 0.5 ? 45 : 135;
        const dir = rng() < 0.5 ? "cw" : "ccw";
        ops = [
          { type: dir, deg: stepD, label: `${dir === "cw" ? "↻" : "↺"} ${stepD}°` },
          { type: dir, deg: stepD, label: `${dir === "cw" ? "↻" : "↺"} ${stepD}°` },
        ];
        missingIdx = 2;
      } else {
        // Susah: combination cw + ccw + flip across 3 ops (4 boxes)
        startDeg = [0, 90, 180, 270][randInt(0, 3)];
        const seqOps: StepOp[] = shuffleDeterministic(
          [
            { type: "cw" as const, deg: 90, label: "↻ 90°" },
            { type: "ccw" as const, deg: 90, label: "↺ 90°" },
            { type: "flip" as const, label: "⇆ Flip" },
          ],
          guard + idx,
        );
        ops = seqOps;
        missingIdx = 3;
      }
    }

    const states: TransformState[] = [{ deg: startDeg, flipped: false }];
    for (const op of ops) {
      states.push(applyOp(states[states.length - 1], op));
    }

    const answer = states[missingIdx];
    const sig = `${shape}|${states.map(stateSig).join(">")}|${missingIdx}`;
    if (seen.has(sig)) continue;

    // Distractor 1 MUST be mirror/flip of answer!
    const dFlip: TransformState = { deg: answer.deg, flipped: !answer.flipped };
    // Distractor 2: wrong rotation angle
    const angleShift = grade === "5-6" && tier === "Sedang" ? 45 : 90;
    const dRot: TransformState = {
      deg: normDeg(answer.deg + (rng() < 0.5 ? angleShift : -angleShift)),
      flipped: answer.flipped,
    };

    if (statesEqual(dFlip, answer) || statesEqual(dRot, answer) || statesEqual(dFlip, dRot)) {
      continue;
    }

    const rawChoices = shuffleDeterministic(
      [
        { state: answer, isCorrect: true },
        { state: dFlip, isCorrect: false },
        { state: dRot, isCorrect: false },
      ],
      guard * 11 + idx,
    );
    const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
    let correctLabel: "a" | "b" | "c" = "a";
    const options: RotateOption[] = rawChoices.map((ch, cIdx) => {
      if (ch.isCorrect) correctLabel = labels[cIdx];
      return { label: labels[cIdx], state: ch.state };
    });

    const explanationText = `${SHAPE_NAMES[shape]} pada posisi ? menghadap ${answer.deg}° (${
      answer.flipped ? "tercermin/flip" : "rotasi murni tanpa cermin"
    }).`;

    seen.add(sig);
    list.push({
      id: `pb-${grade}-${list.length + 1}`,
      tier,
      shape,
      states,
      ops,
      missingIdx,
      answer,
      options,
      correctLabel,
      explanationText,
      pythonToast: `posisi = (${answer.deg}°, flip=${answer.flipped ? "True" : "False"})`,
    });
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, RotateQuestion[]> = {
  "1-2": generateRotateQuestions("1-2"),
  "3-4": generateRotateQuestions("3-4"),
  "5-6": generateRotateQuestions("5-6"),
};

function buildStage2RotateQuestions(grade: GradeLevel): RotateLogicQuestion[] {
  if (grade === "1-2") {
    return [
      {
        id: "pb-12-logic-1",
        keyword: "DAN",
        shape: "slide",
        questionParts: [
          { text: "Pilih gambar perosotan yang diputar 180° (terbalik) " },
          { text: "DAN", badge: "DAN" },
          { text: " BUKAN hasil cermin/flip." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 180, flipped: true },
            checks: [
              { label: "Diputar 180° (terbalik)", passed: true },
              { label: "Bukan hasil cermin/flip", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 90, flipped: false },
            checks: [
              { label: "Diputar 180° (ini 90°)", passed: false },
              { label: "Bukan hasil cermin/flip", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 180, flipped: false },
            checks: [
              { label: "Diputar 180° (terbalik)", passed: true },
              { label: "Bukan hasil cermin/flip", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: terbalik 180° DAN bukan hasil cermin!",
        pythonToast: "(sudut == 180) and (flip == False)  # True!",
      },
      {
        id: "pb-12-logic-2",
        keyword: "DAN",
        shape: "flag",
        questionParts: [
          { text: "Pilih gambar bendera yang mengarah ke kiri " },
          { text: "DAN", badge: "DAN" },
          { text: " posisinya tegak (tidak terbalik)." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 0, flipped: false },
            checks: [
              { label: "Mengarah ke kiri (ini ke kanan)", passed: false },
              { label: "Posisi tegak (0°)", passed: true },
            ],
          },
          {
            label: "b",
            state: { deg: 0, flipped: true },
            checks: [
              { label: "Mengarah ke kiri (flip)", passed: true },
              { label: "Posisi tegak (0°)", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 180, flipped: false },
            checks: [
              { label: "Mengarah ke kiri", passed: true },
              { label: "Posisi tegak (ini terbalik 180°)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Bendera harus tegak (tidak terbalik) DAN berkibar ke arah kiri!",
        pythonToast: '(arah == "kiri") and (sudut == 0)  # True!',
      },
      {
        id: "pb-12-logic-3",
        keyword: "ATAU",
        shape: "mug",
        questionParts: [
          { text: "Pilih gambar cangkir yang gagangnya menghadap ke atas " },
          { text: "ATAU", badge: "ATAU" },
          { text: " posisinya terbalik penuh (180°)." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 0, flipped: false },
            checks: [
              { label: "Gagang ke atas (masih di samping)", passed: false },
              { label: "Terbalik penuh (180°)", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 270, flipped: false },
            checks: [
              { label: "Gagang menghadap ke atas (270°)", passed: true },
              { label: "Terbalik penuh (180°)", passed: false },
            ],
          },
          {
            label: "c",
            state: { deg: 0, flipped: true },
            checks: [
              { label: "Gagang ke atas (masih di samping)", passed: false },
              { label: "Terbalik penuh (180°)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Cangkir b gagangnya menghadap ke atas.",
        pythonToast: '(gagang == "atas") or (sudut == 180)  # True!',
      },
      {
        id: "pb-12-logic-4",
        keyword: "JANJI",
        shape: "slide",
        caseStart: { deg: 0, flipped: false },
        arrowColor: "blue",
        arrowLabel: "↺ Kiri 90°",
        ruleText:
          "JIKA panah berwarna merah, MAKA putar benda ke KANAN (+90°). JIKA panah berwarna biru, MAKA putar benda ke KIRI (-90°).",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", gambar manakah hasilnya?" },
        ],
        options: [
          {
            label: "a",
            state: { deg: 90, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-90° = 270°)", passed: true },
              { label: "Hasil pilihan a = 90° (putar kanan)", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 270, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-90° = 270°)", passed: true },
              { label: "Hasil pilihan b = 270°", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 180, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-90° = 270°)", passed: true },
              { label: "Hasil pilihan c = 180°", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Panah berwarna biru berarti putar ke KIRI 90° (0° - 90° = 270°)!",
        pythonToast: 'if panah == "biru": sudut = (0 - 90) % 360  # 270°!',
      },
      {
        id: "pb-12-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        shape: "slide",
        caseStart: { deg: 0, flipped: false },
        arrowColor: "red",
        arrowLabel: "↻↻ Ganda",
        ruleText:
          "JIKA benda awalnya tegak (0°) DAN panahnya ganda (↻↻), MAKA putar 180°. JIKA tidak, putar 90° ke kanan.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", hasil mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            state: { deg: 180, flipped: false },
            checks: [
              { label: "Tegak (0°) & panah ganda (↻↻) → putar 180°", passed: true },
              { label: "Hasil 180° asli (tanpa flip)", passed: true },
            ],
          },
          {
            label: "b",
            state: { deg: 180, flipped: true },
            checks: [
              { label: "Tegak (0°) & panah ganda (↻↻) → putar 180°", passed: true },
              { label: "Tanpa flip (ini hasil cermin!)", passed: false },
            ],
          },
          {
            label: "c",
            state: { deg: 90, flipped: false },
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya 180°", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Benda awalnya 0° DAN panahnya ganda (↻↻), jadi putar 180° tanpa cermin!",
        pythonToast: "if awal == 0 and ganda: sudut = 180  # flip=False!",
      },
    ];
  }

  if (grade === "3-4") {
    return [
      {
        id: "pb-34-logic-1",
        keyword: "DAN",
        shape: "truck",
        questionParts: [
          { text: "Pilih gambar truk yang diputar 135° " },
          { text: "DAN", badge: "DAN" },
          { text: " BUKAN hasil cermin/flip." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 135, flipped: true },
            checks: [
              { label: "Diputar 135°", passed: true },
              { label: "Bukan hasil cermin/flip", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 45, flipped: false },
            checks: [
              { label: "Diputar 135° (ini 45°)", passed: false },
              { label: "Bukan hasil cermin/flip", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 135, flipped: false },
            checks: [
              { label: "Diputar 135°", passed: true },
              { label: "Bukan hasil cermin/flip", passed: true },
            ],
          },
        ],
        correctLabel: "c",
        wrongHint: "DAN butuh KEDUANYA benar: sudut 135° DAN bukan hasil flip!",
        pythonToast: "(sudut == 135) and (flip == False)  # True!",
      },
      {
        id: "pb-34-logic-2",
        keyword: "DAN",
        shape: "block-f",
        questionParts: [
          { text: "Pilih huruf F yang menghadap ke kiri (flip) " },
          { text: "DAN", badge: "DAN" },
          { text: " posisinya tegak (0°)." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 0, flipped: false },
            checks: [
              { label: "Menghadap ke kiri (masih ke kanan)", passed: false },
              { label: "Posisi tegak (0°)", passed: true },
            ],
          },
          {
            label: "b",
            state: { deg: 0, flipped: true },
            checks: [
              { label: "Menghadap ke kiri (flip)", passed: true },
              { label: "Posisi tegak (0°)", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 180, flipped: false },
            checks: [
              { label: "Menghadap ke kiri", passed: true },
              { label: "Posisi tegak (ini terbalik 180°)", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Huruf F harus tegak (0°) DAN menghadap ke kiri (hasil flip)!",
        pythonToast: "(flip == True) and (sudut == 0)  # True!",
      },
      {
        id: "pb-34-logic-3",
        keyword: "ATAU",
        shape: "mug",
        questionParts: [
          { text: "Pilih cangkir yang gagangnya menghadap ke atas " },
          { text: "ATAU", badge: "ATAU" },
          { text: " miring 45° ke kanan." },
        ],
        options: [
          {
            label: "a",
            state: { deg: 0, flipped: false },
            checks: [
              { label: "Gagang ke atas (270°)", passed: false },
              { label: "Miring 45° ke kanan", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 45, flipped: false },
            checks: [
              { label: "Gagang ke atas (270°)", passed: false },
              { label: "Miring 45° ke kanan", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 0, flipped: true },
            checks: [
              { label: "Gagang ke atas (270°)", passed: false },
              { label: "Miring 45° ke kanan", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "ATAU cukup salah satu benar! Cangkir b miring 45° ke kanan.",
        pythonToast: '(gagang == "atas") or (sudut == 45)  # True!',
      },
      {
        id: "pb-34-logic-4",
        keyword: "JANJI",
        shape: "teapot",
        caseStart: { deg: 0, flipped: false },
        arrowColor: "blue",
        arrowLabel: "↺ Kiri 45°",
        ruleText:
          "JIKA panah merah, MAKA putar ke KANAN (+45°). JIKA panah biru, MAKA putar ke KIRI (-45°).",
        questionParts: [
          { text: "Ikuti aturan " },
          { text: "JANJI", badge: "JANJI" },
          { text: ", gambar manakah hasilnya?" },
        ],
        options: [
          {
            label: "a",
            state: { deg: 45, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-45° = 315°)", passed: true },
              { label: "Hasil pilihan a = 45° (putar kanan)", passed: false },
            ],
          },
          {
            label: "b",
            state: { deg: 315, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-45° = 315°)", passed: true },
              { label: "Hasil pilihan b = 315°", passed: true },
            ],
          },
          {
            label: "c",
            state: { deg: 135, flipped: false },
            checks: [
              { label: "Panah biru → putar ke KIRI (-45° = 315°)", passed: true },
              { label: "Hasil pilihan c = 135°", passed: false },
            ],
          },
        ],
        correctLabel: "b",
        wrongHint: "Panah biru artinya putar ke KIRI 45° (0° - 45° = 315°)!",
        pythonToast: 'if panah == "biru": sudut = (0 - 45) % 360  # 315°!',
      },
      {
        id: "pb-34-logic-5",
        keyword: "JANJI",
        extraKeyword: "DAN",
        shape: "house",
        caseStart: { deg: 0, flipped: false },
        arrowColor: "red",
        arrowLabel: "↻↻ Ganda",
        ruleText:
          "JIKA rumah awalnya tegak (0°) DAN panahnya ganda (↻↻), MAKA putar 135° tanpa flip. JIKA tidak, putar 45°.",
        questionParts: [
          { text: "Periksa syarat " },
          { text: "JANJI", badge: "JANJI" },
          { text: " & " },
          { text: "DAN", badge: "DAN" },
          { text: ", hasil mana yang tepat?" },
        ],
        options: [
          {
            label: "a",
            state: { deg: 135, flipped: false },
            checks: [
              { label: "Tegak (0°) & panah ganda → putar 135°", passed: true },
              { label: "Tanpa flip", passed: true },
            ],
          },
          {
            label: "b",
            state: { deg: 135, flipped: true },
            checks: [
              { label: "Tegak (0°) & panah ganda → putar 135°", passed: true },
              { label: "Tanpa flip (ini hasil cermin!)", passed: false },
            ],
          },
          {
            label: "c",
            state: { deg: 45, flipped: false },
            checks: [
              { label: "Salah cabang (syarat DAN terpenuhi)", passed: false },
              { label: "Seharusnya 135°", passed: false },
            ],
          },
        ],
        correctLabel: "a",
        wrongHint: "Rumah awalnya 0° DAN panahnya ganda, jadi putar 135° tanpa flip!",
        pythonToast: "if awal == 0 and ganda: sudut = 135  # flip=False!",
      },
    ];
  }

  // Kelas 5-6
  return [
    {
      id: "pb-56-logic-1",
      keyword: "DAN",
      shape: "block-7",
      questionParts: [
        { text: "Pilih angka 7 yang diputar 135° " },
        { text: "DAN", badge: "DAN" },
        { text: " merupakan hasil cermin (flip)." },
      ],
      options: [
        {
          label: "a",
          state: { deg: 135, flipped: false },
          checks: [
            { label: "Diputar 135°", passed: true },
            { label: "Hasil cermin (flip)", passed: false },
          ],
        },
        {
          label: "b",
          state: { deg: 45, flipped: true },
          checks: [
            { label: "Diputar 135° (ini 45°)", passed: false },
            { label: "Hasil cermin (flip)", passed: true },
          ],
        },
        {
          label: "c",
          state: { deg: 135, flipped: true },
          checks: [
            { label: "Diputar 135°", passed: true },
            { label: "Hasil cermin (flip)", passed: true },
          ],
        },
      ],
      correctLabel: "c",
      wrongHint: "DAN butuh KEDUANYA benar: diputar 135° DAN dicerminkan (flip)!",
      pythonToast: "(sudut == 135) and (flip == True)  # True!",
    },
    {
      id: "pb-56-logic-2",
      keyword: "DAN",
      shape: "tree",
      questionParts: [
        { text: "Pilih pohon yang cabangnya dicerminkan ke kiri (flip) " },
        { text: "DAN", badge: "DAN" },
        { text: " dimiringkan 45°." },
      ],
      options: [
        {
          label: "a",
          state: { deg: 45, flipped: false },
          checks: [
            { label: "Dicerminkan ke kiri (flip)", passed: false },
            { label: "Dimiringkan 45°", passed: true },
          ],
        },
        {
          label: "b",
          state: { deg: 45, flipped: true },
          checks: [
            { label: "Dicerminkan ke kiri (flip)", passed: true },
            { label: "Dimiringkan 45°", passed: true },
          ],
        },
        {
          label: "c",
          state: { deg: 135, flipped: false },
          checks: [
            { label: "Dicerminkan ke kiri (flip)", passed: false },
            { label: "Dimiringkan 45° (ini 135°)", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Cari pohon yang dicerminkan (flip) DAN dimiringkan 45°!",
      pythonToast: "(flip == True) and (sudut == 45)  # True!",
    },
    {
      id: "pb-56-logic-3",
      keyword: "ATAU",
      shape: "flag",
      questionParts: [
        { text: "Pilih bendera yang diputar 135° " },
        { text: "ATAU", badge: "ATAU" },
        { text: " posisinya tegak menghadap ke kiri (flip)." },
      ],
      options: [
        {
          label: "a",
          state: { deg: 0, flipped: false },
          checks: [
            { label: "Diputar 135°", passed: false },
            { label: "Tegak menghadap ke kiri", passed: false },
          ],
        },
        {
          label: "b",
          state: { deg: 135, flipped: false },
          checks: [
            { label: "Diputar 135° (cukup 1 syarat!)", passed: true },
            { label: "Tegak menghadap ke kiri", passed: false },
          ],
        },
        {
          label: "c",
          state: { deg: 90, flipped: false },
          checks: [
            { label: "Diputar 135° (ini 90°)", passed: false },
            { label: "Tegak menghadap ke kiri", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "ATAU cukup salah satu benar! Bendera b diputar 135°.",
      pythonToast: "(sudut == 135) or (sudut == 0 and flip)  # True!",
    },
    {
      id: "pb-56-logic-4",
      keyword: "JANJI",
      shape: "block-f",
      caseStart: { deg: 45, flipped: false },
      arrowColor: "blue",
      arrowLabel: "↺ Kiri 90°",
      ruleText:
        "JIKA panah merah, MAKA putar ke KANAN (+90°). JIKA panah biru, MAKA putar ke KIRI (-90°).",
      questionParts: [
        { text: "Ikuti aturan " },
        { text: "JANJI", badge: "JANJI" },
        { text: ", dari posisi 45° manakah hasilnya?" },
      ],
      options: [
        {
          label: "a",
          state: { deg: 135, flipped: false },
          checks: [
            { label: "Panah biru → 45° - 90° = 315°", passed: true },
            { label: "Hasil pilihan a = 135° (putar kanan)", passed: false },
          ],
        },
        {
          label: "b",
          state: { deg: 315, flipped: false },
          checks: [
            { label: "Panah biru → 45° - 90° = 315°", passed: true },
            { label: "Hasil pilihan b = 315°", passed: true },
          ],
        },
        {
          label: "c",
          state: { deg: 225, flipped: false },
          checks: [
            { label: "Panah biru → 45° - 90° = 315°", passed: true },
            { label: "Hasil pilihan c = 225°", passed: false },
          ],
        },
      ],
      correctLabel: "b",
      wrongHint: "Panah biru berarti putar ke KIRI 90° dari 45° (45° - 90° = 315°)!",
      pythonToast: 'if panah == "biru": sudut = (45 - 90) % 360  # 315°!',
    },
    {
      id: "pb-56-logic-5",
      keyword: "JANJI",
      extraKeyword: "DAN",
      shape: "slide",
      caseStart: { deg: 0, flipped: false },
      arrowColor: "red",
      arrowLabel: "↻↻ + Flip",
      ruleText:
        "JIKA benda awalnya 0° DAN instruksi berlabel Flip, MAKA putar 135° lalu cerminkan (Flip). JIKA tidak, putar 45° tanpa Flip.",
      questionParts: [
        { text: "Periksa syarat " },
        { text: "JANJI", badge: "JANJI" },
        { text: " & " },
        { text: "DAN", badge: "DAN" },
        { text: ", hasil mana yang tepat?" },
      ],
      options: [
        {
          label: "a",
          state: { deg: 135, flipped: true },
          checks: [
            { label: "Awal 0° & berlabel Flip → putar 135° + Flip", passed: true },
            { label: "Sudut 135° dengan cermin (Flip)", passed: true },
          ],
        },
        {
          label: "b",
          state: { deg: 135, flipped: false },
          checks: [
            { label: "Sudut 135°", passed: true },
            { label: "Dicerminkan (Flip)", passed: false },
          ],
        },
        {
          label: "c",
          state: { deg: 45, flipped: true },
          checks: [
            { label: "Sudut 135° (ini 45°)", passed: false },
            { label: "Dicerminkan (Flip)", passed: true },
          ],
        },
      ],
      correctLabel: "a",
      wrongHint: "Awalnya 0° DAN berlabel Flip → putar 135° lalu cerminkan (Flip)!",
      pythonToast: "if awal == 0 and has_flip: hasil = (135°, flip=True)",
    },
  ];
}

const STAGE2_BY_GRADE: Record<GradeLevel, RotateLogicQuestion[]> = {
  "1-2": buildStage2RotateQuestions("1-2"),
  "3-4": buildStage2RotateQuestions("3-4"),
  "5-6": buildStage2RotateQuestions("5-6"),
};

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

interface PutarBendaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PutarBendaMission: React.FC<PutarBendaMissionProps> = ({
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
  const [animAngle, setAnimAngle] = useState<number | null>(null);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["putar-benda"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const stage2Questions = STAGE2_BY_GRADE[gradeLevel];
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentQ = !isStage2 ? activeQuestions[stepIdx] : null;
  const currentLogicQ = isStage2
    ? stage2Questions[stepIdx - stage1Count]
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
    setAnimAngle(null);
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

  const handleSelectOption = (opt: RotateOption) => {
    if (!currentQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentQ.pythonToast);
      setAnimAngle(currentQ.answer.deg);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      const isMirrorTrap =
        opt.state.deg === currentQ.answer.deg &&
        opt.state.flipped !== currentQ.answer.flipped;
      setFeedbackMsg(
        isMirrorTrap
          ? "Hati-hati! Gambar ini adalah hasil pencerminan (flip), bukan putaran murni."
          : "Perhatikan arah panah merah dan besar sudut putarnya!",
      );
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleSelectLogicOption = (opt: RotateLogicOption) => {
    if (!currentLogicQ || isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    const solvedOpt = currentLogicQ.options.find(
      (o) => o.label === currentLogicQ.correctLabel,
    );

    if (opt.label === currentLogicQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(null);
      setIsSolvedStep(true);
      setToastMsg(currentLogicQ.pythonToast);
      setAnimAngle(solvedOpt?.state.deg ?? 0);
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

  const handlePlayLogicAnimation = () => {
    if (!isSolvedStep || !currentLogicQ) return;
    const solvedOpt = currentLogicQ.options.find(
      (o) => o.label === currentLogicQ.correctLabel,
    );
    if (!solvedOpt) return;
    const startAngle = currentLogicQ.caseStart?.deg ?? 0;
    setAnimAngle(startAngle);
    window.setTimeout(() => {
      setAnimAngle(solvedOpt.state.deg);
    }, 80);
  };

  const handlePlayAnimation = () => {
    if (!isSolvedStep || !currentQ) return;
    const prevIdx =
      currentQ.missingIdx > 0 ? currentQ.missingIdx - 1 : currentQ.missingIdx + 1;
    const startAngle = currentQ.states[prevIdx]?.deg ?? 0;
    setAnimAngle(startAngle);
    window.setTimeout(() => {
      setAnimAngle(currentQ.answer.deg);
    }, 80);
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
      setToastMsg(null);
      setAnimAngle(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("putar-benda", score);
      try {
        window.localStorage.setItem(
          `nalarkode:putar-benda:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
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
    setAnimAngle(null);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  const jumpToStage = (targetStep: number) => {
    setCompletedAll(false);
    setStepIdx(targetStep);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setToastMsg(null);
    setAnimAngle(null);
  };

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Stage Stepper (Bebas Pilih / Unlocked) */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
        <button
          type="button"
          onClick={() => jumpToStage(0)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            !isStage2 && !completedAll
              ? "border-rose-400 bg-rose-100 text-rose-900 shadow-xs ring-2 ring-rose-200"
              : "border-emerald-300 bg-emerald-100 text-emerald-800"
          }`}
        >
          {(isStage2 || completedAll) && <Check className="h-3.5 w-3.5" />}
          Tahap 1: Putar Benda
        </button>
        <span className="text-slate-400">→</span>
        <button
          type="button"
          onClick={() => jumpToStage(stage1Count)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
            completedAll
              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
              : isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
          }`}
        >
          {completedAll && <Check className="h-3.5 w-3.5" />}
          Tahap 2: Aturan DAN, ATAU &amp; Janji
        </button>
      </div>

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-rose-100 bg-gradient-to-r from-rose-50 via-amber-50/70 to-sky-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-rose-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 transition-all duration-500"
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
                key={`pb-dot-${qIdx + 1}`}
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
                        : "bg-rose-500 text-white ring-2 ring-rose-300"
                      : isLogicDot
                        ? "bg-purple-50 text-purple-600 ring-1 ring-purple-200"
                        : "bg-white/80 text-slate-400 ring-1 ring-rose-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-rose-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-rose-200 bg-rose-100 text-3xl shadow-inner">
            🔄
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Semua Putar Benda Terpecahkan!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu jago membedakan rotasi dan cermin dengan{" "}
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
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-rose-50/40 p-4 shadow-md sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                Tahap 2 • Soal {stepIdx - stage1Count + 1} dari{" "}
                {stage2Questions.length}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {renderKeywordBadge(currentLogicQ.keyword)}
                {currentLogicQ.extraKeyword &&
                  renderKeywordBadge(currentLogicQ.extraKeyword)}
              </div>
            </div>

            {currentLogicQ.caseStart && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-3">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white shadow-xs sm:h-24 sm:w-24">
                  <AsymmetricShapeSvg
                    shape={currentLogicQ.shape}
                    deg={currentLogicQ.caseStart.deg}
                    flipped={currentLogicQ.caseStart.flipped}
                  />
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <svg viewBox="0 0 44 28" className="h-6 w-9" aria-hidden="true">
                    {currentLogicQ.arrowColor === "blue" ? (
                      <path
                        d="M34 20 C30 6, 14 6, 10 18 M8 11 L10 19 L18 17"
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d="M10 20 C14 6, 30 6, 34 18 M36 11 L34 19 L26 17"
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      currentLogicQ.arrowColor === "blue"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {currentLogicQ.arrowLabel}
                  </span>
                </div>
                <div
                  className={`flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-dashed transition-all sm:h-24 sm:w-24 ${
                    isSolvedStep
                      ? "animate-pop-in border-emerald-500 bg-emerald-50 shadow-sm"
                      : "animate-pulse border-slate-700 bg-amber-100/90 text-amber-900"
                  }`}
                >
                  {isSolvedStep ? (
                    (() => {
                      const solved = currentLogicQ.options.find(
                        (o) => o.label === currentLogicQ.correctLabel,
                      );
                      return solved ? (
                        <AsymmetricShapeSvg
                          shape={currentLogicQ.shape}
                          deg={animAngle ?? solved.state.deg}
                          flipped={solved.state.flipped}
                          animated
                        />
                      ) : null;
                    })()
                  ) : (
                    <span className="text-3xl font-black">?</span>
                  )}
                </div>
              </div>
            )}

            {currentLogicQ.ruleText && (
              <div className="mb-3 rounded-2xl border-2 border-amber-200 bg-amber-50/90 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs">
                <span className="mr-1.5 inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                  ATURAN JANJI
                </span>
                {currentLogicQ.ruleText}
              </div>
            )}

            <p className="text-center text-sm font-extrabold leading-relaxed text-slate-800 sm:text-base">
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

            {isSolvedStep && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={handlePlayLogicAnimation}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-3.5 py-1.5 text-xs font-black text-sky-800 shadow-xs transition hover:bg-sky-100"
                >
                  <Play className="h-3.5 w-3.5 fill-sky-600 text-sky-600" />
                  Putar Animasi
                </button>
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

          {/* 3 SVG Option Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                cardClasses = "border-purple-400 border-b-4 bg-purple-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectLogicOption(opt)}
                  className={`group flex min-h-[108px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-purple-100 text-purple-800 group-hover:bg-purple-200"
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

                  <div className="flex items-center justify-center py-1">
                    <AsymmetricShapeSvg
                      shape={currentLogicQ.shape}
                      deg={
                        isCorrectChosen && animAngle !== null
                          ? animAngle
                          : opt.state.deg
                      }
                      flipped={opt.state.flipped}
                      animated={isCorrectChosen}
                      sizeClass="h-16 w-16 sm:h-18 sm:w-18"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Per-condition ✓ / ✗ breakdown */}
          {selectedLabel &&
            (() => {
              const chosenOpt = currentLogicQ.options.find(
                (o) => o.label === selectedLabel,
              );
              if (!chosenOpt) return null;
              return (
                <div
                  className={`animate-pop-in rounded-2xl border-2 p-3 text-xs font-bold shadow-xs sm:text-sm ${
                    isSolvedStep
                      ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
                      : "border-amber-200 bg-amber-50/90 text-amber-950"
                  }`}
                >
                  <p className="mb-1.5 font-black">
                    Pemeriksaan pilihan {chosenOpt.label.toUpperCase()}:
                  </p>
                  <ul className="space-y-1">
                    {chosenOpt.checks.map((chk, cIdx) => (
                      <li key={cIdx} className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white ${
                            chk.passed ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        >
                          {chk.passed ? "✓" : "✗"}
                        </span>
                        <span>{chk.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}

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
          {/* Rotation Sequence Card */}
          <div className="rounded-3xl border-2 border-rose-200 bg-gradient-to-b from-white to-rose-50/40 p-4 shadow-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-900">
                Soal {stepIdx + 1} • Putar Benda ({SHAPE_NAMES[currentQ.shape]})
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                  currentQ.tier === "Mudah"
                    ? "bg-emerald-100 text-emerald-800"
                    : currentQ.tier === "Sedang"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-purple-100 text-purple-800"
                }`}
              >
                {currentQ.tier}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {currentQ.states.map((st, idx) => {
                const isMissing = idx === currentQ.missingIdx;
                return (
                  <React.Fragment key={`rot-${idx}`}>
                    {idx > 0 && <CurvedRotateArrow op={currentQ.ops[idx - 1]} />}
                    {isMissing ? (
                      <div
                        className={`flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-dashed transition-all sm:h-24 sm:w-24 ${
                          isSolvedStep
                            ? "animate-pop-in border-emerald-500 bg-emerald-50 shadow-sm"
                            : "animate-pulse border-slate-700 bg-amber-100/90 text-amber-900"
                        }`}
                      >
                        {isSolvedStep ? (
                          <AsymmetricShapeSvg
                            shape={currentQ.shape}
                            deg={animAngle ?? currentQ.answer.deg}
                            flipped={currentQ.answer.flipped}
                            animated
                          />
                        ) : (
                          <span className="text-3xl font-black">?</span>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white shadow-xs sm:h-24 sm:w-24">
                        <AsymmetricShapeSvg
                          shape={currentQ.shape}
                          deg={st.deg}
                          flipped={st.flipped}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {isSolvedStep && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={handlePlayAnimation}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-3.5 py-1.5 text-xs font-black text-sky-800 shadow-xs transition hover:bg-sky-100"
                >
                  <Play className="h-3.5 w-3.5 fill-sky-600 text-sky-600" />
                  Animasi Putar
                </button>
              </div>
            )}
          </div>

          {toastMsg && (
            <div className="animate-pop-in flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black text-emerald-800 shadow-sm sm:text-sm">
              <div className="flex items-center gap-1.5">
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{currentQ.explanationText}</span>
              </div>
              <code className="font-mono text-[11px] text-emerald-700 break-all">
                {toastMsg}
              </code>
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 SVG Option Cards (one distractor is mirror/flip!) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-rose-300 hover:bg-rose-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-rose-400 border-b-4 bg-rose-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex min-h-[108px] flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-rose-100 text-rose-800 group-hover:bg-rose-200"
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

                  <div className="flex items-center justify-center py-1">
                    <AsymmetricShapeSvg
                      shape={currentQ.shape}
                      deg={opt.state.deg}
                      flipped={opt.state.flipped}
                      sizeClass="h-16 w-16 sm:h-18 sm:w-18"
                    />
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
