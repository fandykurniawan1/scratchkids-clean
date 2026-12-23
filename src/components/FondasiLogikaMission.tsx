import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  FONDASI_FILL_CARDS,
  FONDASI_QUESTIONS,
  getCodeItem,
  type ChoiceOption,
} from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeFillCards } from "@/components/CodeFillCards";
import { LogicLamp3D } from "@/components/three/LogicLamp3D";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface FondasiLogikaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onHighlightItems?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const STAGE_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  Negasi: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  "Aturan DAN": "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
  "Aturan ATAU": "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
  "Tebak Lampu": "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
  "Substitusi Kode": "bg-violet-100 text-violet-800 ring-1 ring-violet-200",
  "Hitung Kode (+ / −)": "bg-teal-100 text-teal-800 ring-1 ring-teal-200",
};

export function FondasiLogikaMission({
  gradeLevel = "3-4",
  soundMuted,
  onHighlightItems,
  onWrongAttempt,
  onAllSolved,
}: FondasiLogikaMissionProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");

  const baseQuestions =
    gradeLevel === "1-2" ? FONDASI_QUESTIONS.slice(0, 6) : FONDASI_QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => ({
          ...item,
          choices: shuffleDeterministic(item.choices, qIdx + 101),
        }))
      : baseQuestions;

  const q = activeQuestions[stepIdx];
  if (!q) return null;

  const isLastStep = stepIdx === activeQuestions.length - 1;

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (status === "correct") return;
    setSelectedId(choice.id);
    if (status === "wrong") setStatus("idle");
  };

  const handleCheckAnswer = () => {
    if (!selectedId || status === "correct") return;
    if (selectedId === q.correctChoiceId) {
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
    onHighlightItems?.([]);
    if (isLastStep) {
      onAllSolved();
    } else {
      setStepIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const renderChoiceVisual = (choice: ChoiceOption) => {
    if (!choice.codeItemIds || choice.codeItemIds.length === 0) return null;
    return (
      <div className="mb-1.5 flex items-center justify-center gap-1.5">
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
      {/* 3D Logic Lamp Stage + Stepper */}
      <div className="grid items-center gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-amber-50/50 p-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/90 p-2 shadow-inner">
            <LogicLamp3D isOn={status === "correct"} className="h-24 w-full" />
            <span
              className={`mt-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                status === "correct"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {status === "correct" ? "Lampu Logika Menyala ✨" : "Uji Logika untuk Menyalakan"}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 sm:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <span>
              Tahap {stepIdx + 1} / {activeQuestions.length}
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
            {activeQuestions.map((item, idx) => (
              <div
                key={item.id}
                title={item.stageBadge}
                className={`h-2.5 flex-1 rounded-full transition-all duration-300 ${
                  idx < stepIdx || (idx === stepIdx && status === "correct")
                    ? "bg-emerald-500"
                    : idx === stepIdx
                      ? "bg-indigo-600"
                      : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <p className="text-sm font-bold leading-snug text-slate-900 sm:text-base">{q.prompt}</p>

          {q.contextBox && (
            <div className="flex items-start gap-2 rounded-xl bg-indigo-50/80 px-3 py-2 text-xs text-indigo-900 ring-1 ring-indigo-100">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
              <p>{q.contextBox}</p>
            </div>
          )}
        </div>
      </div>

      {/* Answer Choices OR Code Fill Cards */}
      {q.isCodeFillStage ? (
        <CodeFillCards
          cards={FONDASI_FILL_CARDS}
          getItem={getCodeItem}
          prefillOperands
          onActiveItemsChange={onHighlightItems}
          soundMuted={soundMuted}
          onWrongAttempt={onWrongAttempt}
          onAllSolved={() => {
            onHighlightItems?.([]);
            setStatus("correct");
          }}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {q.choices.map((choice) => {
            const isSelected = selectedId === choice.id;
            const isCorrectChoice = choice.id === q.correctChoiceId;
            const isTrueFalse = choice.id === "true" || choice.id === "false";

            let buttonStyle =
              "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";

            if (isTrueFalse && status === "idle" && !isSelected) {
              buttonStyle =
                choice.id === "true"
                  ? "border-2 border-emerald-200 border-b-4 border-b-emerald-400 bg-gradient-to-b from-emerald-50 to-white text-emerald-900 hover:border-emerald-400"
                  : "border-2 border-rose-200 border-b-4 border-b-rose-400 bg-gradient-to-b from-rose-50 to-white text-rose-900 hover:border-rose-400";
            }

            if (status === "correct" && isCorrectChoice) {
              buttonStyle =
                "border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200";
            } else if (status === "wrong" && isSelected) {
              buttonStyle =
                "border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-50 text-amber-900 ring-4 ring-amber-200";
            } else if (isSelected) {
              buttonStyle =
                "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
            }

            return (
              <button
                key={choice.id}
                type="button"
                disabled={status === "correct"}
                onClick={() => handleSelectChoice(choice)}
                className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center rounded-2xl p-3.5 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5 active:scale-[0.98] disabled:cursor-default disabled:hover:translate-y-0 ${buttonStyle}`}
              >
                {renderChoiceVisual(choice)}
                <div className="flex items-center gap-2">
                  {isTrueFalse && (
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full ${
                        choice.id === "true"
                          ? "bg-emerald-500 text-white"
                          : "bg-rose-500 text-white"
                      }`}
                    >
                      {choice.id === "true" ? (
                        <Check className="size-3.5 stroke-[3]" />
                      ) : (
                        <X className="size-3.5 stroke-[3]" />
                      )}
                    </span>
                  )}
                  <span className="text-base font-extrabold">{choice.label}</span>
                  {status === "correct" && isCorrectChoice && (
                    <CheckCircle2 className="size-5 text-emerald-600" />
                  )}
                </div>
                {choice.sublabel && (
                  <span className="mt-0.5 text-xs font-medium opacity-75">{choice.sublabel}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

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
        {q.isCodeFillStage ? (
          status !== "correct" ? (
            <div className="space-y-1.5">
              <p className="text-center text-xs font-semibold text-slate-500">
                Isi ke-6 kartu penjumlahan &amp; pengurangan di atas dulu ya!
              </p>
              <button
                type="button"
                disabled
                className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border-b-4 border-slate-300 bg-slate-200 px-5 py-2.5 text-sm font-extrabold text-slate-500"
              >
                Selesai &amp; Ambil Bintang!
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <Sparkles className="size-4" />
              Selesai &amp; Ambil Bintang!
            </button>
          )
        ) : status === "idle" ? (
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
        ) : status === "wrong" ? (
          <button
            type="button"
            onClick={handleRetry}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <RotateCcw className="size-4" />
            Coba Jawab Lagi
          </button>
        ) : (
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
