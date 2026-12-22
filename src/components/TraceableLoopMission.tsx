import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Eraser,
  Flag,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import type { LoopShapeKind, ShapeLoopRow } from "@/data/logicData";
import { loadGameBestScores, saveGameBestScore, type GameId } from "@/lib/gameScores";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

export interface TraceLogicQuestion {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}

interface TraceableLoopMissionProps {
  gameId: GameId;
  rows: ShapeLoopRow[];
  logicQuestions: TraceLogicQuestion[];
  closingBanner: ReactNode;
  rowProgressLabel: string;
  tracePromptHint: string;
  fillOnComplete?: boolean;
  continuousPath?: boolean;
  clearButtonLabel?: string;
  guideButtonLabel?: string;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

interface Pt {
  x: number;
  y: number;
}

function getTraceWaypoints(shape: LoopShapeKind): { pathD: string; pts: Pt[] } {
  if (shape === "circle") {
    const pts: Pt[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      pts.push({ x: 50 + Math.cos(a) * 32, y: 50 + Math.sin(a) * 32 });
    }
    return { pathD: "M 50 18 A 32 32 0 1 1 49.9 18 Z", pts };
  }

  if (shape === "square") {
    const corners: Pt[] = [
      { x: 20, y: 20 },
      { x: 80, y: 20 },
      { x: 80, y: 80 },
      { x: 20, y: 80 },
      { x: 20, y: 20 },
    ];
    const pts: Pt[] = [];
    for (let i = 0; i < corners.length - 1; i++) {
      for (let s = 0; s < 4; s++) {
        pts.push({
          x: corners[i].x + ((corners[i + 1].x - corners[i].x) * s) / 4,
          y: corners[i].y + ((corners[i + 1].y - corners[i].y) * s) / 4,
        });
      }
    }
    pts.push(corners[0]);
    return { pathD: "M 20 20 L 80 20 L 80 80 L 20 80 Z", pts };
  }

  if (shape === "triangle") {
    const corners: Pt[] = [
      { x: 50, y: 16 },
      { x: 84, y: 80 },
      { x: 16, y: 80 },
      { x: 50, y: 16 },
    ];
    const pts: Pt[] = [];
    for (let i = 0; i < corners.length - 1; i++) {
      for (let s = 0; s < 5; s++) {
        pts.push({
          x: corners[i].x + ((corners[i + 1].x - corners[i].x) * s) / 5,
          y: corners[i].y + ((corners[i + 1].y - corners[i].y) * s) / 5,
        });
      }
    }
    pts.push(corners[0]);
    return { pathD: "M 50 16 L 84 80 L 16 80 Z", pts };
  }

  if (shape === "heart") {
    const pts: Pt[] = [
      { x: 50, y: 32 },
      { x: 35, y: 18 },
      { x: 18, y: 28 },
      { x: 18, y: 48 },
      { x: 32, y: 66 },
      { x: 50, y: 84 },
      { x: 68, y: 66 },
      { x: 82, y: 48 },
      { x: 82, y: 28 },
      { x: 65, y: 18 },
      { x: 50, y: 32 },
    ];
    return {
      pathD:
        "M 50 32 C 42 18, 18 18, 18 40 C 18 60, 40 74, 50 84 C 60 74, 82 60, 82 40 C 82 18, 58 18, 50 32 Z",
      pts,
    };
  }

  if (shape === "star") {
    const starPts: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      const r = i % 2 === 0 ? 36 : 16;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      starPts.push({ x: 50 + Math.cos(a) * r, y: 52 + Math.sin(a) * r });
    }
    const pathD =
      starPts
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(" ") + " Z";
    return { pathD, pts: starPts };
  }

  // Open line/symbol patterns for Pola Garis & Simbol
  if (shape === "chevron") {
    const pts: Pt[] = [
      { x: 74, y: 18 },
      { x: 50, y: 34 },
      { x: 26, y: 50 },
      { x: 50, y: 66 },
      { x: 74, y: 82 },
    ];
    return { pathD: "M 74 18 L 26 50 L 74 82", pts };
  }

  if (shape === "loop-knot") {
    const pts: Pt[] = [
      { x: 16, y: 76 },
      { x: 34, y: 64 },
      { x: 52, y: 42 },
      { x: 58, y: 24 },
      { x: 48, y: 18 },
      { x: 40, y: 34 },
      { x: 50, y: 58 },
      { x: 68, y: 72 },
      { x: 84, y: 76 },
    ];
    return {
      pathD: "M 16 76 C 42 76, 66 20, 48 18 C 32 16, 48 76, 84 76",
      pts,
    };
  }

  if (shape === "left-wave") {
    const pts: Pt[] = [
      { x: 72, y: 16 },
      { x: 42, y: 28 },
      { x: 26, y: 50 },
      { x: 42, y: 72 },
      { x: 72, y: 84 },
    ];
    return { pathD: "M 72 16 Q 16 50 72 84", pts };
  }

  if (shape === "c-arc") {
    const pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI * 0.72 + (i / 8) * Math.PI * 1.44;
      pts.push({ x: 56 - Math.cos(a) * 32, y: 50 + Math.sin(a) * 32 });
    }
    return { pathD: "M 74 22 A 32 32 0 1 0 74 78", pts };
  }

  // slash "/"
  const pts: Pt[] = [
    { x: 76, y: 18 },
    { x: 63, y: 34 },
    { x: 50, y: 50 },
    { x: 37, y: 66 },
    { x: 24, y: 82 },
  ];
  return { pathD: "M 76 18 L 24 82", pts };
}

function getContinuousWaypoints(shape: LoopShapeKind): { pathD: string; pts: Pt[] } {
  const startX = 24;
  const endX = 336;
  const spanX = endX - startX;

  if (shape === "wave-big") {
    const pts: Pt[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: startX + t * spanX,
        y: 48 - Math.sin(t * Math.PI * 2) * 28,
      });
    }
    const pathD = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "wave-small") {
    const pts: Pt[] = [];
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: startX + t * spanX,
        y: 48 - Math.sin(t * Math.PI * 4) * 24,
      });
    }
    const pathD = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "zigzag-3") {
    const corners: Pt[] = [];
    const peaks = 3;
    const segs = peaks * 2;
    for (let i = 0; i <= segs; i++) {
      corners.push({
        x: startX + (i / segs) * spanX,
        y: i % 2 === 0 ? 72 : 22,
      });
    }
    const pts: Pt[] = [];
    for (let i = 0; i < corners.length - 1; i++) {
      for (let s = 0; s < 4; s++) {
        pts.push({
          x: corners[i].x + ((corners[i + 1].x - corners[i].x) * s) / 4,
          y: corners[i].y + ((corners[i + 1].y - corners[i].y) * s) / 4,
        });
      }
    }
    pts.push(corners[corners.length - 1]);
    const pathD = corners
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "square-signal") {
    const corners: Pt[] = [{ x: startX, y: 74 }];
    const peaks = 4;
    const stepW = spanX / (peaks * 2);
    for (let p = 0; p < peaks; p++) {
      const x1 = startX + p * 2 * stepW;
      const x2 = x1 + stepW;
      const x3 = x2 + stepW;
      corners.push({ x: x1, y: 22 }, { x: x2, y: 22 }, { x: x2, y: 74 }, { x: x3, y: 74 });
    }
    const pts: Pt[] = [];
    for (let i = 0; i < corners.length - 1; i++) {
      for (let s = 0; s < 2; s++) {
        pts.push({
          x: corners[i].x + ((corners[i + 1].x - corners[i].x) * s) / 2,
          y: corners[i].y + ((corners[i + 1].y - corners[i].y) * s) / 2,
        });
      }
    }
    pts.push(corners[corners.length - 1]);
    const pathD = corners
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "wave-6-trough") {
    const pts: Pt[] = [];
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: startX + t * spanX,
        y: 48 - Math.cos(t * 6 * Math.PI * 2) * 24,
      });
    }
    const pathD = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "mountain-6") {
    const corners: Pt[] = [];
    const peaks = 6;
    const segs = peaks * 2;
    for (let i = 0; i <= segs; i++) {
      corners.push({
        x: startX + (i / segs) * spanX,
        y: i % 2 === 0 ? 74 : 20,
      });
    }
    const pts: Pt[] = [];
    for (let i = 0; i < corners.length - 1; i++) {
      for (let s = 0; s < 3; s++) {
        pts.push({
          x: corners[i].x + ((corners[i + 1].x - corners[i].x) * s) / 3,
          y: corners[i].y + ((corners[i + 1].y - corners[i].y) * s) / 3,
        });
      }
    }
    pts.push(corners[corners.length - 1]);
    const pathD = corners
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "frog-hop-5") {
    const pts: Pt[] = [];
    const hops = 5;
    const stepsPerHop = 12;
    const hopW = spanX / hops;
    for (let h = 0; h < hops; h++) {
      const x0 = startX + h * hopW;
      for (let s = 0; s < stepsPerHop; s++) {
        const u = s / stepsPerHop;
        pts.push({
          x: x0 + u * hopW,
          y: 72 - Math.sin(u * Math.PI) * 50,
        });
      }
    }
    pts.push({ x: endX, y: 72 });
    const pathD = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "u-bowl-4") {
    const pts: Pt[] = [];
    const bowls = 4;
    const unitW = spanX / bowls;
    const flatW = 10;
    const bowlW = unitW - flatW * 2;
    for (let b = 0; b < bowls; b++) {
      const x0 = startX + b * unitW;
      pts.push({ x: x0, y: 26 }, { x: x0 + flatW, y: 26 });
      const bowlSteps = 10;
      for (let s = 1; s < bowlSteps; s++) {
        const u = s / bowlSteps;
        pts.push({
          x: x0 + flatW + u * bowlW,
          y: 26 + Math.sin(u * Math.PI) * 48,
        });
      }
      pts.push({ x: x0 + flatW + bowlW, y: 26 });
    }
    pts.push({ x: endX, y: 26 });
    const pathD = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    return { pathD, pts };
  }

  if (shape === "ocean-crest-5") {
    const pts: Pt[] = [];
    const waves = 5;
    const wW = spanX / waves;
    const dParts: string[] = [`M ${startX.toFixed(1)} 72`];
    const cubic = (
      p0: Pt,
      p1: Pt,
      p2: Pt,
      p3: Pt,
      t: number,
    ): Pt => {
      const u = 1 - t;
      return {
        x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
      };
    };
    for (let w = 0; w < waves; w++) {
      const x0 = startX + w * wW;
      const p0 = { x: x0, y: 72 };
      const c1 = { x: x0 + wW * 0.35, y: 72 };
      const c2 = { x: x0 + wW * 0.45, y: 24 };
      const pTip = { x: x0 + wW * 0.72, y: 20 };
      const c3 = { x: x0 + wW * 0.54, y: 42 };
      const c4 = { x: x0 + wW * 0.74, y: 72 };
      const pEnd = { x: x0 + wW, y: 72 };
      dParts.push(
        `C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${pTip.x.toFixed(1)} ${pTip.y.toFixed(1)}`,
        `C ${c3.x.toFixed(1)} ${c3.y.toFixed(1)}, ${c4.x.toFixed(1)} ${c4.y.toFixed(1)}, ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
      );
      for (let s = 0; s < 5; s++) pts.push(cubic(p0, c1, c2, pTip, s / 5));
      for (let s = 0; s < 5; s++) pts.push(cubic(pTip, c3, c4, pEnd, s / 5));
    }
    pts.push({ x: endX, y: 72 });
    return { pathD: dParts.join(" "), pts };
  }

  // spiral-6: 6 connected cursive loops
  const pts: Pt[] = [];
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = t * 6 * Math.PI * 2;
    pts.push({
      x: startX + t * spanX - 14 * Math.sin(theta),
      y: 50 + 24 * Math.cos(theta),
    });
  }
  const pathD = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  return { pathD, pts };
}

const LOGIC_BADGE_STYLE: Record<string, string> = {
  "Aturan DAN": "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
  "Negasi • BUKAN": "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  "Cek Fakta": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  "Kaitan Loop Python": "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
  "Cek Jumlah Loop": "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
  "Simbol Matematika": "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
  "Bandingkan Pola": "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
  "Kaitan Digital": "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-200",
  "Perbandingan <": "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
  "Persamaan ==": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
};

interface TraceCellProps {
  row: ShapeLoopRow;
  cellIdx: number;
  isSolved: boolean;
  visitedIndices: number[];
  demoPoint: Pt | null;
  fillOnComplete: boolean;
  onHitPoints: (indices: number[]) => void;
}

function TraceableCell({
  row,
  cellIdx,
  isSolved,
  visitedIndices,
  demoPoint,
  fillOnComplete,
  onHitPoints,
}: TraceCellProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const { pathD, pts } = useMemo(() => getTraceWaypoints(row.shape), [row.shape]);

  const handlePointer = (clientX: number, clientY: number) => {
    if (isSolved || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const sx = ((clientX - rect.left) / rect.width) * 100;
    const sy = ((clientY - rect.top) / rect.height) * 100;

    // Generous tolerant touch radius (30 SVG units)
    const radiusSq = 30 * 30;
    const hits: number[] = [];
    pts.forEach((p, idx) => {
      const dx = p.x - sx;
      const dy = p.y - sy;
      if (dx * dx + dy * dy <= radiusSq) hits.push(idx);
    });
    if (hits.length > 0) onHitPoints(hits);
  };

  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl border-2 p-1 transition ${
        isSolved ? "border-emerald-400 bg-white shadow-sm" : "border-slate-200/80 bg-white/90"
      }`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        style={{ touchAction: "none" }}
        aria-label={`${row.name} ke-${cellIdx + 1}`}
        onPointerDown={(e) => {
          if (isSolved) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrawing(true);
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!drawing || isSolved) return;
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDrawing(false)}
        onPointerCancel={() => setDrawing(false)}
        className="aspect-square w-full cursor-crosshair select-none"
      >
        <path
          d={pathD}
          fill={isSolved && fillOnComplete ? row.pastelFill : "none"}
          stroke={isSolved ? row.hex : "#94A3B8"}
          strokeWidth={isSolved ? 7 : 5}
          strokeDasharray={isSolved ? undefined : "6 5"}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {!isSolved &&
          visitedIndices.map((idx) => {
            const p = pts[idx];
            if (!p) return null;
            return <circle key={idx} cx={p.x} cy={p.y} r="6" fill={row.hex} opacity="0.85" />;
          })}

        {demoPoint && (
          <circle
            cx={demoPoint.x}
            cy={demoPoint.y}
            r="8"
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        )}
      </svg>

      {isSolved && (
        <span className="pointer-events-none absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
          <Sparkles className="size-3" />
        </span>
      )}
    </div>
  );
}

interface ContinuousTrackProps {
  row: ShapeLoopRow;
  isSolved: boolean;
  visitedIndices: number[];
  demoPoint: Pt | null;
  onHitPoints: (indices: number[]) => void;
}

function ContinuousTraceTrack({
  row,
  isSolved,
  visitedIndices,
  demoPoint,
  onHitPoints,
}: ContinuousTrackProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const { pathD, pts } = useMemo(() => getContinuousWaypoints(row.shape), [row.shape]);
  const startPt = pts[0];
  const endPt = pts[pts.length - 1];

  const handlePointer = (clientX: number, clientY: number) => {
    if (isSolved || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const sx = ((clientX - rect.left) / rect.width) * 360;
    const sy = ((clientY - rect.top) / rect.height) * 96;

    // Generous tolerant touch radius (32 SVG units in 360x96 space)
    const radiusSq = 32 * 32;
    const hits: number[] = [];
    pts.forEach((p, idx) => {
      const dx = p.x - sx;
      const dy = p.y - sy;
      if (dx * dx + dy * dy <= radiusSq) hits.push(idx);
    });
    if (hits.length > 0) onHitPoints(hits);
  };

  return (
    <div
      className={`relative rounded-2xl border-2 px-2 py-2 transition ${
        isSolved ? "border-emerald-400 bg-emerald-50/30 shadow-sm" : "border-slate-200/80 bg-slate-50/60"
      }`}
    >
      <div className="mb-1 flex items-center justify-between px-1 text-[10px] font-extrabold tracking-wide">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
          <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
          MULAI
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
          <Flag className="size-2.5" />
          FINIS
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 360 96"
        style={{ touchAction: "none" }}
        aria-label={`Lintasan ${row.name}`}
        onPointerDown={(e) => {
          if (isSolved) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrawing(true);
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!drawing || isSolved) return;
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDrawing(false)}
        onPointerCancel={() => setDrawing(false)}
        className="h-24 w-full cursor-crosshair select-none sm:h-28"
      >
        <path
          d={pathD}
          fill="none"
          stroke={isSolved ? row.hex : "#94A3B8"}
          strokeWidth={isSolved ? 6 : 4.5}
          strokeDasharray={isSolved ? undefined : "7 6"}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {!isSolved &&
          visitedIndices.map((idx) => {
            const p = pts[idx];
            if (!p) return null;
            return <circle key={idx} cx={p.x} cy={p.y} r="5.5" fill={row.hex} opacity="0.88" />;
          })}

        {/* Start glowing dot */}
        <circle
          cx={startPt.x}
          cy={startPt.y}
          r="7"
          fill={isSolved ? row.hex : "#F59E0B"}
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* Finish star/dot */}
        <circle
          cx={endPt.x}
          cy={endPt.y}
          r="7"
          fill={isSolved ? "#10B981" : "#64748B"}
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {demoPoint && (
          <circle
            cx={demoPoint.x}
            cy={demoPoint.y}
            r="8"
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        )}
      </svg>

      {isSolved && (
        <span className="pointer-events-none absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
          <Sparkles className="size-3.5" />
        </span>
      )}
    </div>
  );
}

export function TraceableLoopMission({
  gameId,
  rows,
  logicQuestions,
  closingBanner,
  rowProgressLabel,
  tracePromptHint,
  fillOnComplete = true,
  continuousPath = false,
  clearButtonLabel = "Hapus Baris",
  guideButtonLabel = "Lihat Cara Gambar",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: TraceableLoopMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [stage, setStage] = useState<"trace" | "logic">("trace");
  const [cellVisited, setCellVisited] = useState<Record<string, number[]>>({});
  const [solvedCells, setSolvedCells] = useState<Record<string, boolean>>({});
  const [demoState, setDemoState] = useState<{ rowId: string; cellIdx: number; step: number } | null>(
    null,
  );
  const demoTimerRef = useRef<number | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()[gameId] ?? 0);

  const [logicIdx, setLogicIdx] = useState(0);
  const [selectedLogicId, setSelectedLogicId] = useState<string | null>(null);
  const [logicStatus, setLogicStatus] = useState<"idle" | "correct" | "wrong">("idle");

  useEffect(() => {
    return () => {
      if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
    };
  }, []);

  const isRowDone = (row: ShapeLoopRow) =>
    Array.from({ length: row.repeatCount }, (_, idx) => idx).every(
      (idx) => solvedCells[`${row.id}-${idx}`],
    );

  const solvedRowCount = rows.filter(isRowDone).length;
  const allRowsSolved = solvedRowCount === rows.length;

  const handleHitPoints = (row: ShapeLoopRow, cellIdx: number, hits: number[]) => {
    const cellKey = `${row.id}-${cellIdx}`;
    if (solvedCells[cellKey]) return;

    const totalPts = continuousPath
      ? getContinuousWaypoints(row.shape).pts.length
      : getTraceWaypoints(row.shape).pts.length;
    const threshold = continuousPath ? 0.8 : 0.6;
    setCellVisited((prev) => {
      const merged = Array.from(new Set([...(prev[cellKey] ?? []), ...hits]));
      if (merged.length / totalPts >= threshold && !solvedCells[cellKey]) {
        playNodeClickSound(soundMuted);
        setSolvedCells((s) => ({ ...s, [cellKey]: true }));
        setScore((sc) => sc + (continuousPath ? 60 : 30) * combo);
        setCombo((c) => Math.min(5, c + 1));
      }
      return { ...prev, [cellKey]: merged };
    });
  };

  const handleClearRow = (row: ShapeLoopRow) => {
    playNodeClickSound(soundMuted);
    setCellVisited((prev) => {
      const next = { ...prev };
      for (let i = 0; i < row.repeatCount; i++) delete next[`${row.id}-${i}`];
      return next;
    });
    setSolvedCells((prev) => {
      const next = { ...prev };
      for (let i = 0; i < row.repeatCount; i++) delete next[`${row.id}-${i}`];
      return next;
    });
  };

  const handleShowGuide = (row: ShapeLoopRow) => {
    if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
    const firstUnsolved =
      Array.from({ length: row.repeatCount }, (_, i) => i).find(
        (i) => !solvedCells[`${row.id}-${i}`],
      ) ?? 0;
    const pts = continuousPath
      ? getContinuousWaypoints(row.shape).pts
      : getTraceWaypoints(row.shape).pts;

    if (prefersReducedMotion) {
      setDemoState({ rowId: row.id, cellIdx: firstUnsolved, step: 0 });
      window.setTimeout(() => setDemoState(null), 900);
      return;
    }

    let step = 0;
    setDemoState({ rowId: row.id, cellIdx: firstUnsolved, step: 0 });
    demoTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step >= pts.length) {
        if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
        demoTimerRef.current = null;
        setDemoState(null);
      } else {
        setDemoState({ rowId: row.id, cellIdx: firstUnsolved, step });
      }
    }, 65);
  };

  // Stage 2 handlers
  const currentLogicQ = logicQuestions[logicIdx];
  const isLastLogic = logicIdx === logicQuestions.length - 1;

  const handleCheckLogic = () => {
    if (!selectedLogicId || logicStatus === "correct" || !currentLogicQ) return;
    if (selectedLogicId === currentLogicQ.correctOptionId) {
      playNodeClickSound(soundMuted);
      setLogicStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => c + 1);
      if (isLastLogic) {
        const saved = saveGameBestScore(gameId, nextScore);
        setBestScore(saved.bestScore);
      }
    } else {
      playLockedSound(soundMuted);
      setLogicStatus("wrong");
      setCombo(1);
      onWrongAttempt();
    }
  };

  const handleNextLogicOrFinish = () => {
    if (isLastLogic) {
      const saved = saveGameBestScore(gameId, score);
      setBestScore(saved.bestScore);
      onAllSolved();
    } else {
      setLogicIdx((i) => i + 1);
      setSelectedLogicId(null);
      setLogicStatus("idle");
    }
  };

  if (stage === "logic" && currentLogicQ) {
    const isTrueFalse = currentLogicQ.options.some((o) => o.id === "true" || o.id === "false");
    const isFinalCorrect = isLastLogic && logicStatus === "correct";

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <span>
              Tahap 2 • Soal Logika {logicIdx + 1} / {logicQuestions.length}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                LOGIC_BADGE_STYLE[currentLogicQ.logicBadge] ?? "bg-slate-100 text-slate-700"
              }`}
            >
              {currentLogicQ.logicBadge}
            </span>
          </div>
          <div className="flex gap-1.5">
            {logicQuestions.map((item, i) => (
              <div
                key={item.id}
                className={`h-2 flex-1 rounded-full transition ${
                  i < logicIdx || (i === logicIdx && logicStatus === "correct")
                    ? "bg-emerald-500"
                    : i === logicIdx
                      ? "bg-indigo-600"
                      : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
            {currentLogicQ.prompt}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {currentLogicQ.options.map((opt) => {
              const isSelected = selectedLogicId === opt.id;
              const isCorrectOpt = opt.id === currentLogicQ.correctOptionId;

              let btnClass =
                "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";

              if (isTrueFalse && logicStatus === "idle" && !isSelected) {
                btnClass =
                  opt.id === "true"
                    ? "border-2 border-emerald-200 border-b-4 border-b-emerald-400 bg-gradient-to-b from-emerald-50 to-white text-emerald-900"
                    : "border-2 border-rose-200 border-b-4 border-b-rose-400 bg-gradient-to-b from-rose-50 to-white text-rose-900";
              }

              if (logicStatus === "correct" && isCorrectOpt) {
                btnClass =
                  "border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200";
              } else if (logicStatus === "wrong" && isSelected) {
                btnClass =
                  "border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-50 text-amber-900 ring-4 ring-amber-200";
              } else if (isSelected) {
                btnClass =
                  "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={logicStatus === "correct"}
                  onClick={() => {
                    setSelectedLogicId(opt.id);
                    if (logicStatus === "wrong") setLogicStatus("idle");
                  }}
                  className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl p-3.5 text-center shadow-sm transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-default ${btnClass}`}
                >
                  {isTrueFalse && (
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full ${
                        opt.id === "true" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                      }`}
                    >
                      {opt.id === "true" ? (
                        <Check className="size-3.5 stroke-[3]" />
                      ) : (
                        <X className="size-3.5 stroke-[3]" />
                      )}
                    </span>
                  )}
                  <span className="text-base font-extrabold">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {logicStatus !== "idle" && (
          <div
            className={`rounded-2xl border p-4 ${
              logicStatus === "correct"
                ? "border-emerald-200 bg-emerald-50/85"
                : "border-amber-200 bg-amber-50/85"
            }`}
          >
            <div className="flex items-start gap-3">
              {logicStatus === "correct" ? (
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 size-6 shrink-0 text-amber-600" />
              )}
              <p className="text-sm leading-relaxed text-slate-800">{currentLogicQ.explanation}</p>
            </div>
          </div>
        )}

        {isFinalCorrect && closingBanner}

        <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
          {logicStatus === "idle" ? (
            <div className="space-y-1.5">
              {!selectedLogicId && (
                <p className="text-center text-xs font-semibold text-slate-500">
                  Pilih salah satu jawaban di atas dulu ya!
                </p>
              )}
              <button
                type="button"
                disabled={!selectedLogicId}
                onClick={handleCheckLogic}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none"
              >
                Cek Jawaban
              </button>
            </div>
          ) : logicStatus === "wrong" ? (
            <button
              type="button"
              onClick={() => {
                setSelectedLogicId(null);
                setLogicStatus("idle");
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Coba Jawab Lagi
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextLogicOrFinish}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              {isLastLogic ? (
                <>
                  <Sparkles className="size-4" />
                  Selesai &amp; Ambil Bintang!
                </>
              ) : (
                <>
                  Lanjut Soal Berikutnya
                  <ChevronRight className="size-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  // STAGE 1: TRACE ROWS
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {solvedRowCount} / {rows.length} {rowProgressLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
              combo > 1
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <Flame className="size-3.5" />
            x{combo}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700 ring-1 ring-indigo-200">
            <Sparkles className="size-3.5" />
            {score}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3.5 text-amber-500" />
            Best {Math.max(bestScore, score)}
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const rowDone = isRowDone(row);
          const gridClass =
            row.repeatCount === 6
              ? "grid-cols-3 sm:grid-cols-6"
              : row.repeatCount === 8
                ? "grid-cols-4 sm:grid-cols-8"
                : "grid-cols-4";

          return (
            <div
              key={row.id}
              style={{ borderColor: row.hex }}
              className="rounded-3xl border-[3px] bg-white p-3 shadow-xs sm:p-4"
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${row.badgeClass}`}>
                    {row.name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{row.desc}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {rowDone ? (
                    <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${row.badgeClass}`}>
                      {row.completedBadge ?? `✓ Loop ${row.repeatCount}× Selesai!`}
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleShowGuide(row)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
                      >
                        <Play className="size-3 fill-indigo-600" />
                        {guideButtonLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearRow(row)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
                      >
                        <Eraser className="size-3" />
                        {clearButtonLabel}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {continuousPath ? (
                <ContinuousTraceTrack
                  row={row}
                  isSolved={Boolean(solvedCells[`${row.id}-0`])}
                  visitedIndices={cellVisited[`${row.id}-0`] ?? []}
                  demoPoint={
                    demoState && demoState.rowId === row.id
                      ? (getContinuousWaypoints(row.shape).pts[demoState.step] ?? null)
                      : null
                  }
                  onHitPoints={(hits) => handleHitPoints(row, 0, hits)}
                />
              ) : (
                <div className={`grid gap-2 ${gridClass}`}>
                  {Array.from({ length: row.repeatCount }, (_, cellIdx) => {
                    const cellKey = `${row.id}-${cellIdx}`;
                    const isCellSolved = Boolean(solvedCells[cellKey]);
                    const demoPt =
                      demoState && demoState.rowId === row.id && demoState.cellIdx === cellIdx
                        ? (getTraceWaypoints(row.shape).pts[demoState.step] ?? null)
                        : null;

                    return (
                      <TraceableCell
                        key={cellKey}
                        row={row}
                        cellIdx={cellIdx}
                        isSolved={isCellSolved}
                        visitedIndices={cellVisited[cellKey] ?? []}
                        demoPoint={demoPt}
                        fillOnComplete={fillOnComplete}
                        onHitPoints={(hits) => handleHitPoints(row, cellIdx, hits)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {!allRowsSolved ? (
          <div className="space-y-1">
            <p className="text-center text-xs font-semibold text-slate-500">{tracePromptHint}</p>
            <button
              type="button"
              disabled
              className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border-b-4 border-slate-300 bg-slate-200 px-5 py-2.5 text-sm font-extrabold text-slate-500"
            >
              Lanjut ke Soal Logika
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              playNodeClickSound(soundMuted);
              setStage("logic");
            }}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            Lanjut ke 4 Soal Logika
            <ChevronRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
