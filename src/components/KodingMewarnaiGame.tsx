import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Brush,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { RewardStar3D } from "@/components/three/RewardStar3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";

const MUTE_STORAGE_KEY = "nalarkode_sound_muted";

type AnimalId = "anjing" | "serigala" | "burung" | "ayam" | "kucing";

interface ColorRule {
  id: AnimalId;
  label: string;
  shortLabel: string;
  colorName: string;
  pythonColor: string;
  hex: string;
  borderHex: string;
  pillClass: string;
  keyword: "if" | "elif";
}

const COLOR_RULES: ColorRule[] = [
  {
    id: "anjing",
    label: "Anjing",
    shortLabel: "Anjing",
    colorName: "Merah",
    pythonColor: "merah",
    hex: "#ef4444",
    borderHex: "#b91c1c",
    pillClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-300",
    keyword: "if",
  },
  {
    id: "serigala",
    label: "Serigala",
    shortLabel: "Serigala",
    colorName: "Hijau",
    pythonColor: "hijau",
    hex: "#4ade80",
    borderHex: "#15803d",
    pillClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300",
    keyword: "elif",
  },
  {
    id: "burung",
    label: "Burung",
    shortLabel: "Burung",
    colorName: "Biru",
    pythonColor: "biru",
    hex: "#2563eb",
    borderHex: "#1d4ed8",
    pillClass: "bg-blue-100 text-blue-800 ring-1 ring-blue-300",
    keyword: "elif",
  },
  {
    id: "ayam",
    label: "Ayam Jago",
    shortLabel: "Ayam",
    colorName: "Ungu",
    pythonColor: "ungu",
    hex: "#c064e8",
    borderHex: "#7e22ce",
    pillClass: "bg-purple-100 text-purple-800 ring-1 ring-purple-300",
    keyword: "elif",
  },
  {
    id: "kucing",
    label: "Kucing Duduk",
    shortLabel: "Kucing",
    colorName: "Kuning",
    pythonColor: "kuning",
    hex: "#facc15",
    borderHex: "#a16207",
    pillClass: "bg-amber-100 text-amber-900 ring-1 ring-amber-300",
    keyword: "elif",
  },
];

const RULE_BY_ID: Record<AnimalId, ColorRule> = Object.fromEntries(
  COLOR_RULES.map((r) => [r.id, r]),
) as Record<AnimalId, ColorRule>;

const ANIMAL_GRID: AnimalId[][] = [
  ["burung", "anjing", "kucing", "burung", "ayam", "kucing"],
  ["serigala", "anjing", "burung", "serigala", "kucing", "ayam"],
  ["anjing", "burung", "serigala", "kucing", "ayam", "serigala"],
  ["ayam", "serigala", "burung", "kucing", "anjing", "serigala"],
  ["kucing", "ayam", "serigala", "anjing", "serigala", "burung"],
];

const FLAT_GRID = ANIMAL_GRID.flatMap((row, rIdx) =>
  row.map((animal, cIdx) => ({
    key: `${rIdx}-${cIdx}`,
    animal,
  })),
);

function AnimalSilhouetteSvg({
  animal,
  colored,
  fillHex,
}: {
  animal: AnimalId;
  colored: boolean;
  fillHex: string;
}) {
  const fill = colored ? fillHex : "#ffffff";
  const stroke = colored ? "#0f172a" : "#334155";
  const eyeFill = colored ? "#0f172a" : "#334155";

  if (animal === "anjing") {
    return (
      <svg viewBox="0 0 64 64" className="size-10 sm:size-11" aria-hidden="true">
        {/* Tail */}
        <path
          d="M14 40 Q7 32 12 27"
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Body */}
        <rect x="16" y="31" width="27" height="17" rx="8" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Legs */}
        <rect x="18" y="45" width="5" height="10" rx="2.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
        <rect x="35" y="45" width="5" height="10" rx="2.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
        {/* Head */}
        <circle cx="43" cy="24" r="11" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Floppy ear */}
        <ellipse cx="35" cy="25" rx="3.8" ry="7.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
        {/* Snout */}
        <ellipse cx="51" cy="26" rx="4.5" ry="3.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
        <circle cx="53" cy="25" r="1.7" fill={eyeFill} />
        <circle cx="45" cy="21" r="1.8" fill={eyeFill} />
      </svg>
    );
  }

  if (animal === "serigala") {
    return (
      <svg viewBox="0 0 64 64" className="size-10 sm:size-11" aria-hidden="true">
        {/* Bushy tail */}
        <path
          d="M16 42 Q6 37 10 25 Q16 30 20 37 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Body */}
        <path
          d="M18 33 L42 30 L45 47 L18 47 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Legs */}
        <rect x="20" y="45" width="5" height="10" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
        <rect x="37" y="45" width="5" height="10" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
        {/* Pointed ears */}
        <polygon points="34,20 37,8 43,18" fill={fill} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="42,18 47,7 50,20" fill={fill} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
        {/* Head + sharp snout */}
        <path
          d="M32 23 Q34 15 44 16 L56 23 L54 28 L42 31 Q33 30 32 23 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="21" r="1.8" fill={eyeFill} />
        <circle cx="55" cy="24" r="1.7" fill={eyeFill} />
      </svg>
    );
  }

  if (animal === "burung") {
    return (
      <svg viewBox="0 0 64 64" className="size-10 sm:size-11" aria-hidden="true">
        {/* Tail */}
        <polygon points="10,33 22,36 14,44" fill={fill} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
        {/* Body */}
        <ellipse cx="32" cy="36" rx="14" ry="11" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Wing */}
        <path
          d="M25 32 Q32 16 40 28 Q34 38 25 32 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Head */}
        <circle cx="44" cy="26" r="8.5" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Beak */}
        <polygon points="51,24 59,27 51,30" fill={colored ? "#f59e0b" : "#ffffff"} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="46" cy="24" r="1.8" fill={eyeFill} />
        {/* Legs */}
        <path d="M29 47 L28 55 M35 47 L36 55" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (animal === "ayam") {
    return (
      <svg viewBox="0 0 64 64" className="size-10 sm:size-11" aria-hidden="true">
        {/* Comb */}
        <path
          d="M37 15 Q39 8 43 13 Q46 7 49 14 Q52 10 52 17 Z"
          fill={colored ? "#ef4444" : "#ffffff"}
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Tail feathers */}
        <path
          d="M19 34 Q9 20 14 14 Q20 20 22 30 Q14 23 11 27 Q17 33 22 37 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Body */}
        <ellipse cx="32" cy="38" rx="13" ry="11" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Head & neck */}
        <circle cx="44" cy="23" r="8.5" fill={fill} stroke={stroke} strokeWidth="2.5" />
        {/* Beak */}
        <polygon points="51,22 58,24 51,27" fill={colored ? "#f59e0b" : "#ffffff"} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="46" cy="21" r="1.8" fill={eyeFill} />
        {/* Legs */}
        <path d="M29 49 L29 56 M36 49 L36 56" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    );
  }

  // kucing duduk
  return (
    <svg viewBox="0 0 64 64" className="size-10 sm:size-11" aria-hidden="true">
      {/* Curled tail */}
      <path
        d="M22 49 Q10 49 11 38 Q12 31 18 33"
        fill="none"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Sitting body */}
      <path
        d="M22 52 Q21 33 32 32 Q43 33 42 52 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Pointed ears */}
      <polygon points="23,20 22,9 30,16" fill={fill} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
      <polygon points="41,20 42,9 34,16" fill={fill} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
      {/* Head */}
      <circle cx="32" cy="24" r="10.5" fill={fill} stroke={stroke} strokeWidth="2.5" />
      <circle cx="28.5" cy="22.5" r="1.7" fill={eyeFill} />
      <circle cx="35.5" cy="22.5" r="1.7" fill={eyeFill} />
      <polygon points="30.5,25.5 33.5,25.5 32,27.5" fill={eyeFill} />
      {/* Whiskers */}
      <path d="M19 25 L25 26 M19 28 L25 28 M45 25 L39 26 M45 28 L39 28" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KodingMewarnaiGame() {
  const navigate = useNavigate();
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();

  const [selectedBrush, setSelectedBrush] = useState<AnimalId>("anjing");
  const [coloredCells, setColoredCells] = useState<Record<string, boolean>>({});
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "wrong"; text: string } | null>(null);
  const [pythonLine, setPythonLine] = useState<string>(
    'if hewan == "anjing": warnai("merah")  # Pilih kuas & ketuk hewan!',
  );

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [wrongCount, setWrongCount] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["koding-mewarnai"] ?? 0);

  const [bonusChoice, setBonusChoice] = useState<AnimalId | null>(null);
  const [bonusStatus, setBonusStatus] = useState<"idle" | "correct" | "wrong">("idle");

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const coloredCount = Object.keys(coloredCells).length;
  const allColored = coloredCount === FLAT_GRID.length;

  const remainingByAnimal = useMemo(() => {
    const counts: Record<AnimalId, number> = {
      anjing: 0,
      serigala: 0,
      burung: 0,
      ayam: 0,
      kucing: 0,
    };
    for (const cell of FLAT_GRID) {
      if (!coloredCells[cell.key]) counts[cell.animal] += 1;
    }
    return counts;
  }, [coloredCells]);

  const toggleMute = () => {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSelectBrush = (animal: AnimalId) => {
    playNodeClickSound(soundMuted);
    setSelectedBrush(animal);
    const rule = RULE_BY_ID[animal];
    setPythonLine(`${rule.keyword} hewan == "${animal}": warnai("${rule.pythonColor}")`);
  };

  const handleTapCell = (cellKey: string, cellAnimal: AnimalId) => {
    if (allColored || coloredCells[cellKey]) return;

    const brushRule = RULE_BY_ID[selectedBrush];
    const cellRule = RULE_BY_ID[cellAnimal];

    if (cellAnimal === selectedBrush) {
      playNodeClickSound(soundMuted);
      const nextColored = { ...coloredCells, [cellKey]: true };
      const nextScore = score + 30 * combo;
      setColoredCells(nextColored);
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      setFeedback({
        kind: "ok",
        text: `Benar! ${cellRule.label} diwarnai ${brushRule.colorName}!`,
      });
      setPythonLine(
        `${brushRule.keyword} hewan == "${cellAnimal}": warnai("${brushRule.pythonColor}")  # True! ✓`,
      );

      if (Object.keys(nextColored).length === FLAT_GRID.length) {
        const saved = saveGameBestScore("koding-mewarnai", nextScore);
        setBestScore(saved.bestScore);
      }
    } else {
      playLockedSound(soundMuted);
      setCombo(1);
      setWrongCount((w) => w + 1);
      setShakingKey(cellKey);
      setFeedback({
        kind: "wrong",
        text: `Belum cocok! Itu bukan ${brushRule.label}. Coba pilih warna lain di atas ya!`,
      });
      setPythonLine(
        `${brushRule.keyword} hewan == "${selectedBrush}": ...  # False! (Ini ${cellRule.label})`,
      );
      window.setTimeout(() => {
        setShakingKey((prev) => (prev === cellKey ? null : prev));
      }, 450);
    }
  };

  const handleCheckBonus = (choice: AnimalId) => {
    if (bonusStatus === "correct") return;
    setBonusChoice(choice);
    if (choice === "serigala") {
      playWinSound(soundMuted);
      setBonusStatus("correct");
      const finalScore = score + 150;
      setScore(finalScore);
      const saved = saveGameBestScore("koding-mewarnai", finalScore);
      setBestScore(saved.bestScore);
    } else {
      playLockedSound(soundMuted);
      setBonusStatus("wrong");
    }
  };

  const handlePlayAgain = () => {
    playNodeClickSound(soundMuted);
    setColoredCells({});
    setSelectedBrush("anjing");
    setScore(0);
    setCombo(1);
    setWrongCount(0);
    setFeedback(null);
    setBonusChoice(null);
    setBonusStatus("idle");
    setPythonLine('if hewan == "anjing": warnai("merah")  # Pilih kuas & ketuk hewan!');
  };

  const earnedStars = wrongCount <= 2 ? 3 : wrongCount <= 6 ? 2 : 1;

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-12">
      {/* HEADER */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/game")}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="size-4" />
              Kembali
            </button>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                Koding Mewarnai (if/elif)
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                Pilih kuas warna di atas, lalu ketuk hewan yang cocok di grid!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 ring-1 ring-emerald-200">
              <Brush className="size-3.5 text-emerald-600" />
              {coloredCount} / {FLAT_GRID.length} Diwarnai
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 ring-1 ${
                combo > 1
                  ? "bg-orange-50 text-orange-700 ring-orange-200"
                  : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              <Flame className="size-3.5" />
              x{combo}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1.5 text-indigo-700 ring-1 ring-indigo-200">
              <Sparkles className="size-3.5" />
              {score}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1.5 text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3.5 text-amber-500" />
              Best {Math.max(bestScore, score)}
            </span>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={soundMuted ? "Aktifkan suara" : "Matikan suara"}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            >
              {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </div>
      </section>

      {/* STICKY BRUSH PALETTE */}
      <section className="sticky top-2 z-20 rounded-3xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-md sm:p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {COLOR_RULES.map((rule) => {
            const isSelected = selectedBrush === rule.id;
            const rem = remainingByAnimal[rule.id];

            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => handleSelectBrush(rule.id)}
                style={{
                  borderColor: isSelected ? rule.borderHex : undefined,
                }}
                className={`flex min-h-[56px] cursor-pointer items-center gap-2 rounded-2xl border-2 px-2.5 py-2 text-left transition-all active:scale-95 ${
                  isSelected
                    ? "bg-indigo-50/70 shadow-md ring-4 ring-indigo-200"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span
                  style={{ backgroundColor: `${rule.hex}25` }}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl p-1"
                >
                  <AnimalSilhouetteSvg animal={rule.id} colored fillHex={rule.hex} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-slate-900">{rule.shortLabel}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${rule.pillClass}`}>
                      {rule.colorName}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {rem === 0 ? "✓" : `Sisa ${rem}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mini Python Live */}
        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 font-mono text-[11px] text-emerald-300 sm:text-xs">
          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
            Python
          </span>
          <span className="truncate">{pythonLine}</span>
        </div>
      </section>

      {/* FEEDBACK BANNER */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold sm:text-sm ${
            feedback.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 5x6 ANIMAL GRID */}
      <section className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          {FLAT_GRID.map((cell) => {
            const rule = RULE_BY_ID[cell.animal];
            const isColored = Boolean(coloredCells[cell.key]);
            const isShaking = shakingKey === cell.key;

            return (
              <button
                key={cell.key}
                type="button"
                disabled={isColored}
                onClick={() => handleTapCell(cell.key, cell.animal)}
                style={{
                  backgroundColor: isColored ? `${rule.hex}22` : undefined,
                  borderColor: isColored ? rule.hex : undefined,
                }}
                className={`relative flex min-h-[72px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-2 transition-all sm:min-h-[82px] ${
                  isColored
                    ? "scale-[1.01] cursor-default shadow-sm"
                    : "border-slate-200 border-b-4 border-b-slate-300 bg-slate-50/60 hover:-translate-y-0.5 hover:border-indigo-300 active:translate-y-0.5"
                } ${isShaking && !prefersReducedMotion ? "animate-bounce border-amber-400 bg-amber-50" : ""}`}
              >
                <AnimalSilhouetteSvg animal={cell.animal} colored={isColored} fillHex={rule.hex} />
                {isColored && (
                  <span className="pointer-events-none absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                    <CheckCircle2 className="size-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* COMPLETION + BONUS QUESTION */}
      {allColored && (
        <section className="space-y-4 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 shadow-md sm:p-6">
          {is3DEnabled && !prefersReducedMotion && (
            <div className="pointer-events-none mx-auto h-36 max-w-xs">
              <RewardStar3D active={allColored} />
            </div>
          )}

          <div className="space-y-2 text-center">
            <div className="flex items-center justify-center gap-1">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`size-6 ${
                    idx <= earnedStars
                      ? "fill-amber-400 text-amber-500"
                      : "fill-slate-200 text-slate-300"
                  }`}
                />
              ))}
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Semua Hewan Selesai Diwarnai!
            </h2>
            <p className="text-xs font-bold text-slate-600 sm:text-sm">
              Rekap: Anjing 5 • Serigala 8 • Burung 6 • Ayam 5 • Kucing 6
            </p>
          </div>

          {/* Bonus Question */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs">
            <p className="text-sm font-extrabold text-slate-900 sm:text-base">
              Pertanyaan Bonus: Hewan manakah yang paling banyak muncul di lembar ini?
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {COLOR_RULES.map((rule) => {
                const isSelected = bonusChoice === rule.id;
                const isCorrect = bonusStatus === "correct" && rule.id === "serigala";

                return (
                  <button
                    key={rule.id}
                    type="button"
                    disabled={bonusStatus === "correct"}
                    onClick={() => handleCheckBonus(rule.id)}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                      isCorrect
                        ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200"
                        : bonusStatus === "wrong" && isSelected
                          ? "border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                          : "border-slate-200 border-b-slate-300 bg-slate-50 text-slate-800 hover:border-indigo-400"
                    }`}
                  >
                    {rule.shortLabel}
                  </button>
                );
              })}
            </div>

            {bonusStatus === "correct" && (
              <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 sm:text-sm">
                Benar! Serigala muncul paling banyak (8 kali) di lembar ini!
              </p>
            )}
            {bonusStatus === "wrong" && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 sm:text-sm">
                Coba cek lagi rekap jumlahnya di atas ya!
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>

            <button
              type="button"
              onClick={() => navigate("/game")}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              Kembali ke Daftar Game
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
