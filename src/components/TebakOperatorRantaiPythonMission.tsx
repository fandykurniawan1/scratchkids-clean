import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ViewMode = "dual" | "visual" | "python";

interface ChainStep {
  op: "+" | "-" | "*" | "?";
  val: number;
  afterVal: number | "?";
}

interface OperatorChainOption {
  label: "a" | "b" | "c";
  display: string;
}

interface OperatorChainQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  startVal: number;
  steps: ChainStep[];
  solvedOpLabel?: string;
  solvedFinalVal: number;
  codeLines: string[];
  promptText: string;
  traceSteps: string[];
  options: OperatorChainOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  wrongHint: string;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateOperatorChainQuestions(
  grade: GradeLevel,
): OperatorChainQuestion[] {
  const list: OperatorChainQuestion[] = [];
  const seed = grade === "1-2" ? 45051 : grade === "3-4" ? 55051 : 65051;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
  ): { options: OperatorChainOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 53,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    return {
      options: raw.map((item, i) => ({
        label: labels[i],
        display: item.display,
      })),
      correctLabel: labels[raw.findIndex((item) => item.ok)],
    };
  };

  for (let i = 0; i < 20; i += 1) {
    const stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan" =
      i < 7 ? "Tahap Awal" : i < 14 ? "Tahap Menengah" : "Tahap Lanjutan";
    const tier: "Mudah" | "Sedang" | "Susah" =
      i < 7 ? "Mudah" : i < 14 ? "Sedang" : "Susah";

    if (grade === "1-2") {
      const start = randInt(3, 8);
      const a = randInt(2, 4);
      const b = randInt(1, Math.min(3, start + a - 1));
      const mid = start + a;
      const finalVal = mid - b;

      if (i < 7) {
        if (i % 3 === 2) {
          // Guess missing operator (+ or -)
          const usePlus = i % 2 === 0;
          const targetEnd = usePlus ? start + a : start - b;
          const stepVal = usePlus ? a : b;
          const correctOp = usePlus ? "+" : "-";
          const { options, correctLabel } = makeOptions(
            correctOp,
            usePlus ? "-" : "+",
            "*",
            i,
          );
          list.push({
            id: `oc-12-${i + 1}`,
            stageLabel,
            tier,
            startVal: start,
            steps: [{ op: "?", val: stepVal, afterVal: targetEnd }],
            solvedOpLabel: correctOp,
            solvedFinalVal: targetEnd,
            codeLines: [
              `total = ${start}`,
              `total = total ? ${stepVal}`,
              `print(total)  # Output: ${targetEnd}`,
            ],
            promptText: `Operator apa yang tepat menggantikan tanda ? agar hasilnya ${targetEnd}?`,
            traceSteps: [`${start} ${correctOp} ${stepVal} = ${targetEnd}`],
            options,
            correctLabel,
            explanationText: `${start} ${correctOp} ${stepVal} = ${targetEnd}, jadi operator yang tepat adalah ${correctOp}!`,
            wrongHint: `Coba uji + dan - pada ${start} dengan ${stepVal} agar menghasilkan ${targetEnd}.`,
          });
        } else {
          const { options, correctLabel } = makeOptions(
            String(finalVal),
            String(finalVal + 2),
            String(Math.max(0, finalVal - 1)),
            i,
          );
          list.push({
            id: `oc-12-${i + 1}`,
            stageLabel,
            tier,
            startVal: start,
            steps: [
              { op: "+", val: a, afterVal: mid },
              { op: "-", val: b, afterVal: "?" },
            ],
            solvedFinalVal: finalVal,
            codeLines: [
              `total = ${start}`,
              `total += ${a}`,
              `total -= ${b}`,
              `print(total)`,
            ],
            promptText: "Berapa nilai akhir total yang dicetak oleh Python?",
            traceSteps: [
              `Awal: total = ${start}`,
              `total += ${a} → ${mid}`,
              `total -= ${b} → ${finalVal}`,
            ],
            options,
            correctLabel,
            explanationText: `${start} + ${a} = ${mid}, lalu ${mid} - ${b} = ${finalVal}!`,
            wrongHint: `Hitung langkah demi langkah: ${start} + ${a}, lalu kurangi ${b}.`,
          });
        }
      } else if (i < 14) {
        // Comparison & logic: ==, >, <, and
        const thresh = 5;
        const upper = 12;
        const isTrue = finalVal > thresh && finalVal < upper;
        const { options, correctLabel } = makeOptions(
          isTrue ? "True" : "False",
          isTrue ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `oc-12-${i + 1}`,
          stageLabel,
          tier,
          startVal: start,
          steps: [
            { op: "+", val: a, afterVal: mid },
            { op: "-", val: b, afterVal: "?" },
          ],
          solvedFinalVal: finalVal,
          codeLines: [
            `total = ${start}`,
            `total += ${a}`,
            `total -= ${b}`,
            `print(total > ${thresh} and total < ${upper})`,
          ],
          promptText: `Hitung total dulu, lalu tentukan apakah total > ${thresh} and total < ${upper}!`,
          traceSteps: [
            `total = ${start} + ${a} - ${b} = ${finalVal}`,
            `${finalVal} > ${thresh} and ${finalVal} < ${upper} → ${isTrue ? "True" : "False"}`,
          ],
          options,
          correctLabel,
          explanationText: `Nilai akhir total adalah ${finalVal}. Kondisi (${finalVal} > ${thresh}) and (${finalVal} < ${upper}) bernilai ${isTrue ? "True" : "False"}!`,
          wrongHint: `Cari nilai total dulu (${start} + ${a} - ${b}), baru periksa kedua syarat and.`,
        });
      } else {
        // Tahap Lanjutan: if/else reward
        const isBig = finalVal >= 6;
        const ans = isBig ? '"Bintang"' : '"Permen"';
        const d1 = isBig ? '"Permen"' : '"Bintang"';
        const { options, correctLabel } = makeOptions(ans, d1, '"Kosong"', i);
        list.push({
          id: `oc-12-${i + 1}`,
          stageLabel,
          tier,
          startVal: start,
          steps: [
            { op: "+", val: a, afterVal: mid },
            { op: "-", val: b, afterVal: "?" },
          ],
          solvedFinalVal: finalVal,
          codeLines: [
            `total = ${start}`,
            `total += ${a}`,
            `total -= ${b}`,
            `if total >= 6:`,
            `    print("Bintang")`,
            `else:`,
            `    print("Permen")`,
          ],
          promptText: "Apa hadiah yang dicetak Python setelah rantai selesai?",
          traceSteps: [
            `total = ${finalVal}`,
            `${finalVal} >= 6 → ${isBig ? "True (Bintang)" : "False (Permen)"}`,
          ],
          options,
          correctLabel,
          explanationText: `Nilai akhir total = ${finalVal} (${isBig ? ">= 6" : "< 6"}), sehingga Python mencetak ${ans}!`,
          wrongHint: `Hitung total = ${start} + ${a} - ${b}, lalu cek apakah >= 6.`,
        });
      }
    } else if (grade === "3-4") {
      if (i < 7) {
        // Guess pair of operators (+, -, *)
        const x = randInt(4, 9);
        const y = randInt(2, 4);
        const z = randInt(1, 3);
        const useMult = i % 2 === 1;
        if (useMult) {
          const target = x * y - z;
          const { options, correctLabel } = makeOptions(
            "* dan -",
            "+ dan -",
            "* dan +",
            i,
          );
          list.push({
            id: `oc-34-${i + 1}`,
            stageLabel,
            tier,
            startVal: x,
            steps: [
              { op: "?", val: y, afterVal: x * y },
              { op: "?", val: z, afterVal: target },
            ],
            solvedOpLabel: "* lalu -",
            solvedFinalVal: target,
            codeLines: [
              `# Temukan 2 operator (?):`,
              `hasil = (${x} ? ${y}) ? ${z}`,
              `print(hasil)  # Output: ${target}`,
            ],
            promptText: `Pasangan operator mana yang menghasilkan ${target}?`,
            traceSteps: [`${x} * ${y} = ${x * y}`, `${x * y} - ${z} = ${target}`],
            options,
            correctLabel,
            explanationText: `(${x} * ${y}) - ${z} = ${x * y} - ${z} = ${target}!`,
            wrongHint: `Coba kalikan dulu ${x} * ${y}, lalu kurangi ${z}.`,
          });
        } else {
          const target = x - y + z;
          const { options, correctLabel } = makeOptions(
            "- dan +",
            "+ dan +",
            "+ dan -",
            i,
          );
          list.push({
            id: `oc-34-${i + 1}`,
            stageLabel,
            tier,
            startVal: x,
            steps: [
              { op: "?", val: y, afterVal: x - y },
              { op: "?", val: z, afterVal: target },
            ],
            solvedOpLabel: "- lalu +",
            solvedFinalVal: target,
            codeLines: [
              `hasil = ${x} ? ${y} ? ${z}`,
              `print(hasil)  # Output: ${target}`,
            ],
            promptText: `Pasangan operator mana yang menghasilkan ${target}?`,
            traceSteps: [`${x} - ${y} = ${x - y}`, `${x - y} + ${z} = ${target}`],
            options,
            correctLabel,
            explanationText: `${x} - ${y} + ${z} = ${target}!`,
            wrongHint: `Hitung dari kiri ke kanan dengan mencoba setiap pasangan operator.`,
          });
        }
      } else if (i < 14) {
        // Compound assignment + and/or/!=
        const start = randInt(2, 5);
        const mult = randInt(2, 3);
        const sub = randInt(1, 3);
        const mid = start * mult;
        const finalVal = mid - sub;
        const isTrue = finalVal > 5 && finalVal !== 10;
        const { options, correctLabel } = makeOptions(
          isTrue ? "True" : "False",
          isTrue ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `oc-34-${i + 1}`,
          stageLabel,
          tier,
          startVal: start,
          steps: [
            { op: "*", val: mult, afterVal: mid },
            { op: "-", val: sub, afterVal: "?" },
          ],
          solvedFinalVal: finalVal,
          codeLines: [
            `total = ${start}`,
            `total *= ${mult}`,
            `total -= ${sub}`,
            `print(total > 5 and total != 10)`,
          ],
          promptText: "Apa output boolean yang dicetak oleh Python?",
          traceSteps: [
            `total = ${start} * ${mult} = ${mid}`,
            `total = ${mid} - ${sub} = ${finalVal}`,
            `${finalVal} > 5 and ${finalVal} != 10 → ${isTrue ? "True" : "False"}`,
          ],
          options,
          correctLabel,
          explanationText: `total = ${finalVal}. Karena ${finalVal} > 5 and ${finalVal} != 10, hasilnya ${isTrue ? "True" : "False"}!`,
          wrongHint: `*= artinya dikali, -= artinya dikurangi. Hitung total lalu cek kedua syarat.`,
        });
      } else {
        // Tahap Lanjutan: chain + for loop
        const start = randInt(2, 5);
        const add1 = randInt(2, 4);
        const loopAdd = randInt(2, 3);
        const mid = start + add1;
        const finalVal = mid + loopAdd * 2;
        const { options, correctLabel } = makeOptions(
          String(finalVal),
          String(mid + loopAdd),
          String(finalVal + 2),
          i,
        );
        list.push({
          id: `oc-34-${i + 1}`,
          stageLabel,
          tier,
          startVal: start,
          steps: [
            { op: "+", val: add1, afterVal: mid },
            { op: "+", val: loopAdd, afterVal: mid + loopAdd },
            { op: "+", val: loopAdd, afterVal: "?" },
          ],
          solvedFinalVal: finalVal,
          codeLines: [
            `total = ${start}`,
            `total += ${add1}`,
            `for i in range(2):`,
            `    total += ${loopAdd}`,
            `print(total)`,
          ],
          promptText: "Berapa nilai akhir total setelah rantai & loop selesai?",
          traceSteps: [
            `${start} + ${add1} = ${mid}`,
            `Loop 1: +${loopAdd} → ${mid + loopAdd}`,
            `Loop 2: +${loopAdd} → ${finalVal}`,
          ],
          options,
          correctLabel,
          explanationText: `${mid} ditambah ${loopAdd} sebanyak 2 kali menghasilkan ${finalVal}!`,
          wrongHint: `Loop range(2) menjalankan total += ${loopAdd} sebanyak 2 kali.`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        // Precedence + * -
        const a = randInt(2, 5);
        const b = randInt(2, 4);
        const c = randInt(2, 4);
        const ans = a + b * c;
        const wrongOrder = (a + b) * c;
        const { options, correctLabel } = makeOptions(
          String(ans),
          String(wrongOrder),
          String(ans + 2),
          i,
        );
        list.push({
          id: `oc-56-${i + 1}`,
          stageLabel,
          tier,
          startVal: a,
          steps: [
            { op: "+", val: b, afterVal: "?" },
            { op: "*", val: c, afterVal: "?" },
          ],
          solvedFinalVal: ans,
          codeLines: [
            `# Ingat prioritas operator (* sebelum +)`,
            `hasil = ${a} + ${b} * ${c}`,
            `print(hasil)`,
          ],
          promptText: `Berapa output ${a} + ${b} * ${c} di Python?`,
          traceSteps: [
            `Perkalian dulu: ${b} * ${c} = ${b * c}`,
            `Lalu tambah ${a}: ${a} + ${b * c} = ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `Perkalian dikerjakan lebih dulu: ${b} * ${c} = ${b * c}, lalu ${a} + ${b * c} = ${ans}!`,
          wrongHint: `Di Python, * dikerjakan lebih dahulu daripada +.`,
        });
      } else if (i < 14) {
        // Two variables a, b + if/elif
        const a = randInt(3, 6);
        const b = randInt(2, 5);
        const total = a * 2 + b;
        const isHigh = total >= 12;
        const ans = isHigh ? '"Tinggi"' : '"Sedang"';
        const d1 = isHigh ? '"Sedang"' : '"Tinggi"';
        const { options, correctLabel } = makeOptions(ans, d1, '"Rendah"', i);
        list.push({
          id: `oc-56-${i + 1}`,
          stageLabel,
          tier,
          startVal: a,
          steps: [
            { op: "*", val: 2, afterVal: a * 2 },
            { op: "+", val: b, afterVal: "?" },
          ],
          solvedFinalVal: total,
          codeLines: [
            `a, b = ${a}, ${b}`,
            `total = a * 2 + b`,
            `if total >= 12:`,
            `    print("Tinggi")`,
            `elif total >= 8:`,
            `    print("Sedang")`,
            `else:`,
            `    print("Rendah")`,
          ],
          promptText: "Apa output dari percabangan if / elif / else di atas?",
          traceSteps: [
            `total = ${a} * 2 + ${b} = ${total}`,
            `Cabang terpilih: ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `total = ${total}, sehingga mencetak ${ans}!`,
          wrongHint: `Hitung a * 2 + b terlebih dahulu, lalu cocokkan dengan kondisi if/elif.`,
        });
      } else {
        // Tahap Lanjutan: modulo % 2 == 0 branching in loop
        const start = randInt(2, 5);
        const seq = [2, 3, 4];
        let tot = start;
        const trace: string[] = [`Awal: total = ${start}`];
        for (const s of seq) {
          if (tot % 2 === 0) {
            tot += s;
            trace.push(`genap → +${s} = ${tot}`);
          } else {
            tot -= 1;
            trace.push(`ganjil → -1 = ${tot}`);
          }
        }
        const { options, correctLabel } = makeOptions(
          String(tot),
          String(tot + 2),
          String(Math.max(0, tot - 2)),
          i,
        );
        list.push({
          id: `oc-56-${i + 1}`,
          stageLabel,
          tier,
          startVal: start,
          steps: seq.map((v) => ({ op: "+", val: v, afterVal: "?" })),
          solvedFinalVal: tot,
          codeLines: [
            `total = ${start}`,
            `for s in [2, 3, 4]:`,
            `    if total % 2 == 0:`,
            `        total += s`,
            `    else:`,
            `        total -= 1`,
            `print(total)`,
          ],
          promptText: "Lacak nilai akhir total dengan aturan genap/ganjil (% 2 == 0)!",
          traceSteps: trace,
          options,
          correctLabel,
          explanationText: `Mengikuti aturan genap (+s) dan ganjil (-1) di tiap langkah menghasilkan total = ${tot}!`,
          wrongHint: `Di setiap putaran, cek apakah total saat itu genap (% 2 == 0) atau ganjil.`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, OperatorChainQuestion[]> = {
  "1-2": generateOperatorChainQuestions("1-2"),
  "3-4": generateOperatorChainQuestions("3-4"),
  "5-6": generateOperatorChainQuestions("5-6"),
};

interface TebakOperatorRantaiPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TebakOperatorRantaiPythonMission: React.FC<
  TebakOperatorRantaiPythonMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("dual");
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["tebak-operator-rantai-python"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const totalSteps = activeQuestions.length;
  const currentQ = activeQuestions[stepIdx];

  const playTone = useCallback(
    (type: "good" | "bad" | "win") => {
      if (soundMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playNote = (
          freq: number,
          start: number,
          duration: number,
          wave: OscillatorType = "triangle",
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + duration + 0.02);
        };

        if (type === "good") {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.18);
          playNote(783.99, now + 0.2, 0.22);
        } else if (type === "bad") {
          playNote(240, now, 0.15, "sawtooth");
          playNote(195, now + 0.12, 0.18, "sawtooth");
        } else {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.14);
          playNote(783.99, now + 0.2, 0.16);
          playNote(1046.5, now + 0.32, 0.32);
        }
      } catch {
        // Ignore WebAudio failures
      }
    },
    [soundMuted],
  );

  useEffect(() => {
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ) return null;

  const handleSelectOption = (opt: OperatorChainOption) => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(currentQ.explanationText);
      setIsSolvedStep(true);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(currentQ.wrongHint);
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("tebak-operator-rantai-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:tebak-operator-rantai-python:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      setBestScore((prev) => Math.max(prev, score));
      setCompletedAll(true);
      setCelebrateTrigger((c) => c + 1);
      playTone("win");
    }
  };

  const handleReplay = () => {
    setStepIdx(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-amber-50/70 to-sky-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-indigo-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-amber-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1 sm:grid-cols-10">
          {Array.from({ length: totalSteps }, (_, qIdx) => {
            const done =
              completedAll ||
              qIdx < stepIdx ||
              (qIdx === stepIdx && isSolvedStep);
            const current = !completedAll && qIdx === stepIdx;
            return (
              <span
                key={`oc-dot-${qIdx + 1}`}
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : "bg-white/80 text-slate-400 ring-1 ring-indigo-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-100 text-3xl shadow-inner">
            ⛓️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Operator &amp; Rantai Angka!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua rantai ekspresi Python dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0
                ? "sempurna tanpa salah!"
                : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>
          {gradeLevel === "5-6" && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-4 py-1.5 text-xs font-black text-amber-900 shadow-xs">
              <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
              Bonus Bintang Tantangan (+150 Skor)!
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50 active:translate-y-1"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={() => onAllSolved?.()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-105 active:translate-y-1"
            >
              <Check className="h-5 w-5" />
              Selesai &amp; Ambil Bintang!
            </button>
          </div>
        </div>
      ) : (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Header & View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {stepIdx + 1} • {currentQ.stageLabel}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                  currentQ.tier === "Mudah"
                    ? "bg-emerald-100 text-emerald-800"
                    : currentQ.tier === "Sedang"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-purple-100 text-purple-800"
                }`}
              >
                {currentQ.tier}
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-indigo-200 bg-white p-0.5 text-xs font-extrabold shadow-xs">
              {(
                [
                  { id: "visual", label: "Mode Visual", icon: Eye },
                  { id: "dual", label: "Mode Dual-View", icon: Layers },
                  { id: "python", label: "Fokus Python", icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                    viewMode === id
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-indigo-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">
                    {id === "dual" ? "Dual" : id === "visual" ? "Visual" : "Python"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 text-center text-sm font-extrabold text-slate-800 shadow-xs sm:text-base">
            {currentQ.promptText}
          </div>

          {/* Dual-View Panels */}
          <div
            className={`grid gap-4 ${
              viewMode === "dual" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {/* Panel Kiri: Visual Rantai Angka */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {/* Start Node */}
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-100 font-mono text-lg font-black text-amber-950 shadow-xs">
                    {currentQ.startVal}
                  </div>

                  {currentQ.steps.map((st, sIdx) => {
                    const isLast = sIdx === currentQ.steps.length - 1;
                    const displayNode =
                      st.afterVal === "?" && isSolvedStep && isLast
                        ? currentQ.solvedFinalVal
                        : st.afterVal;
                    return (
                      <React.Fragment key={`cs-${sIdx}`}>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">→</span>
                          <span
                            className={`rounded-xl border-2 px-2.5 py-1 font-mono text-xs font-black ${
                              st.op === "?"
                                ? isSolvedStep
                                  ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                                  : "border-rose-400 bg-rose-50 text-rose-700"
                                : "border-indigo-300 bg-indigo-100 text-indigo-900"
                            }`}
                          >
                            {st.op} {st.val}
                          </span>
                          <span className="text-slate-400">→</span>
                        </div>
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 font-mono text-lg font-black shadow-xs ${
                            st.afterVal === "?"
                              ? isSolvedStep
                                ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                                : "border-rose-500 bg-amber-50 text-rose-600"
                              : "border-amber-500 bg-amber-100 text-amber-950"
                          }`}
                        >
                          {displayNode}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>

                {isSolvedStep && currentQ.solvedOpLabel && (
                  <div className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-900">
                    Operator Tepat: {currentQ.solvedOpLabel}
                  </div>
                )}
              </div>
            )}

            {/* Panel Kanan: Kode Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>rantai_operator.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  <div className="text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`ocl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.traceSteps.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Jejak Nilai:
                      </div>
                      {currentQ.traceSteps.map((tr, tIdx) => (
                        <div key={`otr-${tIdx}`}># {tr}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {isSolvedStep && feedbackMsg && (
            <div className="animate-pop-in rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-900 shadow-sm sm:text-sm">
              ✓ {feedbackMsg}
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3.5 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isCorrectChosen && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div className="rounded-lg bg-slate-900 px-4 py-2 font-mono text-sm font-black text-emerald-300 sm:text-base">
                    {opt.display}
                  </div>
                </button>
              );
            })}
          </div>

          {isSolvedStep && (
            <div className="sticky bottom-0 z-10 pt-1">
              <button
                type="button"
                onClick={handleNextStep}
                className="animate-pop-in flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:translate-y-1"
                style={{ touchAction: "manipulation" }}
              >
                {stepIdx + 1 < totalSteps
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
