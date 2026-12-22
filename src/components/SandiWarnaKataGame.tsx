import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Delete,
  Flame,
  KeyRound,
  Lock,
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
const SANDI_WARNA_PROGRESS_KEY = "nalarkode_sandi_warna_kata_v1";

type ColorKey = "biru" | "oranye" | "kuning" | "merah" | "hijau" | "ungu" | "toska" | "pink";

interface SandiColorEntry {
  key: ColorKey;
  label: string;
  hex: string;
  letter: string;
}

const LEVEL1_DICT: SandiColorEntry[] = [
  { key: "biru", label: "Biru", hex: "#2eb8ff", letter: "a" },
  { key: "oranye", label: "Oranye", hex: "#ff8f48", letter: "i" },
  { key: "kuning", label: "Kuning", hex: "#f4d034", letter: "e" },
  { key: "merah", label: "Merah", hex: "#ff3030", letter: "b" },
  { key: "hijau", label: "Hijau", hex: "#7bd957", letter: "c" },
  { key: "ungu", label: "Ungu", hex: "#c96ee6", letter: "l" },
];

const LEVEL2_DICT: SandiColorEntry[] = [
  ...LEVEL1_DICT,
  { key: "toska", label: "Toska", hex: "#14b8a6", letter: "k" },
  { key: "pink", label: "Pink", hex: "#ec4899", letter: "u" },
];

interface CipherRow {
  id: string;
  colors: ColorKey[];
  answer: string;
  example?: boolean;
}

const LEVEL1_CHALLENGES: CipherRow[] = [
  { id: "l1-ex", colors: ["ungu", "kuning", "hijau", "oranye"], answer: "leci", example: true },
  { id: "l1-1", colors: ["merah", "biru", "hijau", "biru"], answer: "baca" },
  { id: "l1-2", colors: ["hijau", "biru", "merah", "kuning"], answer: "cabe" },
  { id: "l1-3", colors: ["merah", "biru", "ungu", "oranye"], answer: "bali" },
  { id: "l1-4", colors: ["merah", "kuning", "ungu", "oranye"], answer: "beli" },
  { id: "l1-5", colors: ["ungu", "biru", "hijau", "oranye"], answer: "laci" },
];

const LEVEL2_CHALLENGES: CipherRow[] = [
  { id: "l2-1", colors: ["toska", "kuning", "hijau", "oranye", "ungu"], answer: "kecil" },
  { id: "l2-2", colors: ["merah", "pink", "toska", "pink"], answer: "buku" },
  { id: "l2-3", colors: ["toska", "biru", "merah", "kuning", "ungu"], answer: "kabel" },
  { id: "l2-4", colors: ["ungu", "pink", "hijau", "pink"], answer: "lucu" },
  { id: "l2-5", colors: ["toska", "pink", "biru", "ungu", "oranye"], answer: "kuali" },
];

interface SandiSavedProgress {
  completedLevels: number[];
  attempts: number;
  bestScore: number;
}

function loadSandiProgress(): SandiSavedProgress {
  try {
    const raw = window.localStorage.getItem(SANDI_WARNA_PROGRESS_KEY);
    if (!raw) return { completedLevels: [], attempts: 0, bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<SandiSavedProgress>;
    return {
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      attempts: typeof parsed.attempts === "number" ? parsed.attempts : 0,
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
    };
  } catch {
    return { completedLevels: [], attempts: 0, bestScore: 0 };
  }
}

function saveSandiProgress(data: SandiSavedProgress): void {
  try {
    window.localStorage.setItem(SANDI_WARNA_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function SandiWarnaKataGame() {
  const navigate = useNavigate();
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();

  const [savedProgress, setSavedProgress] = useState<SandiSavedProgress>(() => loadSandiProgress());
  const [levelId, setLevelId] = useState<1 | 2>(1);

  const challenges = levelId === 1 ? LEVEL1_CHALLENGES : LEVEL2_CHALLENGES;
  const dict = levelId === 1 ? LEVEL1_DICT : LEVEL2_DICT;
  const dictByKey = new Map(dict.map((d) => [d.key, d]));
  const playableRows = challenges.filter((c) => !c.example);

  const [activeRowId, setActiveRowId] = useState<string>(playableRows[0]?.id ?? "");
  const [inputs, setInputs] = useState<Record<string, string[]>>({});
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({});
  const [wrongPositions, setWrongPositions] = useState<Record<string, number[]>>({});
  const [shakingRowId, setShakingRowId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "wrong"; text: string } | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [attempts, setAttempts] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["sandi-warna-kata"] ?? 0);

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const activeRow = playableRows.find((r) => r.id === activeRowId) ?? playableRows[0];
  const solvedCount = playableRows.filter((r) => solvedIds[r.id]).length;
  const allSolved = solvedCount === playableRows.length;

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

  const resetLevel = (targetLevel: 1 | 2 = levelId) => {
    const nextRows = (targetLevel === 1 ? LEVEL1_CHALLENGES : LEVEL2_CHALLENGES).filter(
      (c) => !c.example,
    );
    setInputs({});
    setSolvedIds({});
    setWrongPositions({});
    setShakingRowId(null);
    setToast(null);
    setScore(0);
    setCombo(1);
    setWrongCount(0);
    setActiveRowId(nextRows[0]?.id ?? "");
  };

  const handleSelectLevel = (target: 1 | 2) => {
    const unlocked = target === 1 || savedProgress.completedLevels.includes(1);
    if (!unlocked) {
      playLockedSound(soundMuted);
      setToast({
        kind: "wrong",
        text: "Selesaikan Level 1 dulu untuk membuka Level 2!",
      });
      return;
    }
    playNodeClickSound(soundMuted);
    setLevelId(target);
    resetLevel(target);
  };

  const handleLetterInput = (rawLetter: string) => {
    if (!activeRow || solvedIds[activeRow.id] || allSolved) return;
    const letter = rawLetter.toLowerCase();
    const allowed = new Set(dict.map((d) => d.letter));
    if (!allowed.has(letter)) return;

    playNodeClickSound(soundMuted);
    setWrongPositions((prev) => ({ ...prev, [activeRow.id]: [] }));
    setInputs((prev) => {
      const curr = prev[activeRow.id] ?? [];
      if (curr.length >= activeRow.answer.length) return prev;
      return { ...prev, [activeRow.id]: [...curr, letter] };
    });
  };

  const handleBackspace = () => {
    if (!activeRow || solvedIds[activeRow.id] || allSolved) return;
    setWrongPositions((prev) => ({ ...prev, [activeRow.id]: [] }));
    setInputs((prev) => {
      const curr = prev[activeRow.id] ?? [];
      if (curr.length === 0) return prev;
      return { ...prev, [activeRow.id]: curr.slice(0, -1) };
    });
  };

  const handleCheckRow = () => {
    if (!activeRow || solvedIds[activeRow.id]) return;
    const letters = (inputs[activeRow.id] ?? []).map((l) => l.toLowerCase());
    if (letters.length < activeRow.answer.length) return;

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const typedWord = letters.join("").toLowerCase();
    const targetWord = activeRow.answer.toLowerCase();

    if (typedWord === targetWord) {
      playNodeClickSound(soundMuted);
      const nextSolved = { ...solvedIds, [activeRow.id]: true };
      const nextScore = score + 100 * combo;
      setSolvedIds(nextSolved);
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));

      const arrLiteral = `[${letters.map((l) => `"${l}"`).join(",")}]`;
      setToast({
        kind: "ok",
        text: `"".join(${arrLiteral}) == "${targetWord}" ✓`,
      });

      const nextUnsolved = playableRows.find((r) => !nextSolved[r.id]);
      if (nextUnsolved) {
        setActiveRowId(nextUnsolved.id);
      } else {
        const finalScore = nextScore + Math.max(0, 150 - wrongCount * 20);
        setScore(finalScore);
        const saved = saveGameBestScore("sandi-warna-kata", finalScore);
        setBestScore(saved.bestScore);

        const nextCompleted = Array.from(new Set([...savedProgress.completedLevels, levelId]));
        const updated: SandiSavedProgress = {
          completedLevels: nextCompleted,
          attempts: savedProgress.attempts + nextAttempts,
          bestScore: Math.max(savedProgress.bestScore, finalScore),
        };
        setSavedProgress(updated);
        saveSandiProgress(updated);
        playWinSound(soundMuted);
      }
    } else {
      playLockedSound(soundMuted);
      setCombo(1);
      setWrongCount((w) => w + 1);
      setShakingRowId(activeRow.id);

      const mismatches: number[] = [];
      for (let i = 0; i < targetWord.length; i++) {
        if (letters[i] !== targetWord[i]) mismatches.push(i);
      }
      setWrongPositions((prev) => ({ ...prev, [activeRow.id]: mismatches }));

      const firstBadColor = mismatches[0] !== undefined ? dictByKey.get(activeRow.colors[mismatches[0]]) : null;
      setToast({
        kind: "wrong",
        text: firstBadColor
          ? `Ada huruf yang belum cocok! Cek warna ${firstBadColor.label} di kamus atas ya.`
          : "Belum cocok, coba cek lagi kamus warnanya ya!",
      });

      window.setTimeout(() => {
        setShakingRowId((prev) => (prev === activeRow.id ? null : prev));
      }, 450);
    }
  };

  // Physical keyboard support (desktop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleCheckRow();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleLetterInput(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const activeLetters = activeRow ? (inputs[activeRow.id] ?? []) : [];
  const canCheckActive =
    Boolean(activeRow) &&
    !solvedIds[activeRow.id] &&
    activeLetters.length === activeRow.answer.length;

  const earnedStars = wrongCount <= 1 ? 3 : wrongCount <= 3 ? 2 : 1;

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-12">
      {/* HEADER */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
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
                Sandi Warna Kata
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                Ubah lingkaran warna menjadi kata dengan kamus{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-indigo-700">
                  sandi[warna]
                </code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 ring-1 ring-emerald-200">
              <KeyRound className="size-3.5 text-emerald-600" />
              {solvedCount} / {playableRows.length} kata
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
              onClick={() => {
                playNodeClickSound(soundMuted);
                resetLevel();
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="size-3.5" />
              Reset Level
            </button>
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

        {/* LEVEL SELECTOR */}
        <div className="flex flex-wrap gap-2">
          {([1, 2] as const).map((lvl) => {
            const unlocked = lvl === 1 || savedProgress.completedLevels.includes(1);
            const done = savedProgress.completedLevels.includes(lvl);
            const active = levelId === lvl;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => handleSelectLevel(lvl)}
                className={`flex min-h-[44px] flex-1 basis-[140px] cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                    : unlocked
                      ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                      : "border-slate-200 bg-slate-100/70 text-slate-400"
                }`}
              >
                <span>Level {lvl}{lvl === 2 ? " (Lanjutan)" : ""}</span>
                {done ? (
                  <CheckCircle2 className="size-4 text-emerald-500" />
                ) : !unlocked ? (
                  <Lock className="size-3.5 text-slate-400" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE LEGEND */}
      <section className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <p className="mb-2 text-xs font-extrabold text-slate-600">
          Kamus Sandi Warna (sandi[warna]):
        </p>
        <div className="flex flex-wrap gap-2">
          {dict.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => handleLetterInput(entry.letter)}
              className="flex min-h-[48px] flex-1 basis-[90px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/50 active:scale-95"
            >
              <span
                style={{ backgroundColor: entry.hex }}
                className="size-6 shrink-0 rounded-full border-2 border-white shadow"
              />
              <span className="text-xs font-bold text-slate-500">=</span>
              <span className="text-base font-black text-slate-900">{entry.letter}</span>
            </button>
          ))}
        </div>
      </section>

      {/* FEEDBACK TOAST */}
      {toast && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold sm:text-sm ${
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 font-mono text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* CIPHER ROWS */}
      <section className="space-y-2.5 rounded-3xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5">
        {challenges.map((row) => {
          const isExample = Boolean(row.example);
          const isSolved = isExample || Boolean(solvedIds[row.id]);
          const isActive = !isExample && activeRowId === row.id && !isSolved;
          const rowLetters = isExample ? row.answer.split("") : (inputs[row.id] ?? []);
          const badPos = wrongPositions[row.id] ?? [];
          const isShaking = shakingRowId === row.id;

          return (
            <div
              key={row.id}
              onClick={() => {
                if (!isExample && !isSolved) setActiveRowId(row.id);
              }}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-3 transition-all ${
                isExample
                  ? "border-sky-200 bg-sky-50/70"
                  : isSolved
                    ? "border-emerald-300 bg-emerald-50/80"
                    : isActive
                      ? "cursor-pointer border-indigo-500 bg-indigo-50/60 ring-4 ring-indigo-100"
                      : "cursor-pointer border-slate-200 bg-slate-50/60 hover:border-slate-300"
              } ${isShaking && !prefersReducedMotion ? "animate-bounce" : ""}`}
            >
              {/* Color Circles */}
              <div className="flex items-center gap-2">
                {isExample && (
                  <span className="rounded-full bg-sky-200 px-2 py-0.5 text-[10px] font-extrabold text-sky-900">
                    Contoh
                  </span>
                )}
                {row.colors.map((cKey, idx) => {
                  const meta = dictByKey.get(cKey);
                  return (
                    <span
                      key={`${row.id}-c-${idx}`}
                      style={{ backgroundColor: meta?.hex ?? "#cbd5e1" }}
                      title={meta?.label}
                      className="size-8 rounded-full border-2 border-white shadow-sm sm:size-10"
                    />
                  );
                })}
              </div>

              <span className="text-sm font-black text-slate-400">=</span>

              {/* Letter Slots */}
              <div className="flex items-center gap-1.5">
                {row.answer.split("").map((_, idx) => {
                  const ch = rowLetters[idx] ?? "";
                  const isBad = badPos.includes(idx);

                  return (
                    <span
                      key={`${row.id}-l-${idx}`}
                      className={`inline-flex size-10 items-center justify-center rounded-xl border-2 text-base font-black sm:size-11 sm:text-lg ${
                        isExample
                          ? "border-sky-300 bg-white text-sky-900"
                          : isSolved
                            ? "border-emerald-400 bg-white text-emerald-800"
                            : isBad
                              ? "border-rose-400 bg-rose-50 text-rose-800"
                              : ch
                                ? "border-indigo-400 bg-white text-slate-900"
                                : "border-dashed border-slate-300 bg-white/80 text-slate-400"
                      }`}
                    >
                      {ch || "_"}
                    </span>
                  );
                })}

                {isSolved && !isExample && (
                  <CheckCircle2 className="ml-1 size-5 text-emerald-600" />
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* STICKY TOUCH KEYBOARD */}
      {!allSolved && (
        <section className="sticky bottom-2 z-20 space-y-2.5 rounded-3xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md sm:p-4">
          <div className="flex flex-wrap justify-center gap-2">
            {dict.map((entry) => (
              <button
                key={`kb-${entry.letter}`}
                type="button"
                onClick={() => handleLetterInput(entry.letter)}
                className="flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-100 px-4 text-lg font-black text-slate-900 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-400 active:translate-y-0.5"
              >
                {entry.letter}
              </button>
            ))}

            <button
              type="button"
              onClick={handleBackspace}
              className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-rose-200 border-b-4 border-b-rose-300 bg-rose-50 px-4 text-xs font-extrabold text-rose-700 shadow-xs transition hover:bg-rose-100 active:translate-y-0.5 sm:text-sm"
            >
              <Delete className="size-4" />
              Hapus
            </button>
          </div>

          <button
            type="button"
            disabled={!canCheckActive}
            onClick={handleCheckRow}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none"
          >
            Cek Kata
          </button>
        </section>
      )}

      {/* COMPLETION BANNER */}
      {allSolved && (
        <section className="space-y-3 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 text-center shadow-md">
          {is3DEnabled && !prefersReducedMotion && (
            <div className="pointer-events-none mx-auto h-36 max-w-xs">
              <RewardStar3D active={allSolved} />
            </div>
          )}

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

          <h2 className="text-lg font-extrabold text-slate-900">
            Keren! Semua Sandi Warna Berhasil Dipecahkan!
          </h2>
          <p className="mx-auto max-w-xl text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
            Mengubah warna menjadi huruf memakai{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700">
              sandi[warna]
            </code>{" "}
            lalu menggabungkannya dengan{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700">
              &quot;&quot;.join(...)
            </code>{" "}
            adalah dasar pemrosesan teks di Python!
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {levelId === 1 && (
              <button
                type="button"
                onClick={() => {
                  setLevelId(2);
                  resetLevel(2);
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                Lanjut ke Level 2
              </button>
            )}

            <button
              type="button"
              onClick={() => resetLevel()}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
