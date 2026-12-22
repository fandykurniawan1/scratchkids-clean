import { Sparkles } from "lucide-react";
import { SHAPE_LOOP_LOGIC_QUESTIONS, SHAPE_LOOP_ROWS } from "@/data/logicData";
import { TraceableLoopMission } from "@/components/TraceableLoopMission";

interface BentukLoopMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function BentukLoopMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: BentukLoopMissionProps) {
  return (
    <TraceableLoopMission
      gameId="bentuk-loop"
      rows={SHAPE_LOOP_ROWS}
      logicQuestions={SHAPE_LOOP_LOGIC_QUESTIONS}
      rowProgressLabel="Baris Loop 4× Selesai"
      tracePromptHint="Tebali semua 4 bentuk di setiap baris dulu ya!"
      fillOnComplete
      closingBanner={
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 p-4 text-indigo-950">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-indigo-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Keren! Menggambar 4 bentuk yang sama dalam satu baris persis seperti Perulangan (
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                Loop 4×
              </code>
              ) di Python!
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
