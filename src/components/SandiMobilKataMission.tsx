import { Sparkles } from "lucide-react";
import {
  CIPHER_BONUS_QUESTIONS,
  CIPHER_CAR_TABLE,
  CIPHER_WORD_CHALLENGES,
  type CipherCarLetter,
} from "@/data/logicData";
import { CipherCarSvg } from "@/components/CipherCarSvg";
import { WordCipherMission } from "@/components/WordCipherMission";
import type { GradeLevel } from "@/lib/gradeLevel";

interface SandiMobilKataMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SandiMobilKataMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SandiMobilKataMissionProps) {
  return (
    <WordCipherMission
      gameId="sandi-mobil-kata"
      gradeLevel={gradeLevel}
      tableTitle="Tabel Sandi Mobil"
      entries={CIPHER_CAR_TABLE}
      words={CIPHER_WORD_CHALLENGES}
      bonusQuestions={CIPHER_BONUS_QUESTIONS}
      renderSymbol={(letter, className) => (
        <CipherCarSvg letter={letter as CipherCarLetter} className={className} />
      )}
      reflectionBanner={
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-xs leading-relaxed font-semibold sm:text-sm">
              Keren! Menerjemahkan gambar menjadi huruf seperti ini adalah cara kerja{" "}
              <strong>Enkripsi &amp; Dictionary</strong> di Python!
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
