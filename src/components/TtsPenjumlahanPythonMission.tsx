import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ViewMode = "dual" | "visual" | "python";

interface TtsOption {
  label: "a" | "b" | "c";
  display: string;
}

interface TtsCrosswordQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  // Intersecting crossword equations:
  // Horizontal (row 0): leftVal [opH] aCell [=] rightVal
  // Vertical (col 2): aCell [opV] downVal [=] downSum
  leftVal: number;
  opH: "+" | "-" | "*";
  aLabel: string; // e.g. "a" or "6"
  rightVal: number;
  opV: "+" | "-";
  downLabel: string; // e.g. "b" or "5"
  downSum: number;
  mendatarOk: boolean;
  menurunOk: boolean;
  codeLines: string[];
  promptText: string;
  statusLines: string[];
  options: TtsOption[];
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

function generateTtsPythonQuestions(
  grade: GradeLevel,
): TtsCrosswordQuestion[] {
  const list: TtsCrosswordQuestion[] = [];
  const seed = grade === "1-2" ? 46081 : grade === "3-4" ? 56081 : 66081;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
  ): { options: TtsOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 67,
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

    const c1 = randInt(2, 6);
    const aTrue = randInt(3, 7);
    const bTrue = randInt(2, 6);
    const sumH = c1 + aTrue;
    const sumV = aTrue + bTrue;

    if (grade === "1-2") {
      if (i < 7) {
        if (i % 2 === 0) {
          const { options, correctLabel } = makeOptions(
            String(aTrue),
            String(aTrue + 1),
            String(Math.max(1, aTrue - 1)),
            i,
          );
          list.push({
            id: `tts-12-${i + 1}`,
            stageLabel,
            tier,
            leftVal: c1,
            opH: "+",
            aLabel: "a",
            rightVal: sumH,
            opV: "+",
            downLabel: String(bTrue),
            downSum: sumV,
            mendatarOk: true,
            menurunOk: true,
            codeLines: [
              `# Temukan nilai a agar:`,
              `mendatar_ok = (${c1} + a == ${sumH})`,
              `menurun_ok = (a + ${bTrue} == ${sumV})`,
            ],
            promptText: "Berapa nilai variabel a agar kedua persamaan TTS benar?",
            statusLines: [
              `mendatar_ok: ${c1} + ${aTrue} == ${sumH} (True)`,
              `menurun_ok: ${aTrue} + ${bTrue} == ${sumV} (True)`,
            ],
            options,
            correctLabel,
            explanationText: `Dengan a = ${aTrue}, ${c1} + ${aTrue} = ${sumH} dan ${aTrue} + ${bTrue} = ${sumV} (keduanya True)!`,
            wrongHint: `Cari angka yang jika ditambah ${c1} hasilnya ${sumH}.`,
          });
        } else {
          const givenA = i % 3 === 1 ? aTrue + 1 : aTrue;
          const isOk = c1 + givenA === sumH;
          const { options, correctLabel } = makeOptions(
            isOk ? "True" : "False",
            isOk ? "False" : "True",
            "Error",
            i,
          );
          list.push({
            id: `tts-12-${i + 1}`,
            stageLabel,
            tier,
            leftVal: c1,
            opH: "+",
            aLabel: String(givenA),
            rightVal: sumH,
            opV: "+",
            downLabel: String(bTrue),
            downSum: sumV,
            mendatarOk: isOk,
            menurunOk: givenA + bTrue === sumV,
            codeLines: [
              `a = ${givenA}`,
              `mendatar_ok = (${c1} + a == ${sumH})`,
              `print(mendatar_ok)`,
            ],
            promptText: `Jika a = ${givenA}, apakah mendatar_ok bernilai True atau False?`,
            statusLines: [
              `mendatar_ok: ${c1} + ${givenA} == ${sumH} → ${isOk ? "True" : "False"}`,
            ],
            options,
            correctLabel,
            explanationText: `${c1} + ${givenA} = ${c1 + givenA}, sehingga == ${sumH} bernilai ${isOk ? "True" : "False"}!`,
            wrongHint: `Hitung ${c1} + ${givenA}, lalu bandingkan dengan ${sumH}.`,
          });
        }
      } else if (i < 14) {
        const mendatarOk = i % 3 !== 0;
        const menurunOk = i % 2 === 0;
        const aVal = mendatarOk ? aTrue : aTrue + 1;
        const bVal = menurunOk && mendatarOk ? bTrue : bTrue + 1;
        const realMenurunOk = aVal + bVal === sumV;
        const bothOk = mendatarOk && realMenurunOk;
        const { options, correctLabel } = makeOptions(
          bothOk ? "True" : "False",
          bothOk ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `tts-12-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: String(aVal),
          rightVal: sumH,
          opV: "+",
          downLabel: String(bVal),
          downSum: sumV,
          mendatarOk,
          menurunOk: realMenurunOk,
          codeLines: [
            `a, b = ${aVal}, ${bVal}`,
            `mendatar_ok = (${c1} + a == ${sumH})`,
            `menurun_ok = (a + b == ${sumV})`,
            `print(mendatar_ok and menurun_ok)`,
          ],
          promptText: "Apakah validasi ganda (mendatar_ok and menurun_ok) bernilai True atau False?",
          statusLines: [
            `mendatar_ok: ${mendatarOk ? "True ✓" : "False ✗"}`,
            `menurun_ok: ${realMenurunOk ? "True ✓" : "False ✗"}`,
            `and → ${bothOk ? "True" : "False"}`,
          ],
          options,
          correctLabel,
          explanationText: `mendatar_ok=${mendatarOk ? "True" : "False"} dan menurun_ok=${realMenurunOk ? "True" : "False"}, maka and = ${bothOk ? "True" : "False"}!`,
          wrongHint: `Pada and, KEDUA persamaan mendatar dan menurun harus benar agar hasilnya True.`,
        });
      } else {
        const bothOk = i % 2 === 0;
        const aVal = bothOk ? aTrue : aTrue + 1;
        const startPos = randInt(1, 3);
        const endPos = startPos + (bothOk ? 2 : 0);
        const { options, correctLabel } = makeOptions(
          String(endPos),
          String(startPos + (bothOk ? 0 : 2)),
          String(startPos + 1),
          i,
        );
        list.push({
          id: `tts-12-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: String(aVal),
          rightVal: sumH,
          opV: "+",
          downLabel: String(bTrue),
          downSum: sumV,
          mendatarOk: bothOk,
          menurunOk: bothOk,
          codeLines: [
            `a = ${aVal}`,
            `posisi = ${startPos}`,
            `if (${c1} + a == ${sumH}) and (a + ${bTrue} == ${sumV}):`,
            `    posisi += 2`,
            `print(posisi)`,
          ],
          promptText: "Jika kedua persamaan TTS benar, karakter maju +2. Berapa posisi akhirnya?",
          statusLines: [
            `Validasi and: ${bothOk ? "True (maju +2)" : "False (diam)"}`,
            `posisi = ${endPos}`,
          ],
          options,
          correctLabel,
          explanationText: `Validasi and bernilai ${bothOk ? "True → maju +2" : "False → diam"}, sehingga posisi = ${endPos}!`,
          wrongHint: `Periksa apakah a = ${aVal} memenuhi kedua persamaan.`,
        });
      }
    } else if (grade === "3-4") {
      if (i < 7) {
        const ans = `(${aTrue}, ${bTrue})`;
        const d1 = `(${bTrue}, ${aTrue === bTrue ? aTrue + 1 : aTrue})`;
        const d2 = `(${aTrue + 1}, ${bTrue})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `tts-34-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: "a",
          rightVal: sumH,
          opV: "+",
          downLabel: "b",
          downSum: sumV,
          mendatarOk: true,
          menurunOk: true,
          codeLines: [
            `mendatar_ok = (${c1} + a == ${sumH})`,
            `menurun_ok = (a + b == ${sumV})`,
            `# Cari pasangan (a, b) agar keduanya True`,
          ],
          promptText: "Pasangan (a, b) mana yang membuat kedua persamaan benar?",
          statusLines: [
            `a = ${aTrue} → ${c1} + ${aTrue} = ${sumH} ✓`,
            `b = ${bTrue} → ${aTrue} + ${bTrue} = ${sumV} ✓`,
          ],
          options,
          correctLabel,
          explanationText: `a = ${aTrue} dan b = ${bTrue} memenuhi kedua persamaan persilangan!`,
          wrongHint: `Selesaikan a dari persamaan mendatar dulu, lalu masukkan ke persamaan menurun untuk mencari b.`,
        });
      } else if (i < 14) {
        const pairs: Array<[number, number]> = [
          [aTrue, bTrue],
          [aTrue + 1, bTrue],
          [aTrue, bTrue],
        ];
        const countOk = 2;
        const { options, correctLabel } = makeOptions(
          String(countOk),
          "3",
          "1",
          i,
        );
        list.push({
          id: `tts-34-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: "a",
          rightVal: sumH,
          opV: "+",
          downLabel: "b",
          downSum: sumV,
          mendatarOk: true,
          menurunOk: true,
          codeLines: [
            `uji = [(${aTrue}, ${bTrue}), (${aTrue + 1}, ${bTrue}), (${aTrue}, ${bTrue})]`,
            `benar = 0`,
            `for a, b in uji:`,
            `    if (${c1} + a == ${sumH}) and (a + b == ${sumV}):`,
            `        benar += 1`,
            `print(benar)`,
          ],
          promptText: "Berapa banyak pasangan di list uji yang lolos validasi and?",
          statusLines: [
            `(${aTrue}, ${bTrue}) → True ✓`,
            `(${aTrue + 1}, ${bTrue}) → False ✗`,
            `(${aTrue}, ${bTrue}) → True ✓ (benar = 2)`,
          ],
          options,
          correctLabel,
          explanationText: `Ada 2 pasangan yang memenuhi kedua persamaan sekaligus, jadi benar = 2!`,
          wrongHint: `Uji satu per satu setiap pasangan (a, b) di list uji.`,
        });
      } else {
        const aVal = aTrue;
        const bVal = i % 2 === 0 ? bTrue : bTrue + 1;
        const mOk = c1 + aVal === sumH;
        const vOk = aVal + bVal === sumV;
        const x = mOk ? 1 : 0;
        const y = vOk ? 1 : 0;
        const ans = `(${x}, ${y})`;
        const d1 = `(${y}, ${x === y ? 0 : x})`;
        const d2 = "(0, 0)";
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `tts-34-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: String(aVal),
          rightVal: sumH,
          opV: "+",
          downLabel: String(bVal),
          downSum: sumV,
          mendatarOk: mOk,
          menurunOk: vOk,
          codeLines: [
            `a, b = ${aVal}, ${bVal}`,
            `x, y = 0, 0`,
            `if ${c1} + a == ${sumH}: x += 1`,
            `if a + b == ${sumV}: y += 1`,
            `print((x, y))`,
          ],
          promptText: "Setiap persamaan yang benar menggeser +1. Di mana koordinat akhir (x, y)?",
          statusLines: [
            `mendatar_ok: ${mOk ? "True (x+=1)" : "False"}`,
            `menurun_ok: ${vOk ? "True (y+=1)" : "False"}`,
            `Hasil: ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `mendatar_ok=${mOk ? "True" : "False"} dan menurun_ok=${vOk ? "True" : "False"}, menghasilkan ${ans}!`,
          wrongHint: `Cek kedua if secara terpisah: if pertama menambah x, if kedua menambah y.`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        const multH = c1 * aTrue;
        const isNotFalse = true;
        const { options, correctLabel } = makeOptions(
          isNotFalse ? "True" : "False",
          "False",
          "Error",
          i,
        );
        list.push({
          id: `tts-56-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "*",
          aLabel: String(aTrue),
          rightVal: multH,
          opV: "+",
          downLabel: String(bTrue),
          downSum: sumV,
          mendatarOk: true,
          menurunOk: true,
          codeLines: [
            `a, b = ${aTrue}, ${bTrue}`,
            `ok1 = (${c1} * a == ${multH})`,
            `ok2 = (a + b == ${sumV})`,
            `print(ok1 and not (not ok2))`,
          ],
          promptText: "Evaluasi ekspresi boolean dengan perkalian (*) dan not!",
          statusLines: [
            `ok1 (${c1} * ${aTrue} == ${multH}) → True ✓`,
            `ok2 (${aTrue} + ${bTrue} == ${sumV}) → True ✓`,
            `ok1 and not (not ok2) → True`,
          ],
          options,
          correctLabel,
          explanationText: `ok1 True dan not (not True) juga True, sehingga hasilnya True!`,
          wrongHint: `not (not True) sama dengan True.`,
        });
      } else if (i < 14) {
        // Brute-force search loop
        const { options, correctLabel } = makeOptions(
          String(aTrue),
          String(aTrue + 1),
          String(Math.max(1, aTrue - 1)),
          i,
        );
        list.push({
          id: `tts-56-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: "a",
          rightVal: sumH,
          opV: "+",
          downLabel: String(bTrue),
          downSum: sumV,
          mendatarOk: true,
          menurunOk: true,
          codeLines: [
            `for a in range(1, 10):`,
            `    if (${c1} + a == ${sumH}) and (a + ${bTrue} == ${sumV}):`,
            `        print(a)`,
          ],
          promptText: "Angka berapa yang ditemukan dan dicetak oleh loop pencarian di atas?",
          statusLines: [
            `a = ${aTrue}: ${c1}+${aTrue}==${sumH} (True) and ${aTrue}+${bTrue}==${sumV} (True)`,
          ],
          options,
          correctLabel,
          explanationText: `Loop menguji a dari 1..9 dan mencetak a = ${aTrue} karena memenuhi kedua syarat!`,
          wrongHint: `Cari nilai a yang membuat kedua syarat di dalam if bernilai True.`,
        });
      } else {
        // Debugging TTS: fix wrong value of a
        const wrongA = aTrue + 2;
        const { options, correctLabel } = makeOptions(
          `a = ${aTrue}`,
          `a = ${wrongA}`,
          `a = ${aTrue + 1}`,
          i,
        );
        list.push({
          id: `tts-56-${i + 1}`,
          stageLabel,
          tier,
          leftVal: c1,
          opH: "+",
          aLabel: String(wrongA),
          rightVal: sumH,
          opV: "+",
          downLabel: String(bTrue),
          downSum: sumV,
          mendatarOk: false,
          menurunOk: false,
          codeLines: [
            `a = ${wrongA}  # Nilai ini salah!`,
            `if (${c1} + a == ${sumH}) and (a + ${bTrue} == ${sumV}):`,
            `    print("Robot Finish!")`,
          ],
          promptText: "Perbaikan mana yang membuat robot mencetak 'Robot Finish!'?",
          statusLines: [
            `Saat ini a=${wrongA} → keduanya False ✗`,
            `Perbaikan a=${aTrue} → keduanya True ✓`,
          ],
          options,
          correctLabel,
          explanationText: `Mengubah a = ${aTrue} membuat ${c1} + ${aTrue} == ${sumH} dan ${aTrue} + ${bTrue} == ${sumV} keduanya True!`,
          wrongHint: `Hitung ${sumH} - ${c1} untuk menemukan nilai a yang benar.`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, TtsCrosswordQuestion[]> = {
  "1-2": generateTtsPythonQuestions("1-2"),
  "3-4": generateTtsPythonQuestions("3-4"),
  "5-6": generateTtsPythonQuestions("5-6"),
};

interface TtsPenjumlahanPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TtsPenjumlahanPythonMission: React.FC<
  TtsPenjumlahanPythonMissionProps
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
    return scores["tts-penjumlahan-python"] ?? 0;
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

  const handleSelectOption = (opt: TtsOption) => {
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
      saveGameBestScore("tts-penjumlahan-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:tts-penjumlahan-python:${gradeLevel}`,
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

  const cellBox = (
    content: string | number,
    highlight?: "ok" | "bad" | "var" | "op",
  ) => {
    let cls = "border-slate-800 bg-white text-slate-900";
    if (highlight === "ok") {
      cls = "border-emerald-600 bg-emerald-100 text-emerald-900";
    } else if (highlight === "bad") {
      cls = "border-rose-500 bg-rose-100 text-rose-900";
    } else if (highlight === "var") {
      cls = "border-indigo-500 bg-indigo-50 text-indigo-800";
    } else if (highlight === "op") {
      cls = "border-slate-300 bg-slate-100 text-slate-700";
    }
    return (
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 font-mono text-base font-black sm:h-11 sm:w-11 ${cls}`}
      >
        {content}
      </div>
    );
  };

  const horizStatus = isSolvedStep
    ? currentQ.mendatarOk
      ? "ok"
      : "bad"
    : undefined;
  const vertStatus = isSolvedStep
    ? currentQ.menurunOk
      ? "ok"
      : "bad"
    : undefined;

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-emerald-50/60 to-sky-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-emerald-500 to-teal-500 transition-all duration-500"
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
                key={`tts-dot-${qIdx + 1}`}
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
            ➕
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago TTS Penjumlahan &amp; Validasi and!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua persilangan logika Python dengan{" "}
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
            {/* Panel Kiri: Visual TTS Persilangan */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                <div className="mb-1 text-[11px] font-black text-slate-500">
                  TTS Persilangan (Mendatar &amp; Menurun)
                </div>

                {/* 5x5 grid with Row 0 = Mendatar, Col 2 = Menurun */}
                <div className="grid grid-cols-5 gap-1.5">
                  {/* Row 0 */}
                  {cellBox(currentQ.leftVal, horizStatus)}
                  {cellBox(currentQ.opH, horizStatus ?? "op")}
                  {cellBox(
                    currentQ.aLabel,
                    isSolvedStep
                      ? currentQ.mendatarOk && currentQ.menurunOk
                        ? "ok"
                        : "bad"
                      : "var",
                  )}
                  {cellBox("=", horizStatus ?? "op")}
                  {cellBox(currentQ.rightVal, horizStatus)}

                  {/* Row 1: col 2 = opV */}
                  <div />
                  <div />
                  {cellBox(currentQ.opV, vertStatus ?? "op")}
                  <div />
                  <div />

                  {/* Row 2: col 2 = downLabel */}
                  <div />
                  <div />
                  {cellBox(
                    currentQ.downLabel,
                    vertStatus ??
                      (currentQ.downLabel === "b" ? "var" : undefined),
                  )}
                  <div />
                  <div />

                  {/* Row 3: col 2 = "=" */}
                  <div />
                  <div />
                  {cellBox("=", vertStatus ?? "op")}
                  <div />
                  <div />

                  {/* Row 4: col 2 = downSum */}
                  <div />
                  <div />
                  {cellBox(currentQ.downSum, vertStatus)}
                  <div />
                  <div />
                </div>
              </div>
            )}

            {/* Panel Kanan: Kode Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>tts_validasi.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  <div className="text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`tcl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.statusLines.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Status Validasi:
                      </div>
                      {currentQ.statusLines.map((st, sIdx) => (
                        <div key={`st-${sIdx}`}># {st}</div>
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
