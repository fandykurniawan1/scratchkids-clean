import React from "react";
import { getGradeMeta, GRADE_OPTIONS, type GradeLevel } from "@/lib/gradeLevel";

interface GradeSelectorProps {
  value: GradeLevel;
  onChange: (grade: GradeLevel) => void;
  variant?: "banner" | "compact";
  title?: string;
}

export const GradeSelector: React.FC<GradeSelectorProps> = ({
  value,
  onChange,
  variant = "banner",
  title = "🎓 Pilihan Kelas Level 1",
}) => {
  if (variant === "compact") {
    return (
      <div
        className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/90 p-1"
        role="group"
        aria-label="Pilih Kelas Level 1"
      >
        {GRADE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              title={`${opt.label} (${opt.shortTag})`}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
                active ? opt.pillActiveClass : opt.pillIdleClass
              }`}
              style={{ touchAction: "manipulation" }}
            >
              <span>{opt.label}</span>
              <span
                className={`hidden rounded-full px-1.5 py-0.5 text-[9px] font-black sm:inline ${
                  active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {opt.shortTag}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-2xl rounded-2xl border border-emerald-200/90 bg-white/95 p-2.5 shadow-md backdrop-blur-md sm:p-3"
      role="group"
      aria-label="Pilih Tingkat Kelas Level 1"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 px-1">
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900 sm:text-xs">
          {title}
        </span>
        <span className="text-[11px] font-bold text-slate-600">
          {getGradeMeta(value).description}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {GRADE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`flex min-h-[44px] min-w-[100px] flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-all active:translate-y-0.5 sm:flex-row sm:gap-2 sm:px-3 ${
                active ? opt.pillActiveClass : opt.pillIdleClass
              }`}
              style={{ touchAction: "manipulation" }}
            >
              <span className="text-xs font-black sm:text-sm">{opt.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {opt.shortTag}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
