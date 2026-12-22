import { Sparkles } from "lucide-react";
import { LINE_SYMBOL_LOGIC_QUESTIONS, LINE_SYMBOL_ROWS } from "@/data/logicData";
import { TraceableLoopMission } from "@/components/TraceableLoopMission";

interface PolaGarisMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function PolaGarisMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: PolaGarisMissionProps) {
  return (
    <TraceableLoopMission
      gameId="pola-garis"
      rows={LINE_SYMBOL_ROWS}
      logicQuestions={LINE_SYMBOL_LOGIC_QUESTIONS}
      rowProgressLabel="Baris Pola Selesai"
      tracePromptHint="Tebali semua pola garis di setiap baris dulu ya!"
      fillOnComplete={false}
      closingBanner={
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 p-4 text-indigo-950">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-indigo-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Mantap! Garis{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                &lt;
              </code>{" "}
              artinya kurang dari, sedangkan{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                /
              </code>{" "}
              artinya pembagian di Python. Dengan menghitung berapa kali pola diulang (
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                6×
              </code>{" "}
              atau{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                8×
              </code>
              ), kamu sudah melatih{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                for i in range(n):
              </code>
              !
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
