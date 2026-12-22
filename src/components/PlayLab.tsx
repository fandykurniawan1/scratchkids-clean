import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Crown,
  Eye,
  HelpCircle,
  Lock,
  RotateCcw,
  Sparkles,
  Star,
  Terminal,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import {
  LEVELS,
  fruitWeightTable,
  getCodeItem,
  getQuestionsByLevel,
  schoolCodeTable,
  type ChoiceOption,
  type LevelId,
} from "@/data/logicData";
import type { ProgressState } from "@/hooks/useProgress";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeTableBar } from "@/components/CodeTableBar";
import { SchoolCodeMission } from "@/components/SchoolCodeMission";
import { SchoolLogicMission } from "@/components/SchoolLogicMission";
import { FondasiLogikaMission } from "@/components/FondasiLogikaMission";
import { FruitScaleMission } from "@/components/FruitScaleMission";
import { JalanAngkaMission } from "@/components/JalanAngkaMission";
import { SchoolCombinedMission } from "@/components/SchoolCombinedMission";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { SagaBackground } from "@/components/saga/SagaBackground";
import { SagaMascot } from "@/components/saga/SagaMascot";
import { ZONES, buildSmoothRoadPath } from "@/components/saga/sagaConfig";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";
// Ubah ke true saat ingin mengecek koordinat x, y (%) dengan mengklik area peta Zona 1
const DEBUG_SHOW_COORDS = false;

// 12 partikel cahaya / serbuk sari lembut di seluruh lebar peta Zona 1
const GARDEN_PARTICLES = [
  { left: "6%", top: "78%", size: 6, dur: "8.5s", delay: "0s" },
  { left: "13%", top: "52%", size: 5, dur: "10s", delay: "1.4s" },
  { left: "19%", top: "86%", size: 7, dur: "9.2s", delay: "2.8s" },
  { left: "28%", top: "64%", size: 5, dur: "11s", delay: "0.7s" },
  { left: "37%", top: "90%", size: 6, dur: "8.8s", delay: "3.5s" },
  { left: "46%", top: "72%", size: 4, dur: "9.6s", delay: "1.9s" },
  { left: "58%", top: "84%", size: 6, dur: "10.4s", delay: "0.4s" },
  { left: "67%", top: "58%", size: 5, dur: "8.9s", delay: "2.2s" },
  { left: "76%", top: "88%", size: 7, dur: "9.8s", delay: "1.1s" },
  { left: "84%", top: "66%", size: 5, dur: "10.8s", delay: "3.1s" },
  { left: "91%", top: "80%", size: 6, dur: "9.1s", delay: "0.9s" },
  { left: "95%", top: "48%", size: 4, dur: "11.2s", delay: "2.5s" },
];

interface PlayLabProps {
  initialLevel: LevelId;
  progress: ProgressState;
  onRecordAnswer: (
    level: LevelId,
    questionId: string,
    isCorrect: boolean,
    wrongAttemptsInRun?: number,
  ) => void;
  onRecordRetry: (level: LevelId) => void;
  onChangeZone?: (zone: LevelId) => void;
  onOpenParentReport: () => void;
}

export function PlayLab({
  initialLevel,
  progress,
  onRecordAnswer,
  onRecordRetry,
  onChangeZone,
  onOpenParentReport,
}: PlayLabProps) {
  const [activeZone, setActiveZoneState] = useState<LevelId>(progress.activeZone || initialLevel);
  const [openQuestionIdx, setOpenQuestionIdx] = useState<number | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [answerStatus, setAnswerStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [wrongAttemptsInRun, setWrongAttemptsInRun] = useState(0);
  const [lockedToast, setLockedToast] = useState<string | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [rewardBurst, setRewardBurst] = useState<{ active: boolean; key: number; label: string }>({
    active: false,
    key: 0,
    label: "",
  });
  const [debugCoord, setDebugCoord] = useState<{ x: number; y: number } | null>(null);

  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveZoneState(progress.activeZone || initialLevel);
  }, [initialLevel, progress.activeZone]);

  useEffect(() => {
    if (openQuestionIdx === null) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [openQuestionIdx]);

  const zone = ZONES[activeZone];
  const levelQuestions = useMemo(() => getQuestionsByLevel(activeZone), [activeZone]);
  const currentLevelProgress = progress.levels[activeZone];
  const solvedCount = currentLevelProgress.solvedIds.length;
  const totalCount = levelQuestions.length;

  const accuracyPct =
    currentLevelProgress.attempts > 0
      ? Math.round((currentLevelProgress.correctAttempts / currentLevelProgress.attempts) * 100)
      : 100;

  const isNodeCompleted = (missionId: string) => currentLevelProgress.solvedIds.includes(missionId);

  const isNodeUnlocked = (idx: number): boolean => {
    if (idx === 0) return true;
    const current = levelQuestions[idx];
    const prev = levelQuestions[idx - 1];
    if (!current || !prev) return false;
    return isNodeCompleted(current.id) || isNodeCompleted(prev.id);
  };

  // Determine active node:
  // 1) If user just completed a mission (lastCompletedId), prioritize the next unlocked unsolved node
  // 2) Otherwise, pick the earliest unlocked unsolved node
  // 3) Fallback to last node if all unlocked/unsolved are done
  const activeNodeIdx = useMemo(() => {
    const lastId = progress.lastCompletedIds?.[activeZone];
    if (lastId) {
      const lastIdx = levelQuestions.findIndex((q) => q.id === lastId);
      if (lastIdx !== -1 && lastIdx + 1 < levelQuestions.length) {
        const nextIdx = lastIdx + 1;
        const nextQ = levelQuestions[nextIdx];
        if (nextQ && isNodeUnlocked(nextIdx) && !isNodeCompleted(nextQ.id)) {
          return nextIdx;
        }
      }
    }

    const earliestUnlockedUnsolved = levelQuestions.findIndex(
      (q, idx) => isNodeUnlocked(idx) && !isNodeCompleted(q.id),
    );
    return earliestUnlockedUnsolved === -1
      ? Math.max(0, levelQuestions.length - 1)
      : earliestUnlockedUnsolved;
  }, [levelQuestions, currentLevelProgress.solvedIds, progress.lastCompletedIds, activeZone]);

  const roadPathD = useMemo(
    () =>
      buildSmoothRoadPath(
        zone.nodes.map((n) => ({ xPct: n.xPct, yPct: n.yPct })),
        400,
        zone.svgHeight,
      ),
    [zone.nodes, zone.svgHeight],
  );

  const toggleMute = () => {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelectZone = (lvl: LevelId) => {
    playNodeClickSound(soundMuted);
    setActiveZoneState(lvl);
    onChangeZone?.(lvl);
    setOpenQuestionIdx(null);
    setLockedToast(null);
  };

  const handleNodeClick = (idx: number, isLocked: boolean) => {
    if (isLocked) {
      playLockedSound(soundMuted);
      setLockedToast("Selesaikan misi sebelumnya dulu ya!");
      window.setTimeout(() => {
        setLockedToast((curr) =>
          curr === "Selesaikan misi sebelumnya dulu ya!" ? null : curr,
        );
      }, 2200);
      return;
    }

    playNodeClickSound(soundMuted);
    setOpenQuestionIdx(idx);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");
    setWrongAttemptsInRun(0);
  };

  const currentQuestion =
    openQuestionIdx !== null ? (levelQuestions[openQuestionIdx] ?? null) : null;

  const handleSubmitChoice = (choice: ChoiceOption) => {
    if (!currentQuestion || answerStatus === "correct") return;

    const isCorrect = choice.id === currentQuestion.correctChoiceId;
    setSelectedChoiceId(choice.id);
    setAnswerStatus(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
    } else {
      setWrongAttemptsInRun((c) => c + 1);
      onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
    }
  };

  const handleRetryQuestion = () => {
    onRecordRetry(activeZone);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");
  };

  const handleFinishMission = () => {
    if (openQuestionIdx === null) return;
    const isBossNode = zone.nodes[openQuestionIdx]?.isBoss;
    const earnedStars = wrongAttemptsInRun <= 0 ? 3 : wrongAttemptsInRun === 1 ? 2 : 1;

    // Close modal first, then smoothly scroll to the next node after 150ms
    const nextIdx = Math.min(openQuestionIdx + 1, levelQuestions.length - 1);
    setOpenQuestionIdx(null);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");

    playWinSound(soundMuted, isBossNode);
    setRewardBurst((prev) => ({
      active: true,
      key: prev.key + 1,
      label: isBossNode
        ? `Boss Tuntas! Lencana ${zone.badgeName} Terbuka!`
        : `Misi Selesai! +${earnedStars} Bintang Peta`,
    }));

    window.setTimeout(() => {
      nodeRefs.current[nextIdx]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  };

  const renderChoiceVisual = (choice: ChoiceOption) => {
    if (!choice.codeItemIds || choice.codeItemIds.length === 0) return null;

    return (
      <div className="mb-2 flex items-center justify-center gap-1.5">
        {choice.codeItemIds.map((itemId, idx) => {
          const item = getCodeItem(itemId);
          if (!item) return null;
          return (
            <span key={`${choice.id}-${itemId}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && (
                <span className="text-xs font-extrabold text-slate-400">
                  {choice.label.includes("-") ? "−" : "+"}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-xl bg-white px-2 py-1 shadow-xs ring-1 ring-slate-200">
                <CodeIcon item={item} size="sm" />
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  const activeMascotMeta = zone.nodes[activeNodeIdx] ?? zone.nodes[0];

  return (
    <div className="space-y-3 pb-8 sm:space-y-3.5 sm:pb-10">
      {/* 3D REWARD STAR OVERLAY */}
      <RewardStar3D
        key={rewardBurst.key}
        active={rewardBurst.active}
        label={rewardBurst.label}
        onComplete={() => setRewardBurst((prev) => ({ ...prev, active: false }))}
      />

      {/* LOCKED NODE TOAST */}
      {lockedToast && (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
            <Lock className="size-3.5 text-amber-400" />
            <span>{lockedToast}</span>
          </div>
        </div>
      )}

      {/* FLOATING ZONE HEADER (scrolls naturally on mobile, sticky on sm+ desktop) */}
      <header className="rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-md backdrop-blur-md sm:sticky sm:top-[68px] sm:z-30 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide sm:px-3 sm:text-[11px] ${zone.pillBg} ${zone.pillText}`}
              >
                {zone.badgePill}
              </span>
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 sm:px-2.5 sm:text-[11px]">
                {zone.targetLabel}
                {currentLevelProgress.attempts > 0 ? ` (${accuracyPct}%)` : ""}
              </span>
            </div>
            <h1 className="text-lg font-extrabold text-slate-900 sm:text-2xl">{zone.title}</h1>
            <p className="text-xs leading-snug text-slate-600 sm:text-sm">{zone.subtitle}</p>
          </div>

          {/* Right Progress Pills + Sound Toggle */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs">
              <CheckCircle2 className="size-3.5" />
              <span>
                {solvedCount}/{totalCount} Tuntas
              </span>
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs">
              <Star className="size-3.5 fill-amber-400 text-amber-500" />
              <span>{progress.stars}</span>
            </span>

            <button
              type="button"
              onClick={toggleMute}
              title={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
              aria-label={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100"
            >
              {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </div>

        {/* QUICK ZONE SWITCHER TABS */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-3.5 sm:gap-2">
          {LEVELS.map((lvl) => {
            const z = ZONES[lvl.id];
            const isSelected = activeZone === lvl.id;
            const isCompleted = progress.levels[lvl.id].completed;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectZone(lvl.id)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-all duration-200 sm:text-sm ${
                  isSelected
                    ? z.tabActiveClass
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                <span aria-hidden="true">{z.badgeEmoji}</span>
                <span className="truncate">Zona {lvl.id}</span>
                {isCompleted && (
                  <CheckCircle2
                    className={`size-3.5 shrink-0 ${isSelected ? "text-white" : "text-emerald-600"}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* SAGA MAP WORLD */}
      <section
        className={
          activeZone === 1
            ? "relative w-full overflow-hidden rounded-2xl shadow-xl sm:rounded-3xl"
            : `relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b ${zone.bgGradient} px-2 py-5 shadow-inner sm:rounded-3xl sm:px-8 sm:py-8`
        }
      >
        {activeZone === 1 ? (
          <>
            {/* Ambient full-width blurred backdrop */}
            <img
              src="/maps/zona1-taman.jpg.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-105 select-none object-cover blur-md brightness-95 saturate-110"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-emerald-950/10 via-transparent to-emerald-950/20"
            />
            {/* Floating garden pollen / light particles across full card width */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {GARDEN_PARTICLES.map((p, i) => (
                <span
                  key={i}
                  style={
                    {
                      left: p.left,
                      top: p.top,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      animationDelay: p.delay,
                      "--dur": p.dur,
                    } as React.CSSProperties
                  }
                  className="animate-float-particle absolute rounded-full bg-amber-100/80 shadow-[0_0_8px_rgba(254,243,199,0.9)]"
                />
              ))}
            </div>
          </>
        ) : (
          <SagaBackground zoneId={activeZone} />
        )}

        {/* Synchronized Responsive Map Canvas */}
        <div
          style={activeZone === 1 ? undefined : { aspectRatio: `400 / ${zone.svgHeight}` }}
          onClick={(e) => {
            if (!DEBUG_SHOW_COORDS) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
            const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
            setDebugCoord({ x, y });
          }}
          className={
            activeZone === 1
              ? "relative mx-auto aspect-[9/16] w-full max-w-[540px] sm:max-w-[580px] lg:max-w-[640px]"
              : "relative mx-auto w-full max-w-[500px]"
          }
        >
          {DEBUG_SHOW_COORDS && debugCoord && (
            <div className="pointer-events-none absolute top-3 left-3 z-30 rounded-full bg-slate-900/90 px-3 py-1 font-mono text-xs font-bold text-amber-300 shadow">
              x: {debugCoord.x}, y: {debugCoord.y}
            </div>
          )}

          {activeZone === 1 ? (
            <img
              src="/maps/zona1-taman.jpg.webp"
              alt="Peta Zona 1 Taman Hijau"
              className="pointer-events-none h-full w-full select-none object-cover [mask-image:linear-gradient(to_right,transparent_0%,black_15%,black_85%,transparent_100%)]"
            />
          ) : (
            /* Winding S-Curve Road SVG for Zona 2 & Zona 3 */
            <svg
              viewBox={`0 0 400 ${zone.svgHeight}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Outer dark border */}
              <path
                d={roadPathD}
                fill="none"
                stroke={zone.roadOuterColor}
                strokeWidth={44}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
              />
              {/* Main bright road */}
              <path
                d={roadPathD}
                fill="none"
                stroke={zone.roadInnerColor}
                strokeWidth={34}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* White dashed center line */}
              <path
                d={roadPathD}
                fill="none"
                stroke="rgba(255,255,255,0.88)"
                strokeWidth={4}
                strokeDasharray="12 14"
                strokeLinecap="round"
              />
            </svg>
          )}

          {/* Moving Mascot Character cleanly beside active node (never overlapping LANJUT!) */}
          <div
            style={{
              left: `${activeMascotMeta.xPct}%`,
              top: `${activeMascotMeta.yPct}%`,
            }}
            className={`pointer-events-none absolute z-20 flex -translate-y-[65%] flex-col items-center transition-all duration-700 ease-out ${
              activeMascotMeta.xPct > 55 ? "-translate-x-[170%]" : "translate-x-[70%]"
            }`}
          >
            <div className="animate-float">
              <SagaMascot />
            </div>
            {/* Soft oval shadow beneath mascot */}
            <span className="-mt-1 h-2 w-8 rounded-full bg-emerald-950/25 blur-[2px]" />
          </div>

          {/* Mission Nodes */}
          {levelQuestions.map((q, idx) => {
            const nodeMeta = zone.nodes[idx] ?? {
              shortTitle: q.categoryTag,
              xPct: 50,
              yPct: 50,
            };
            const isSolved = isNodeCompleted(q.id);
            const isUnlocked = isNodeUnlocked(idx);
            const isActive = idx === activeNodeIdx && !isSolved;
            const isLocked = !isUnlocked;
            const isBoss = Boolean(nodeMeta.isBoss);
            const starsForNode = isSolved ? (progress.nodeStars[q.id] ?? 3) : 0;
            const nodeNumber = String(idx + 1).padStart(2, "0");

            return (
              <div
                key={q.id}
                style={{
                  left: `${nodeMeta.xPct}%`,
                  top: `${nodeMeta.yPct}%`,
                }}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${
                  isActive ? "z-20" : "z-10 hover:z-30"
                }`}
              >
                {/* Floating "LANJUT!" pill for active node */}
                {isActive && (
                  <span className="animate-float mb-1 rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white shadow-md ring-2 ring-white">
                    LANJUT!
                  </span>
                )}

                {/* 1-3 Golden Stars curved cleanly along top edge (no dark capsule) */}
                {isSolved && (
                  <div className="mb-0.5 flex items-end gap-0.5 drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
                    {[1, 2, 3].map((starIdx) => (
                      <Star
                        key={starIdx}
                        className={`size-3.5 ${
                          starIdx === 1
                            ? "-rotate-12 translate-y-1"
                            : starIdx === 2
                              ? "size-4 -translate-y-0.5"
                              : "rotate-12 translate-y-1"
                        } ${
                          starIdx <= starsForNode
                            ? "fill-amber-400 text-amber-500"
                            : "fill-slate-300/60 text-slate-400/70"
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="relative flex items-center justify-center">
                  {/* Soft ripple glow behind active node */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="animate-ripple-glow pointer-events-none absolute -inset-2.5 rounded-full bg-amber-400/60"
                    />
                  )}

                  <button
                    ref={(el) => {
                      nodeRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => handleNodeClick(idx, isLocked)}
                    title={
                      isLocked
                        ? "Selesaikan misi sebelumnya dulu ya!"
                        : `${nodeNumber} • ${nodeMeta.shortTitle}`
                    }
                    className={`group relative z-20 flex min-h-[52px] min-w-[52px] cursor-pointer scroll-mt-24 scroll-mb-24 items-center justify-center overflow-hidden rounded-full border-b-[5px] font-display font-extrabold shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:scale-110 active:translate-y-1 active:scale-95 active:border-b-2 ${
                      isBoss ? "size-[60px] sm:size-[74px]" : "size-[54px] sm:size-15"
                    } ${
                      isLocked
                        ? "cursor-not-allowed border-b-slate-500 bg-gradient-to-b from-slate-200 to-slate-300 text-slate-500 opacity-90 ring-4 ring-white/80"
                        : isActive
                          ? "border-b-orange-700 bg-gradient-to-b from-orange-400 to-amber-500 text-white shadow-xl ring-4 ring-orange-200"
                          : isBoss
                            ? "border-b-amber-700 bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 ring-4 ring-amber-100"
                            : "border-b-emerald-700 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white ring-4 ring-white"
                    }`}
                  >
                    {/* Glossy curved glass highlight on top of 3D button */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-white/45 blur-[0.5px]"
                    />

                    {/* Boss diagonal shimmer */}
                    {isBoss && !isLocked && (
                      <span
                        aria-hidden="true"
                        className="animate-boss-shimmer pointer-events-none absolute -inset-y-4 left-0 w-6 bg-white/50 blur-[1px]"
                      />
                    )}

                    {isLocked ? (
                      <div className="relative z-10 flex flex-col items-center">
                        <Lock className="size-4 sm:size-5" />
                        <span className="text-[10px] font-bold">{nodeNumber}</span>
                      </div>
                    ) : isBoss ? (
                      <div className="relative z-10 flex flex-col items-center">
                        <Crown className="size-5 sm:size-6" />
                        <span className="text-[10px] font-extrabold">BOSS</span>
                      </div>
                    ) : (
                      <div className="relative z-10 flex flex-col items-center">
                        <span className="text-base leading-none sm:text-lg">{nodeNumber}</span>
                        {isSolved && <Check className="mt-0.5 size-3.5 stroke-[3]" />}
                      </div>
                    )}
                  </button>
                </div>

                {/* White semi-transparent pill title below node */}
                <span className="mt-1 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-center text-[10px] leading-tight font-bold text-slate-800 shadow-sm ring-1 ring-slate-200/70 backdrop-blur-sm sm:px-2.5 sm:text-[10.5px]">
                  {nodeMeta.shortTitle}
                </span>
              </div>
            );
          })}
        </div>

        {/* ZONE COMPLETION BANNER */}
        {currentLevelProgress.completed && (
          <div className="relative z-10 mx-4 mt-4 mb-6 max-w-xl rounded-3xl border border-emerald-200 bg-white/95 p-5 text-center shadow-md sm:mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-700">
              <Award className="size-4" />
              <span>Lencana Terbuka: {zone.badgeName}</span>
              <span aria-hidden="true">{zone.badgeEmoji}</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-slate-700">
              Semua misi di zona ini telah tuntas! Kamu boleh mengulang misi mana saja untuk meraih
              3 bintang, atau lanjut ke zona berikutnya.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {activeZone < 3 ? (
                <button
                  type="button"
                  onClick={() => handleSelectZone((activeZone + 1) as LevelId)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 sm:text-sm"
                >
                  Lanjut ke Zona {activeZone + 1}
                  <ChevronRight className="size-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenParentReport}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
                >
                  Lihat Laporan Perkembangan
                  <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* INTERACTIVE MISSION MODAL */}
      {currentQuestion && openQuestionIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mission-modal-title"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/55 p-2 backdrop-blur-xs sm:items-center sm:p-6"
        >
          <div className="my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl">
            {/* Modal Header (Always Visible / Sticky) */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3.5 pt-3 pb-2.5 sm:gap-3 sm:px-7 sm:pt-5 sm:pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold ${zone.pillBg} ${zone.pillText}`}
                >
                  Misi {String(openQuestionIdx + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {currentQuestion.categoryTag}
                </span>
                {zone.nodes[openQuestionIdx]?.isBoss && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                    <Sparkles className="size-3.5" />
                    Misi Boss
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOpenQuestionIdx(null)}
                aria-label="Tutup misi"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div
              ref={modalBodyRef}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3.5 py-3 sm:space-y-5 sm:px-7 sm:py-5"
            >

            {/* Always-available Code Table inside modal (hidden for number-road which has its own track cheat sheet) */}
            {currentQuestion.type !== "number-road" && (
              <CodeTableBar
                showPythonKeys={activeZone === 3}
                enableSparkle={
                  currentQuestion.type !== "fondasi-quiz" && currentQuestion.type !== "fruit-scale"
                }
                items={
                  currentQuestion.type === "school-combined" ||
                  currentQuestion.type === "school-code-fill" ||
                  currentQuestion.type === "school-logic-quiz"
                    ? schoolCodeTable
                    : currentQuestion.type === "fruit-scale"
                      ? fruitWeightTable
                      : undefined
                }
                title={
                  currentQuestion.type === "school-combined" ||
                  currentQuestion.type === "school-code-fill" ||
                  currentQuestion.type === "school-logic-quiz"
                    ? "Tabel Kode Alat Sekolah 1–9"
                    : currentQuestion.type === "fruit-scale"
                      ? "Tabel Berat Buah"
                      : undefined
                }
              />
            )}

            {/* Question Prompt */}
            <div className="space-y-3">
              <h2
                id="mission-modal-title"
                className="text-lg font-bold leading-snug text-slate-900 sm:text-2xl"
              >
                {currentQuestion.prompt}
              </h2>

              {currentQuestion.contextBox && (
                <div className="flex items-start gap-2 rounded-2xl bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 ring-1 ring-indigo-100">
                  <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                  <p>{currentQuestion.contextBox}</p>
                </div>
              )}
            </div>

            {/* ZONA 3 DUAL-VIEW: Visual Conditions Left + Dark Python Code Right */}
            {activeZone === 3 &&
              currentQuestion.visualConditions &&
              currentQuestion.pythonCode && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                      <Eye className="size-4" />
                      Kartu Kondisi Visual
                    </div>
                    <div className="space-y-2">
                      {currentQuestion.visualConditions.map((cond) => (
                        <div
                          key={cond.label}
                          className="rounded-xl border border-indigo-100 bg-white p-3 shadow-xs"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">
                            {cond.label}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-800">
                            {cond.expression}
                          </p>
                          {cond.hint && <p className="mt-1 text-xs text-slate-500">{cond.hint}</p>}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between overflow-hidden rounded-2xl bg-slate-900 p-4 text-slate-100 shadow-md">
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-300">
                          <Terminal className="size-3.5" />
                          misi_logika.py
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                          Python 3
                        </span>
                      </div>
                      <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300 sm:text-sm">
                        <code>{currentQuestion.pythonCode}</code>
                      </pre>
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-800/80 px-3 py-2 text-[11px] text-slate-300">
                      <span className="font-semibold text-sky-300">Ingat:</span>{" "}
                      <code className="text-amber-300">kode[&quot;nama&quot;]</code> mengambil
                      angka dari tabel kode 1–9 di atas.
                    </div>
                  </div>
                </div>
              )}

            {/* Answer Choices OR Interactive Multi-Step Missions */}
            {currentQuestion.type === "fondasi-quiz" ? (
              <FondasiLogikaMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                  handleFinishMission();
                }}
              />
            ) : currentQuestion.type === "school-combined" ? (
              <SchoolCombinedMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                  handleFinishMission();
                }}
              />
            ) : currentQuestion.type === "number-road" ? (
              <JalanAngkaMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  setAnswerStatus("correct");
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                }}
              />
            ) : currentQuestion.type === "fruit-scale" ? (
              <FruitScaleMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                  handleFinishMission();
                }}
              />
            ) : currentQuestion.type === "school-code-fill" ? (
              <SchoolCodeMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  setAnswerStatus("correct");
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                }}
              />
            ) : currentQuestion.type === "school-logic-quiz" ? (
              <SchoolLogicMission
                key={currentQuestion.id}
                soundMuted={soundMuted}
                onWrongAttempt={() => {
                  setWrongAttemptsInRun((c) => c + 1);
                  onRecordAnswer(activeZone, currentQuestion.id, false, wrongAttemptsInRun);
                }}
                onAllSolved={() => {
                  setAnswerStatus("correct");
                  onRecordAnswer(activeZone, currentQuestion.id, true, wrongAttemptsInRun);
                }}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {currentQuestion.choices.map((choice) => {
                  const isSelected = selectedChoiceId === choice.id;
                  const isCorrectChoice = choice.id === currentQuestion.correctChoiceId;

                  let buttonStyle =
                    "border-slate-200 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/40";
                  if (answerStatus === "correct" && isCorrectChoice) {
                    buttonStyle = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
                  } else if (answerStatus === "wrong" && isSelected) {
                    buttonStyle = "border-amber-500 bg-amber-50 ring-2 ring-amber-200";
                  } else if (isSelected) {
                    buttonStyle = "border-indigo-500 bg-indigo-50";
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={answerStatus === "correct"}
                      onClick={() => handleSubmitChoice(choice)}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition disabled:cursor-default ${buttonStyle}`}
                    >
                      {renderChoiceVisual(choice)}
                      <span
                        className={`text-base font-extrabold text-slate-900 ${
                          activeZone === 3 ? "font-mono text-lg" : ""
                        }`}
                      >
                        {choice.label}
                      </span>
                      {choice.sublabel && (
                        <span className="mt-0.5 text-xs font-medium text-slate-500">
                          {choice.sublabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Instant Feedback & Explanation */}
            {answerStatus !== "idle" && (
              <div
                className={`rounded-2xl border p-4 sm:p-5 ${
                  answerStatus === "correct"
                    ? "border-emerald-200 bg-emerald-50/80"
                    : "border-amber-200 bg-amber-50/80"
                }`}
              >
                <div className="flex items-start gap-3">
                  {answerStatus === "correct" ? (
                    <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 size-6 shrink-0 text-amber-600" />
                  )}

                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <h3
                        className={`text-base font-extrabold ${
                          answerStatus === "correct" ? "text-emerald-900" : "text-amber-900"
                        }`}
                      >
                        {answerStatus === "correct"
                          ? "Mantap! Jawabanmu Benar! 🎉"
                          : "Belum tepat, ini penjelasan logikanya — yuk coba lagi! 💡"}
                      </h3>
                      <p
                        className={`mt-1 text-sm leading-relaxed ${
                          answerStatus === "correct" ? "text-emerald-900/90" : "text-amber-900/90"
                        }`}
                      >
                        {currentQuestion.explanation}
                      </p>
                    </div>

                    {currentQuestion.evaluationSteps &&
                      currentQuestion.evaluationSteps.length > 0 && (
                        <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                            <Code2 className="size-4" />
                            Evaluasi Langkah demi Langkah
                          </p>
                          <ol className="space-y-1.5">
                            {currentQuestion.evaluationSteps.map((step, i) => (
                              <li
                                key={step}
                                className="flex items-start gap-2 font-mono text-xs text-slate-700"
                              >
                                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-sans text-[11px] font-bold text-indigo-700">
                                  {i + 1}
                                </span>
                                <span className="pt-0.5">{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {answerStatus === "wrong" && (
                        <button
                          type="button"
                          onClick={handleRetryQuestion}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600"
                        >
                          <RotateCcw className="size-3.5" />
                          Coba Jawab Lagi
                        </button>
                      )}

                      {answerStatus === "correct" && (
                        <button
                          type="button"
                          onClick={handleFinishMission}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                        >
                          Lanjut ke Peta
                          <ChevronRight className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
