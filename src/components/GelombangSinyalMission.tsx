import { Sparkles } from "lucide-react";
import { WAVE_SIGNAL_LOGIC_QUESTIONS, WAVE_SIGNAL_ROWS } from "@/data/logicData";
import { TraceableLoopMission } from "@/components/TraceableLoopMission";

interface GelombangSinyalMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function GelombangSinyalMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: GelombangSinyalMissionProps) {
  return (
    <TraceableLoopMission
      gameId="wave-signal"
      rows={WAVE_SIGNAL_ROWS}
      logicQuestions={WAVE_SIGNAL_LOGIC_QUESTIONS}
      rowProgressLabel="Lintasan Selesai"
      tracePromptHint="Tebali semua lintasan dari MULAI ke FINIS dulu ya!"
      continuousPath
      fillOnComplete={false}
      guideButtonLabel="Lihat Animasi"
      clearButtonLabel="Ulangi Baris"
      closingBanner={
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/90 p-4 text-cyan-950">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-cyan-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Keren! Gelombang Kotak (Biru Toska) mirip cara komputer berpikir: hanya dua
              keadaan—ATAS (
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-cyan-700">
                1 / True / Nyala
              </code>
              ) dan BAWAH (
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-cyan-700">
                0 / False / Mati
              </code>
              )!
            </p>
          </div>
        </div>
      }
      soundMuted={soundMuted}
      onWrongAttempt={onWrongAttempt}
      onAllSolved={onAllSolved}
    />
  );
}
