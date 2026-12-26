import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import {
  CODE_TABLE,
  FONDASI_FILL_CARDS,
  FONDASI_QUESTIONS,
  getCodeItem,
  type ChoiceOption,
  type FondasiQuestion,
} from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeFillCards } from "@/components/CodeFillCards";
import { LogicLamp3D } from "@/components/three/LogicLamp3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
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

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildFondasi20Questions(grade: GradeLevel): FondasiQuestion[] {
  const base = [...FONDASI_QUESTIONS];
  const seed = grade === "1-2" ? 1101 : grade === "3-4" ? 2101 : 3101;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const list: FondasiQuestion[] =
    grade === "5-6"
      ? base.map((item, idx) =>
          item.isCodeFillStage
            ? item
            : { ...item, choices: shuffleDeterministic(item.choices, idx + 101) },
        )
      : [...base];

  const seen = new Set<string>(list.map((q) => q.prompt));
  let guard = 0;

  while (list.length < 20 && guard < 1000) {
    guard += 1;
    const idx = list.length;
    const tier = idx < 7 ? "Mudah" : idx < 14 ? "Sedang" : "Susah";
    const a = randInt(1, 5);
    const b = randInt(1, 9 - a);
    const sum = a + b;
    const itemA = getCodeItem(a)!;
    const itemB = getCodeItem(b)!;
    const itemSum = getCodeItem(sum)!;

    if (idx < 14 && guard % 2 === 0) {
      // Penjumlahan atau pengurangan Cek Fakta Benar/Salah
      const isCorrectStmt = guard % 4 === 0;
      const shownId = isCorrectStmt ? sum : ((sum % 9) + 1);
      const shownItem = getCodeItem(shownId)!;
      const prompt = `[${tier}] Benar atau Salah: ${itemA.name} (${a}) + ${itemB.name} (${b}) = ${shownItem.name} (${shownId})`;
      if (seen.has(prompt)) continue;
      seen.add(prompt);
      list.push({
        id: `fl-gen-${grade}-${idx + 1}`,
        stageBadge: "Cek Fakta",
        prompt,
        contextBox: "Hitung nilai kode benda di sebelah kiri lalu cocokkan dengan hasilnya.",
        choices: [
          { id: "true", label: "Benar", sublabel: "Hasil cocok", codeItemIds: [a, b] },
          { id: "false", label: "Salah", sublabel: "Hasil berbeda", codeItemIds: [shownId] },
        ],
        correctChoiceId: isCorrectStmt ? "true" : "false",
        explanation: `${itemA.name} (${a}) + ${itemB.name} (${b}) = ${sum} (${itemSum.name}), sehingga pernyataan bernilai ${isCorrectStmt ? "BENAR" : "SALAH"}!`,
      });
    } else if (tier === "Sedang") {
      // Pilih benda yang nilainya tepat
      const d1 = getCodeItem(((sum % 9) + 1))!;
      const d2 = getCodeItem((((sum + 1) % 9) + 1))!;
      const prompt = `[${tier}] Benda mana yang nilainya sama dengan ${itemSum.name} − ${itemA.name} (${sum} − ${a})?`;
      if (seen.has(prompt)) continue;
      seen.add(prompt);
      const raw = shuffleDeterministic(
        [
          { id: "a", label: `${itemB.name} (${b})`, codeItemIds: [b], ok: true },
          { id: "b", label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
          { id: "c", label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
        ],
        seed + idx * 17,
      );
      const labels = ["a", "b", "c"];
      const choices: ChoiceOption[] = raw.map((r, rIdx) => ({
        id: labels[rIdx],
        label: `${labels[rIdx].toUpperCase()}. ${r.label}`,
        codeItemIds: r.codeItemIds,
      }));
      const correctChoiceId = labels[raw.findIndex((r) => r.ok)];
      list.push({
        id: `fl-gen-${grade}-${idx + 1}`,
        stageBadge: "Substitusi Kode",
        prompt,
        contextBox: "Kurangkan nilai kedua benda, lalu cari benda yang sesuai di tabel kode.",
        choices,
        correctChoiceId,
        explanation: `${sum} − ${a} = ${b}, yaitu ${itemB.name}!`,
      });
    } else {
      // Susah: 2 langkah / kombinasi
      const c = randInt(1, 3);
      const targetVal = ((sum - c + 8) % 9) + 1;
      const actualVal = sum - c;
      const actualItem = getCodeItem(actualVal)!;
      const d1 = getCodeItem(((actualVal % 9) + 1))!;
      const d2 = getCodeItem((((actualVal + 2) % 9) + 1))!;
      const prompt = `[${tier}] Hitung: ${itemA.name} (${a}) + ${itemB.name} (${b}) − ${getCodeItem(c)!.name} (${c}) = ?`;
      if (seen.has(prompt) || actualVal < 1 || actualVal > 9 || targetVal < 0) continue;
      seen.add(prompt);
      const raw = shuffleDeterministic(
        [
          { label: `${actualItem.name} (${actualVal})`, codeItemIds: [actualVal], ok: true },
          { label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
          { label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
        ],
        seed + idx * 23,
      );
      const labels = ["a", "b", "c"];
      list.push({
        id: `fl-gen-${grade}-${idx + 1}`,
        stageBadge: "Hitung Kode (+ / −)",
        prompt,
        contextBox: "Kerjakan penjumlahan lalu pengurangan dari kiri ke kanan.",
        choices: raw.map((r, rIdx) => ({
          id: labels[rIdx],
          label: `${labels[rIdx].toUpperCase()}. ${r.label}`,
          codeItemIds: r.codeItemIds,
        })),
        correctChoiceId: labels[raw.findIndex((r) => r.ok)],
        explanation: `${a} + ${b} − ${c} = ${actualVal} (${actualItem.name})!`,
      });
    }
  }

  return list;
}

interface Stage2FactNegQuestion {
  id: string;
  tag: string;
  prompt: string;
  displayItemIds: number[];
  choices: ChoiceOption[];
  correctChoiceId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildStage2Questions(grade: GradeLevel): Stage2FactNegQuestion[] {
  const isUpper = grade === "5-6";
  const a1 = isUpper ? 4 : 2; // Jas Hujan / Ember
  const b1 = isUpper ? 5 : 3; // Selang / Gayung
  const sum1 = a1 + b1;

  return [
    {
      id: "fl-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: `Cek Fakta: ${getCodeItem(a1)!.name} (${a1}) + ${getCodeItem(b1)!.name} (${b1}) bernilai ${sum1} (${getCodeItem(sum1)!.name}).`,
      displayItemIds: [a1, b1, sum1],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: `✓ Benar! ${a1} + ${b1} = ${sum1} (${getCodeItem(sum1)!.name}).`,
      badFeedback: `✗ Periksa kembali: ${a1} + ${b1} memang menghasilkan ${sum1}.`,
    },
    {
      id: "fl-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: `Cek Fakta Ganda: Bola (6) berwarna Hitam Putih DAN nilainya lebih besar dari Selang (5).`,
      displayItemIds: [6, 5],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: "✓ Benar! Bola berwarna Hitam Putih DAN 6 > 5.",
      badFeedback: "✗ Keduanya sesuai fakta di tabel: Bola Hitam Putih dan 6 > 5.",
    },
    {
      id: "fl-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih benda yang BUKAN bernilai genap (bukan kelipatan 2)!",
      displayItemIds: [2, 3, 6],
      choices: [
        { id: "a", label: "a. Ember (2)", codeItemIds: [2] },
        { id: "b", label: "b. Gayung (3)", codeItemIds: [3] },
        { id: "c", label: "c. Bola (6)", codeItemIds: [6] },
      ],
      correctChoiceId: "b",
      okFeedback: "✓ Tepat! Gayung bernilai 3 (ganjil), sehingga BUKAN bilangan genap.",
      badFeedback: "✗ Angka 2 dan 6 adalah bilangan genap; cari yang BUKAN genap.",
    },
    {
      id: "fl-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Handuk (8) BUKAN bernilai kurang dari 7.",
      displayItemIds: [8, 7],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: "✓ Benar! Nilai Handuk adalah 8, jadi memang BUKAN kurang dari 7.",
      badFeedback: "✗ Karena 8 lebih dari 7, maka pernyataan '8 BUKAN < 7' bernilai BENAR.",
    },
    {
      id: "fl-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih benda yang BUKAN berwarna Biru/Biru Muda, TETAPI bernilai lebih dari 6!",
      displayItemIds: [2, 3, 9],
      choices: [
        { id: "a", label: "a. Ember (2)", codeItemIds: [2] },
        { id: "b", label: "b. Gayung (3)", codeItemIds: [3] },
        { id: "c", label: "c. Bebek (9)", codeItemIds: [9] },
      ],
      correctChoiceId: "c",
      okFeedback: "✓ Tepat! Bebek (9) bukan berwarna biru dan nilainya 9 (> 6).",
      badFeedback: "✗ Syaratnya dua: BUKAN biru DAN nilainya > 6.",
    },
  ];
}

const STAGE1_BY_GRADE: Record<GradeLevel, FondasiQuestion[]> = {
  "1-2": buildFondasi20Questions("1-2"),
  "3-4": buildFondasi20Questions("3-4"),
  "5-6": buildFondasi20Questions("5-6"),
};

const STAGE2_BY_GRADE: Record<GradeLevel, Stage2FactNegQuestion[]> = {
  "1-2": buildStage2Questions("1-2"),
  "3-4": buildStage2Questions("3-4"),
  "5-6": buildStage2Questions("5-6"),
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
  const [mistakes, setMistakes] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["fondasi-logika"] ?? 0,
  );

  const stage1Questions = STAGE1_BY_GRADE[gradeLevel];
  const stage2Questions = STAGE2_BY_GRADE[gradeLevel];
  const stage1Count = stage1Questions.length;
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = stepIdx >= stage1Count;

  const q = !isStage2 ? stage1Questions[stepIdx] : null;
  const q2 = isStage2 ? stage2Questions[stepIdx - stage1Count] : null;

  useEffect(() => {
    setStepIdx(0);
    setSelectedId(null);
    setStatus("idle");
    setMistakes(0);
  }, [gradeLevel]);

  if (!q && !q2) return null;

  const isLastStep = stepIdx === totalSteps - 1;

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (status === "correct") return;
    setSelectedId(choice.id);
    if (status === "wrong") setStatus("idle");
  };

  const handleCheckAnswer = () => {
    const targetId = isStage2 ? q2?.correctChoiceId : q?.correctChoiceId;
    if (!selectedId || status === "correct" || !targetId) return;
    if (selectedId === targetId) {
      playNodeClickSound(soundMuted);
      setStatus("correct");
    } else {
      playLockedSound(soundMuted);
      setStatus("wrong");
      setMistakes((m) => m + 1);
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
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 60 + bonus);
      const saved = saveGameBestScore("fondasi-logika", score);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:fondasi-logika:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    } else {
      setStepIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const jumpToStage = (targetIdx: number) => {
    onHighlightItems?.([]);
    setStepIdx(targetIdx);
    setSelectedId(null);
    setStatus("idle");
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
      {/* Stage Stepper (Unlocked / Bebas Pilih) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => jumpToStage(0)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !isStage2
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 shadow-xs ring-2 ring-indigo-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {isStage2 && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 20 Soal Utama
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => jumpToStage(stage1Count)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
          <Trophy className="size-3.5 text-amber-500" />
          Best {bestScore > 0 ? bestScore : "Baru"}
        </span>
      </div>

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
              {isStage2
                ? `Tahap 2 • Soal ${stepIdx - stage1Count + 1} / ${stage2Questions.length}`
                : `Soal ${stepIdx + 1} / ${stage1Count}`}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                isStage2
                  ? "bg-purple-100 text-purple-800 ring-1 ring-purple-200"
                  : STAGE_BADGE_STYLE[q!.stageBadge] ?? "bg-slate-100 text-slate-700"
              }`}
            >
              {isStage2 ? q2!.tag : q!.stageBadge}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
            {Array.from({ length: totalSteps }, (_, idx) => (
              <div
                key={`f-dot-${idx}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx < stepIdx || (idx === stepIdx && status === "correct")
                    ? "bg-emerald-500"
                    : idx === stepIdx
                      ? idx >= stage1Count
                        ? "bg-purple-600"
                        : "bg-indigo-600"
                      : idx >= stage1Count
                        ? "bg-purple-100"
                        : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <p className="text-sm font-bold leading-snug text-slate-900 sm:text-base">
            {isStage2 ? q2!.prompt : q!.prompt}
          </p>

          {!isStage2 && q!.contextBox && (
            <div className="flex items-start gap-2 rounded-xl bg-indigo-50/80 px-3 py-2 text-xs text-indigo-900 ring-1 ring-indigo-100">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
              <p>{q!.contextBox}</p>
            </div>
          )}

          {isStage2 && q2!.displayItemIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {q2!.displayItemIds.map((id) => {
                const it = CODE_TABLE.find((c) => c.id === id);
                if (!it) return null;
                return (
                  <span
                    key={`s2i-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-extrabold text-slate-800 shadow-xs"
                  >
                    <CodeIcon item={it} size="sm" />
                    <span>
                      {it.name} ({it.id})
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Answer Choices OR Code Fill Cards */}
      {!isStage2 && q!.isCodeFillStage ? (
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
          {(isStage2 ? q2!.choices : q!.choices).map((choice) => {
            const targetId = isStage2 ? q2!.correctChoiceId : q!.correctChoiceId;
            const isSelected = selectedId === choice.id;
            const isCorrectChoice = choice.id === targetId;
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
                {isStage2
                  ? status === "correct"
                    ? q2!.okFeedback
                    : q2!.badFeedback
                  : q!.explanation}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Single Sticky Primary CTA at Bottom of Modal */}
      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {!isStage2 && q!.isCodeFillStage ? (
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
                Lanjut Soal Berikutnya
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Lanjut Soal Berikutnya
              <ChevronRight className="size-4" />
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
            ) : stepIdx + 1 === stage1Count ? (
              <>
                Lanjut ke Tahap 2: Cek Fakta &amp; Negasi
                <ChevronRight className="size-4" />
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
