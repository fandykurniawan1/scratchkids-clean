import { Sparkles } from "lucide-react";
import { WAVE_JUMP_LOGIC_QUESTIONS, WAVE_JUMP_ROWS } from "@/data/logicData";
import { TraceableLoopMission } from "@/components/TraceableLoopMission";

interface OmbakLompatanMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function OmbakLompatanMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: OmbakLompatanMissionProps) {
  return (
    <TraceableLoopMission
      gameId="wave-jump"
      rows={WAVE_JUMP_ROWS}
      logicQuestions={WAVE_JUMP_LOGIC_QUESTIONS}
      rowProgressLabel="Lintasan Selesai"
      tracePromptHint="Tebali semua lintasan dari MULAI ke FINIS dulu ya!"
      continuousPath
      fillOnComplete={false}
      guideButtonLabel="Lihat Animasi"
      clearButtonLabel="Ulangi Baris"
      closingBanner={
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 p-4 text-indigo-950">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-indigo-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Mantap! Dengan membandingkan jumlah ulangan tiap baris—seperti{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                5 == 5
              </code>{" "}
              (sama) dan{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                4 &lt; 6
              </code>{" "}
              (lebih sedikit)—kamu sudah melatih operator perbandingan di Python!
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
