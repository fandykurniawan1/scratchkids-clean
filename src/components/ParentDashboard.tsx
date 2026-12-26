import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  Gamepad2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { LEVELS, QUESTIONS, type LevelId } from "@/data/logicData";
import {
  GRADE_MISSION_IDS,
  GRADE_Z2_MISSION_IDS,
  GRADE_OPTIONS,
} from "@/lib/gradeLevel";
import { GAME_CARDS } from "@/components/GameHub";
import { loadGameBestScores } from "@/lib/gameScores";
import type { LevelStatSummary, ProgressState, WeeklyRecommendation } from "@/hooks/useProgress";

interface ParentDashboardProps {
  progress: ProgressState;
  metrics: {
    perLevelStats: LevelStatSummary[];
    totalAttempts: number;
    patternAccuracyPct: number;
    totalSolvedMissions: number;
    totalMissions: number;
    completedLevelsCount: number;
    weeklyRecommendation: WeeklyRecommendation;
  };
  onGoToLevel: (level: LevelId) => void;
  onResetProgress: () => void;
}

export function ParentDashboard({
  progress,
  metrics,
  onGoToLevel,
  onResetProgress,
}: ParentDashboardProps) {
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const gameScores = useMemo(() => loadGameBestScores(), []);
  const activeGames = useMemo(() => GAME_CARDS.filter((g) => g.available), []);

  const handleConfirmReset = () => {
    onResetProgress();
    setIsResetModalOpen(false);
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden pt-4 pb-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 sm:px-6 lg:px-8">
      {/* HEADER */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <BarChart3 className="size-3.5" />
            Pantauan Real-Time (Tersimpan Lokal)
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Laporan Perkembangan Anak
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan kemampuan logika, keberanian mencoba ulang, dan pencapaian lencana anak.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsResetModalOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="size-4" />
          Reset Progres
        </button>
      </section>

      {/* 4 KEY METRIC CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Paham Pola &amp; Aturan
            </span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <Target className="size-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {metrics.patternAccuracyPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.totalAttempts > 0
              ? `Dari ${metrics.totalAttempts} kali percobaan menjawab`
              : "Belum ada jawaban terekam"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Berani Memperbaiki Jawaban
            </span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <RefreshCw className="size-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{progress.retryCount}x</p>
          <p className="mt-1 text-xs text-slate-500">
            Jumlah percobaan ulang &amp; latihan kembali
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Total Misi Selesai
            </span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <CheckCircle2 className="size-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {metrics.totalSolvedMissions}
            <span className="text-lg font-bold text-slate-400">/{metrics.totalMissions}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.completedLevelsCount} dari {LEVELS.length} level tuntas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Lencana Diraih
            </span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <Award className="size-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {progress.earnedBadges.length}
            <span className="text-lg font-bold text-slate-400">/{LEVELS.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total bintang terkumpul: {progress.stars} ⭐
          </p>
        </div>
      </section>

      {/* CHART & WEEKLY RECOMMENDATION */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Progress Bar / Bar Chart per Level */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Grafik Progres per Level</h2>
              <p className="text-xs text-slate-500">
                Persentase misi yang diselesaikan &amp; akurasi pemahaman per level
              </p>
            </div>
          </div>

          {/* Simple Vertical Bar Chart + Detailed Horizontal Bars */}
          <div className="mb-6 grid grid-cols-3 gap-4 rounded-2xl bg-slate-50 p-4">
            {metrics.perLevelStats.map((stat) => {
              const barColor =
                stat.levelId === 1
                  ? "bg-emerald-500"
                  : stat.levelId === 2
                    ? "bg-indigo-500"
                    : "bg-amber-500";
              return (
                <div key={stat.levelId} className="flex flex-col items-center">
                  <div className="flex h-32 w-full max-w-16 items-end justify-center rounded-xl bg-slate-200/70 p-1.5">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${barColor}`}
                      style={{ height: `${Math.max(stat.progressPct, 6)}%` }}
                      title={`Level ${stat.levelId}: ${stat.progressPct}% selesai`}
                    />
                  </div>
                  <p className="mt-2 text-xs font-extrabold text-slate-800">Level {stat.levelId}</p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {stat.progressPct}% selesai
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-4">
            {metrics.perLevelStats.map((stat) => {
              const fillColor =
                stat.levelId === 1
                  ? "bg-emerald-500"
                  : stat.levelId === 2
                    ? "bg-indigo-600"
                    : "bg-amber-500";
              return (
                <div
                  key={stat.levelId}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{stat.title}</p>
                      <p className="text-xs text-slate-500">Kelas 1–6 (Dasar s.d. Tantangan)</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-extrabold text-slate-800">
                        {stat.solvedCount}/{stat.totalCount} Misi
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Akurasi: {stat.attempts > 0 ? `${stat.accuracyPct}%` : "Belum dicoba"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${fillColor}`}
                      style={{ width: `${stat.progressPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Rekomendasi Minggu Ini + Badges */}
        <div className="space-y-6 lg:col-span-5">
          {/* Rekomendasi Minggu Ini */}
          <div className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-amber-50/60 p-6 shadow-sm">
            <div className="flex items-center gap-2 text-indigo-700">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Compass className="size-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider">
                  Rekomendasi Minggu Ini
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  {metrics.weeklyRecommendation.title}
                </h2>
              </div>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {metrics.weeklyRecommendation.reason}
            </p>

            <button
              type="button"
              onClick={() => onGoToLevel(metrics.weeklyRecommendation.targetLevel)}
              className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              {metrics.weeklyRecommendation.actionLabel}
              <ArrowRight className="size-4" />
            </button>
          </div>

          {/* Daftar Lencana */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Koleksi Lencana</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                <Sparkles className="size-3.5" />
                {progress.earnedBadges.length}/{LEVELS.length} Terbuka
              </span>
            </div>

            <div className="space-y-3">
              {LEVELS.map((lvl) => {
                const earned = progress.earnedBadges.includes(lvl.id);
                return (
                  <div
                    key={lvl.id}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 transition ${
                      earned
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-slate-200 bg-slate-50 opacity-75"
                    }`}
                  >
                    <div
                      className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-2xl ${
                        earned ? "bg-white shadow-xs" : "bg-slate-200 grayscale"
                      }`}
                    >
                      {lvl.badgeEmoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">{lvl.badgeName}</p>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            earned ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {earned ? "Diraih" : "Terkunci"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{lvl.badgeDescription}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* PROGRES PER KELAS (LEVEL 1, LEVEL 2, LEVEL 3) */}
      <section className="flex w-full flex-col gap-6">
        {/* Progres Terpisah Per Kelas (Level 1) */}
        {(() => {
          const l1Map = new Map(
            QUESTIONS.filter((q) => q.level === 1).map((q) => [q.id, q]),
          );

          return (
            <div className="w-full min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">
                    Progres Per Kelas (Level 1 • Taman Hijau)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Setiap tingkat kelas memiliki daftar misi dan pencapaian bintang yang tersimpan terpisah
                  </p>
                </div>
              </div>

              <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-3">
                {GRADE_OPTIONS.map((gradeOpt) => {
                  const missionIds = GRADE_MISSION_IDS[gradeOpt.id];
                  const bucket = progress.gradeProgress?.[gradeOpt.id] ?? {
                    solvedIds: [],
                    nodeStars: {},
                  };
                  const solvedCount = bucket.solvedIds.filter((id) =>
                    missionIds.includes(id),
                  ).length;
                  const pct =
                    missionIds.length > 0
                      ? Math.round((solvedCount / missionIds.length) * 100)
                      : 0;

                  return (
                    <div
                      key={gradeOpt.id}
                      className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${gradeOpt.badgeClass}`}
                        >
                          {gradeOpt.label} ({gradeOpt.shortTag})
                        </span>
                        <span className="text-xs font-extrabold text-slate-700">
                          {solvedCount}/{missionIds.length} Misi
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex w-full flex-wrap gap-2">
                        {missionIds.map((mId, idx) => {
                          const q = l1Map.get(mId);
                          const isSolved = bucket.solvedIds.includes(mId);
                          const stars = bucket.nodeStars[mId] ?? 0;
                          const num = String(idx + 1).padStart(2, "0");
                          return (
                            <span
                              key={mId}
                              title={q?.categoryTag ?? mId}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                                isSolved
                                  ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200"
                                  : "bg-white text-slate-500 ring-1 ring-slate-200"
                              }`}
                            >
                              <span>{num}</span>
                              {isSolved && (
                                <span className="text-amber-600">
                                  {"★".repeat(Math.max(1, stars))}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Progres Terpisah Per Kelas (Level 2 • Lembah Biru) */}
        {(() => {
          const l2Map = new Map(
            QUESTIONS.filter((q) => q.level === 2).map((q) => [q.id, q]),
          );

          return (
            <div className="w-full min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">
                    Progres Per Kelas (Level 2 • Lembah Biru)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Setiap tingkat kelas memiliki daftar misi dan pencapaian bintang yang tersimpan terpisah
                  </p>
                </div>
              </div>

              <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-3">
                {GRADE_OPTIONS.map((gradeOpt) => {
                  const missionIds = GRADE_Z2_MISSION_IDS[gradeOpt.id];
                  const bucket = progress.z2GradeProgress?.[gradeOpt.id] ?? {
                    solvedIds: [],
                    nodeStars: {},
                  };
                  const solvedCount = bucket.solvedIds.filter((id) =>
                    missionIds.includes(id),
                  ).length;
                  const pct =
                    missionIds.length > 0
                      ? Math.round((solvedCount / missionIds.length) * 100)
                      : 0;

                  return (
                    <div
                      key={gradeOpt.id}
                      className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${gradeOpt.badgeClass}`}
                        >
                          {gradeOpt.label} ({gradeOpt.shortTag})
                        </span>
                        <span className="text-xs font-extrabold text-slate-700">
                          {solvedCount}/{missionIds.length} Misi
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-sky-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex w-full flex-wrap gap-2">
                        {missionIds.map((mId, idx) => {
                          const q = l2Map.get(mId);
                          const isSolved = bucket.solvedIds.includes(mId);
                          const stars = bucket.nodeStars[mId] ?? 0;
                          const num = String(idx + 1).padStart(2, "0");
                          return (
                            <span
                              key={mId}
                              title={q?.categoryTag ?? mId}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                                isSolved
                                  ? "bg-sky-100 text-sky-800 ring-1 ring-sky-200"
                                  : "bg-white text-slate-500 ring-1 ring-slate-200"
                              }`}
                            >
                              <span>{num}</span>
                              {isSolved && (
                                <span className="text-amber-600">
                                  {"★".repeat(Math.max(1, stars))}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Progres Per Kelas (Level 3 • Dual-View Logika & Python) */}
        {(() => {
          const l3Questions = QUESTIONS.filter((q) => q.level === 3);
          const l3SolvedSet = new Set(progress.levels[3]?.solvedIds ?? []);

          return (
            <div className="w-full min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">
                    Progres Per Kelas (Level 3 • Dual-View Logika &amp; Python)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Setiap tingkat kelas memiliki mode latihan Awal, Menengah, dan Lanjutan pada misi Dual-View Python
                  </p>
                </div>
              </div>

              <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-3">
                {GRADE_OPTIONS.map((gradeOpt) => {
                  const solvedCount = l3Questions.filter((q) => l3SolvedSet.has(q.id)).length;
                  const pct =
                    l3Questions.length > 0
                      ? Math.round((solvedCount / l3Questions.length) * 100)
                      : 0;

                  return (
                    <div
                      key={gradeOpt.id}
                      className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${gradeOpt.badgeClass}`}
                        >
                          {gradeOpt.label} ({gradeOpt.shortTag})
                        </span>
                        <span className="text-xs font-extrabold text-slate-700">
                          {solvedCount}/{l3Questions.length} Misi
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex w-full flex-wrap gap-2">
                        {l3Questions.map((q, idx) => {
                          const isSolved = l3SolvedSet.has(q.id);
                          const stars = progress.nodeStars[q.id] ?? 0;
                          const num = String(idx + 1).padStart(2, "0");
                          return (
                            <span
                              key={q.id}
                              title={q.categoryTag ?? q.id}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                                isSolved
                                  ? "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200"
                                  : "bg-white text-slate-500 ring-1 ring-slate-200"
                              }`}
                            >
                              <span>{num}</span>
                              {isSolved && (
                                <span className="text-amber-600">
                                  {"★".repeat(Math.max(1, stars))}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* LAPORAN MINI-GAME (/game) */}
        <div className="w-full min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Gamepad2 className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900">
                  Skor Terbaik Mini-Game (/game)
                </h2>
                <p className="text-xs text-slate-500">
                  Rekap skor tertinggi yang tersimpan di perangkat untuk {activeGames.length} mini-game aktif
                </p>
              </div>
            </div>
          </div>

          <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeGames.map((game) => {
              const best = gameScores[game.id];
              return (
                <div
                  key={game.id}
                  className="flex w-full min-w-0 flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{game.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{game.focusLabel}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                    <span className="text-xs font-semibold text-slate-500">Skor Terbaik</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        typeof best === "number" && best > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {typeof best === "number" && best > 0 ? `${best} ⭐` : "Belum dimainkan"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* IN-PAGE CONFIRMATION MODAL FOR RESET PROGRESS */}
      {isResetModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                  <ShieldAlert className="size-6" />
                </span>
                <div>
                  <h2 id="reset-modal-title" className="text-lg font-bold text-slate-900">
                    Reset Semua Progres?
                  </h2>
                  <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                aria-label="Tutup dialog"
                className="cursor-pointer rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p>
                Seluruh bintang ({progress.stars} ⭐), misi yang sudah selesai, riwayat percobaan
                ulang, dan koleksi lencana akan dihapus dari perangkat ini.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="cursor-pointer rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="cursor-pointer rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
              >
                Ya, Reset Progres
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
