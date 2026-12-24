import { useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, RotateCcw, Sparkles, XCircle } from "lucide-react";
import {
  PARKING_BONUS_QUESTIONS,
  PARKING_HIDDEN_CARS,
  type ParkingCarColor,
} from "@/data/logicData";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

interface ParkirMobilMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const PARKING_CAR_STYLE: Record<
  ParkingCarColor,
  { body: string; roof: string; bg: string; border: string }
> = {
  orange: {
    body: "#F97316",
    roof: "#FDBA74",
    bg: "bg-orange-50 hover:bg-orange-100/80",
    border: "border-orange-300",
  },
  "dark-green": {
    body: "#15803D",
    roof: "#4ADE80",
    bg: "bg-emerald-50 hover:bg-emerald-100/80",
    border: "border-emerald-400",
  },
  red: {
    body: "#EF4444",
    roof: "#FCA5A5",
    bg: "bg-rose-50 hover:bg-rose-100/80",
    border: "border-rose-300",
  },
  yellow: {
    body: "#EAB308",
    roof: "#FEF08A",
    bg: "bg-amber-50 hover:bg-amber-100/80",
    border: "border-amber-300",
  },
  "light-green": {
    body: "#4ADE80",
    roof: "#BBF7D0",
    bg: "bg-lime-50 hover:bg-lime-100/80",
    border: "border-lime-400",
  },
  "light-blue": {
    body: "#38BDF8",
    roof: "#BAE6FD",
    bg: "bg-sky-50 hover:bg-sky-100/80",
    border: "border-sky-300",
  },
};

const BONUS_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800",
  "Aturan Genap": "bg-sky-100 text-sky-800",
  "Aturan DAN": "bg-indigo-100 text-indigo-800",
};

function ParkingCarSvg({
  color,
  className = "w-10 h-6 sm:w-12 sm:h-7",
}: {
  color: ParkingCarColor;
  className?: string;
}) {
  const palette = PARKING_CAR_STYLE[color];
  return (
    <svg viewBox="0 0 64 40" fill="none" className={className} aria-hidden="true">
      <path d="M16 18L22 7H42L48 18H16Z" fill={palette.roof} stroke="#1E293B" strokeWidth="2" />
      <path d="M23 10H31V17H19L23 10Z" fill="#E0F2FE" />
      <path d="M33 10H40L44 17H33V10Z" fill="#E0F2FE" />
      <rect
        x="6"
        y="17"
        width="52"
        height="14"
        rx="6"
        fill={palette.body}
        stroke="#1E293B"
        strokeWidth="2"
      />
      <circle cx="54" cy="23" r="2.5" fill="#FEF08A" />
      <circle cx="18" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="18" cy="32" r="2.3" fill="#CBD5E1" />
      <circle cx="46" cy="32" r="5.5" fill="#1E293B" />
      <circle cx="46" cy="32" r="2.3" fill="#CBD5E1" />
    </svg>
  );
}

export function ParkirMobilMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: ParkirMobilMissionProps) {
  const activeCars =
    gradeLevel === "1-2" ? PARKING_HIDDEN_CARS.slice(0, 4) : PARKING_HIDDEN_CARS;
  const activeBonusQuestions = (
    gradeLevel === "1-2"
      ? PARKING_BONUS_QUESTIONS.slice(0, 2)
      : PARKING_BONUS_QUESTIONS
  ).map((bq, qIdx) =>
    gradeLevel === "5-6"
      ? { ...bq, options: shuffleDeterministic(bq.options, qIdx + 163) }
      : bq,
  );

  const [revealedNumbers, setRevealedNumbers] = useState<number[]>([]);
  const [drivingOutNumbers, setDrivingOutNumbers] = useState<number[]>([]);
  const [activeCarNum, setActiveCarNum] = useState<number | null>(3);
  const [guessInput, setGuessInput] = useState("");
  const [gridHint, setGridHint] = useState<string | null>(null);
  const [shakeNum, setShakeNum] = useState<number | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // Stage 2: Bonus Logic Questions
  const [bonusIdx, setBonusIdx] = useState(0);
  const [selectedBonusId, setSelectedBonusId] = useState<string | null>(null);
  const [bonusStatus, setBonusStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [allBonusDone, setAllBonusDone] = useState(false);

  const carByNumber = useMemo(() => {
    const map = new Map<number, (typeof PARKING_HIDDEN_CARS)[number]>();
    for (const c of activeCars) map.set(c.number, c);
    return map;
  }, [activeCars]);

  const allCarsRevealed = revealedNumbers.length === activeCars.length;
  const activeCar = activeCarNum !== null ? carByNumber.get(activeCarNum) : undefined;

  const quickOptions = useMemo(() => {
    if (activeCarNum === null) return [];
    const base = new Set<number>([activeCarNum]);
    if (activeCarNum - 1 >= 1) base.add(activeCarNum - 1);
    if (activeCarNum + 1 <= 20) base.add(activeCarNum + 1);
    if (activeCarNum + 2 <= 20) base.add(activeCarNum + 2);
    return Array.from(base).sort((a, b) => a - b);
  }, [activeCarNum]);

  const handleSubmitCarGuess = (numVal: number) => {
    if (activeCarNum === null || revealedNumbers.includes(activeCarNum)) return;

    if (numVal === activeCarNum) {
      playNodeClickSound(soundMuted);
      setGridHint(null);
      setGuessInput("");
      setShakeNum(null);

      // Drive-out animation before revealing number
      const target = activeCarNum;
      setDrivingOutNumbers((prev) => [...prev, target]);

      window.setTimeout(() => {
        setRevealedNumbers((prev) => {
          const next = prev.includes(target) ? prev : [...prev, target];
          const nextHidden = activeCars.find((c) => !next.includes(c.number));
          setActiveCarNum(nextHidden ? nextHidden.number : null);
          return next;
        });
        setDrivingOutNumbers((prev) => prev.filter((n) => n !== target));
      }, 420);
    } else {
      playLockedSound(soundMuted);
      onWrongAttempt();
      setShakeNum(activeCarNum);
      setShakeKey((k) => k + 1);
      setGridHint("Lihat angka di kiri dan kanannya dulu ya!");
    }
  };

  const currentBonusQ = activeBonusQuestions[bonusIdx];

  const handleSelectBonus = (optId: string) => {
    if (bonusStatus === "correct" || allBonusDone || !currentBonusQ) return;
    setSelectedBonusId(optId);
    if (optId === currentBonusQ.correctOptionId) {
      playNodeClickSound(soundMuted);
      setBonusStatus("correct");
      if (bonusIdx === activeBonusQuestions.length - 1) {
        setAllBonusDone(true);
        onAllSolved();
      }
    } else {
      playLockedSound(soundMuted);
      setBonusStatus("wrong");
      onWrongAttempt();
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
        <span>Ketuk mobil di tempat parkir untuk menebak angkanya:</span>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {revealedNumbers.length} / {activeCars.length} Mobil Terbuka
        </span>
      </div>

      {/* 5x4 Grid (1-20) */}
      <div className="grid grid-cols-5 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-3 sm:gap-3 sm:p-4">
        {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
          const car = carByNumber.get(num);
          const isRevealed = !car || revealedNumbers.includes(num);
          const isDrivingOut = drivingOutNumbers.includes(num);
          const isActive = activeCarNum === num && !isRevealed;
          const isShaking = shakeNum === num;

          if (!car) {
            return (
              <div
                key={num}
                className="flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-white font-mono text-base font-extrabold text-slate-700 shadow-xs sm:h-15 sm:text-lg"
              >
                {num}
              </div>
            );
          }

          if (isRevealed) {
            return (
              <div
                key={num}
                className="flex h-13 items-center justify-center rounded-xl border-2 border-emerald-500 bg-emerald-50 font-mono text-base font-extrabold text-emerald-800 shadow-sm transition-all sm:h-15 sm:text-lg"
              >
                {num}
              </div>
            );
          }

          const style = PARKING_CAR_STYLE[car.color];

          return (
            <button
              key={isShaking ? `${num}-${shakeKey}` : num}
              type="button"
              onClick={() => {
                setActiveCarNum(num);
                setGuessInput("");
                setGridHint(null);
              }}
              title={`Tebak angka di balik ${car.carName}`}
              className={`relative flex h-13 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 transition sm:h-15 ${
                style.bg
              } ${
                isActive
                  ? "border-indigo-500 ring-2 ring-indigo-300 shadow-md"
                  : style.border
              } ${isShaking ? "animate-gentle-shake" : ""}`}
            >
              <div
                className={`transition-all duration-400 ${
                  isDrivingOut ? "translate-x-10 scale-90 opacity-0" : ""
                }`}
              >
                <ParkingCarSvg color={car.color} />
              </div>
              <span className="mt-0.5 text-[9px] font-extrabold text-slate-600 sm:text-[10px]">
                ?
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Guess Input Panel for Selected Car */}
      {!allCarsRevealed && activeCar && (
        <div className="space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ParkingCarSvg color={activeCar.color} className="h-6 w-10" />
              <span className="text-xs font-extrabold text-slate-800 sm:text-sm">
                Berapa angka parkir {activeCar.carName}?
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {quickOptions.map((optNum) => (
                <button
                  key={optNum}
                  type="button"
                  onClick={() => handleSubmitCarGuess(optNum)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-indigo-200 bg-white font-mono text-sm font-extrabold text-indigo-700 shadow-xs transition hover:bg-indigo-600 hover:text-white active:scale-95"
                >
                  {optNum}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={guessInput}
              onChange={(e) => setGuessInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && guessInput.trim() !== "") {
                  handleSubmitCarGuess(Number(guessInput));
                }
              }}
              placeholder="Ketik angka 1–20"
              className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-center font-mono text-base font-extrabold text-slate-900 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                if (guessInput.trim() !== "") {
                  handleSubmitCarGuess(Number(guessInput));
                }
              }}
              className="h-10 cursor-pointer rounded-xl bg-indigo-600 px-5 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
            >
              Cek
            </button>
          </div>

          {gridHint && <p className="text-xs font-bold text-amber-700">{gridHint}</p>}
        </div>
      )}

      {/* Stage 2: 3 Bonus Logic Questions (after 6/6 cars revealed) */}
      {allCarsRevealed && currentBonusQ && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-700">
              Soal Logika Bonus {bonusIdx + 1} / {activeBonusQuestions.length}
            </span>
            <span
              className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold ${
                BONUS_BADGE_STYLE[currentBonusQ.logicBadge] ?? "bg-slate-100 text-slate-700"
              }`}
            >
              {currentBonusQ.logicBadge}
            </span>
          </div>

          <p className="text-sm font-bold leading-snug text-slate-900 sm:text-base">
            {currentBonusQ.prompt}
          </p>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {currentBonusQ.options.map((opt) => {
              const isSelected = selectedBonusId === opt.id;
              const isCorrectOpt = opt.id === currentBonusQ.correctOptionId;

              let btnClass =
                "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40";
              if (bonusStatus === "correct" && isCorrectOpt) {
                btnClass = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
              } else if (bonusStatus === "wrong" && isSelected) {
                btnClass = "border-amber-500 bg-amber-50 ring-2 ring-amber-200";
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={bonusStatus === "correct"}
                  onClick={() => handleSelectBonus(opt.id)}
                  className={`flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border-2 p-3 text-center transition disabled:cursor-default ${btnClass}`}
                >
                  {opt.carColor && <ParkingCarSvg color={opt.carColor} className="h-5 w-9 shrink-0" />}
                  <span className="text-sm font-extrabold text-slate-900">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {bonusStatus !== "idle" && !allBonusDone && (
            <div
              className={`rounded-xl border p-3.5 ${
                bonusStatus === "correct"
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-amber-200 bg-amber-50"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {bonusStatus === "correct" ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
                )}
                <div className="flex-1 space-y-2">
                  <p className="text-xs font-medium leading-relaxed text-slate-800 sm:text-sm">
                    {currentBonusQ.explanation}
                  </p>
                  {bonusStatus === "wrong" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBonusId(null);
                        setBonusStatus("idle");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <RotateCcw className="size-3.5" />
                      Coba Lagi
                    </button>
                  )}
                  {bonusStatus === "correct" && bonusIdx + 1 < activeBonusQuestions.length && (
                    <button
                      type="button"
                      onClick={() => {
                        setBonusIdx((i) => i + 1);
                        setSelectedBonusId(null);
                        setBonusStatus("idle");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Soal Bonus Berikutnya
                      <ChevronRight className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Python Coding Note after all done */}
      {allBonusDone && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <p className="text-sm leading-relaxed font-medium">
              Keren! Tabel 1–20 ini bisa dibuat otomatis di Python hanya dengan 1 baris kode:{" "}
              <code className="rounded bg-white/90 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                for i in range(1, 21): print(i)
              </code>
              !
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
