import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { SchoolCodeMission } from "@/components/SchoolCodeMission";
import { SchoolLogicMission } from "@/components/SchoolLogicMission";
import { TebakKodeTasBonusGame } from "@/components/TebakKodeTasBonusGame";
import { schoolCodeTable } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { MissionGardenCanvas3D } from "@/components/three/MissionGardenCanvas3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";
import type { GradeLevel } from "@/lib/gradeLevel";

const SCHOOL_CONFETTI_COLORS = ["#10b981", "#fbbf24", "#6366f1", "#f472b6", "#38bdf8", "#fb923c"];

interface SchoolCombinedMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onHighlightItems?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

interface FactNegQuestion {
  id: string;
  tag: string;
  prompt: string;
  highlightIds: number[];
  choices: Array<{ id: string; label: string; itemId?: number }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildSchoolFactNegQuestions(grade: GradeLevel): FactNegQuestion[] {
  if (grade === "1-2") {
    return [
      {
        id: "sc-fn-1",
        tag: "Cek Fakta • Soal 1",
        prompt: "Benar atau Salah: Pensil (1) + Buku (2) = Tas (3)?",
        highlightIds: [1, 2, 3],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Hebat! Kamu teliti sekali! 1 + 2 = 3 (Tas).",
        badFeedback: "Hampir benar! Coba cek pelan-pelan dari kiri ke kanan ya.",
      },
      {
        id: "sc-fn-2",
        tag: "Cek Fakta • Soal 2",
        prompt: "Benar atau Salah: Krayon (5) berwarna Merah?",
        highlightIds: [5],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Hebat! Kamu teliti sekali! Krayon (5) berwarna Merah.",
        badFeedback: "Hampir benar! Coba cek pelan-pelan warna Krayon (5) di tabel atas ya.",
      },
      {
        id: "sc-fn-3",
        tag: "Negasi (BUKAN) • Soal 3",
        prompt: "Mana yang BUKAN angka genap?",
        highlightIds: [2, 3, 4],
        choices: [
          { id: "a", label: "Buku (2)", itemId: 2 },
          { id: "b", label: "Tas (3)", itemId: 3 },
          { id: "c", label: "Bola (4)", itemId: 4 },
        ],
        correctId: "b",
        okFeedback: "Hebat! Kamu teliti sekali! Angka 3 (Tas) bukan angka genap.",
        badFeedback: "Hampir benar! Coba cek pelan-pelan angkanya dari kiri ke kanan ya.",
      },
      {
        id: "sc-fn-4",
        tag: "Negasi (BUKAN) • Soal 4",
        prompt: "Benar atau Salah: Rautan (9) BUKAN bernilai 5?",
        highlightIds: [9, 5],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctId: "true",
        okFeedback: "Hebat! Kamu teliti sekali! Rautan bernilai 9, jadi bukan 5.",
        badFeedback: "Hampir benar! Coba lihat angka Rautan di tabel atas ya.",
      },
      {
        id: "sc-fn-5",
        tag: "Negasi (BUKAN) • Soal 5",
        prompt: "Mana yang BUKAN berwarna Merah?",
        highlightIds: [5, 7, 9],
        choices: [
          { id: "a", label: "Krayon (5)", itemId: 5 },
          { id: "b", label: "Botol Minum (7)", itemId: 7 },
          { id: "c", label: "Rautan (9)", itemId: 9 },
        ],
        correctId: "b",
        okFeedback: "Hebat! Kamu teliti sekali! Botol Minum berwarna Kuning, bukan Merah.",
        badFeedback: "Hampir benar! Coba lihat warna masing-masing benda di tabel atas ya.",
      },
    ];
  }

  const isUpper = grade === "5-6";
  const a = isUpper ? 3 : 1; // Tas (3) / Pensil (1)
  const b = isUpper ? 4 : 2; // Bola (4) / Buku (2)
  const itemA = schoolCodeTable.find((c) => c.id === a)!;
  const itemB = schoolCodeTable.find((c) => c.id === b)!;
  const itemSum = schoolCodeTable.find((c) => c.id === a + b)!;

  return [
    {
      id: "sc-fn-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: `Cek Fakta: ${itemA.name} (${a}) + ${itemB.name} (${b}) = ${itemSum.name} (${a + b}).`,
      highlightIds: [a, b, a + b],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: `✓ Benar! ${itemA.name} (${a}) + ${itemB.name} (${b}) = ${a + b} (${itemSum.name}).`,
      badFeedback: `✗ Cek baris ${a}, ${b}, dan ${a + b} di tabel kode alat sekolah: ${a} + ${b} = ${a + b}.`,
    },
    {
      id: "sc-fn-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: "Cek Fakta Ganda: Rautan (9) berwarna Merah DAN nilainya lebih besar dari Krayon (5).",
      highlightIds: [9, 5],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Rautan berwarna Merah DAN nilainya 9 (> 5).",
      badFeedback: "✗ Lihat tabel kode: Rautan berwarna Merah dan bernilai 9 (> Krayon 5).",
    },
    {
      id: "sc-fn-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih alat sekolah yang BUKAN bernilai genap!",
      highlightIds: [2, 3, 4],
      choices: [
        { id: "a", label: "a. Buku (2)", itemId: 2 },
        { id: "b", label: "b. Tas (3)", itemId: 3 },
        { id: "c", label: "c. Bola (4)", itemId: 4 },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Tas bernilai 3 (ganjil), sehingga BUKAN bilangan genap.",
      badFeedback: "✗ Buku (2) dan Bola (4) genap; cari yang nilainya BUKAN genap.",
    },
    {
      id: "sc-fn-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Rautan (9) TIDAK bernilai kurang dari 8.",
      highlightIds: [9, 8],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Rautan bernilai 9, sehingga memang TIDAK kurang dari 8.",
      badFeedback: "✗ Karena 9 lebih besar dari 8, pernyataan 'TIDAK < 8' bernilai BENAR.",
    },
    {
      id: "sc-fn-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih benda yang BUKAN berwarna Merah, TETAPI bernilai lebih dari 6!",
      highlightIds: [5, 7, 1],
      choices: [
        { id: "a", label: "a. Krayon (5)", itemId: 5 },
        { id: "b", label: "b. Botol Minum (7)", itemId: 7 },
        { id: "c", label: "c. Pensil (1)", itemId: 1 },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Botol Minum (7) bukan merah dan nilainya 7 (> 6).",
      badFeedback: "✗ Krayon (5) berwarna merah dan tidak > 6; Pensil hanya bernilai 1.",
    },
  ];
}

export function SchoolCombinedMission({
  gradeLevel = "3-4",
  soundMuted,
  onHighlightItems,
  onWrongAttempt,
  onAllSolved,
}: SchoolCombinedMissionProps) {
  const [stage, setStage] = useState<1 | 2 | 3 | "bonus">(1);
  const [stage1Solved, setStage1Solved] = useState(false);
  const [stage2Solved, setStage2Solved] = useState(false);
  const [fnIdx, setFnIdx] = useState(0);
  const [fnSelected, setFnSelected] = useState<string | null>(null);
  const [fnStatus, setFnStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [correctBurstKey, setCorrectBurstKey] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["alat-sekolah"] ?? 0,
  );

  const fnQuestions = buildSchoolFactNegQuestions(gradeLevel);
  const currentFn = fnQuestions[fnIdx];
  const isLastFn = fnIdx === fnQuestions.length - 1;
  const fnProgressPct = Math.round(
    ((fnIdx + (fnStatus === "correct" ? 1 : 0)) / fnQuestions.length) * 100,
  );

  useEffect(() => {
    setFnIdx(0);
    setFnSelected(null);
    setFnStatus("idle");
    setShowHint(false);
    setStreak(0);
    onHighlightItems?.([]);
  }, [gradeLevel, onHighlightItems]);

  const handleFnChoose = (choiceId: string) => {
    if (!currentFn || fnStatus === "correct") return;
    playNodeClickSound(soundMuted);
    setFnSelected(choiceId);
    onHighlightItems?.(currentFn.highlightIds);
    if (choiceId === currentFn.correctId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setFnStatus("correct");
      setCorrectBurstKey((k) => k + 1);
      if (isLastFn) {
        playWinSound(soundMuted, true);
      } else {
        playStreakChimeSound(soundMuted, nextStreak);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setFnStatus("wrong");
      setStreak(0);
      setMistakes((m) => m + 1);
      onWrongAttempt();
    }
  };

  const handleFnNext = () => {
    onHighlightItems?.([]);
    if (fnIdx + 1 < fnQuestions.length) {
      setFnIdx((i) => i + 1);
      setFnSelected(null);
      setFnStatus("idle");
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      const saved = saveGameBestScore("alat-sekolah", score);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:alat-sekolah:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <MissionGardenCanvas3D correctBurstKey={correctBurstKey} />
      <div className="relative z-10 space-y-4">
      {gradeLevel === "1-2" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-xs font-bold text-emerald-800">
          <span>💡 Cocokkan gambar benda dengan angka di tabel kode atas!</span>
          <button
            type="button"
            onClick={() => {
              const next = !showHint;
              setShowHint(next);
              if (stage === 3 && currentFn) {
                onHighlightItems?.(next ? currentFn.highlightIds : []);
              }
            }}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
          >
            <Lightbulb className="size-3.5 text-amber-600" />
            Petunjuk 💡
          </button>
        </div>
      )}
      {showHint && (
        <div className="animate-slide-fade-in flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-2 text-xs font-bold text-amber-950 shadow-xs">
          <Lightbulb className="size-4 shrink-0 text-amber-600" />
          <span>Cocokkan gambarnya dengan tabel di atas satu per satu ya!</span>
        </div>
      )}
      {gradeLevel === "5-6" && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/90 px-3.5 py-2 text-xs font-bold text-violet-800">
          🏆 Mode Tantangan (Kelas 5–6): Selesaikan tahap kode, logika &amp; Cek Fakta untuk +5 ⭐ bonus!
        </div>
      )}

      {/* Unlocked 3-Tab Stepper */}
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onHighlightItems?.([]);
                setStage(1);
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 1
                  ? "bg-indigo-600 text-white shadow-xs"
                  : stage1Solved
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-white text-slate-600 ring-1 ring-slate-200"
              }`}
            >
              {stage1Solved && <CheckCircle2 className="size-3.5" />}
              1. Kode
            </button>
            <ChevronRight className="size-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                onHighlightItems?.([]);
                setStage(2);
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 2
                  ? "bg-indigo-600 text-white shadow-xs"
                  : stage2Solved
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-white text-slate-600 ring-1 ring-slate-200"
              }`}
            >
              {stage2Solved && <CheckCircle2 className="size-3.5" />}
              2. Logika
            </button>
            <ChevronRight className="size-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                onHighlightItems?.([]);
                setStage(3);
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === 3
                  ? "bg-purple-600 text-white shadow-xs"
                  : "bg-purple-50 text-purple-800 ring-1 ring-purple-200"
              }`}
            >
              Tahap 2: Cek Fakta &amp; Negasi
            </button>
            <ChevronRight className="size-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                onHighlightItems?.([]);
                setStage("bonus");
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                stage === "bonus"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              <Gamepad2 className="size-3.5" />
              Game Bonus 🎒
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {streak >= 2 && (
              <span
                key={`sc-streak-${streak}`}
                className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white"
              >
                🔥 Streak x{streak}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200">
              <Trophy className="size-3 text-amber-500" />
              Best {bestScore > 0 ? bestScore : "Baru"}
            </span>
          </div>
        </div>
      </div>

      {stage === 1 ? (
        <div className="space-y-4">
          <SchoolCodeMission
            gradeLevel={gradeLevel}
            soundMuted={soundMuted}
            onActiveItemsChange={onHighlightItems}
            onWrongAttempt={onWrongAttempt}
            onAllSolved={() => {
              onHighlightItems?.([]);
              setStage1Solved(true);
              setCorrectBurstKey((k) => k + 1);
              setStreak((s) => s + 1);
              playWinSound(soundMuted, false);
            }}
          />

          {stage1Solved && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p className="text-sm leading-relaxed font-medium">
                  Hebat! Lanjutkan ke Logika Alat Sekolah lalu Tahap 2: Cek Fakta &amp; Negasi!
                </p>
              </div>
            </div>
          )}

          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {!stage1Solved ? (
              <p className="text-center text-xs font-semibold text-slate-500">
                Selesaikan minimal 1 ronde (5 kartu) untuk membuka tombol lanjut!
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setStage(2);
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5"
              >
                Lanjut ke Logika Alat Sekolah
                <ChevronRight className="size-4" />
              </button>
            )}
          </div>
        </div>
      ) : stage === "bonus" ? (
        <TebakKodeTasBonusGame
          soundMuted={soundMuted}
          onFinishToMission={() => setStage(1)}
        />
      ) : stage === 2 ? (
        <SchoolLogicMission
          soundMuted={soundMuted}
          onWrongAttempt={onWrongAttempt}
          onAllSolved={() => {
            setStage2Solved(true);
            setStage(3);
          }}
        />
      ) : currentFn ? (
        <div key={currentFn.id} className="animate-slide-fade-in space-y-4">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-500 transition-all duration-500 ease-out"
              style={{ width: `${Math.max(8, fnProgressPct)}%` }}
            />
          </div>

          <div className="animate-target-pulse-glow rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-emerald-50/40 p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                Tahap 2 • {currentFn.tag}
              </span>
              <span className="text-slate-500">
                {fnIdx + 1} / {fnQuestions.length}
              </span>
            </div>

            {/* Visual Reference Cards from schoolCodeTable */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-purple-200/80 bg-white p-3">
              {currentFn.highlightIds.map((hid) => {
                const item = schoolCodeTable.find((c) => c.id === hid);
                if (!item) return null;
                return (
                  <div
                    key={`ref-${hid}`}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2 shadow-xs transition ${
                      fnStatus === "correct"
                        ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-200"
                        : "border-indigo-200 bg-indigo-50/40"
                    }`}
                  >
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-black text-white">
                      {item.id}
                    </span>
                    <CodeIcon item={item} size="md" />
                    <span className="text-[11px] font-extrabold text-slate-800">{item.name}</span>
                  </div>
                );
              })}
            </div>

            <p className="text-center text-sm font-extrabold text-slate-900 sm:text-base">
              {currentFn.prompt}
            </p>
          </div>

          <div
            className={`grid gap-3 ${
              currentFn.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
            }`}
          >
            {currentFn.choices.map((ch) => {
              const isSelected = fnSelected === ch.id;
              const isCorrect = fnStatus === "correct" && ch.id === currentFn.correctId;
              const isWrong = fnStatus === "wrong" && isSelected;
              const schoolItem = ch.itemId
                ? schoolCodeTable.find((c) => c.id === ch.itemId)
                : null;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={fnStatus === "correct"}
                  onClick={() => handleFnChoose(ch.id)}
                  className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {schoolItem && <CodeIcon item={schoolItem} size="sm" />}
                  <div className="flex items-center gap-1.5 text-sm">
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
                  </div>
                  {isCorrect && (
                    <span
                      aria-hidden="true"
                      className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {fnStatus === "correct" && (
            <div className="animate-pop-in relative overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
              {isLastFn && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {SCHOOL_CONFETTI_COLORS.map((color, idx) => (
                    <span
                      key={`sc-conf-${idx}`}
                      style={{
                        left: `${10 + idx * 15}%`,
                        backgroundColor: color,
                        animationDelay: `${idx * 0.08}s`,
                      }}
                      className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                    />
                  ))}
                </div>
              )}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span>{currentFn.okFeedback}</span>
                {isLastFn && (
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((sIdx) => (
                      <span
                        key={`sc-star-${sIdx}`}
                        style={{ animationDelay: `${sIdx * 0.16}s` }}
                        className="animate-star-reveal text-lg"
                      >
                        ⭐
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {gradeLevel === "1-2" && (
                <p className="relative z-10 mt-2 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
                  💡 <strong>Tahukah Kamu?</strong> Di koding Python, mencocokkan nama benda dengan
                  angkanya seperti ini disebut <code className="font-mono font-bold">dict</code>{" "}
                  (kamus kode)!
                </p>
              )}
            </div>
          )}
          {fnStatus === "wrong" && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
              {currentFn.badFeedback}
            </div>
          )}

          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {fnStatus === "correct" ? (
              isLastFn ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      playNodeClickSound(soundMuted);
                      setStage("bonus");
                    }}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    <Gamepad2 className="size-4" />
                    Main Game Bonus 🎮
                  </button>
                  <button
                    type="button"
                    onClick={handleFnNext}
                    className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                  >
                    Lanjut ➡️
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleFnNext}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                >
                  Lanjut Soal Berikutnya
                  <ChevronRight className="size-4" />
                </button>
              )
            ) : fnStatus === "wrong" ? (
              <button
                type="button"
                onClick={() => {
                  setFnSelected(null);
                  setFnStatus("idle");
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
              >
                <RotateCcw className="size-4" />
                Coba Lagi
              </button>
            ) : (
              <p className="text-center text-xs font-semibold text-slate-500">
                Pilih jawaban di atas ya!
              </p>
            )}
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}
