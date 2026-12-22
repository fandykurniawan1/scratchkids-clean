import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import {
  PROFESSION_LOGIC_QUESTIONS,
  PROFESSION_TRACKS,
  type ProfessionPattern,
  type ProfessionTrack,
} from "@/data/logicData";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface JalurProfesiMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

interface Point {
  x: number;
  y: number;
}

const LOGIC_BADGE_STYLE: Record<string, string> = {
  "Cek Pola Sama": "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
  "Aturan Loop": "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
  "Cek Fakta": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  "Aturan DAN": "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
};

function buildPatternPoints(pattern: ProfessionPattern): Point[] {
  const startX = 52;
  const endX = 532;
  const cycles = 6;
  const stepW = (endX - startX) / cycles; // 80px per cycle
  const topY = 32;
  const botY = 104;

  const vertices: Point[] = [];
  if (pattern === "square") {
    vertices.push({ x: startX, y: botY });
    for (let i = 0; i < cycles; i++) {
      const x0 = startX + i * stepW;
      const xMid = x0 + stepW * 0.5;
      const xEnd = x0 + stepW;
      vertices.push({ x: xMid, y: botY });
      vertices.push({ x: xMid, y: topY });
      vertices.push({ x: xEnd, y: topY });
      vertices.push({ x: xEnd, y: botY });
    }
  } else {
    // 6-valley zig-zag: start top -> down-right -> up-right
    vertices.push({ x: startX, y: topY });
    for (let i = 0; i < cycles; i++) {
      const x0 = startX + i * stepW;
      const xMid = x0 + stepW * 0.5;
      const xEnd = x0 + stepW;
      vertices.push({ x: xMid, y: botY });
      vertices.push({ x: xEnd, y: topY });
    }
  }

  // Subdivide segments into ~36 dense waypoints for smooth hit detection
  const dense: Point[] = [vertices[0]];
  for (let i = 0; i < vertices.length - 1; i++) {
    const a = vertices[i];
    const b = vertices[i + 1];
    const subSteps = pattern === "square" ? 2 : 3;
    for (let s = 1; s <= subSteps; s++) {
      dense.push({
        x: a.x + ((b.x - a.x) * s) / subSteps,
        y: a.y + ((b.y - a.y) * s) / subSteps,
      });
    }
  }
  return dense;
}

function pointsToSvgPath(pts: Point[]): string {
  if (pts.length === 0) return "";
  return pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

export function JalurProfesiMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: JalurProfesiMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [stage, setStage] = useState<"trace" | "logic">("trace");
  const [activeTrackIdx, setActiveTrackIdx] = useState(0);
  const [solvedTrackIds, setSolvedTrackIds] = useState<string[]>([]);
  const [visitedByTrack, setVisitedByTrack] = useState<Record<string, number[]>>({});
  const [isDrawing, setIsDrawing] = useState(false);
  const [demoProgress, setDemoProgress] = useState<number | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["jalur-profesi"] ?? 0,
  );

  // Stage 2: 4 Logic Questions
  const [logicIdx, setLogicIdx] = useState(0);
  const [selectedLogicId, setSelectedLogicId] = useState<string | null>(null);
  const [logicStatus, setLogicStatus] = useState<"idle" | "correct" | "wrong">("idle");

  const svgRef = useRef<SVGSVGElement | null>(null);
  const demoTimerRef = useRef<number | null>(null);

  const activeTrack: ProfessionTrack = PROFESSION_TRACKS[activeTrackIdx] ?? PROFESSION_TRACKS[0];
  const allTracksSolved = solvedTrackIds.length === PROFESSION_TRACKS.length;

  const trackPointsMap = useMemo(() => {
    const map: Record<string, Point[]> = {};
    for (const t of PROFESSION_TRACKS) {
      map[t.id] = buildPatternPoints(t.pattern);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
    };
  }, []);

  const activePoints = trackPointsMap[activeTrack.id] ?? [];
  const activeVisited = visitedByTrack[activeTrack.id] ?? [];
  const activeIsSolved = solvedTrackIds.includes(activeTrack.id);

  const markPointHit = (clientX: number, clientY: number) => {
    if (activeIsSolved || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = ((clientX - rect.left) / rect.width) * 600;
    const svgY = ((clientY - rect.top) / rect.height) * 140;

    // Wide touch tolerance (40 SVG units)
    const hitRadiusSq = 40 * 40;
    const newlyHit: number[] = [];

    activePoints.forEach((pt, idx) => {
      const dx = pt.x - svgX;
      const dy = pt.y - svgY;
      if (dx * dx + dy * dy <= hitRadiusSq) {
        newlyHit.push(idx);
      }
    });

    if (newlyHit.length === 0) return;

    setVisitedByTrack((prev) => {
      const curr = prev[activeTrack.id] ?? [];
      const mergedSet = new Set([...curr, ...newlyHit]);
      const merged = Array.from(mergedSet).sort((a, b) => a - b);

      const pct = merged.length / activePoints.length;
      const reachedEnd = merged.includes(activePoints.length - 1) && pct >= 0.55;

      if ((pct >= 0.8 || reachedEnd) && !solvedTrackIds.includes(activeTrack.id)) {
        playNodeClickSound(soundMuted);
        const nextSolved = [...solvedTrackIds, activeTrack.id];
        setSolvedTrackIds(nextSolved);
        setScore((s) => s + 100 * combo);
        setCombo((c) => c + 1);
        setIsDrawing(false);

        if (nextSolved.length < PROFESSION_TRACKS.length) {
          window.setTimeout(() => {
            const nextIdx = PROFESSION_TRACKS.findIndex((t) => !nextSolved.includes(t.id));
            if (nextIdx !== -1) setActiveTrackIdx(nextIdx);
          }, 750);
        }
      }

      return { ...prev, [activeTrack.id]: merged };
    });
  };

  const handlePlayDemo = () => {
    if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
    if (prefersReducedMotion) {
      setDemoProgress(activePoints.length - 1);
      window.setTimeout(() => setDemoProgress(null), 900);
      return;
    }

    let step = 0;
    setDemoProgress(0);
    demoTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step >= activePoints.length) {
        if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
        demoTimerRef.current = null;
        setDemoProgress(null);
      } else {
        setDemoProgress(step);
      }
    }, 35);
  };

  // Traced segment string based on max continuous or visited points
  const maxVisitedIdx =
    activeIsSolved
      ? activePoints.length - 1
      : activeVisited.length > 0
        ? Math.max(...activeVisited)
        : -1;

  const tracedPathD =
    maxVisitedIdx >= 0 ? pointsToSvgPath(activePoints.slice(0, maxVisitedIdx + 1)) : "";
  const fullGuidePathD = pointsToSvgPath(activePoints);
  const startPt = activePoints[0] ?? { x: 52, y: 70 };
  const endPt = activePoints[activePoints.length - 1] ?? { x: 532, y: 70 };
  const demoPt =
    demoProgress !== null && activePoints[demoProgress] ? activePoints[demoProgress] : null;

  // Stage 2 handlers
  const currentLogicQ = PROFESSION_LOGIC_QUESTIONS[logicIdx];
  const isLastLogic = logicIdx === PROFESSION_LOGIC_QUESTIONS.length - 1;

  const handleCheckLogic = () => {
    if (!selectedLogicId || logicStatus === "correct" || !currentLogicQ) return;
    if (selectedLogicId === currentLogicQ.correctOptionId) {
      playNodeClickSound(soundMuted);
      setLogicStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => c + 1);
      if (isLastLogic) {
        const saved = saveGameBestScore("jalur-profesi", nextScore);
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
      const saved = saveGameBestScore("jalur-profesi", score);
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
        {/* Top Summary of 4 Professions */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PROFESSION_TRACKS.map((t) => (
            <div
              key={t.id}
              className={`flex flex-col items-center rounded-xl border bg-gradient-to-b p-2 text-center ${t.cardBg}`}
            >
              <div className="flex items-center gap-1.5 text-xl">
                <span>{t.characterEmoji}</span>
                <span>{t.vehicleEmoji}</span>
              </div>
              <span className="mt-1 text-[11px] font-extrabold text-slate-800">{t.title}</span>
              <span className="text-[10px] font-bold text-slate-600">{t.patternLabel}</span>
            </div>
          ))}
        </div>

        {/* Stepper */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <span>
              Tahap 2 • Soal Logika {logicIdx + 1} / {PROFESSION_LOGIC_QUESTIONS.length}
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
            {PROFESSION_LOGIC_QUESTIONS.map((item, i) => (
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

        {/* Question Card */}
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

        {/* Feedback */}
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

        {/* Closing Python Loop Banner when final question solved */}
        {isFinalCorrect && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 p-4 text-indigo-950">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 size-5 shrink-0 text-indigo-600" />
              <p className="text-xs leading-relaxed font-semibold sm:text-sm">
                Hebat! Menggambar garis yang berulang seperti kotak atau zig-zag sama seperti
                menulis Loop (
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                  for i in range(6):
                </code>
                ) di Python!
              </p>
            </div>
          </div>
        )}

        {/* Sticky Primary CTA */}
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

  // STAGE 1: INTERACTIVE TRACING
  return (
    <div className="space-y-4">
      {/* Progress & Score Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {solvedTrackIds.length} / {PROFESSION_TRACKS.length} Jalur Profesi Tuntas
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

      {/* 4 Profession Selector Pills */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PROFESSION_TRACKS.map((t, idx) => {
          const isSolved = solvedTrackIds.includes(t.id);
          const isCurrent = idx === activeTrackIdx;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTrackIdx(idx);
                setDemoProgress(null);
              }}
              className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 px-2.5 py-2 text-xs font-extrabold transition ${
                isSolved
                  ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                  : isCurrent
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
              }`}
            >
              <span className="text-lg">{t.characterEmoji}</span>
              <span className="truncate">{t.title}</span>
              {isSolved && <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />}
            </button>
          );
        })}
      </div>

      {/* Active Tracing Canvas Card */}
      <div className={`rounded-2xl border-2 bg-gradient-to-b p-4 shadow-sm ${activeTrack.cardBg}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-3xl sm:text-4xl">{activeTrack.characterEmoji}</span>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">{activeTrack.title}</h3>
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${activeTrack.badgeClass}`}
              >
                {activeTrack.patternLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePlayDemo}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-extrabold text-indigo-700 shadow-xs transition hover:bg-indigo-50"
          >
            <Play className="size-3.5 fill-indigo-600" />
            Tampilkan Animasi
          </button>
        </div>

        {/* Interactive SVG Tracing Area (touch-action: none ONLY here) */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-inner">
          <svg
            ref={svgRef}
            viewBox="0 0 600 140"
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              if (activeIsSolved) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDrawing(true);
              markPointHit(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!isDrawing || activeIsSolved) return;
              markPointHit(e.clientX, e.clientY);
            }}
            onPointerUp={() => setIsDrawing(false)}
            onPointerCancel={() => setIsDrawing(false)}
            className="h-36 w-full cursor-crosshair select-none sm:h-44"
          >
            {/* Dashed gray guide path */}
            <path
              d={fullGuidePathD}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="6"
              strokeDasharray="8 8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Thick glowing traced path */}
            {tracedPathD && (
              <path
                d={tracedPathD}
                fill="none"
                stroke={activeTrack.hex}
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.9"
              />
            )}

            {/* Demo animation guide dot */}
            {demoPt && (
              <circle
                cx={demoPt.x}
                cy={demoPt.y}
                r="10"
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth="3"
              />
            )}

            {/* Glowing MULAI dot on left */}
            <circle
              cx={startPt.x}
              cy={startPt.y}
              r="11"
              fill={activeTrack.hex}
              stroke="#FFFFFF"
              strokeWidth="3"
            />
            <text
              x={startPt.x}
              y={startPt.y + 24}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#475569"
            >
              MULAI
            </text>

            {/* Target Vehicle on right */}
            <g
              transform={`translate(${endPt.x + 22}, ${endPt.y})`}
              className="transition-transform duration-500"
            >
              <circle
                cx="0"
                cy="0"
                r="22"
                fill={activeIsSolved ? "#DCFCE7" : "#F1F5F9"}
                stroke={activeIsSolved ? "#22C55E" : "#CBD5E1"}
                strokeWidth="2.5"
              />
              <text x="0" y="9" textAnchor="middle" fontSize="26">
                {activeTrack.vehicleEmoji}
              </text>
            </g>
          </svg>
        </div>

        {activeIsSolved && (
          <div className="mt-2.5 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
              <CheckCircle2 className="size-4 text-emerald-600" />
              Hebat! {activeTrack.vehicleName} meluncur!
            </span>
          </div>
        )}
      </div>

      {/* Sticky Primary CTA for Stage 1 */}
      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {!allTracksSolved ? (
          <div className="space-y-1">
            <p className="text-center text-xs font-semibold text-slate-500">
              Tarik garis dari titik MULAI ke {activeTrack.vehicleName} (selesaikan semua 4 jalur)!
            </p>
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
