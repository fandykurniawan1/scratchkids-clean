import { useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronRight, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { SchoolCodeMission } from "@/components/SchoolCodeMission";
import { SchoolLogicMission } from "@/components/SchoolLogicMission";
import { schoolCodeTable } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";
import type { GradeLevel } from "@/lib/gradeLevel";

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
      prompt: "Cek Fakta Ganda: Rautan (6) berwarna Merah DAN nilainya lebih besar dari Krayon (5).",
      highlightIds: [6, 5],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Rautan berwarna Merah DAN nilainya 6 (> 5).",
      badFeedback: "✗ Lihat tabel kode: Rautan berwarna Merah dan bernilai 6 (> Krayon 5).",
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
      prompt: "Pernyataan: Penggaris (9) TIDAK bernilai kurang dari 8.",
      highlightIds: [9, 8],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Penggaris bernilai 9, sehingga memang TIDAK kurang dari 8.",
      badFeedback: "✗ Karena 9 lebih besar dari 8, pernyataan 'TIDAK < 8' bernilai BENAR.",
    },
    {
      id: "sc-fn-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih benda yang BUKAN berwarna Merah, TETAPI bernilai lebih dari 6!",
      highlightIds: [6, 7, 8],
      choices: [
        { id: "a", label: "a. Rautan (6)", itemId: 6 },
        { id: "b", label: "b. Penghapus (7)", itemId: 7 },
        { id: "c", label: "c. Pensil (1)", itemId: 1 },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Penghapus (7) bukan merah dan nilainya 7 (> 6).",
      badFeedback: "✗ Rautan (6) berwarna merah dan tidak > 6; Pensil hanya bernilai 1.",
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
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [stage1Solved, setStage1Solved] = useState(false);
  const [stage2Solved, setStage2Solved] = useState(false);
  const [fnIdx, setFnIdx] = useState(0);
  const [fnSelected, setFnSelected] = useState<string | null>(null);
  const [fnStatus, setFnStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [mistakes, setMistakes] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["alat-sekolah"] ?? 0,
  );

  const fnQuestions = buildSchoolFactNegQuestions(gradeLevel);
  const currentFn = fnQuestions[fnIdx];

  useEffect(() => {
    setFnIdx(0);
    setFnSelected(null);
    setFnStatus("idle");
    onHighlightItems?.([]);
  }, [gradeLevel, onHighlightItems]);

  const handleFnChoose = (choiceId: string) => {
    if (!currentFn || fnStatus === "correct") return;
    setFnSelected(choiceId);
    onHighlightItems?.(currentFn.highlightIds);
    if (choiceId === currentFn.correctId) {
      playNodeClickSound(soundMuted);
      setFnStatus("correct");
    } else {
      playLockedSound(soundMuted);
      setFnStatus("wrong");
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
    <div className="space-y-4">
      {gradeLevel === "1-2" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-xs font-bold text-emerald-800">
          💡 Mode Dasar (Kelas 1–2): Cocokkan gambar benda dengan angka di tabel kode atas!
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
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3 text-amber-500" />
            Best {bestScore > 0 ? bestScore : "Baru"}
          </span>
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
                Isi semua 6 kartu kode alat sekolah di atas terlebih dahulu ya!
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
        <div className="space-y-4">
          <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-emerald-50/40 p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                Tahap 2 • {currentFn.tag}
              </span>
              <span className="text-slate-500">
                {fnIdx + 1} / {fnQuestions.length}
              </span>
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
                  className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 p-3 font-extrabold transition-all ${
                    isCorrect
                      ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {schoolItem && <CodeIcon item={schoolItem} size="sm" />}
                  <div className="flex items-center gap-1.5 text-sm">
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {fnStatus === "correct" && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
              {currentFn.okFeedback}
            </div>
          )}
          {fnStatus === "wrong" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-900 sm:text-sm">
              {currentFn.badFeedback}
            </div>
          )}

          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {fnStatus === "correct" ? (
              <button
                type="button"
                onClick={handleFnNext}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
              >
                {fnIdx + 1 < fnQuestions.length ? (
                  <>
                    Lanjut Soal Berikutnya
                    <ChevronRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Selesai &amp; Ambil Bintang!
                  </>
                )}
              </button>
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
  );
}
