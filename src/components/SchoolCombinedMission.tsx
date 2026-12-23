import { useState } from "react";
import { CheckCircle2, ChevronRight, Sparkles } from "lucide-react";
import { SchoolCodeMission } from "@/components/SchoolCodeMission";
import { SchoolLogicMission } from "@/components/SchoolLogicMission";
import { playNodeClickSound } from "@/lib/soundEffects";
import type { GradeLevel } from "@/lib/gradeLevel";

interface SchoolCombinedMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onHighlightItems?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SchoolCombinedMission({
  gradeLevel = "3-4",
  soundMuted,
  onHighlightItems,
  onWrongAttempt,
  onAllSolved,
}: SchoolCombinedMissionProps) {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stage1Solved, setStage1Solved] = useState(false);

  return (
    <div className="space-y-4">
      {/* 2-Stage Mini Stepper */}
      {gradeLevel === "1-2" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-xs font-bold text-emerald-800">
          💡 Mode Dasar (Kelas 1–2): Cocokkan gambar benda dengan angka di tabel kode atas!
        </div>
      )}
      {gradeLevel === "5-6" && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/90 px-3.5 py-2 text-xs font-bold text-violet-800">
          🏆 Mode Tantangan (Kelas 5–6): Selesaikan kedua tahap untuk meraih +5 ⭐ bonus!
        </div>
      )}
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {stage1Solved && <CheckCircle2 className="size-3.5" />}
              Tahap 1: Kode Alat Sekolah
            </span>
            <ChevronRight className="size-4 text-slate-400" />
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 2
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-slate-500 ring-1 ring-slate-200"
              }`}
            >
              Tahap 2: Logika Alat Sekolah
            </span>
          </div>
        </div>

        {/* 2-segment progress bar */}
        <div className="mt-2.5 flex gap-2">
          <div
            className={`h-2 flex-1 rounded-full transition ${
              stage1Solved ? "bg-emerald-500" : "bg-indigo-600"
            }`}
          />
          <div
            className={`h-2 flex-1 rounded-full transition ${
              stage === 2 ? "bg-indigo-600" : "bg-slate-200"
            }`}
          />
        </div>
      </div>

      {stage === 1 ? (
        <div className="space-y-4">
          <SchoolCodeMission
            gradeLevel={gradeLevel}
            soundMuted={soundMuted}
            onActiveItemsChange={onHighlightItems}
            onWrongAttempt={onWrongAttempt}
            onAllSolved={() => {
              onHighlightItems?.([]);
              setStage1Solved(true);
            }}
          />

          {stage1Solved && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p className="text-sm leading-relaxed font-medium">
                  Hebat! Kamu baru saja memakai <strong>tabel kode baru</strong> dengan aturan yang
                  sama. Sekarang lanjut ke Tahap 2 untuk menguji logika matematikamu!
                </p>
              </div>
            </div>
          )}

          {/* Single Sticky Primary CTA for Stage 1 */}
          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {!stage1Solved ? (
              <div className="space-y-1.5">
                <p className="text-center text-xs font-semibold text-slate-500">
                  Isi semua 6 kartu kode alat sekolah di atas terlebih dahulu ya!
                </p>
                <button
                  type="button"
                  disabled
                  className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border-b-4 border-slate-300 bg-slate-200 px-5 py-2.5 text-sm font-extrabold text-slate-500"
                >
                  Lanjut Soal Berikutnya
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setStage(2);
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
              >
                Lanjut Soal Berikutnya
                <ChevronRight className="size-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <SchoolLogicMission
          soundMuted={soundMuted}
          onWrongAttempt={onWrongAttempt}
          onAllSolved={onAllSolved}
        />
      )}
    </div>
  );
}
