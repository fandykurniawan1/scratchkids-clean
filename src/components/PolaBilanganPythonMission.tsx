import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ViewMode = "dual" | "visual" | "python";

interface LoopOption {
  label: "a" | "b" | "c";
  display: string;
  isCode?: boolean;
}

interface LoopPythonQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  visualKind: "sequence" | "table2x5" | "numberline" | "gridxy";
  cells: Array<number | "?">; // for sequence or table2x5
  jumpLabel?: string; // shown only AFTER solving
  numberLine?: { start: number; step: number; jumps: number; end: number };
  gridFinal?: [number, number];
  codeLines: string[];
  promptText: string;
  answerDisplay: string;
  solvedValue?: number;
  iterationTrace: string[];
  options: LoopOption[];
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

function generateLoopPythonQuestions(
  grade: GradeLevel,
): LoopPythonQuestion[] {
  const list: LoopPythonQuestion[] = [];
  const seed = grade === "1-2" ? 15041 : grade === "3-4" ? 25041 : 35041;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
    isCode = true,
  ): { options: LoopOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 47,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    return {
      options: raw.map((item, i) => ({
        label: labels[i],
        display: item.display,
        isCode,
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
      if (i < 7) {
        // range(start, stop, step) +1, +2, +3
        const start = randInt(1, 5);
        const step = (i % 3) + 1;
        const seq = Array.from({ length: 5 }, (_, k) => start + k * step);
        const stop = seq[4] + 1;
        const ans = seq[4];
        const cells: Array<number | "?"> = [...seq.slice(0, 4), "?"];
        const { options, correctLabel } = makeOptions(
          String(ans),
          String(ans + step),
          String(ans - 1),
          i,
        );
        list.push({
          id: `pbp-12-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "sequence",
          cells,
          jumpLabel: `+${step}`,
          solvedValue: ans,
          codeLines: [
            `for angka in range(${start}, ${stop}, ${step}):`,
            `    print(angka)`,
          ],
          promptText: `Angka berapa yang mengisi tanda ? pada pola range(${start}, ${stop}, ${step})?`,
          answerDisplay: String(ans),
          iterationTrace: seq.map((v, idx) => `Iterasi ${idx + 1} → ${v}`),
          options,
          correctLabel,
          explanationText: `Setiap iterasi bertambah +${step}: ${seq.slice(0, 4).join(", ")}, lalu ${ans}!`,
          wrongHint: `Lihat selisih antar kotak angka dari kiri ke kanan.`,
        });
      } else if (i < 14) {
        // angka = start; for i in range(n): angka += step (+ optional condition)
        const start = randInt(1, 4);
        const step = randInt(2, 4);
        const n = randInt(3, 4);
        const seq = Array.from({ length: n + 1 }, (_, k) => start + k * step);
        const finalVal = seq[n];
        if (i % 3 === 2) {
          const thresh = 10;
          const isTrue = finalVal > thresh;
          const { options, correctLabel } = makeOptions(
            isTrue ? "True" : "False",
            isTrue ? "False" : "True",
            "Error",
            i,
          );
          list.push({
            id: `pbp-12-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "sequence",
            cells: [...seq.slice(0, n), "?"],
            jumpLabel: `+${step}`,
            solvedValue: finalVal,
            codeLines: [
              `angka = ${start}`,
              `for i in range(${n}):`,
              `    angka += ${step}`,
              `print(angka > ${thresh})`,
            ],
            promptText: `Setelah loop selesai, apakah angka > ${thresh} bernilai True atau False?`,
            answerDisplay: isTrue ? "True" : "False",
            iterationTrace: seq.map((v, idx) =>
              idx === 0 ? `Awal → ${v}` : `Iterasi ${idx} → ${v}`,
            ),
            options,
            correctLabel,
            explanationText: `Nilai akhir angka adalah ${finalVal}, sehingga ${finalVal} > ${thresh} bernilai ${isTrue ? "True" : "False"}!`,
            wrongHint: `Hitung dulu nilai akhir angka setelah ${n} kali ditambah ${step}.`,
          });
        } else {
          const { options, correctLabel } = makeOptions(
            String(finalVal),
            String(finalVal + step),
            String(Math.max(1, finalVal - step)),
            i,
          );
          list.push({
            id: `pbp-12-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "sequence",
            cells: [...seq.slice(0, n), "?"],
            jumpLabel: `+${step}`,
            solvedValue: finalVal,
            codeLines: [
              `angka = ${start}`,
              `for i in range(${n}):`,
              `    angka += ${step}`,
              `print(angka)`,
            ],
            promptText: `Berapa nilai akhir angka setelah loop dijalankan ${n} kali?`,
            answerDisplay: String(finalVal),
            iterationTrace: seq.map((v, idx) =>
              idx === 0 ? `Awal → ${v}` : `Iterasi ${idx} → ${v}`,
            ),
            options,
            correctLabel,
            explanationText: `Mulai dari ${start}, ditambah ${step} sebanyak ${n} kali → ${finalVal}!`,
            wrongHint: `Tambah ${step} berulang kali sebanyak ${n} putaran.`,
          });
        }
      } else {
        // Tahap Lanjutan: numberline frog jumps
        const start = randInt(1, 3);
        const step = randInt(2, 3);
        const jumps = randInt(3, 4);
        const end = start + jumps * step;
        const { options, correctLabel } = makeOptions(
          String(end),
          String(end + step),
          String(end - 1),
          i,
        );
        list.push({
          id: `pbp-12-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "numberline",
          cells: [],
          numberLine: { start, step, jumps, end },
          codeLines: [
            `posisi = ${start}`,
            `for i in range(${jumps}):`,
            `    posisi += ${step}`,
            `print(posisi)`,
          ],
          promptText: `Katak mulai di ${start} dan melompat +${step} sebanyak ${jumps} kali. Di mana posisi akhirnya?`,
          answerDisplay: String(end),
          iterationTrace: Array.from(
            { length: jumps },
            (_, k) => `Lompat ${k + 1} → ${start + (k + 1) * step}`,
          ),
          options,
          correctLabel,
          explanationText: `${start} + (${jumps} × ${step}) = ${end}!`,
          wrongHint: `Hitung posisi katak setiap kali melompat +${step}.`,
        });
      }
    } else if (grade === "3-4") {
      if (i < 7) {
        // range() ascending & descending, stop is exclusive
        const isDesc = i % 2 === 1;
        const step = isDesc ? -randInt(2, 4) : randInt(2, 5);
        const start = isDesc ? randInt(18, 25) : randInt(2, 6);
        const seq = Array.from({ length: 5 }, (_, k) => start + k * step);
        const stop = isDesc ? seq[4] - 1 : seq[4] + 1;
        const ans = seq[4];
        const { options, correctLabel } = makeOptions(
          String(ans),
          String(stop),
          String(ans - step),
          i,
        );
        list.push({
          id: `pbp-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "sequence",
          cells: [...seq.slice(0, 4), "?"],
          jumpLabel: step > 0 ? `+${step}` : String(step),
          solvedValue: ans,
          codeLines: [
            `for x in range(${start}, ${stop}, ${step}):`,
            `    print(x)`,
          ],
          promptText: `Angka terakhir berapa yang tercetak? (Ingat: batas stop ${stop} tidak ikut!)`,
          answerDisplay: String(ans),
          iterationTrace: seq.map((v, idx) => `Iterasi ${idx + 1} → ${v}`),
          options,
          correctLabel,
          explanationText: `Setiap langkah ${step > 0 ? `+${step}` : step}, dan berhenti sebelum ${stop} → angka terakhir adalah ${ans}!`,
          wrongHint: `Di Python, batas stop (${stop}) tidak pernah ikut dicetak.`,
        });
      } else if (i < 14) {
        // Loop + accumulator total + if % 2 == 0 or and/or
        const start = randInt(1, 3);
        const endStop = start + 6;
        const nums = Array.from({ length: 6 }, (_, k) => start + k);
        const evenNums = nums.filter((x) => x % 2 === 0);
        const totalEven = evenNums.reduce((a, b) => a + b, 0);
        const allSum = nums.reduce((a, b) => a + b, 0);
        const { options, correctLabel } = makeOptions(
          String(totalEven),
          String(allSum),
          String(evenNums.length),
          i,
        );
        list.push({
          id: `pbp-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "sequence",
          cells: nums,
          jumpLabel: "+1",
          codeLines: [
            `total = 0`,
            `for x in range(${start}, ${endStop}):`,
            `    if x % 2 == 0:`,
            `        total += x`,
            `print(total)`,
          ],
          promptText: `Berapa nilai total (jumlah bilangan genap saja) yang dicetak?`,
          answerDisplay: String(totalEven),
          iterationTrace: evenNums.map(
            (v, idx) =>
              `Genap ke-${idx + 1}: +${v} (total=${evenNums
                .slice(0, idx + 1)
                .reduce((a, b) => a + b, 0)})`,
          ),
          options,
          correctLabel,
          explanationText: `Bilangan genap di rentang ini adalah ${evenNums.join(" + ")} = ${totalEven}!`,
          wrongHint: `x % 2 == 0 artinya hanya menjumlahkan angka yang genap.`,
        });
      } else {
        // Tahap Lanjutan: Tabel 2x5 + aksi genap/ganjil
        const start = randInt(2, 5);
        const step = randInt(2, 4);
        const tableNums = Array.from({ length: 10 }, (_, k) => start + k * step);
        const lastNum = tableNums[9];
        const isEven = lastNum % 2 === 0;
        const pos = lastNum + (isEven ? 2 : 3);
        const wrongPos = lastNum + (isEven ? 3 : 2);
        const { options, correctLabel } = makeOptions(
          String(pos),
          String(wrongPos),
          String(lastNum),
          i,
        );
        list.push({
          id: `pbp-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "table2x5",
          cells: [...tableNums.slice(0, 9), "?"],
          jumpLabel: `+${step}`,
          solvedValue: lastNum,
          codeLines: [
            `angka = [${start} + i * ${step} for i in range(10)]`,
            `akhir = angka[-1]`,
            `posisi = akhir + (2 if akhir % 2 == 0 else 3)`,
            `print(posisi)`,
          ],
          promptText: `Temukan angka ke-10 (?) di tabel 2×5, lalu hitung nilai posisi akhir!`,
          answerDisplay: String(pos),
          iterationTrace: [
            `Angka ke-10 (?) = ${lastNum}`,
            `${lastNum} adalah ${isEven ? "genap → +2" : "ganjil → +3"}`,
            `posisi = ${pos}`,
          ],
          options,
          correctLabel,
          explanationText: `Angka ke-10 adalah ${lastNum} (${isEven ? "genap, +2" : "ganjil, +3"}), sehingga posisi = ${pos}!`,
          wrongHint: `Cari dulu angka ke-10 dengan menambah +${step}, lalu cek apakah genap (+2) atau ganjil (+3).`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        // List comprehension / finding step in 2x5 table
        const start = randInt(2, 6);
        const step = randInt(3, 6);
        const tableNums = Array.from({ length: 10 }, (_, k) => start + k * step);
        if (i % 2 === 0) {
          const ans = tableNums[9];
          const { options, correctLabel } = makeOptions(
            String(ans),
            String(ans + step),
            String(ans - step),
            i,
          );
          list.push({
            id: `pbp-56-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "table2x5",
            cells: [...tableNums.slice(0, 9), "?"],
            jumpLabel: `+${step}`,
            solvedValue: ans,
            codeLines: [
              `pola = [${start} + i * ${step} for i in range(10)]`,
              `print(pola[9])`,
            ],
            promptText: `Berapa nilai elemen terakhir pola[9] (?) pada tabel 2×5?`,
            answerDisplay: String(ans),
            iterationTrace: [
              `i = 0 → ${tableNums[0]}`,
              `i = 5 → ${tableNums[5]}`,
              `i = 9 → ${start} + 9 × ${step} = ${ans}`,
            ],
            options,
            correctLabel,
            explanationText: `Untuk i = 9: ${start} + 9 × ${step} = ${ans}!`,
            wrongHint: `Hitung ${start} + 9 * ${step} (karena indeks ke-10 adalah i = 9).`,
          });
        } else {
          const { options, correctLabel } = makeOptions(
            String(step),
            String(step + 1),
            String(Math.max(1, step - 1)),
            i,
          );
          list.push({
            id: `pbp-56-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "table2x5",
            cells: tableNums,
            jumpLabel: `+${step}`,
            codeLines: [
              `# Tabel pola: ${tableNums.slice(0, 4).join(", ")}...`,
              `pola = [${start} + i * step for i in range(10)]`,
            ],
            promptText: `Berapa nilai step yang tepat untuk menghasilkan tabel 2×5 di atas?`,
            answerDisplay: String(step),
            iterationTrace: [
              `${tableNums[1]} - ${tableNums[0]} = ${step}`,
              `${tableNums[2]} - ${tableNums[1]} = ${step}`,
            ],
            options,
            correctLabel,
            explanationText: `Setiap selisih antar kotak berurutan adalah +${step}, jadi step = ${step}!`,
            wrongHint: `Kurangkan kotak ke-2 dengan kotak ke-1 untuk menemukan step.`,
          });
        }
      } else if (i < 14) {
        // Growing step (step += 1) or doubling
        if (i % 2 === 0) {
          const start = randInt(1, 3);
          const steps = [1, 2, 3, 4];
          const vals = [start];
          for (const st of steps) {
            vals.push(vals[vals.length - 1] + st);
          }
          const ans = vals[4];
          const { options, correctLabel } = makeOptions(
            String(ans),
            String(ans + 2),
            String(ans - 1),
            i,
          );
          list.push({
            id: `pbp-56-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "sequence",
            cells: [...vals.slice(0, 4), "?"],
            jumpLabel: "+step",
            solvedValue: ans,
            codeLines: [
              `angka = ${start}`,
              `for step in range(1, 5):`,
              `    angka += step`,
              `print(angka)`,
            ],
            promptText: `Step bertambah (+1, +2, +3, +4). Berapa nilai akhir angka?`,
            answerDisplay: String(ans),
            iterationTrace: steps.map(
              (st, idx) => `step=${st} → ${vals[idx]} + ${st} = ${vals[idx + 1]}`,
            ),
            options,
            correctLabel,
            explanationText: `${start} + 1 + 2 + 3 + 4 = ${ans}!`,
            wrongHint: `Tambahkan 1, lalu 2, lalu 3, lalu 4 secara berurutan.`,
          });
        } else {
          const start = randInt(2, 3);
          const vals = [start, start * 2, start * 4, start * 8];
          const ans = vals[3];
          const { options, correctLabel } = makeOptions(
            String(ans),
            String(ans + start),
            String(vals[2] + 2),
            i,
          );
          list.push({
            id: `pbp-56-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "sequence",
            cells: [...vals.slice(0, 3), "?"],
            jumpLabel: "×2",
            solvedValue: ans,
            codeLines: [
              `angka = ${start}`,
              `for i in range(3):`,
              `    angka *= 2`,
              `print(angka)`,
            ],
            promptText: `Setiap iterasi nilai angka dikali 2. Berapa hasil akhirnya?`,
            answerDisplay: String(ans),
            iterationTrace: [
              `Iterasi 1 → ${vals[1]}`,
              `Iterasi 2 → ${vals[2]}`,
              `Iterasi 3 → ${vals[3]}`,
            ],
            options,
            correctLabel,
            explanationText: `${start} × 2 × 2 × 2 = ${ans}!`,
            wrongHint: `Kalikan nilai sebelumnya dengan 2 sebanyak 3 kali.`,
          });
        }
      } else {
        // Tahap Lanjutan: x, y = 0, 0 with for i in range(n) and i % 2 == 0
        const n = randInt(4, 6);
        let x = 0;
        let y = 0;
        const trace: string[] = [];
        for (let k = 0; k < n; k += 1) {
          if (k % 2 === 0) {
            x += 1;
            trace.push(`i=${k} (genap) → x=${x}, y=${y}`);
          } else {
            y += 2;
            trace.push(`i=${k} (ganjil) → x=${x}, y=${y}`);
          }
        }
        const ans = `(${x}, ${y})`;
        const d1 = `(${y}, ${x})`;
        const d2 = `(${x + 1}, ${y})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `pbp-56-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "gridxy",
          cells: [],
          gridFinal: [x, y],
          codeLines: [
            `x, y = 0, 0`,
            `for i in range(${n}):`,
            `    if i % 2 == 0:`,
            `        x += 1`,
            `    else:`,
            `        y += 2`,
            `print((x, y))`,
          ],
          promptText: `Lacak koordinat akhir (x, y) setelah loop range(${n}) selesai!`,
          answerDisplay: ans,
          iterationTrace: trace,
          options,
          correctLabel,
          explanationText: `Dari i=0 sampai ${n - 1}, setiap i genap menambah x += 1 dan i ganjil menambah y += 2 → ${ans}!`,
          wrongHint: `Hitung berapa kali i genap (0, 2, 4...) dan berapa kali i ganjil (1, 3, 5...).`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, LoopPythonQuestion[]> = {
  "1-2": generateLoopPythonQuestions("1-2"),
  "3-4": generateLoopPythonQuestions("3-4"),
  "5-6": generateLoopPythonQuestions("5-6"),
};

interface PolaBilanganPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const PolaBilanganPythonMission: React.FC<
  PolaBilanganPythonMissionProps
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
    return scores["pola-bilangan-python"] ?? 0;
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

  const handleSelectOption = (opt: LoopOption) => {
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
      saveGameBestScore("pola-bilangan-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:pola-bilangan-python:${gradeLevel}`,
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-amber-50/70 to-emerald-50 p-3 shadow-sm">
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
                key={`pbp-dot-${qIdx + 1}`}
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
            🔁
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Menguasai for loop &amp; range()!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua pola bilangan Python dengan{" "}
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
            {/* Panel Kiri: Visual Barisan / Tabel 2x5 / Garis Bilangan */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                {currentQ.visualKind === "table2x5" ? (
                  <div className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-slate-800 bg-white shadow-xs">
                    <div className="grid grid-cols-5 divide-x-2 divide-y-2 divide-slate-800">
                      {currentQ.cells.map((val, cIdx) => {
                        const isQ = val === "?";
                        const showSolved = isQ && isSolvedStep && currentQ.solvedValue !== undefined;
                        return (
                          <div
                            key={`tcell-${cIdx}`}
                            className={`flex h-12 items-center justify-center font-mono text-base font-black sm:h-14 sm:text-lg ${
                              showSolved
                                ? "bg-emerald-100 text-emerald-800"
                                : isQ
                                  ? "bg-amber-50 text-rose-600"
                                  : "bg-white text-slate-900"
                            }`}
                          >
                            {showSolved ? currentQ.solvedValue : val}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : currentQ.visualKind === "numberline" &&
                  currentQ.numberLine ? (
                  <div className="w-full space-y-3 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-900">
                      🐸 Mulai di {currentQ.numberLine.start}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {Array.from(
                        { length: currentQ.numberLine.jumps + 1 },
                        (_, idx) => {
                          const v =
                            currentQ.numberLine!.start +
                            idx * currentQ.numberLine!.step;
                          const isLast = idx === currentQ.numberLine!.jumps;
                          return (
                            <React.Fragment key={`nl-${idx}`}>
                              <div
                                className={`flex h-11 min-w-[44px] items-center justify-center rounded-xl border-2 px-2 font-mono text-base font-black ${
                                  isLast
                                    ? isSolvedStep
                                      ? "border-emerald-500 bg-emerald-100 text-emerald-800"
                                      : "border-rose-500 bg-amber-50 text-rose-600"
                                    : idx === 0
                                      ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                                      : "border-slate-800 bg-white text-slate-900"
                                }`}
                              >
                                {isLast && !isSolvedStep ? "?" : v}
                              </div>
                              {!isLast && (
                                <span className="text-xs font-black text-emerald-700">
                                  {isSolvedStep
                                    ? `(+${currentQ.numberLine!.step})→`
                                    : "→"}
                                </span>
                              )}
                            </React.Fragment>
                          );
                        },
                      )}
                    </div>
                  </div>
                ) : currentQ.visualKind === "gridxy" && currentQ.gridFinal ? (
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                      Posisi Awal Pion: (0, 0)
                    </div>
                    <div className="rounded-2xl border-2 border-slate-800 bg-white px-5 py-3 font-mono text-sm font-black text-slate-800">
                      {isSolvedStep ? (
                        <span className="text-emerald-700">
                          Posisi Akhir: ({currentQ.gridFinal[0]},{" "}
                          {currentQ.gridFinal[1]}) ✓
                        </span>
                      ) : (
                        <span className="text-rose-600">
                          Posisi Akhir: (?, ?)
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {currentQ.cells.map((val, cIdx) => {
                      const isQ = val === "?";
                      const showSolved =
                        isQ && isSolvedStep && currentQ.solvedValue !== undefined;
                      return (
                        <React.Fragment key={`seq-${cIdx}`}>
                          <div
                            className={`flex h-12 min-w-[48px] items-center justify-center rounded-xl border-2 px-2.5 font-mono text-lg font-black ${
                              showSolved
                                ? "border-emerald-500 bg-emerald-100 text-emerald-800"
                                : isQ
                                  ? "border-rose-500 bg-amber-50 text-rose-600"
                                  : "border-slate-800 bg-white text-slate-900"
                            }`}
                          >
                            {showSolved ? currentQ.solvedValue : val}
                          </div>
                          {cIdx < currentQ.cells.length - 1 && (
                            <span className="text-xs font-black text-emerald-700">
                              {isSolvedStep && currentQ.jumpLabel
                                ? `${currentQ.jumpLabel}→`
                                : "→"}
                            </span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                {isSolvedStep && currentQ.jumpLabel && (
                  <div className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-900">
                    Pola Lompatan: {currentQ.jumpLabel}
                  </div>
                )}
              </div>
            )}

            {/* Panel Kanan: Kode Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>pola_loop.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  <div className="text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`pl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.iterationTrace.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Jejak Iterasi:
                      </div>
                      {currentQ.iterationTrace.map((tr, tIdx) => (
                        <div key={`tr-${tIdx}`}># {tr}</div>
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
