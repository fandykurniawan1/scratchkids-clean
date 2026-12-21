import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  DEFAULT_ROAD_TRACKS,
  ROAD_LOGIC_QUESTIONS,
  type CarColor,
  type NumberRoadTrack,
} from "@/data/logicData";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface JalanAngkaMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const CAR_FILL: Record<CarColor, { body: string; roof: string; badge: string }> = {
  green: { body: "#22C55E", roof: "#86EFAC", badge: "bg-emerald-100 text-emerald-800" },
  orange: { body: "#F97316", roof: "#FDBA74", badge: "bg-orange-100 text-orange-800" },
  pink: { body: "#EC4899", roof: "#F9A8D4", badge: "bg-pink-100 text-pink-800" },
  yellow: { body: "#EAB308", roof: "#FDE047", badge: "bg-amber-100 text-amber-800" },
  red: { body: "#EF4444", roof: "#FCA5A5", badge: "bg-rose-100 text-rose-800" },
};

const LOGIC_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  "Negasi • BUKAN": "bg-rose-100 text-rose-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
  "Aturan ATAU": "bg-sky-100 text-sky-800",
  "Aturan Janji • JIKA → MAKA": "bg-purple-100 text-purple-800",
  "Tebak Misteri": "bg-amber-100 text-amber-800",
};

function MiniCarSvg({ color, className = "w-11 h-7" }: { color: CarColor; className?: string }) {
  const palette = CAR_FILL[color];
  return (
    <svg viewBox="0 0 64 40" fill="none" className={className} aria-hidden="true">
      {/* Car roof */}
      <path d="M16 18L22 7H42L48 18H16Z" fill={palette.roof} stroke="#1E293B" strokeWidth="2" />
      {/* Window */}
      <path d="M23 10H31V17H19L23 10Z" fill="#E0F2FE" />
      <path d="M33 10H40L44 17H33V10Z" fill="#E0F2FE" />
      {/* Car body */}
      <rect x="6" y="17" width="52" height="14" rx="6" fill={palette.body} stroke="#1E293B" strokeWidth="2" />
      {/* Headlight */}
      <circle cx="54" cy="23" r="2.5" fill="#FEF08A" />
      {/* Wheels */}
      <circle cx="18" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="18" cy="32" r="2.3" fill="#CBD5E1" />
      <circle cx="46" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="46" cy="32" r="2.3" fill="#CBD5E1" />
    </svg>
  );
}

function generateRandomTracks(): NumberRoadTrack[] {
  const configs: { color: CarColor; carName: string }[] = [
    { color: "green", carName: "Mobil Hijau" },
    { color: "orange", carName: "Mobil Oranye" },
    { color: "pink", carName: "Mobil Pink" },
    { color: "yellow", carName: "Mobil Kuning" },
    { color: "red", carName: "Mobil Merah" },
  ];

  return configs.map((cfg, idx) => {
    const delta = idx % 2 === 0 ? 2 : -1;
    const start = delta === 2 ? 2 + idx * 2 : 9 - idx;
    const v0 = start;
    const v1 = start + delta;
    const v2 = start + delta * 2;
    const missingIndex = (idx % 2 === 0 ? 1 : 0) as 0 | 1;
    return {
      id: `rand-${idx}`,
      carName: cfg.carName,
      color: cfg.color,
      values: [v0, v1, v2],
      missingIndex,
      stepDelta: delta,
    };
  });
}

export function JalanAngkaMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: JalanAngkaMissionProps) {
  const [stage, setStage] = useState<"roads" | "logic">("roads");
  const [isRandomMode, setIsRandomMode] = useState(false);
  const [tracks, setTracks] = useState<NumberRoadTrack[]>(DEFAULT_ROAD_TRACKS);
  const [activeTrackIdx, setActiveTrackIdx] = useState(0);
  const [solvedTrackIds, setSolvedTrackIds] = useState<string[]>([]);
  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [roadHint, setRoadHint] = useState<string | null>(null);
  const [numericInput, setNumericInput] = useState("");

  // Stage 2: 6 Logic Questions
  const [logicIdx, setLogicIdx] = useState(0);
  const [selectedLogicId, setSelectedLogicId] = useState<string | null>(null);
  const [logicStatus, setLogicStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [logicFinished, setLogicFinished] = useState(false);

  const activeTrack = tracks[activeTrackIdx] ?? tracks[0];
  const allTracksSolved = solvedTrackIds.length === tracks.length;

  const coinChoices = useMemo(() => {
    if (!isRandomMode) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const set = new Set<number>();
    tracks.forEach((t) => set.add(t.values[t.missingIndex]));
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach((n) => {
      if (set.size < 10) set.add(n);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [isRandomMode, tracks]);

  const submitTrackAnswer = (num: number) => {
    if (!activeTrack || solvedTrackIds.includes(activeTrack.id)) return;
    const expected = activeTrack.values[activeTrack.missingIndex];

    if (num === expected) {
      playNodeClickSound(soundMuted);
      setRoadHint(null);
      setNumericInput("");
      const nextSolved = [...solvedTrackIds, activeTrack.id];
      setSolvedTrackIds(nextSolved);

      // Advance to next unsolved track smoothly after car drives
      if (nextSolved.length < tracks.length) {
        window.setTimeout(() => {
          const nextIdx = tracks.findIndex((t) => !nextSolved.includes(t.id));
          if (nextIdx !== -1) setActiveTrackIdx(nextIdx);
        }, 700);
      }
    } else {
      playLockedSound(soundMuted);
      onWrongAttempt();
      setWrongShakeKey((k) => k + 1);
      const stepStr =
        activeTrack.stepDelta > 0 ? `+${activeTrack.stepDelta}` : `${activeTrack.stepDelta}`;
      setRoadHint(`Lihat angka sesudah dan sebelumnya, bedanya selalu ${stepStr} ya!`);
    }
  };

  const handleStartRandomMode = () => {
    playNodeClickSound(soundMuted);
    setIsRandomMode(true);
    setTracks(generateRandomTracks());
    setActiveTrackIdx(0);
    setSolvedTrackIds([]);
    setRoadHint(null);
    setNumericInput("");
    setStage("roads");
  };

  const currentLogicQ = ROAD_LOGIC_QUESTIONS[logicIdx];

  const handleSelectLogicOption = (optId: string) => {
    if (logicStatus === "correct" || logicFinished || !currentLogicQ) return;
    setSelectedLogicId(optId);
    if (optId === currentLogicQ.correctOptionId) {
      playNodeClickSound(soundMuted);
      setLogicStatus("correct");
      if (logicIdx === ROAD_LOGIC_QUESTIONS.length - 1) {
        setLogicFinished(true);
        onAllSolved();
      }
    } else {
      playLockedSound(soundMuted);
      setLogicStatus("wrong");
      onWrongAttempt();
    }
  };

  if (stage === "logic" && currentLogicQ) {
    return (
      <div className="space-y-4">
        {/* Top Cheat-Sheet Panel: 5 Completed Car Tracks */}
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
            Contekan 5 Jalur Mobil
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
            {DEFAULT_ROAD_TRACKS.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-xs sm:flex-col sm:text-center"
              >
                <div className="flex items-center gap-1.5">
                  <MiniCarSvg color={t.color} className="h-5 w-8 shrink-0" />
                  <span className="text-[11px] font-extrabold text-slate-800">{t.carName}</span>
                </div>
                <span className="font-mono text-xs font-extrabold text-indigo-700">
                  {t.values.join(" → ")}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Stage 2 Stepper */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <span>
              Tahap 2 • Soal Logika {logicIdx + 1} / {ROAD_LOGIC_QUESTIONS.length}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                LOGIC_BADGE_STYLE[currentLogicQ.logicBadge] ?? "bg-slate-100 text-slate-700"
              }`}
            >
              {currentLogicQ.logicBadge}
            </span>
          </div>
          <div className="flex gap-1.5">
            {ROAD_LOGIC_QUESTIONS.map((item, i) => (
              <div
                key={item.id}
                className={`h-2 flex-1 rounded-full transition ${
                  i < logicIdx || (i === logicIdx && logicStatus === "correct")
                    ? "bg-emerald-500"
                    : i === logicIdx
                      ? "bg-indigo-600"
                      : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Logic Question Card */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
            {currentLogicQ.prompt}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {currentLogicQ.options.map((opt) => {
              const isSelected = selectedLogicId === opt.id;
              const isCorrectOpt = opt.id === currentLogicQ.correctOptionId;

              let btnClass =
                "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40";
              if (logicStatus === "correct" && isCorrectOpt) {
                btnClass = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
              } else if (logicStatus === "wrong" && isSelected) {
                btnClass = "border-amber-500 bg-amber-50 ring-2 ring-amber-200";
              } else if (isSelected) {
                btnClass = "border-indigo-500 bg-indigo-50";
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={logicStatus === "correct"}
                  onClick={() => handleSelectLogicOption(opt.id)}
                  className={`flex cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 p-4 text-center transition disabled:cursor-default ${btnClass}`}
                >
                  {opt.carColor && <MiniCarSvg color={opt.carColor} className="h-7 w-11 shrink-0" />}
                  <span className="text-base font-extrabold text-slate-900">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Feedback */}
        {logicStatus !== "idle" && !logicFinished && (
          <div
            className={`rounded-2xl border p-4 ${
              logicStatus === "correct"
                ? "border-emerald-200 bg-emerald-50/85"
                : "border-amber-200 bg-amber-50/85"
            }`}
          >
            <div className="flex items-start gap-3">
              {logicStatus === "correct" ? (
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 size-6 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <h3
                    className={`text-sm font-extrabold sm:text-base ${
                      logicStatus === "correct" ? "text-emerald-900" : "text-amber-900"
                    }`}
                  >
                    {logicStatus === "correct"
                      ? "Mantap! Jawabanmu Benar!"
                      : "Belum tepat — yuk cek penjelasan logikanya!"}
                  </h3>
                  <p
                    className={`mt-1 text-sm leading-relaxed ${
                      logicStatus === "correct" ? "text-emerald-900/90" : "text-amber-900/90"
                    }`}
                  >
                    {currentLogicQ.explanation}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {logicStatus === "wrong" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLogicId(null);
                        setLogicStatus("idle");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600"
                    >
                      <RotateCcw className="size-3.5" />
                      Coba Jawab Lagi
                    </button>
                  )}

                  {logicStatus === "correct" && logicIdx + 1 < ROAD_LOGIC_QUESTIONS.length && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogicIdx((i) => i + 1);
                        setSelectedLogicId(null);
                        setLogicStatus("idle");
                      }}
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

        {/* Optional Random Mode Replay after Stage 2 */}
        {logicFinished && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleStartRandomMode}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-extrabold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Shuffle className="size-4" />
              Mode Tantangan Acak (+2 / −1)
            </button>
          </div>
        )}
      </div>
    );
  }

  // STAGE 1: 5 JALUR MOBIL MELENGKAPI ANGKA
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
        <span>
          {isRandomMode ? "Mode Tantangan Acak (+2 / −1)" : "Tahap 1 • Lengkapi Urutan Angka"}
        </span>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {solvedTrackIds.length} / {tracks.length} Jalur Tuntas
        </span>
      </div>

      {/* 5 Asphalt Road Track Cards */}
      <div className="space-y-3">
        {tracks.map((track, idx) => {
          const isSolved = solvedTrackIds.includes(track.id);
          const isActive = idx === activeTrackIdx && !isSolved;

          return (
            <div
              key={track.id}
              onClick={() => {
                if (!isSolved) {
                  setActiveTrackIdx(idx);
                  setRoadHint(null);
                }
              }}
              className={`relative rounded-2xl border-2 p-3 transition sm:p-4 ${
                isSolved
                  ? "border-emerald-300 bg-emerald-50/40"
                  : isActive
                    ? "border-indigo-400 bg-white shadow-md ring-2 ring-indigo-100"
                    : "cursor-pointer border-slate-200 bg-slate-50/70 hover:border-slate-300"
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    CAR_FILL[track.color].badge
                  }`}
                >
                  {track.carName}
                </span>
                {isSolved ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                    <CheckCircle2 className="size-4" />
                    Melaju!
                  </span>
                ) : isActive ? (
                  <span className="text-[11px] font-bold text-indigo-600">Pilih angka di bawah</span>
                ) : null}
              </div>

              {/* Asphalt Road + 3 Stops + Animated Car */}
              <div className="relative mx-auto flex max-w-md items-center justify-between py-2">
                {/* Gray asphalt road with white dashed center line */}
                <div
                  aria-hidden="true"
                  className="absolute right-6 left-6 top-1/2 h-7 -translate-y-1/2 rounded-full bg-slate-700 shadow-inner"
                >
                  <div className="mx-3 mt-3 border-t-2 border-dashed border-white/80" />
                </div>

                {/* Animated Mini Car */}
                <div
                  className={`pointer-events-none absolute top-1/2 z-20 -translate-y-[95%] transition-all duration-1000 ease-in-out ${
                    isSolved ? "left-[78%] sm:left-[82%]" : "left-[6%] sm:left-[8%]"
                  }`}
                >
                  <MiniCarSvg color={track.color} className="h-7 w-11 drop-shadow-md" />
                </div>

                {/* 3 Circular Number Stops */}
                {track.values.map((val, stopIdx) => {
                  const isMissing = stopIdx === track.missingIndex;
                  const showValue = !isMissing || isSolved;

                  return (
                    <div
                      key={`${track.id}-stop-${stopIdx}`}
                      className={`relative z-10 flex size-12 items-center justify-center rounded-full border-2 font-mono text-lg font-extrabold shadow-sm transition sm:size-13 ${
                        isMissing && isSolved
                          ? "scale-110 border-emerald-500 bg-emerald-500 text-white"
                          : isMissing && isActive
                            ? `${wrongShakeKey > 0 ? "animate-gentle-shake" : ""} border-dashed border-indigo-500 bg-indigo-50 text-indigo-600 ring-2 ring-indigo-200`
                            : isMissing
                              ? "border-dashed border-slate-400 bg-white text-slate-400"
                              : "border-sky-400 bg-white text-slate-900"
                      }`}
                    >
                      {showValue ? val : "?"}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Friendly Hint */}
      {roadHint && (
        <p className="text-center text-xs font-bold text-amber-700 sm:text-sm">{roadHint}</p>
      )}

      {/* Coin Choices & Numeric Input when Stage 1 is active */}
      {!allTracksSolved && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {coinChoices.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => submitTrackAnswer(num)}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border-b-2 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 font-mono text-base font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:scale-105 active:scale-95"
              >
                {num}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={numericInput}
              onChange={(e) => setNumericInput(e.target.value.replace(/[^0-9-]/g, "").slice(0, 3))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && numericInput.trim() !== "") {
                  submitTrackAnswer(Number(numericInput));
                }
              }}
              placeholder="Atau ketik angka"
              className="h-10 w-36 rounded-xl border border-slate-300 bg-white px-3 text-center font-mono text-sm font-bold text-slate-900 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                if (numericInput.trim() !== "") {
                  submitTrackAnswer(Number(numericInput));
                }
              }}
              className="h-10 cursor-pointer rounded-xl bg-indigo-600 px-4 text-xs font-extrabold text-white transition hover:bg-indigo-700"
            >
              Cek
            </button>
          </div>
        </div>
      )}

      {/* Coding Loop Reflection + Next to Stage 2 */}
      {allTracksSolved && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-sm leading-relaxed font-medium">
              Hebat! Melengkapi urutan angka dengan pola{" "}
              <strong>{isRandomMode ? "beraturan" : "+1"}</strong> adalah dasar dari{" "}
              <strong>Perulangan (Loop)</strong> di Python, misalnya{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                range(2, 5)
              </code>{" "}
              yang menghasilkan{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs text-indigo-700">
                2, 3, 4
              </code>
              !
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {!isRandomMode ? (
              <button
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setStage("logic");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 sm:text-sm"
              >
                Lanjut Tahap 2: 6 Soal Logika
                <ChevronRight className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartRandomMode}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Shuffle className="size-4" />
                Acak Jalur Lagi
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
