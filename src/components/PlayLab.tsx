import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Compass,
  Crown,
  Eye,
  HelpCircle,
  Lightbulb,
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
  fruitWeightTable,
  getCodeItem,
  getQuestionsByLevel,
  schoolCodeTable,
  type ChoiceOption,
  type LevelId,
  type LogicQuestion,
} from "@/data/logicData";
import type { ProgressState } from "@/hooks/useProgress";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeTableBar } from "@/components/CodeTableBar";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { WorldAtmosphere3D } from "@/components/three/WorldAtmosphere3D";
import { SagaBackground } from "@/components/saga/SagaBackground";
import { SagaMascot } from "@/components/saga/SagaMascot";
import {
  ZONES,
  ZONA1_GRADE_NODE_LAYOUTS,
  ZONA2_GRADE_NODE_LAYOUTS,
  buildSmoothRoadPath,
} from "@/components/saga/sagaConfig";
import { FondasiLogikaMission } from "@/components/FondasiLogikaMission";
import { FruitScaleMission } from "@/components/FruitScaleMission";
import { JalanAngkaMission } from "@/components/JalanAngkaMission";
import { SchoolCombinedMission } from "@/components/SchoolCombinedMission";
import { SandiMobilKataMission } from "@/components/SandiMobilKataMission";
import { SandiCupcakeMission } from "@/components/SandiCupcakeMission";
import { ParkirMobilMission } from "@/components/ParkirMobilMission";
import { CariKembaranMission } from "@/components/CariKembaranMission";
import { JalurProfesiMission } from "@/components/JalurProfesiMission";
import { BentukLoopMission } from "@/components/BentukLoopMission";
import { PolaGarisMission } from "@/components/PolaGarisMission";
import { GelombangSinyalMission } from "@/components/GelombangSinyalMission";
import { OmbakLompatanMission } from "@/components/OmbakLompatanMission";
import { DekomposisiBangunMission } from "@/components/DekomposisiBangunMission";
import { GabungGridMission } from "@/components/GabungGridMission";
import { KoordinatTabelMission } from "@/components/KoordinatTabelMission";
import { RadarKoordinatMission } from "@/components/RadarKoordinatMission";
import { HitungObjekMission } from "@/components/HitungObjekMission";
import { DetektifBlokMission } from "@/components/DetektifBlokMission";
import { SandiSegitigaMission } from "@/components/SandiSegitigaMission";
import { PolaBertumbuhMission } from "@/components/PolaBertumbuhMission";
import { PolaBerulangMission } from "@/components/PolaBerulangMission";
import { PolaBintangKilauMission } from "@/components/PolaBintangKilauMission";
import { PolaBlokMission } from "@/components/PolaBlokMission";
import { PuzzleTepiMission } from "@/components/PuzzleTepiMission";
import { SusunGambarMission } from "@/components/SusunGambarMission";
import { UkurPanjangMission } from "@/components/UkurPanjangMission";
import { PolaBilanganNanasMission } from "@/components/PolaBilanganNanasMission";
import { PolaBilanganPirMission } from "@/components/PolaBilanganPirMission";
import { RantaiAngkaMission } from "@/components/RantaiAngkaMission";
import { TebakOperatorMission } from "@/components/TebakOperatorMission";
import { CariMainanMission } from "@/components/CariMainanMission";
import { GambarKodeMission } from "@/components/GambarKodeMission";
import { LogikaSuwitMission } from "@/components/LogikaSuwitMission";
import { CariTanpaPasanganMission } from "@/components/CariTanpaPasanganMission";
import { UrutanLapisanMission } from "@/components/UrutanLapisanMission";
import { TampakAtasMenaraMission } from "@/components/TampakAtasMenaraMission";
import { UrutkanHasilMission } from "@/components/UrutkanHasilMission";
import { HitungDaduMainanMission } from "@/components/HitungDaduMainanMission";
import { TimbanganAngkaMission } from "@/components/TimbanganAngkaMission";
import { AljabarBuahMission } from "@/components/AljabarBuahMission";
import { AljabarKueMission } from "@/components/AljabarKueMission";
import { AljabarGridMission } from "@/components/AljabarGridMission";
import { SetaraNilaiMission } from "@/components/SetaraNilaiMission";
import { PolaSegiTitikMission } from "@/components/PolaSegiTitikMission";
import { TimbanganBuahZ2Mission } from "@/components/TimbanganBuahZ2Mission";
import { PutarBendaMission } from "@/components/PutarBendaMission";
import { AljabarTamanMission } from "@/components/AljabarTamanMission";
import { TabelPolaAngkaMission } from "@/components/TabelPolaAngkaMission";
import { MatriksPanahMission } from "@/components/MatriksPanahMission";
import { TimbanganBentukMission } from "@/components/TimbanganBentukMission";
import { JejakPanahMission } from "@/components/JejakPanahMission";
import { GerakGridMission } from "@/components/GerakGridMission";
import { PutarBianglalaMission } from "@/components/PutarBianglalaMission";
import { RadarKoordinatPythonMission } from "@/components/RadarKoordinatPythonMission";
import { HitungObjekPythonMission } from "@/components/HitungObjekPythonMission";
import { SandiDictPythonMission } from "@/components/SandiDictPythonMission";
import { PolaBilanganPythonMission } from "@/components/PolaBilanganPythonMission";
import { TebakOperatorRantaiPythonMission } from "@/components/TebakOperatorRantaiPythonMission";
import { AlgoritmaArahMission } from "@/components/AlgoritmaArahMission";
import { SandiCuacaMission } from "@/components/SandiCuacaMission";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";
import {
  GRADE_MISSION_IDS,
  GRADE_Z2_MISSION_IDS,
  loadSelectedGrade,
  loadSelectedZ2Grade,
  saveSelectedGrade,
  saveSelectedZ2Grade,
  type GradeLevel,
} from "@/lib/gradeLevel";
import { GradeSelector } from "@/components/GradeSelector";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";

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
    gradeLevel?: GradeLevel,
  ) => void;
  onRecordRetry: (level: LevelId) => void;
  onChangeZone?: (zone: LevelId) => void;
  onOpenParentReport: () => void;
}

function renderHighlightedKeywords(text: string) {
  const parts = text.split(/\b(JIKA|MAKA|DAN|ATAU|BUKAN)\b/g);
  return parts.map((part, idx) => {
    if (part === "DAN") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-indigo-100 px-1.5 py-0.5 font-extrabold text-indigo-800 ring-1 ring-indigo-200"
        >
          DAN
        </span>
      );
    }
    if (part === "ATAU") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-sky-100 px-1.5 py-0.5 font-extrabold text-sky-800 ring-1 ring-sky-200"
        >
          ATAU
        </span>
      );
    }
    if (part === "BUKAN") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-rose-100 px-1.5 py-0.5 font-extrabold text-rose-800 ring-1 ring-rose-200"
        >
          BUKAN
        </span>
      );
    }
    if (part === "JIKA" || part === "MAKA") {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 font-extrabold text-amber-900 ring-1 ring-amber-200"
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function PlayLab({
  initialLevel,
  progress,
  onRecordAnswer,
  onRecordRetry,
  onChangeZone,
  onOpenParentReport,
}: PlayLabProps) {
  const [visibleZone, setVisibleZone] = useState<LevelId>(progress.activeZone || initialLevel || 1);
  const [openMissionId, setOpenMissionId] = useState<string | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [answerStatus, setAnswerStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [wrongAttemptsInRun, setWrongAttemptsInRun] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [highlightedTableIds, setHighlightedTableIds] = useState<number[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel>(() => loadSelectedGrade());
  const [selectedZ2Grade, setSelectedZ2Grade] = useState<GradeLevel>(() =>
    loadSelectedZ2Grade(),
  );
  const handleChangeGrade = (grade: GradeLevel) => {
    setSelectedGrade(grade);
    saveSelectedGrade(grade);
    setWrongAttemptsInRun(0);
  };
  const handleChangeZ2Grade = (grade: GradeLevel) => {
    setSelectedZ2Grade(grade);
    saveSelectedZ2Grade(grade);
    setWrongAttemptsInRun(0);
  };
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
  const [atmosphereBurstKey, setAtmosphereBurstKey] = useState(0);

  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<LevelId, HTMLElement | null>>({ 1: null, 2: null, 3: null });
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const hasAutoScrolledOnMount = useRef(false);

  // Ordered questions per zone (Level 1 adapts per selectedGrade)
  const z1Questions = useMemo(() => {
    const allL1 = getQuestionsByLevel(1);
    const byId = new Map(allL1.map((q) => [q.id, q]));
    return GRADE_MISSION_IDS[selectedGrade]
      .map((id) => byId.get(id))
      .filter((q): q is LogicQuestion => Boolean(q));
  }, [selectedGrade]);
  const z2Questions = useMemo(() => {
    const allL2 = getQuestionsByLevel(2);
    const byId = new Map(allL2.map((q) => [q.id, q]));
    return GRADE_Z2_MISSION_IDS[selectedZ2Grade]
      .map((id) => byId.get(id))
      .filter((q): q is LogicQuestion => Boolean(q));
  }, [selectedZ2Grade]);
  const z3Questions = useMemo(() => getQuestionsByLevel(3), []);

  // Continuous world progression order: Zona 1 -> Zona 2 -> Zona 3
  const worldMissions = useMemo(
    () => [...z1Questions, ...z2Questions, ...z3Questions],
    [z1Questions, z2Questions, z3Questions],
  );

  const isMissionCompleted = (q: LogicQuestion) =>
    q.level === 1
      ? (progress.gradeProgress?.[selectedGrade]?.solvedIds ?? []).includes(q.id)
      : q.level === 2
        ? (progress.z2GradeProgress?.[selectedZ2Grade]?.solvedIds ?? []).includes(q.id)
        : progress.levels[q.level].solvedIds.includes(q.id);

  // Active recommended node across the continuous world (all nodes are freely clickable)
  const activeWorldIdx = useMemo(() => {
    const z1Last = progress.gradeProgress?.[selectedGrade]?.lastCompletedId;
    const z2Last = progress.z2GradeProgress?.[selectedZ2Grade]?.lastCompletedId;
    const lastIds = [
      ...(z1Last ? [z1Last] : []),
      ...(z2Last ? [z2Last] : []),
      progress.lastCompletedIds?.[3],
    ].filter((id): id is string => typeof id === "string");
    for (let i = lastIds.length - 1; i >= 0; i--) {
      const lastIdx = worldMissions.findIndex((q) => q.id === lastIds[i]);
      if (lastIdx !== -1 && lastIdx + 1 < worldMissions.length) {
        const nextIdx = lastIdx + 1;
        if (!isMissionCompleted(worldMissions[nextIdx])) {
          return nextIdx;
        }
      }
    }

    const earliest = worldMissions.findIndex((q) => !isMissionCompleted(q));
    return earliest === -1 ? Math.max(0, worldMissions.length - 1) : earliest;
  }, [
    worldMissions,
    progress.levels,
    progress.lastCompletedIds,
    progress.gradeProgress,
    progress.z2GradeProgress,
    selectedGrade,
    selectedZ2Grade,
  ]);

  const totalSolvedWorld = useMemo(
    () => worldMissions.filter((q) => isMissionCompleted(q)).length,
    [
      worldMissions,
      progress.levels,
      progress.gradeProgress,
      progress.z2GradeProgress,
      selectedGrade,
      selectedZ2Grade,
    ],
  );

  // IntersectionObserver to track visible zone while scrolling
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    ([1, 2, 3] as LevelId[]).forEach((zId) => {
      const el = zoneRefs.current[zId];
      if (!el) return;
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setVisibleZone(zId);
              onChangeZone?.(zId);
            }
          }
        },
        { rootMargin: "-35% 0px -35% 0px", threshold: 0.05 },
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach((o) => o.disconnect());
  }, [onChangeZone]);

  // Initial scroll on mount: jump to active node (or requested initialLevel if 2 or 3)
  useEffect(() => {
    if (hasAutoScrolledOnMount.current) return;
    hasAutoScrolledOnMount.current = true;

    const timer = window.setTimeout(() => {
      if (initialLevel === 2 || initialLevel === 3) {
        zoneRefs.current[initialLevel]?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        const activeQ = worldMissions[activeWorldIdx];
        if (activeQ) {
          nodeRefs.current[activeQ.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [initialLevel, activeWorldIdx, worldMissions]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (!openMissionId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [openMissionId]);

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

  const handleJumpToZone = (zId: LevelId) => {
    playNodeClickSound(soundMuted);
    setVisibleZone(zId);
    setAtmosphereBurstKey((k) => k + 1);
    onChangeZone?.(zId);
    zoneRefs.current[zId]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleNodeClick = (q: LogicQuestion) => {
    playNodeClickSound(soundMuted);
    setAtmosphereBurstKey((k) => k + 1);
    setOpenMissionId(q.id);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");
    setWrongAttemptsInRun(0);
    setShowHint(false);
    setHighlightedTableIds([]);
  };

  const currentQuestion = useMemo(
    () => (openMissionId ? (worldMissions.find((q) => q.id === openMissionId) ?? null) : null),
    [openMissionId, worldMissions],
  );

  const currentMissionZone = currentQuestion ? ZONES[currentQuestion.level] : ZONES[visibleZone];
  const currentMissionIsBoss = useMemo(() => {
    if (!currentQuestion) return false;
    const lvlList = getQuestionsByLevel(currentQuestion.level);
    const idx = lvlList.findIndex((q) => q.id === currentQuestion.id);
    return Boolean(ZONES[currentQuestion.level].nodes[idx]?.isBoss);
  }, [currentQuestion]);

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (!currentQuestion || answerStatus === "correct") return;
    setSelectedChoiceId(choice.id);
    if (answerStatus === "wrong") setAnswerStatus("idle");
  };

  const handleCheckStandardAnswer = () => {
    if (!currentQuestion || !selectedChoiceId || answerStatus === "correct") return;
    const isCorrect = selectedChoiceId === currentQuestion.correctChoiceId;
    setAnswerStatus(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      playNodeClickSound(soundMuted);
      onRecordAnswer(currentQuestion.level, currentQuestion.id, true, wrongAttemptsInRun);
    } else {
      playLockedSound(soundMuted);
      setWrongAttemptsInRun((c) => c + 1);
      onRecordAnswer(currentQuestion.level, currentQuestion.id, false, wrongAttemptsInRun);
    }
  };

  const handleRetryQuestion = () => {
    if (!currentQuestion) return;
    onRecordRetry(currentQuestion.level);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");
  };

  const handleFinishMission = () => {
    if (!currentQuestion) return;
    const worldIdx = worldMissions.findIndex((q) => q.id === currentQuestion.id);
    const nextWorldIdx = Math.min(worldIdx + 1, worldMissions.length - 1);
    const nextMission = worldMissions[nextWorldIdx];
    const earnedStars = wrongAttemptsInRun <= 0 ? 3 : wrongAttemptsInRun === 1 ? 2 : 1;

    setOpenMissionId(null);
    setSelectedChoiceId(null);
    setAnswerStatus("idle");

    playWinSound(soundMuted, currentMissionIsBoss);
    setRewardBurst((prev) => ({
      active: true,
      key: prev.key + 1,
      label: currentMissionIsBoss
        ? `Boss Tuntas! Lencana ${currentMissionZone.badgeName} Terbuka!`
        : `Misi Selesai! +${earnedStars} Bintang Peta`,
    }));

    if (nextMission) {
      window.setTimeout(() => {
        nodeRefs.current[nextMission.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    }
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

  // Helper to render a mission node at (xPct, yPct)
  const renderMissionNode = (q: LogicQuestion, localIdx: number, zoneId: LevelId) => {
    const zoneCfg = ZONES[zoneId];
    const gradeNodeLayout =
      zoneId === 1
        ? ZONA1_GRADE_NODE_LAYOUTS[selectedGrade][localIdx]
        : zoneId === 2
          ? ZONA2_GRADE_NODE_LAYOUTS[selectedZ2Grade].nodes[localIdx]
          : undefined;
    const nodeMeta = gradeNodeLayout ??
      zoneCfg.nodes[localIdx] ?? {
        shortTitle: q.categoryTag,
        xPct: 50,
        yPct: 50,
      };
    const worldIdx = worldMissions.findIndex((m) => m.id === q.id);
    const isSolved = isMissionCompleted(q);
    const isActive = worldIdx === activeWorldIdx && !isSolved;
    const isBoss = Boolean(nodeMeta.isBoss);
    const starsForNode = isSolved
      ? zoneId === 1
        ? (progress.gradeProgress?.[selectedGrade]?.nodeStars[q.id] ?? 3)
        : zoneId === 2
          ? (progress.z2GradeProgress?.[selectedZ2Grade]?.nodeStars[q.id] ?? 3)
          : (progress.nodeStars[q.id] ?? 3)
      : 0;
    const nodeNumber = String(worldIdx + 1).padStart(2, "0");

    const openZoneClass =
      zoneId === 1
        ? "border-b-teal-700 bg-gradient-to-b from-emerald-300 to-teal-500 text-white ring-4 ring-emerald-100"
        : zoneId === 2
          ? "border-b-sky-700 bg-gradient-to-b from-sky-300 to-blue-500 text-white ring-4 ring-sky-100"
          : "border-b-indigo-700 bg-gradient-to-b from-violet-400 to-indigo-600 text-white ring-4 ring-violet-100";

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
        {/* Mascot placed beside active node without covering LANJUT! or nearby labels */}
        {isActive && (
          <div
            className={`pointer-events-none absolute -top-4 z-20 flex -translate-y-1/2 flex-col items-center ${
              nodeMeta.xPct > 50 ? "right-full mr-4" : "left-full ml-4"
            }`}
          >
            <div className="animate-float">
              <SagaMascot />
            </div>
            <span className="-mt-1 h-2 w-8 rounded-full bg-slate-900/20 blur-[2px]" />
          </div>
        )}

        {/* Floating LANJUT! pill */}
        {isActive && (
          <span className="animate-float mb-1 rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white shadow-md ring-2 ring-white">
            LANJUT!
          </span>
        )}

        {/* 3 Floating Golden Stars (no dark capsule) */}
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
              nodeRefs.current[q.id] = el;
            }}
            type="button"
            onClick={() => handleNodeClick(q)}
            title={`${nodeNumber} • ${nodeMeta.shortTitle}`}
            className={`group relative z-20 flex min-h-[52px] min-w-[52px] cursor-pointer scroll-mt-28 scroll-mb-28 items-center justify-center overflow-hidden rounded-full border-b-[5px] font-display font-extrabold shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:scale-110 active:translate-y-1 active:scale-95 active:border-b-2 ${
              isBoss ? "size-[60px] sm:size-[74px]" : "size-[54px] sm:size-15"
            } ${
              isActive
                ? "border-b-orange-700 bg-gradient-to-b from-orange-400 to-amber-500 text-white shadow-xl ring-4 ring-orange-200"
                : isSolved
                  ? isBoss
                    ? "border-b-amber-700 bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 ring-4 ring-amber-100"
                    : "border-b-emerald-700 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white ring-4 ring-white"
                  : isBoss
                    ? "border-b-amber-600 bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950 ring-4 ring-amber-100"
                    : openZoneClass
            }`}
          >
            {/* Glossy glass highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-white/45 blur-[0.5px]"
            />

            {isBoss && (
              <span
                aria-hidden="true"
                className="animate-boss-shimmer pointer-events-none absolute -inset-y-4 left-0 w-6 bg-white/50 blur-[1px]"
              />
            )}

            {isBoss ? (
              <div className="relative z-10 flex flex-col items-center">
                <Crown className="size-4 sm:size-5" />
                <span className="text-[9px] font-extrabold leading-tight sm:text-[10px]">
                  {nodeNumber} • BOSS
                </span>
              </div>
            ) : (
              <div className="relative z-10 flex flex-col items-center">
                <span className="text-base leading-none sm:text-lg">{nodeNumber}</span>
                {isSolved && <Check className="mt-0.5 size-3.5 stroke-[3]" />}
              </div>
            )}
          </button>
        </div>

        <span className="mt-1 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-center text-[10px] leading-tight font-bold text-slate-800 shadow-sm ring-1 ring-slate-200/70 backdrop-blur-sm sm:px-2.5 sm:text-[10.5px]">
          {nodeMeta.shortTitle}
        </span>
      </div>
    );
  };

  const visibleZoneCfg = ZONES[visibleZone];
  const z2Layout = ZONA2_GRADE_NODE_LAYOUTS[selectedZ2Grade];
  const z2RoadPath = useMemo(
    () =>
      buildSmoothRoadPath(
        z2Layout.nodes.map((n) => ({ xPct: n.xPct, yPct: n.yPct })),
        400,
        z2Layout.svgHeight,
      ),
    [z2Layout],
  );
  const z3RoadPath = useMemo(
    () =>
      buildSmoothRoadPath(
        ZONES[3].nodes.map((n) => ({ xPct: n.xPct, yPct: n.yPct })),
        400,
        ZONES[3].svgHeight,
      ),
    [],
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden pb-24 sm:pb-12">
      {/* Single World Atmosphere Three.js Canvas (hidden while modal is open to obey max 1 WebGL canvas) */}
      {!openMissionId && (
        <WorldAtmosphere3D visibleZone={visibleZone} burstKey={atmosphereBurstKey} />
      )}

      {/* 3D REWARD STAR OVERLAY */}
      <RewardStar3D
        key={rewardBurst.key}
        active={rewardBurst.active}
        label={rewardBurst.label}
        onComplete={() => setRewardBurst((prev) => ({ ...prev, active: false }))}
      />

      {/* STICKY WORLD PROGRESS HEADER (Full-Width Frosted Glass) */}
      <header className="sticky top-[56px] z-30 w-full border-b border-white/60 bg-white/90 shadow-md backdrop-blur-md sm:top-[64px]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3.5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide sm:text-[11px] ${visibleZoneCfg.pillBg} ${visibleZoneCfg.pillText}`}
              >
                <Compass className="size-3" />
                {visibleZoneCfg.badgePill}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200 sm:text-[11px]">
                <CheckCircle2 className="size-3" />
                {totalSolvedWorld}/{worldMissions.length} Misi
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-200 sm:text-[11px]">
                <Star className="size-3 fill-amber-400 text-amber-500" />
                {progress.stars}
              </span>
            </div>
            <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-xl">
              {visibleZoneCfg.title}
            </h1>
          </div>

          {/* Quick-Jump Buttons (Z1, Z2, Z3) + Mute */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {([1, 2, 3] as LevelId[]).map((zId) => (
              <button
                key={zId}
                type="button"
                onClick={() => handleJumpToZone(zId)}
                className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all sm:px-3.5 ${
                  visibleZone === zId
                    ? ZONES[zId].tabActiveClass
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Z{zId}
              </button>
            ))}

            <button
              type="button"
              onClick={toggleMute}
              title={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
              aria-label={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100"
            >
              {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* CONTINUOUS VERTICAL WORLD MAP (Full-Bleed Edge-to-Edge) */}
      <div className="relative w-full overflow-hidden">
        {/* ==================== ZONA 3 • KOTA GALAKSI (TOP) ==================== */}
        <section
          ref={(el) => {
            zoneRefs.current[3] = el;
          }}
          aria-label="Zona 3 Kota Galaksi"
          className="relative scroll-mt-28 overflow-hidden bg-gradient-to-b from-indigo-100 via-violet-100/90 to-purple-100/90 px-2 pt-14 pb-16 sm:px-8 sm:pt-16 sm:pb-20"
        >
          <SagaBackground zoneId={3} />

          <div className="relative z-10 mb-3 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-1 text-xs font-extrabold text-indigo-800 shadow-sm ring-1 ring-indigo-200">
              {ZONES[3].badgeEmoji} {ZONES[3].badgePill}
            </span>
          </div>

          <div
            style={{ aspectRatio: `400 / ${ZONES[3].svgHeight}` }}
            className="relative mx-auto w-full max-w-[620px]"
          >
            <svg
              viewBox={`0 0 400 ${ZONES[3].svgHeight}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <path
                d={z3RoadPath}
                fill="none"
                stroke={ZONES[3].roadOuterColor}
                strokeWidth={44}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
              />
              <path
                d={z3RoadPath}
                fill="none"
                stroke={ZONES[3].roadInnerColor}
                strokeWidth={34}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={z3RoadPath}
                fill="none"
                stroke="rgba(255,255,255,0.88)"
                strokeWidth={4}
                strokeDasharray="12 14"
                strokeLinecap="round"
              />
            </svg>

            {z3Questions.map((q, idx) => renderMissionNode(q, idx, 3))}
          </div>
        </section>

        {/* Seamless Mist & Cloud Transition: Zona 3 -> Zona 2 */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-[6] -my-10 h-20 bg-gradient-to-b from-purple-100/95 via-sky-100/75 to-sky-100/95 backdrop-blur-[1px]"
        >
          <svg
            className="absolute inset-x-0 bottom-0 h-10 w-full text-sky-100/70"
            viewBox="0 0 800 40"
            preserveAspectRatio="none"
          >
            <path d="M0 40 Q140 5 280 28 T560 22 T800 32 L800 40 Z" fill="currentColor" />
          </svg>
        </div>

        {/* ==================== ZONA 2 • LEMBAH BIRU (MIDDLE) ==================== */}
        <section
          ref={(el) => {
            zoneRefs.current[2] = el;
          }}
          aria-label="Zona 2 Lembah Biru"
          className="relative scroll-mt-28 overflow-hidden bg-gradient-to-b from-sky-100 via-cyan-50/95 to-sky-200/85 px-2 pt-14 pb-16 sm:px-8 sm:pt-16 sm:pb-20"
        >
          <SagaBackground zoneId={2} />

          <div className="relative z-10 mb-3 flex flex-col items-center gap-3 px-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-1 text-xs font-extrabold text-sky-800 shadow-sm ring-1 ring-sky-200">
              {ZONES[2].badgeEmoji} {ZONES[2].badgePill}
            </span>
            <GradeSelector
              value={selectedZ2Grade}
              onChange={handleChangeZ2Grade}
              variant="banner"
              title="🎓 Pilihan Kelas Level 2"
            />
          </div>

          <div
            key={`z2-nodes-${selectedZ2Grade}`}
            style={{ aspectRatio: `400 / ${z2Layout.svgHeight}` }}
            className="animate-slide-fade-in relative mx-auto w-full max-w-[620px]"
          >
            <svg
              viewBox={`0 0 400 ${z2Layout.svgHeight}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <path
                d={z2RoadPath}
                fill="none"
                stroke={ZONES[2].roadOuterColor}
                strokeWidth={44}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
              />
              <path
                d={z2RoadPath}
                fill="none"
                stroke={ZONES[2].roadInnerColor}
                strokeWidth={34}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={z2RoadPath}
                fill="none"
                stroke="rgba(255,255,255,0.88)"
                strokeWidth={4}
                strokeDasharray="12 14"
                strokeLinecap="round"
              />
            </svg>

            {z2Questions.map((q, idx) => renderMissionNode(q, idx, 2))}
          </div>
        </section>

        {/* Seamless Mist & Hill Transition: Zona 2 -> Zona 1 */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-[6] -my-10 h-20 bg-gradient-to-b from-sky-200/90 via-emerald-100/70 to-emerald-700/40 backdrop-blur-[1px]"
        >
          <svg
            className="absolute inset-x-0 bottom-0 h-10 w-full text-emerald-700/25"
            viewBox="0 0 800 40"
            preserveAspectRatio="none"
          >
            <path d="M0 40 Q180 8 400 26 T800 18 L800 40 Z" fill="currentColor" />
          </svg>
        </div>

        {/* ==================== ZONA 1 • TAMAN HIJAU (BOTTOM) ==================== */}
        <section
          ref={(el) => {
            zoneRefs.current[1] = el;
          }}
          aria-label="Zona 1 Taman Hijau"
          className="relative w-full scroll-mt-28 overflow-hidden pt-14 sm:pt-16"
        >
          {/* Ambient full-bleed blurred backdrop */}
          <img
            src="/maps/zona1-taman.jpg.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-85 blur-xl brightness-95 saturate-110"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-emerald-900/15 via-emerald-800/10 to-emerald-950/25"
          />
          {/* Floating garden pollen particles */}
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

          <div className="relative z-10 flex flex-col items-center gap-3 px-3 pt-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-4 py-1 text-xs font-extrabold text-emerald-800 shadow-sm ring-1 ring-emerald-200">
              {ZONES[1].badgeEmoji} {ZONES[1].badgePill}
            </span>
            <GradeSelector value={selectedGrade} onChange={handleChangeGrade} variant="banner" />
          </div>

          {/* Synchronized 9:16 Map Canvas */}
          <div className="relative mx-auto aspect-[9/16] w-full max-w-[760px] lg:max-w-[920px]">
            <img
              src="/maps/zona1-taman.jpg.webp"
              alt="Peta Zona 1 Taman Hijau"
              className="pointer-events-none h-full w-full select-none object-cover [mask-image:linear-gradient(to_right,transparent_0%,black_12%,black_88%,transparent_100%)]"
            />

            <div key={`z1-nodes-${selectedGrade}`} className="animate-slide-fade-in absolute inset-0">
              {z1Questions.map((q, idx) => renderMissionNode(q, idx, 1))}
            </div>
          </div>
        </section>
      </div>

      {/* ALL-WORLD COMPLETION BANNER */}
      {totalSolvedWorld >= worldMissions.length && (
        <div className="mx-auto max-w-xl rounded-3xl border border-emerald-200 bg-white p-5 text-center shadow-md">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-700">
            <Award className="size-4" />
            <span>Semua Dunia Selesai!</span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Luar biasa! Kamu telah menaklukkan Taman Hijau, Lembah Biru, dan Kota Galaksi!
          </p>
          <button
            type="button"
            onClick={onOpenParentReport}
            className="mt-4 inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
          >
            Lihat Laporan Perkembangan
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      {/* INTERACTIVE MISSION MODAL */}
      {currentQuestion && openMissionId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mission-modal-title"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/55 p-2 backdrop-blur-xs sm:items-center sm:p-6"
        >
          <div className="my-auto flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1rem)] max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[calc(100vw-2rem)] sm:rounded-3xl">
            {/* Modal Header (Always Visible / Sticky) */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3.5 pt-3 pb-2.5 sm:gap-3 sm:px-7 sm:pt-5 sm:pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold ${currentMissionZone.pillBg} ${currentMissionZone.pillText}`}
                >
                  {currentMissionZone.badgePill}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {currentQuestion.categoryTag}
                </span>
                {currentMissionIsBoss && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                    <Sparkles className="size-3.5" />
                    Misi Boss
                  </span>
                )}
                {(currentQuestion.level === 1 ||
                  currentQuestion.level === 2 ||
                  currentQuestion.type === "radar-grid-python" ||
                  currentQuestion.type === "count-logic-python" ||
                  currentQuestion.type === "dict-cipher-python" ||
                  currentQuestion.type === "for-loop-python" ||
                  currentQuestion.type === "operator-chain-python") && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GradeSelector
                      value={currentQuestion.level === 1 ? selectedGrade : selectedZ2Grade}
                      onChange={
                        currentQuestion.level === 1 ? handleChangeGrade : handleChangeZ2Grade
                      }
                      variant="compact"
                    />
                    {(currentQuestion.level === 1 ? selectedGrade : selectedZ2Grade) === "5-6" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800 ring-1 ring-amber-300">
                        +5 ⭐ Bonus
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  title={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
                  aria-label={soundMuted ? "Nyalakan efek suara" : "Matikan efek suara"}
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                >
                  {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenMissionId(null)}
                  aria-label="Tutup misi"
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Modal Body */}
            <div
              ref={modalBodyRef}
              className="min-h-0 min-w-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain px-3.5 py-3 sm:space-y-5 sm:px-7 sm:py-5"
            >
              {/* Story Rule Box + Short Bold Prompt + Toggleable Hint (Above Sticky CodeTableBar so title is never clipped) */}
              <div className="relative z-10 space-y-3 bg-white pt-1">
                {currentQuestion.storyRule && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 sm:p-4">
                    <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-sky-700">
                      ATURAN / CERITA
                    </p>
                    <p className="text-sm font-semibold leading-relaxed text-slate-800 sm:text-base">
                      {renderHighlightedKeywords(currentQuestion.storyRule)}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2
                    id="mission-modal-title"
                    className="text-lg font-extrabold leading-snug text-slate-900 sm:text-2xl"
                  >
                    {currentQuestion.type === "twin-match" && selectedGrade === "1-2"
                      ? "Mana yang SAMA PERSIS dengan gambar di kotak?"
                      : currentQuestion.type === "shape-decompose" && selectedGrade === "1-2"
                        ? "Bagian mana saja yang membentuk gambar ini?"
                        : currentQuestion.type === "school-combined" && selectedGrade === "1-2"
                          ? "Cocokkan gambar dengan angkanya ya!"
                          : currentQuestion.type === "fondasi-quiz" && selectedGrade === "1-2"
                            ? "Cocokkan gambar dengan tabel kode di atas ya!"
                            : currentQuestion.type === "fruit-scale" && selectedGrade === "1-2"
                              ? "Berapa berat buah di timbangan ini?"
                              : currentQuestion.type === "grid-or" && selectedGrade === "1-2"
                                ? "Kalau Kotak 1 dan Kotak 2 ditumpuk, jadi gambar yang mana?"
                                : currentQuestion.type === "table-coord" && selectedGrade === "1-2"
                                  ? "Temukan gambar dari baris dan kolomnya ya!"
                                  : currentQuestion.type === "radar-coord" && selectedGrade === "1-2"
                                    ? "Di mana letak benda ini di radar?"
                                    : currentQuestion.type === "count-objects" && selectedGrade === "1-2"
                                      ? "Ayo hitung ada berapa gambar yang sama!"
                                      : currentQuestion.type === "block-detective" && selectedGrade === "1-2"
                                        ? "Ayo cari dan hitung blok yang bentuknya sama!"
                                        : currentQuestion.type === "triangle-cipher" && selectedGrade === "1-2"
                                          ? "Ayo ubah angka di segitiga menjadi warna yang pas!"
                                          : currentQuestion.type === "growing-pattern" &&
                                              selectedGrade === "1-2"
                                            ? "Ayo tebak gambar ke-4 yang makin banyak!"
                                            : currentQuestion.type === "repeat-pattern" &&
                                                selectedGrade === "1-2"
                                              ? "Ayo tebak gambar yang berulang di kotak [ ? ]!"
                                              : currentQuestion.type === "star-sparkle-pattern" &&
                                                  selectedGrade === "1-2"
                                                ? "Ayo tebak lencana bintang atau kilau di kotak [ ? ]!"
                                                : currentQuestion.type === "block-pattern" &&
                                                    selectedGrade === "1-2"
                                                  ? "Ayo tebak bentuk blok yang cocok di kotak [ ? ]!"
                                                  : currentQuestion.type === "edge-puzzle" &&
                                                      selectedGrade === "1-2"
                                                    ? "Pilih potongan puzzle yang sisinya cocok dengan kotak [ ? ]!"
                                                    : currentQuestion.type === "image-grid-sort" &&
                                                        selectedGrade === "1-2"
                                                      ? "Susun potongan huruf agar menjadi gambar yang utuh!"
                                                      : currentQuestion.type === "direction-algo" &&
                                                          selectedGrade === "1-2"
                                                        ? "Ikuti panah dari kotak START untuk menemukan kendaraannya!"
                                                        : currentQuestion.type ===
                                                              "weather-cipher" &&
                                                            selectedGrade === "1-2"
                                                          ? "Ubah gambar cuaca menjadi ●, ▲, atau ■ sesuai kamus!"
                                                          : currentQuestion.type ===
                                                                "number-road" &&
                                                              selectedGrade === "1-2"
                                                            ? "Isi angka yang hilang di jalan mobil!"
                                                            : currentQuestion.prompt}
                  </h2>

                  {currentQuestion.contextBox &&
                    !(
                      (currentQuestion.type === "twin-match" ||
                        currentQuestion.type === "shape-decompose" ||
                        currentQuestion.type === "school-combined" ||
                        currentQuestion.type === "fondasi-quiz" ||
                        currentQuestion.type === "fruit-scale" ||
                        currentQuestion.type === "grid-or" ||
                        currentQuestion.type === "table-coord" ||
                        currentQuestion.type === "radar-coord" ||
                        currentQuestion.type === "count-objects" ||
                        currentQuestion.type === "block-detective" ||
                        currentQuestion.type === "triangle-cipher" ||
                        currentQuestion.type === "growing-pattern" ||
                        currentQuestion.type === "repeat-pattern" ||
                        currentQuestion.type === "star-sparkle-pattern" ||
                        currentQuestion.type === "block-pattern" ||
                        currentQuestion.type === "edge-puzzle" ||
                        currentQuestion.type === "image-grid-sort" ||
                        currentQuestion.type === "direction-algo" ||
                        currentQuestion.type === "weather-cipher" ||
                        currentQuestion.type === "number-road") &&
                      selectedGrade === "1-2"
                    ) && (
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 shadow-xs transition hover:bg-amber-100"
                      >
                        <Lightbulb className="size-3.5 text-amber-600" />
                        <span>{showHint ? "Tutup Petunjuk" : "Lihat Petunjuk"}</span>
                      </button>
                    )}
                </div>

                {currentQuestion.contextBox &&
                  !(
                    (currentQuestion.type === "twin-match" ||
                      currentQuestion.type === "shape-decompose" ||
                      currentQuestion.type === "school-combined" ||
                      currentQuestion.type === "fondasi-quiz" ||
                      currentQuestion.type === "fruit-scale" ||
                      currentQuestion.type === "grid-or" ||
                      currentQuestion.type === "table-coord" ||
                      currentQuestion.type === "radar-coord" ||
                      currentQuestion.type === "count-objects" ||
                      currentQuestion.type === "block-detective" ||
                      currentQuestion.type === "triangle-cipher" ||
                      currentQuestion.type === "growing-pattern" ||
                      currentQuestion.type === "repeat-pattern" ||
                      currentQuestion.type === "star-sparkle-pattern" ||
                      currentQuestion.type === "block-pattern" ||
                      currentQuestion.type === "edge-puzzle" ||
                      currentQuestion.type === "image-grid-sort" ||
                      currentQuestion.type === "direction-algo" ||
                      currentQuestion.type === "weather-cipher" ||
                      currentQuestion.type === "number-road") &&
                    selectedGrade === "1-2"
                  ) &&
                  (showHint || !currentQuestion.storyRule) && (
                    <div className="flex items-start gap-2 rounded-2xl bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 ring-1 ring-indigo-100">
                      <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                      <p>{currentQuestion.contextBox}</p>
                    </div>
                  )}
              </div>

              {/* Always-available Code Table inside modal */}
              {currentQuestion.type !== "number-road" &&
                currentQuestion.type !== "car-word-cipher" &&
                currentQuestion.type !== "cupcake-cipher" &&
                currentQuestion.type !== "car-parking" &&
                currentQuestion.type !== "twin-match" &&
                currentQuestion.type !== "profession-path" &&
                currentQuestion.type !== "shape-loop" &&
                currentQuestion.type !== "line-symbol" &&
                currentQuestion.type !== "wave-signal" &&
                currentQuestion.type !== "wave-jump" &&
                currentQuestion.type !== "shape-decompose" &&
                currentQuestion.type !== "grid-or" &&
                currentQuestion.type !== "table-coord" &&
                currentQuestion.type !== "radar-coord" &&
                currentQuestion.type !== "count-objects" &&
                currentQuestion.type !== "block-detective" &&
                currentQuestion.type !== "triangle-cipher" &&
                currentQuestion.type !== "growing-pattern" &&
                currentQuestion.type !== "repeat-pattern" &&
                currentQuestion.type !== "star-sparkle-pattern" &&
                currentQuestion.type !== "block-pattern" &&
                currentQuestion.type !== "edge-puzzle" &&
                currentQuestion.type !== "image-grid-sort" &&
                currentQuestion.type !== "measure-length" &&
                currentQuestion.type !== "pineapple-sequence" &&
                currentQuestion.type !== "pear-sequence" &&
                currentQuestion.type !== "number-chain" &&
                currentQuestion.type !== "guess-operator" &&
                currentQuestion.type !== "find-toy" &&
                currentQuestion.type !== "draw-code" &&
                currentQuestion.type !== "rps-logic" &&
                currentQuestion.type !== "find-unpaired" &&
                currentQuestion.type !== "layer-order" &&
                currentQuestion.type !== "tower-top-view" &&
                currentQuestion.type !== "sort-results" &&
                currentQuestion.type !== "dice-toys" &&
                currentQuestion.type !== "number-scale" &&
                currentQuestion.type !== "fruit-algebra" &&
                currentQuestion.type !== "cake-algebra" &&
                currentQuestion.type !== "grid-algebra" &&
                currentQuestion.type !== "set-equality" &&
                currentQuestion.type !== "polygon-dot-pattern" &&
                currentQuestion.type !== "fruit-balance-z2" &&
                currentQuestion.type !== "rotate-object" &&
                currentQuestion.type !== "garden-algebra" &&
                currentQuestion.type !== "number-table-pattern" &&
                currentQuestion.type !== "arrow-matrix" &&
                currentQuestion.type !== "shape-seesaw" &&
                currentQuestion.type !== "arrow-trail" &&
                currentQuestion.type !== "grid-motion" &&
                currentQuestion.type !== "ferris-wheel" &&
                currentQuestion.type !== "radar-grid-python" &&
                currentQuestion.type !== "count-logic-python" &&
                currentQuestion.type !== "dict-cipher-python" &&
                currentQuestion.type !== "for-loop-python" &&
                currentQuestion.type !== "operator-chain-python" &&
                currentQuestion.type !== "direction-algo" &&
                currentQuestion.type !== "weather-cipher" && (
                  <CodeTableBar
                    showPythonKeys={currentQuestion.level === 3}
                    sticky={
                      currentQuestion.type === "school-combined" ||
                      currentQuestion.type === "fondasi-quiz" ||
                      currentQuestion.type === "fruit-scale"
                    }
                    highlightedIds={highlightedTableIds}
                    enableSparkle={
                      currentQuestion.type !== "fondasi-quiz" &&
                      currentQuestion.type !== "fruit-scale"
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

              {/* ZONA 3 DUAL-VIEW */}
              {currentQuestion.level === 3 &&
                currentQuestion.visualConditions &&
                currentQuestion.pythonCode && (
                  <div className="grid w-full min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="w-full min-w-0 space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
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

                    <div className="flex w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-slate-900 p-4 text-slate-100 shadow-md">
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
                        <pre className="w-full max-w-full overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300 sm:text-sm">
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

              {/* Interactive Mission Content */}
              {currentQuestion.type === "profession-path" ? (
                <JalurProfesiMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "shape-loop" ? (
                <BentukLoopMission
                  key={currentQuestion.id}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "line-symbol" ? (
                <PolaGarisMission
                  key={currentQuestion.id}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "wave-signal" ? (
                <GelombangSinyalMission
                  key={currentQuestion.id}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "wave-jump" ? (
                <OmbakLompatanMission
                  key={currentQuestion.id}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "shape-decompose" ? (
                <DekomposisiBangunMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onMarkCompleted={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                  }}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    if (!isMissionCompleted(currentQuestion)) {
                      onRecordAnswer(
                        currentQuestion.level,
                        currentQuestion.id,
                        true,
                        wrongAttemptsInRun,
                        selectedGrade,
                      );
                    }
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "grid-or" ? (
                <GabungGridMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "table-coord" ? (
                <KoordinatTabelMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "radar-coord" ? (
                <RadarKoordinatMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "count-objects" ? (
                <HitungObjekMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "block-detective" ? (
                <DetektifBlokMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "triangle-cipher" ? (
                <SandiSegitigaMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "growing-pattern" ? (
                <PolaBertumbuhMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "repeat-pattern" ? (
                <PolaBerulangMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "star-sparkle-pattern" ? (
                <PolaBintangKilauMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "block-pattern" ? (
                <PolaBlokMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "edge-puzzle" ? (
                <PuzzleTepiMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "image-grid-sort" ? (
                <SusunGambarMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "measure-length" ? (
                <UkurPanjangMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "pineapple-sequence" ? (
                <PolaBilanganNanasMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "pear-sequence" ? (
                <PolaBilanganPirMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "number-chain" ? (
                <RantaiAngkaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "guess-operator" ? (
                <TebakOperatorMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "find-toy" ? (
                <CariMainanMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "draw-code" ? (
                <GambarKodeMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "rps-logic" ? (
                <LogikaSuwitMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "find-unpaired" ? (
                <CariTanpaPasanganMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "layer-order" ? (
                <UrutanLapisanMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "tower-top-view" ? (
                <TampakAtasMenaraMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "sort-results" ? (
                <UrutkanHasilMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "dice-toys" ? (
                <HitungDaduMainanMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "number-scale" ? (
                <TimbanganAngkaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "fruit-algebra" ? (
                <AljabarBuahMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "cake-algebra" ? (
                <AljabarKueMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "grid-algebra" ? (
                <AljabarGridMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "set-equality" ? (
                <SetaraNilaiMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "polygon-dot-pattern" ? (
                <PolaSegiTitikMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "fruit-balance-z2" ? (
                <TimbanganBuahZ2Mission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "rotate-object" ? (
                <PutarBendaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "garden-algebra" ? (
                <AljabarTamanMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "number-table-pattern" ? (
                <TabelPolaAngkaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "arrow-matrix" ? (
                <MatriksPanahMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "shape-seesaw" ? (
                <TimbanganBentukMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "arrow-trail" ? (
                <JejakPanahMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "grid-motion" ? (
                <GerakGridMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "ferris-wheel" ? (
                <PutarBianglalaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "radar-grid-python" ? (
                <RadarKoordinatPythonMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "count-logic-python" ? (
                <HitungObjekPythonMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "dict-cipher-python" ? (
                <SandiDictPythonMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "for-loop-python" ? (
                <PolaBilanganPythonMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "operator-chain-python" ? (
                <TebakOperatorRantaiPythonMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "direction-algo" ? (
                <AlgoritmaArahMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "weather-cipher" ? (
                <SandiCuacaMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "twin-match" ? (
                <CariKembaranMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "fondasi-quiz" ? (
                <FondasiLogikaMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onHighlightItems={setHighlightedTableIds}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "school-combined" ? (
                <SchoolCombinedMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onHighlightItems={setHighlightedTableIds}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "number-road" ? (
                <JalanAngkaMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "car-word-cipher" ? (
                <SandiMobilKataMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "cupcake-cipher" ? (
                <SandiCupcakeMission
                  key={`${currentQuestion.id}-${selectedZ2Grade}`}
                  gradeLevel={selectedZ2Grade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedZ2Grade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "car-parking" ? (
                <ParkirMobilMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : currentQuestion.type === "fruit-scale" ? (
                <FruitScaleMission
                  key={`${currentQuestion.id}-${selectedGrade}`}
                  gradeLevel={selectedGrade}
                  soundMuted={soundMuted}
                  onWrongAttempt={() => {
                    setWrongAttemptsInRun((c) => c + 1);
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      false,
                      wrongAttemptsInRun,
                    );
                  }}
                  onAllSolved={() => {
                    onRecordAnswer(
                      currentQuestion.level,
                      currentQuestion.id,
                      true,
                      wrongAttemptsInRun,
                      selectedGrade,
                    );
                    handleFinishMission();
                  }}
                />
              ) : (
                <div className="space-y-4">
                  <div
                    className={`grid w-full min-w-0 grid-cols-1 gap-3 ${
                      currentQuestion.choices.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
                    }`}
                  >
                    {currentQuestion.choices.map((choice) => {
                      const isSelected = selectedChoiceId === choice.id;
                      const isCorrectChoice = choice.id === currentQuestion.correctChoiceId;

                      let buttonStyle =
                        "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";
                      if (answerStatus === "correct" && isCorrectChoice) {
                        buttonStyle =
                          "border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-950 ring-4 ring-emerald-200";
                      } else if (answerStatus === "wrong" && isSelected) {
                        buttonStyle =
                          "border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-50 text-amber-950 ring-4 ring-amber-200";
                      } else if (isSelected) {
                        buttonStyle =
                          "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
                      }

                      return (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={answerStatus === "correct"}
                          onClick={() => handleSelectChoice(choice)}
                          className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center rounded-2xl p-4 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5 active:scale-[0.98] disabled:cursor-default disabled:hover:translate-y-0 ${buttonStyle}`}
                        >
                          {renderChoiceVisual(choice)}
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-base font-extrabold ${
                                currentQuestion.level === 3 ? "font-mono text-lg" : ""
                              }`}
                            >
                              {choice.label}
                            </span>
                            {answerStatus === "correct" && isCorrectChoice && (
                              <Check className="size-5 stroke-[3] text-emerald-600" />
                            )}
                          </div>
                          {choice.sublabel && (
                            <span className="mt-0.5 text-xs font-medium text-slate-500">
                              {choice.sublabel}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {answerStatus !== "idle" && (
                    <div
                      className={`rounded-2xl border p-4 sm:p-5 ${
                        answerStatus === "correct"
                          ? "border-emerald-200 bg-emerald-50/85"
                          : "border-amber-200 bg-amber-50/85"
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
                                : "Belum tepat — yuk simak langkah berpikirnya! 💡"}
                            </h3>
                            <p
                              className={`mt-1 text-sm leading-relaxed ${
                                answerStatus === "correct"
                                  ? "text-emerald-900/90"
                                  : "text-amber-900/90"
                              }`}
                            >
                              {currentQuestion.explanation}
                            </p>
                          </div>

                          {answerStatus === "wrong" &&
                            currentQuestion.explanationSteps &&
                            currentQuestion.explanationSteps.length > 0 && (
                              <div className="rounded-xl border border-amber-200 bg-white p-3.5">
                                <ol className="space-y-1.5 text-xs font-semibold text-slate-700 sm:text-sm">
                                  {currentQuestion.explanationSteps.map((step) => (
                                    <li key={step}>{step}</li>
                                  ))}
                                </ol>
                              </div>
                            )}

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
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Single Sticky Primary CTA */}
                  <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
                    {answerStatus === "idle" ? (
                      <div className="space-y-1.5">
                        {!selectedChoiceId && (
                          <p className="text-center text-xs font-semibold text-slate-500">
                            Pilih salah satu jawaban di atas dulu ya!
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={!selectedChoiceId}
                          onClick={handleCheckStandardAnswer}
                          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none"
                        >
                          Cek Jawaban
                        </button>
                      </div>
                    ) : answerStatus === "wrong" ? (
                      <button
                        type="button"
                        onClick={handleRetryQuestion}
                        className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
                      >
                        <RotateCcw className="size-4" />
                        Coba Jawab Lagi
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleFinishMission}
                        className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
                      >
                        Lanjut Soal Berikutnya
                        <ChevronRight className="size-4" />
                      </button>
                    )}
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
