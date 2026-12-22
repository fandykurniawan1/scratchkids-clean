import { useState } from "react";
import { KeyRound } from "lucide-react";
import { CODE_TABLE, type CodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { TableSparkle3D } from "@/components/three/TableSparkle3D";
import { playNodeClickSound } from "@/lib/soundEffects";

interface CodeTableBarProps {
  showPythonKeys?: boolean;
  items?: CodeItem[];
  title?: string;
  highlightedIds?: number[];
  enableSparkle?: boolean;
}

export function CodeTableBar({
  showPythonKeys = false,
  items = CODE_TABLE,
  title = "Contekan Tabel Kode 1–9",
  highlightedIds = [],
  enableSparkle = true,
}: CodeTableBarProps) {
  const [selectedCardKey, setSelectedCardKey] = useState<string | null>(null);
  const [sparkleTrigger, setSparkleTrigger] = useState(0);

  const handleCardClick = (cardKey: string) => {
    setSelectedCardKey((prev) => (prev === cardKey ? null : cardKey));
    setSparkleTrigger((t) => t + 1);

    let muted = false;
    try {
      muted = window.localStorage.getItem("nalarkode_sound_muted") === "true";
    } catch {
      // Ignore storage errors
    }
    playNodeClickSound(muted);
  };

  return (
    <section
      aria-label="Tabel Kode Gambar 1 sampai 9"
      className="relative overflow-hidden rounded-2xl border border-indigo-200/80 bg-white/95 p-3.5 pt-3 shadow-sm backdrop-blur sm:p-4"
    >
      {/* Single lightweight 3D background sparkle layer */}
      {enableSparkle && <TableSparkle3D burstTrigger={sparkleTrigger} />}

      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-7 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
            <KeyRound className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">{title}</h2>
          </div>
        </div>
        <span className="rounded-full bg-slate-100/90 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {showPythonKeys ? 'Dictionary Python: kode["kunci"]' : "Ketuk kartu untuk menandai"}
        </span>
      </div>

      <div
        className={`relative z-10 grid grid-cols-3 gap-2.5 [perspective:800px] sm:grid-cols-3 ${
          items.length === 6 ? "lg:grid-cols-6" : "sm:grid-cols-5 lg:grid-cols-9"
        }`}
      >
        {items.map((item, idx) => {
          const isHinted = highlightedIds.includes(item.id);
          const isSelected = selectedCardKey === item.key;

          return (
            <button
              key={`${item.id}-${item.key}`}
              type="button"
              onClick={() => handleCardClick(item.key)}
              aria-pressed={isSelected}
              style={{ animationDelay: `${(idx % 5) * 0.3}s` }}
              className={`animate-float group flex cursor-pointer flex-col items-center rounded-2xl border px-2 py-2.5 text-center transition-all duration-200 hover:-translate-y-1.5 hover:scale-105 hover:border-indigo-300 hover:shadow-xl active:scale-95 ${
                isHinted
                  ? "animate-pulse border-amber-400 bg-amber-50/95 ring-2 ring-amber-300 shadow-md"
                  : isSelected
                    ? "border-amber-400 bg-amber-50/85 ring-2 ring-amber-400 shadow-lg"
                    : "border-slate-200/90 bg-white/90 shadow-xs"
              }`}
            >
              {/* Glossy 3D number badge */}
              <span className="mb-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-b-2 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 text-xs font-extrabold text-white shadow-md">
                {item.id}
              </span>

              {/* Pastel squircle pedestal with large 3D-feel icon */}
              <div className="mb-1.5 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-b from-white to-indigo-50/70 shadow-inner sm:size-16">
                <span className="inline-flex transition-transform duration-300 group-hover:scale-115 group-hover:-rotate-6">
                  <CodeIcon item={item} size="xl" />
                </span>
              </div>

              {/* Item name & soft color label */}
              <div className="min-w-0 w-full">
                <p className="truncate text-xs font-extrabold text-slate-800">{item.name}</p>
                {showPythonKeys ? (
                  <p className="truncate font-mono text-[10px] font-semibold text-indigo-600">
                    &quot;{item.key}&quot;
                  </p>
                ) : (
                  <p className="truncate text-[10px] font-medium text-slate-400">
                    {item.colorLabel}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
