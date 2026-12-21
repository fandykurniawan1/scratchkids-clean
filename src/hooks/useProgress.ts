import { useCallback, useEffect, useMemo, useState } from "react";
import { LEVELS, QUESTIONS, type LevelId } from "@/data/logicData";

const STORAGE_KEY = "nalarkode_progress_v1";

export interface LevelProgress {
  solvedIds: string[];
  attempts: number;
  correctAttempts: number;
  retries: number;
  completed: boolean;
}

export interface ProgressState {
  levels: Record<LevelId, LevelProgress>;
  earnedBadges: LevelId[];
  stars: number;
  nodeStars: Record<string, number>;
  activeZone: LevelId;
  lastCompletedIds: Partial<Record<LevelId, string>>;
  retryCount: number;
  lastUpdated: string;
}

function createInitialLevelProgress(): LevelProgress {
  return {
    solvedIds: [],
    attempts: 0,
    correctAttempts: 0,
    retries: 0,
    completed: false,
  };
}

function createInitialState(): ProgressState {
  return {
    levels: {
      1: createInitialLevelProgress(),
      2: createInitialLevelProgress(),
      3: createInitialLevelProgress(),
    },
    earnedBadges: [],
    stars: 0,
    nodeStars: {},
    activeZone: 1,
    lastCompletedIds: {},
    retryCount: 0,
    lastUpdated: new Date().toISOString(),
  };
}

function isValidLevelProgress(value: unknown): value is LevelProgress {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.solvedIds) &&
    typeof v.attempts === "number" &&
    typeof v.correctAttempts === "number" &&
    typeof v.retries === "number" &&
    typeof v.completed === "boolean"
  );
}

const OLD_FONDASI_IDS = ["l1-q1", "l1-q2", "l1-q3", "l1-q4", "l1-q5"];
const OLD_SCHOOL_IDS = ["l1-q-school", "l1-q-school-logic"];

function migrateLevel1Progress(state: ProgressState): ProgressState {
  const lvl1 = state.levels[1];
  const validL1Ids = new Set(QUESTIONS.filter((q) => q.level === 1).map((q) => q.id));

  const hadAllOldFondasi = OLD_FONDASI_IDS.every((id) => lvl1.solvedIds.includes(id));
  const hadAllOldSchool = OLD_SCHOOL_IDS.every((id) => lvl1.solvedIds.includes(id));
  const nextNodeStars = { ...state.nodeStars };

  if (hadAllOldFondasi && !lvl1.solvedIds.includes("l1-fondasi")) {
    const oldStars = OLD_FONDASI_IDS.map((id) => nextNodeStars[id]).filter(
      (n): n is number => typeof n === "number" && n >= 1 && n <= 3,
    );
    const avgStars =
      oldStars.length > 0
        ? Math.max(1, Math.min(3, Math.round(oldStars.reduce((a, b) => a + b, 0) / oldStars.length)))
        : 3;
    nextNodeStars["l1-fondasi"] = avgStars;
  }

  if (hadAllOldSchool && !lvl1.solvedIds.includes("l1-school-combined")) {
    const oldSchoolStars = OLD_SCHOOL_IDS.map((id) => nextNodeStars[id]).filter(
      (n): n is number => typeof n === "number" && n >= 1 && n <= 3,
    );
    const avgSchoolStars =
      oldSchoolStars.length > 0
        ? Math.max(
            1,
            Math.min(
              3,
              Math.round(oldSchoolStars.reduce((a, b) => a + b, 0) / oldSchoolStars.length),
            ),
          )
        : 3;
    nextNodeStars["l1-school-combined"] = avgSchoolStars;
  }

  for (const oldId of [...OLD_FONDASI_IDS, ...OLD_SCHOOL_IDS]) {
    delete nextNodeStars[oldId];
  }
  delete nextNodeStars["l1-q6"];

  const migratedSolvedSet = new Set(lvl1.solvedIds.filter((id) => validL1Ids.has(id)));
  if (hadAllOldFondasi) {
    migratedSolvedSet.add("l1-fondasi");
  }
  if (hadAllOldSchool) {
    migratedSolvedSet.add("l1-school-combined");
  }

  const migratedSolvedIds = Array.from(migratedSolvedSet);
  const isCompleted = migratedSolvedIds.length >= validL1Ids.size;

  const validL2Ids = new Set(QUESTIONS.filter((q) => q.level === 2).map((q) => q.id));
  const lvl2 = state.levels[2];
  const migratedL2Solved = Array.from(new Set(lvl2.solvedIds.filter((id) => validL2Ids.has(id))));
  const isL2Completed = migratedL2Solved.length >= validL2Ids.size;

  return {
    ...state,
    levels: {
      ...state.levels,
      1: {
        ...lvl1,
        solvedIds: migratedSolvedIds,
        completed: isCompleted,
      },
      2: {
        ...lvl2,
        solvedIds: migratedL2Solved,
        completed: isL2Completed,
      },
    },
    nodeStars: nextNodeStars,
  };
}

function loadProgressFromStorage(): ProgressState {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return createInitialState();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();

    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const base = createInitialState();

    if (parsed && parsed.levels) {
      ([1, 2, 3] as LevelId[]).forEach((lvl) => {
        const candidate = parsed.levels?.[lvl];
        if (isValidLevelProgress(candidate)) {
          base.levels[lvl] = {
            solvedIds: candidate.solvedIds.filter((id): id is string => typeof id === "string"),
            attempts: Math.max(0, candidate.attempts),
            correctAttempts: Math.max(0, candidate.correctAttempts),
            retries: Math.max(0, candidate.retries),
            completed: candidate.completed,
          };
        }
      });
    }

    if (Array.isArray(parsed?.earnedBadges)) {
      base.earnedBadges = parsed.earnedBadges.filter(
        (id): id is LevelId => id === 1 || id === 2 || id === 3,
      );
    }

    if (typeof parsed?.stars === "number" && parsed.stars >= 0) {
      base.stars = parsed.stars;
    }

    if (parsed?.nodeStars && typeof parsed.nodeStars === "object") {
      const cleanNodeStars: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed.nodeStars)) {
        if (typeof v === "number" && v >= 1 && v <= 3) {
          cleanNodeStars[k] = v;
        }
      }
      base.nodeStars = cleanNodeStars;
    }

    if (parsed?.activeZone === 1 || parsed?.activeZone === 2 || parsed?.activeZone === 3) {
      base.activeZone = parsed.activeZone;
    }

    if (parsed?.lastCompletedIds && typeof parsed.lastCompletedIds === "object") {
      const cleanLast: Partial<Record<LevelId, string>> = {};
      ([1, 2, 3] as LevelId[]).forEach((lvl) => {
        const val = parsed.lastCompletedIds?.[lvl];
        if (typeof val === "string") {
          cleanLast[lvl] = val;
        }
      });
      base.lastCompletedIds = cleanLast;
    }

    if (typeof parsed?.retryCount === "number" && parsed.retryCount >= 0) {
      base.retryCount = parsed.retryCount;
    }

    if (typeof parsed?.lastUpdated === "string") {
      base.lastUpdated = parsed.lastUpdated;
    }

    return migrateLevel1Progress(base);
  } catch {
    return createInitialState();
  }
}

function saveProgressToStorage(state: ProgressState): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan error penyimpanan agar aplikasi tetap berjalan normal
  }
}

export interface LevelStatSummary {
  levelId: LevelId;
  title: string;
  ageRange: string;
  solvedCount: number;
  totalCount: number;
  progressPct: number;
  accuracyPct: number;
  attempts: number;
  completed: boolean;
  badgeName: string;
  badgeEmoji: string;
}

export interface WeeklyRecommendation {
  title: string;
  reason: string;
  targetLevel: LevelId;
  actionLabel: string;
}

export function useProgress() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgressFromStorage());

  useEffect(() => {
    saveProgressToStorage(progress);
  }, [progress]);

  const recordAnswer = useCallback(
    (level: LevelId, questionId: string, isCorrect: boolean, wrongAttemptsInRun = 0) => {
      setProgress((prev) => {
        const currentLvl = prev.levels[level];
        const totalQuestionsInLevel = QUESTIONS.filter((q) => q.level === level).length;

        const alreadySolved = currentLvl.solvedIds.includes(questionId);
        const nextSolvedIds =
          isCorrect && !alreadySolved
            ? [...currentLvl.solvedIds, questionId]
            : currentLvl.solvedIds;

        const isNowCompleted =
          currentLvl.completed || nextSolvedIds.length >= totalQuestionsInLevel;

        const newlyCompleted = isNowCompleted && !currentLvl.completed;
        const nextBadges =
          isNowCompleted && !prev.earnedBadges.includes(level)
            ? [...prev.earnedBadges, level]
            : prev.earnedBadges;

        const earnedQuestionStar = isCorrect && !alreadySolved ? 10 : 0;
        const earnedLevelBonus = newlyCompleted ? 25 : 0;

        let nextNodeStars = prev.nodeStars;
        if (isCorrect) {
          const earnedForNode = wrongAttemptsInRun <= 0 ? 3 : wrongAttemptsInRun === 1 ? 2 : 1;
          const prevNodeStar = prev.nodeStars[questionId] ?? 0;
          if (earnedForNode > prevNodeStar) {
            nextNodeStars = {
              ...prev.nodeStars,
              [questionId]: earnedForNode,
            };
          }
        }

        return {
          ...prev,
          levels: {
            ...prev.levels,
            [level]: {
              ...currentLvl,
              solvedIds: nextSolvedIds,
              attempts: currentLvl.attempts + 1,
              correctAttempts: currentLvl.correctAttempts + (isCorrect ? 1 : 0),
              completed: isNowCompleted,
            },
          },
          earnedBadges: nextBadges,
          stars: prev.stars + earnedQuestionStar + earnedLevelBonus,
          nodeStars: nextNodeStars,
          lastCompletedIds: isCorrect
            ? { ...prev.lastCompletedIds, [level]: questionId }
            : prev.lastCompletedIds,
          lastUpdated: new Date().toISOString(),
        };
      });
    },
    [],
  );

  const setActiveZone = useCallback((zone: LevelId) => {
    setProgress((prev) => {
      if (prev.activeZone === zone) return prev;
      return {
        ...prev,
        activeZone: zone,
        lastUpdated: new Date().toISOString(),
      };
    });
  }, []);

  const recordRetry = useCallback((level: LevelId) => {
    setProgress((prev) => ({
      ...prev,
      retryCount: prev.retryCount + 1,
      levels: {
        ...prev.levels,
        [level]: {
          ...prev.levels[level],
          retries: prev.levels[level].retries + 1,
        },
      },
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const resetProgress = useCallback(() => {
    const fresh = createInitialState();
    setProgress(fresh);
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Abaikan error saat reset
    }
  }, []);

  const metrics = useMemo(() => {
    const perLevelStats: LevelStatSummary[] = LEVELS.map((lvl) => {
      const totalCount = QUESTIONS.filter((q) => q.level === lvl.id).length;
      const lvlData = progress.levels[lvl.id];
      const solvedCount = Math.min(lvlData.solvedIds.length, totalCount);
      const progressPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;
      const accuracyPct =
        lvlData.attempts > 0 ? Math.round((lvlData.correctAttempts / lvlData.attempts) * 100) : 0;

      return {
        levelId: lvl.id,
        title: lvl.title,
        ageRange: lvl.ageRange,
        solvedCount,
        totalCount,
        progressPct,
        accuracyPct,
        attempts: lvlData.attempts,
        completed: lvlData.completed,
        badgeName: lvl.badgeName,
        badgeEmoji: lvl.badgeEmoji,
      };
    });

    const totalAttempts = perLevelStats.reduce((sum, s) => sum + s.attempts, 0);
    const totalCorrectAttempts = ([1, 2, 3] as LevelId[]).reduce(
      (sum, id) => sum + progress.levels[id].correctAttempts,
      0,
    );
    const patternAccuracyPct =
      totalAttempts > 0 ? Math.round((totalCorrectAttempts / totalAttempts) * 100) : 0;

    const totalSolvedMissions = perLevelStats.reduce((sum, s) => sum + s.solvedCount, 0);
    const totalMissions = QUESTIONS.length;
    const completedLevelsCount = perLevelStats.filter((s) => s.completed).length;

    // Rekomendasi Minggu Ini: prioritaskan level yang sudah dicoba tetapi akurasinya terendah (< 80%),
    // jika tidak ada, pilih level pertama yang belum selesai.
    const attemptedLevels = perLevelStats.filter((s) => s.attempts > 0);
    const weakestAttempted = [...attemptedLevels].sort((a, b) => a.accuracyPct - b.accuracyPct)[0];
    const firstUnfinished = perLevelStats.find((s) => !s.completed);

    let weeklyRecommendation: WeeklyRecommendation;
    if (totalAttempts === 0) {
      weeklyRecommendation = {
        title: "Mulai Petualangan dari Level 1",
        reason:
          "Anak belum memulai misi. Ajak anak mengenal tabel kode 1–9 melalui permainan Cek Fakta & Negasi di Level 1 agar fondasi logika terbentuk dengan menyenangkan.",
        targetLevel: 1,
        actionLabel: "Coba Level 1 Sekarang",
      };
    } else if (weakestAttempted && weakestAttempted.accuracyPct < 80) {
      weeklyRecommendation = {
        title: `Perkuat ${weakestAttempted.title}`,
        reason: `Akurasi anak di ${weakestAttempted.title} saat ini ${weakestAttempted.accuracyPct}%. Mengulang misi di level ini membantu anak memahami pola dengan lebih tenang tanpa terburu-buru.`,
        targetLevel: weakestAttempted.levelId,
        actionLabel: `Latihan Level ${weakestAttempted.levelId}`,
      };
    } else if (firstUnfinished) {
      weeklyRecommendation = {
        title: `Lanjutkan ke ${firstUnfinished.title}`,
        reason: `Pemahaman anak sudah sangat baik (${patternAccuracyPct}% akurat)! Saatnya melanjutkan ${firstUnfinished.totalCount - firstUnfinished.solvedCount} misi tersisa di ${firstUnfinished.title}.`,
        targetLevel: firstUnfinished.levelId,
        actionLabel: `Buka Level ${firstUnfinished.levelId}`,
      };
    } else {
      weeklyRecommendation = {
        title: "Semua Level Tuntas — Tantang Kecepatan Nalar!",
        reason:
          "Luar biasa! Anak telah menyelesaikan seluruh misi Level 1–3 dan menguasai dasar logika Python. Ajak anak mengulang Level 3 untuk memantapkan penalaran boolean.",
        targetLevel: 3,
        actionLabel: "Ulangi Level 3",
      };
    }

    return {
      perLevelStats,
      totalAttempts,
      patternAccuracyPct,
      totalSolvedMissions,
      totalMissions,
      completedLevelsCount,
      weeklyRecommendation,
    };
  }, [progress]);

  return {
    progress,
    metrics,
    recordAnswer,
    recordRetry,
    setActiveZone,
    resetProgress,
  };
}
