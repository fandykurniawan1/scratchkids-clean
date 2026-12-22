import { useState } from "react";
import { Check, CheckCircle2, ChevronRight, RotateCcw, Sparkles, X, XCircle } from "lucide-react";
import { SCHOOL_LOGIC_QUESTIONS, getSchoolCodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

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

  const q = SCHOOL_LOGIC_QUESTIONS[stepIdx];
  if (!q) return null;

  const isLastStep = stepIdx === SCHOOL_LOGIC_QUESTIONS.length - 1;

  const handleSelectOption = (optionId: string) => {
    if (status === "correct") return;
    setSelectedId(optionId);
    if (status === "wrong") setStatus("idle");
  };

  const handleCheckAnswer = () => {
    if (!selectedId || status === "correct") return;
    if (selectedId === q.correctOptionId) {
      playNodeClickSound(soundMuted);
      setStatus("correct");
    } else {
      playLockedSound(soundMuted);
      setStatus("wrong");
      onWrongAttempt();
    }
  };

  const handleRetry = () => {
    setSelectedId(null);
    setStatus("idle");
  };

  const handleNextOrFinish = () => {
    if (isLastStep) {
      onAllSolved();
    } else {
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

        {/* Glossy 3D Option Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {q.options.map((opt) => {
            const schoolItem = opt.schoolItemId ? getSchoolCodeItem(opt.schoolItemId) : undefined;
            const isSelected = selectedId === opt.id;
            const isCorrectOpt = opt.id === q.correctOptionId;
            const isTrueFalse = opt.id === "true" || opt.id === "false";

            let cardStyle =
              "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";

            if (isTrueFalse && status === "idle" && !isSelected) {
              cardStyle =
                opt.id === "true"
                  ? "border-2 border-emerald-200 border-b-4 border-b-emerald-400 bg-gradient-to-b from-emerald-50 to-white text-emerald-900 hover:border-emerald-400"
                  : "border-2 border-rose-200 border-b-4 border-b-rose-400 bg-gradient-to-b from-rose-50 to-white text-rose-900 hover:border-rose-400";
            }

            if (status === "correct" && isCorrectOpt) {
              cardStyle =
                "border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200";
            } else if (status === "wrong" && isSelected) {
              cardStyle =
                "border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-50 text-amber-900 ring-4 ring-amber-200";
            } else if (isSelected) {
              cardStyle =
                "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={status === "correct"}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-3 rounded-2xl p-3.5 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5 active:scale-[0.98] disabled:cursor-default disabled:hover:translate-y-0 ${cardStyle}`}
              >
                {isTrueFalse && (
                  <span
                    className={`inline-flex size-7 items-center justify-center rounded-full ${
                      opt.id === "true"
                        ? "bg-emerald-500 text-white"
                        : "bg-rose-500 text-white"
                    }`}
                  >
                    {opt.id === "true" ? (
                      <Check className="size-4 stroke-[3]" />
                    ) : (
                      <X className="size-4 stroke-[3]" />
                    )}
                  </span>
                )}
                {schoolItem && (
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-amber-50/80 ring-1 ring-amber-200/80">
                    <CodeIcon item={schoolItem} size="md" />
                  </span>
                )}
                <span className="text-base font-extrabold">{opt.label}</span>
                {status === "correct" && isCorrectOpt && (
                  <CheckCircle2 className="size-5 text-emerald-600" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Feedback & Explanation */}
      {status !== "idle" && (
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
            <div className="min-w-0 flex-1">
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
          </div>
        </div>
      )}

      {/* Single Sticky Primary CTA at Bottom of Modal */}
      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {status === "idle" && (
          <div className="space-y-1.5">
            {!selectedId && (
              <p className="text-center text-xs font-semibold text-slate-500">
                Pilih salah satu jawaban di atas dulu ya!
              </p>
            )}
            <button
              type="button"
              disabled={!selectedId}
              onClick={handleCheckAnswer}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:hover:translate-y-0"
            >
              Cek Jawaban
            </button>
          </div>
        )}

        {status === "wrong" && (
          <button
            type="button"
            onClick={handleRetry}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <RotateCcw className="size-4" />
            Coba Jawab Lagi
          </button>
        )}

        {status === "correct" && (
          <button
            type="button"
            onClick={handleNextOrFinish}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            {isLastStep ? (
              <>
                <Sparkles className="size-4" />
                Selesai &amp; Ambil Bintang!
              </>
            ) : (
              <>
                Lanjut Soal Berikutnya
                <ChevronRight className="size-4" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
