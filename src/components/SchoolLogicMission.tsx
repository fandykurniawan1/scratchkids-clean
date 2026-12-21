import { useState } from "react";
import { CheckCircle2, ChevronRight, RotateCcw, XCircle } from "lucide-react";
import { SCHOOL_LOGIC_QUESTIONS, getSchoolCodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { playNodeClickSound } from "@/lib/soundEffects";

interface SchoolLogicMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  Negasi: "bg-rose-100 text-rose-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
  "Aturan ATAU": "bg-sky-100 text-sky-800",
  "Tebak Misteri": "bg-amber-100 text-amber-800",
};

export function SchoolLogicMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SchoolLogicMissionProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [finished, setFinished] = useState(false);

  const q = SCHOOL_LOGIC_QUESTIONS[stepIdx];
  if (!q) return null;

  const handleSelectOption = (optionId: string) => {
    if (status === "correct" || finished) return;
    setSelectedId(optionId);
    const isCorrect = optionId === q.correctOptionId;

    if (isCorrect) {
      setStatus("correct");
      playNodeClickSound(soundMuted);
      if (stepIdx === SCHOOL_LOGIC_QUESTIONS.length - 1) {
        setFinished(true);
        onAllSolved();
      }
    } else {
      setStatus("wrong");
      onWrongAttempt();
    }
  };

  const handleRetry = () => {
    setSelectedId(null);
    setStatus("idle");
  };

  const handleNext = () => {
    if (stepIdx + 1 < SCHOOL_LOGIC_QUESTIONS.length) {
      setStepIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  return (
    <div className="space-y-4">
      {/* Progress Dots + Counter */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>
            Soal {stepIdx + 1} / {SCHOOL_LOGIC_QUESTIONS.length}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
              BADGE_STYLE[q.logicBadge] ?? "bg-slate-100 text-slate-700"
            }`}
          >
            {q.logicBadge}
          </span>
        </div>

        <div className="flex gap-1.5">
          {SCHOOL_LOGIC_QUESTIONS.map((item, idx) => (
            <div
              key={item.id}
              className={`h-2 flex-1 rounded-full transition ${
                idx < stepIdx || (idx === stepIdx && status === "correct")
                  ? "bg-emerald-500"
                  : idx === stepIdx
                    ? "bg-indigo-600"
                    : "bg-slate-200"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
        <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">{q.prompt}</p>

        {/* Big Option Cards */}
        <div
          className={`mt-4 grid gap-3 ${
            q.options.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2"
          }`}
        >
          {q.options.map((opt) => {
            const schoolItem = opt.schoolItemId ? getSchoolCodeItem(opt.schoolItemId) : undefined;
            const isSelected = selectedId === opt.id;
            const isCorrectOpt = opt.id === q.correctOptionId;

            let cardStyle =
              "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40";
            if (status === "correct" && isCorrectOpt) {
              cardStyle = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
            } else if (status === "wrong" && isSelected) {
              cardStyle = "border-amber-500 bg-amber-50 ring-2 ring-amber-200";
            } else if (isSelected) {
              cardStyle = "border-indigo-500 bg-indigo-50";
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={status === "correct"}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 p-4 text-center transition disabled:cursor-default ${cardStyle}`}
              >
                {schoolItem && (
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-amber-50/80 ring-1 ring-amber-200/80">
                    <CodeIcon item={schoolItem} size="md" />
                  </span>
                )}
                <span className="text-base font-extrabold text-slate-900">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Feedback & Explanation */}
      {status !== "idle" && !finished && (
        <div
          className={`rounded-2xl border p-4 ${
            status === "correct"
              ? "border-emerald-200 bg-emerald-50/85"
              : "border-amber-200 bg-amber-50/85"
          }`}
        >
          <div className="flex items-start gap-3">
            {status === "correct" ? (
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 size-6 shrink-0 text-amber-600" />
            )}

            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h3
                  className={`text-sm font-extrabold sm:text-base ${
                    status === "correct" ? "text-emerald-900" : "text-amber-900"
                  }`}
                >
                  {status === "correct"
                    ? "Mantap! Jawabanmu Benar!"
                    : "Belum tepat — yuk cek penjelasan logikanya!"}
                </h3>
                <p
                  className={`mt-1 text-sm leading-relaxed ${
                    status === "correct" ? "text-emerald-900/90" : "text-amber-900/90"
                  }`}
                >
                  {q.explanation}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {status === "wrong" && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600"
                  >
                    <RotateCcw className="size-3.5" />
                    Coba Jawab Lagi
                  </button>
                )}

                {status === "correct" && stepIdx + 1 < SCHOOL_LOGIC_QUESTIONS.length && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    Soal Berikutnya
                    <ChevronRight className="size-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
