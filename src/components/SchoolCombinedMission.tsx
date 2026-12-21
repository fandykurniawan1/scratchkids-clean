import { useState } from "react";
import { CheckCircle2, ChevronRight, Sparkles } from "lucide-react";
import { SchoolCodeMission } from "@/components/SchoolCodeMission";
import { SchoolLogicMission } from "@/components/SchoolLogicMission";
import { playNodeClickSound } from "@/lib/soundEffects";

interface SchoolCombinedMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SchoolCombinedMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SchoolCombinedMissionProps) {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stage1Solved, setStage1Solved] = useState(false);

  return (
    <div className="space-y-4">
      {/* 2-Stage Mini Stepper */}
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3">
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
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
            soundMuted={soundMuted}
            onWrongAttempt={onWrongAttempt}
            onAllSolved={() => setStage1Solved(true)}
          />

          {stage1Solved && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p className="text-sm leading-relaxed font-medium">
                  Hebat! Kamu baru saja memakai <strong>tabel kode baru</strong> dengan aturan yang
                  sama. Sekarang lanjut ke Tahap 2 untuk menguji logika matematikamu!
                </p>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    playNodeClickSound(soundMuted);
                    setStage(2);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
                >
                  Lanjut Tahap 2: Logika Alat Sekolah
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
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
