import { Sparkles } from "lucide-react";
import {
  CUPCAKE_BONUS_QUESTIONS,
  CUPCAKE_CIPHER_TABLE,
  CUPCAKE_WORD_CHALLENGES,
} from "@/data/logicData";
import { CupcakeSvg, type CupcakeLetter } from "@/components/CupcakeSvg";
import { WordCipherMission } from "@/components/WordCipherMission";
import type { GradeLevel } from "@/lib/gradeLevel";

interface SandiCupcakeMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SandiCupcakeMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SandiCupcakeMissionProps) {
  return (
    <WordCipherMission
      gameId="sandi-cupcake"
      gradeLevel={gradeLevel}
      tableTitle="Tabel Sandi Cupcake"
      entries={CUPCAKE_CIPHER_TABLE}
      words={CUPCAKE_WORD_CHALLENGES}
      bonusQuestions={CUPCAKE_BONUS_QUESTIONS}
      showSecretSentenceBanner
      renderSymbol={(letter, className) => (
        <CupcakeSvg letter={letter as CupcakeLetter} className={className} />
      )}
      reflectionBanner={
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Keren! Sandi cupcake ini mengenalkan konsep{" "}
              <strong>pemetaan simbol ke huruf</strong> seperti penggunaan{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                dictionary
              </code>{" "}
              di Python!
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
