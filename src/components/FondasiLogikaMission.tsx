import { useState } from "react";
import { CheckCircle2, ChevronRight, HelpCircle, RotateCcw, XCircle } from "lucide-react";
import {
  FONDASI_FILL_CARDS,
  FONDASI_QUESTIONS,
  getCodeItem,
  type ChoiceOption,
} from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeFillCards } from "@/components/CodeFillCards";
import { playNodeClickSound } from "@/lib/soundEffects";

interface FondasiLogikaMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const STAGE_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  Negasi: "bg-rose-100 text-rose-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
  "Aturan ATAU": "bg-sky-100 text-sky-800",
  "Tebak Lampu": "bg-amber-100 text-amber-800",
  "Substitusi Kode": "bg-violet-100 text-violet-800",
  "Hitung Kode (+ / −)": "bg-teal-100 text-teal-800",
};

export function FondasiLogikaMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: FondasiLogikaMissionProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [finished, setFinished] = useState(false);

  const q = FONDASI_QUESTIONS[stepIdx];
  if (!q) return null;

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (status === "correct" || finished) return;
    setSelectedId(choice.id);

    if (choice.id === q.correctChoiceId) {
      setStatus("correct");
      playNodeClickSound(soundMuted);
      if (stepIdx === FONDASI_QUESTIONS.length - 1) {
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
    if (stepIdx + 1 < FONDASI_QUESTIONS.length) {
      setStepIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const renderChoiceVisual = (choice: ChoiceOption) => {
    if (!choice.codeItemIds || choice.codeItemIds.length === 0) return null;
    return (
      <div className="mb-2 flex items-center justify-center gap-1.5">
        {choice.codeItemIds.map((itemId, idx) => {
          const item = getCodeItem(itemId);
          if (!item) return null;
          return (
            <span key={`${choice.id}-${itemId}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && (
                <span className="text-xs font-extrabold text-slate-400">
                  {choice.label.includes("-") ? "−" : "+"}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-xl bg-white px-2 py-1 shadow-xs ring-1 ring-slate-200">
                <CodeIcon item={item} size="sm" />
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Mini Stepper / Progress Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
          <span>
            Tahap {stepIdx + 1} / {FONDASI_QUESTIONS.length}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
              STAGE_BADGE_STYLE[q.stageBadge] ?? "bg-slate-100 text-slate-700"
            }`}
          >
            {q.stageBadge}
          </span>
        </div>

        <div className="flex gap-1.5">
          {FONDASI_QUESTIONS.map((item, idx) => (
            <div
              key={item.id}
              title={item.stageBadge}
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

        {q.contextBox && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-indigo-50/80 px-3.5 py-2.5 text-xs text-indigo-900 ring-1 ring-indigo-100 sm:text-sm">
            <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
            <p>{q.contextBox}</p>
          </div>
        )}

        {/* Answer Choices OR Code Fill Cards */}
        {q.isCodeFillStage ? (
          <div className="mt-4">
            <CodeFillCards
              cards={FONDASI_FILL_CARDS}
              getItem={getCodeItem}
              soundMuted={soundMuted}
              onWrongAttempt={onWrongAttempt}
              onAllSolved={() => {
                setStatus("correct");
                setFinished(true);
                onAllSolved();
              }}
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {q.choices.map((choice) => {
              const isSelected = selectedId === choice.id;
              const isCorrectChoice = choice.id === q.correctChoiceId;

              let buttonStyle =
                "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40";
              if (status === "correct" && isCorrectChoice) {
                buttonStyle = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
              } else if (status === "wrong" && isSelected) {
                buttonStyle = "border-amber-500 bg-amber-50 ring-2 ring-amber-200";
              } else if (isSelected) {
                buttonStyle = "border-indigo-500 bg-indigo-50";
              }

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={status === "correct"}
                  onClick={() => handleSelectChoice(choice)}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition disabled:cursor-default ${buttonStyle}`}
                >
                  {renderChoiceVisual(choice)}
                  <span className="text-base font-extrabold text-slate-900">{choice.label}</span>
                  {choice.sublabel && (
                    <span className="mt-0.5 text-xs font-medium text-slate-500">
                      {choice.sublabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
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

                {status === "correct" && stepIdx + 1 < FONDASI_QUESTIONS.length && (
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
