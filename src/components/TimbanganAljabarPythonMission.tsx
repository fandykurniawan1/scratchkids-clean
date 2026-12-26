import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ViewMode = "dual" | "visual" | "python";

interface AlgebraOption {
  label: "a" | "b" | "c";
  display: string;
}

interface EquationRow {
  left: string;
  right: string;
}

interface AlgebraPythonQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  visualKind: "scale" | "equations";
  scaleLeft?: string;
  scaleRight?: string;
  equations?: EquationRow[];
  codeLines: string[];
  promptText: string;
  traceSteps: string[];
  options: AlgebraOption[];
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

const BalanceScaleSvg: React.FC<{
  leftLabel: string;
  rightLabel: string;
}> = ({ leftLabel, rightLabel }) => (
  <div className="flex flex-col items-center">
    <svg
      viewBox="0 0 260 150"
      className="h-36 w-64 max-w-full"
      role="img"
      aria-label={`Timbangan ${leftLabel} sama dengan ${rightLabel}`}
    >
      {/* Base */}
      <rect x="85" y="132" width="90" height="12" rx="6" fill="#0D9488" />
      {/* Pillar */}
      <rect x="124" y="42" width="12" height="92" rx="4" fill="#1E3A5F" />
      {/* Pivot */}
      <circle cx="130" cy="44" r="9" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="3" />
      {/* Beam */}
      <line
        x1="36"
        y1="44"
        x2="224"
        y2="44"
        stroke="#1E3A5F"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Left Pan */}
      <line x1="56" y1="44" x2="36" y2="86" stroke="#64748B" strokeWidth="2.5" />
      <line x1="56" y1="44" x2="76" y2="86" stroke="#64748B" strokeWidth="2.5" />
      <path d="M 22 86 Q 56 102 90 86 Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="2" />
      <text
        x="56"
        y="78"
        textAnchor="middle"
        fontSize="15"
        fontWeight="900"
        fill="#0F172A"
      >
        {leftLabel}
      </text>
      {/* Right Pan */}
      <line x1="204" y1="44" x2="184" y2="86" stroke="#64748B" strokeWidth="2.5" />
      <line x1="204" y1="44" x2="224" y2="86" stroke="#64748B" strokeWidth="2.5" />
      <path d="M 170 86 Q 204 102 238 86 Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="2" />
      <text
        x="204"
        y="78"
        textAnchor="middle"
        fontSize="15"
        fontWeight="900"
        fill="#0F172A"
      >
        {rightLabel}
      </text>
    </svg>
  </div>
);

function generateAlgebraPythonQuestions(
  grade: GradeLevel,
): AlgebraPythonQuestion[] {
  const list: AlgebraPythonQuestion[] = [];
  const seed = grade === "1-2" ? 75061 : grade === "3-4" ? 85061 : 95061;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
  ): { options: AlgebraOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 59,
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
      if (i < 7) {
        if (i % 2 === 0) {
          const jeruk = randInt(1, 3);
          const semangka = 2 * jeruk;
          const apel = 3 * jeruk;
          const askDouble = i % 4 === 0;
          const ans = askDouble ? 2 * apel : apel + semangka;
          const { options, correctLabel } = makeOptions(
            String(ans),
            String(ans + jeruk),
            String(Math.max(1, ans - jeruk)),
            i,
          );
          list.push({
            id: `ta-12-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "scale",
            scaleLeft: "🍉",
            scaleRight: "🍊🍊",
            codeLines: [
              `jeruk = ${jeruk}`,
              `semangka = 2 * jeruk`,
              `apel = 3 * jeruk`,
              askDouble ? `print(2 * apel)` : `print(apel + semangka)`,
            ],
            promptText: askDouble
              ? "Berapa nilai 2 * apel yang dicetak Python?"
              : "Berapa nilai apel + semangka yang dicetak Python?",
            traceSteps: [
              `jeruk = ${jeruk}, semangka = ${semangka}, apel = ${apel}`,
              askDouble
                ? `2 * ${apel} = ${ans}`
                : `${apel} + ${semangka} = ${ans}`,
            ],
            options,
            correctLabel,
            explanationText: `semangka = ${semangka} dan apel = ${apel}, sehingga hasilnya = ${ans}!`,
            wrongHint: `Hitung dulu semangka = 2 * ${jeruk} dan apel = 3 * ${jeruk}.`,
          });
        } else {
          const bunga = randInt(3, 7);
          const diff = randInt(2, 5);
          const kepik = bunga + diff;
          const { options, correctLabel } = makeOptions(
            String(kepik),
            String(kepik + 2),
            String(bunga),
            i,
          );
          list.push({
            id: `ta-12-${i + 1}`,
            stageLabel,
            tier,
            visualKind: "equations",
            equations: [
              { left: "🌸", right: String(bunga) },
              { left: `🌸 + ${diff}`, right: "🐞" },
            ],
            codeLines: [
              `bunga = ${bunga}`,
              `kepik = bunga + ${diff}`,
              `print(kepik)`,
            ],
            promptText: "Berapa nilai variabel kepik?",
            traceSteps: [`bunga = ${bunga}`, `kepik = ${bunga} + ${diff} = ${kepik}`],
            options,
            correctLabel,
            explanationText: `Karena bunga = ${bunga}, maka kepik = ${bunga} + ${diff} = ${kepik}!`,
            wrongHint: `Gantikan kata bunga dengan angka ${bunga}.`,
          });
        }
      } else if (i < 14) {
        const bunga = 5;
        const kepik = randInt(6, 9);
        const penyiram = randInt(4, 8);
        const isTrue = kepik > penyiram && bunga === 5;
        const { options, correctLabel } = makeOptions(
          isTrue ? "True" : "False",
          isTrue ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `ta-12-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "equations",
          equations: [
            { left: "🌸", right: String(bunga) },
            { left: "🐞", right: String(kepik) },
            { left: "🚿", right: String(penyiram) },
          ],
          codeLines: [
            `bunga, kepik, penyiram = ${bunga}, ${kepik}, ${penyiram}`,
            `print(kepik > penyiram and bunga == 5)`,
          ],
          promptText: "Apakah ekspresi perbandingan and di atas bernilai True atau False?",
          traceSteps: [
            `kepik (${kepik}) > penyiram (${penyiram}) → ${kepik > penyiram ? "True" : "False"}`,
            `bunga (${bunga}) == 5 → True`,
          ],
          options,
          correctLabel,
          explanationText: `${kepik} > ${penyiram} bernilai ${kepik > penyiram ? "True" : "False"} and bunga == 5 bernilai True → ${isTrue ? "True" : "False"}!`,
          wrongHint: `Cek kedua syarat: apakah kepik > penyiram DAN bunga == 5?`,
        });
      } else {
        const jeruk = randInt(1, 2);
        const apel = randInt(3, 5);
        const startPos = randInt(1, 3);
        const isHeavy = apel + jeruk > 5;
        const finalPos = startPos + (isHeavy ? 2 : 1);
        const { options, correctLabel } = makeOptions(
          String(finalPos),
          String(startPos + (isHeavy ? 1 : 2)),
          String(startPos),
          i,
        );
        list.push({
          id: `ta-12-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "scale",
          scaleLeft: "🍎 + 🍊",
          scaleRight: String(apel + jeruk),
          codeLines: [
            `jeruk, apel = ${jeruk}, ${apel}`,
            `posisi = ${startPos}`,
            `if apel + jeruk > 5:`,
            `    posisi += 2`,
            `else:`,
            `    posisi += 1`,
            `print(posisi)`,
          ],
          promptText: "Berapa posisi akhir karakter setelah menimbang apel + jeruk?",
          traceSteps: [
            `apel + jeruk = ${apel} + ${jeruk} = ${apel + jeruk}`,
            `${apel + jeruk} > 5 → ${isHeavy ? "True (+2)" : "False (+1)"}`,
            `posisi = ${finalPos}`,
          ],
          options,
          correctLabel,
          explanationText: `apel + jeruk = ${apel + jeruk} (${isHeavy ? "> 5, maju +2" : "<= 5, maju +1"}), jadi posisi akhir = ${finalPos}!`,
          wrongHint: `Jumlahkan apel + jeruk dulu, lalu cek apakah > 5.`,
        });
      }
    } else if (grade === "3-4") {
      if (i < 7) {
        // Chained 3-variable substitution
        const bunga = randInt(4, 7);
        const kepik = randInt(6, 9);
        const penyiram = randInt(3, 6);
        const sumBK = bunga + kepik;
        const sumKP = kepik + penyiram;
        const ans = bunga + penyiram + kepik;
        const { options, correctLabel } = makeOptions(
          String(ans),
          String(ans + 2),
          String(ans - 1),
          i,
        );
        list.push({
          id: `ta-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "equations",
          equations: [
            { left: "🌸", right: String(bunga) },
            { left: "🌸 + 🐞", right: String(sumBK) },
            { left: "🐞 + 🚿", right: String(sumKP) },
          ],
          codeLines: [
            `bunga = ${bunga}`,
            `kepik = ${sumBK} - bunga`,
            `penyiram = ${sumKP} - kepik`,
            `print(bunga + penyiram + kepik)`,
          ],
          promptText: "Selesaikan substitusi berantai untuk mencetak bunga + penyiram + kepik!",
          traceSteps: [
            `bunga = ${bunga}`,
            `kepik = ${sumBK} - ${bunga} = ${kepik}`,
            `penyiram = ${sumKP} - ${kepik} = ${penyiram}`,
            `Total = ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `bunga=${bunga}, kepik=${kepik}, penyiram=${penyiram}. Jumlah ketiganya = ${ans}!`,
          wrongHint: `Cari nilai kepik dari baris ke-2, lalu penyiram dari baris ke-3.`,
        });
      } else if (i < 14) {
        // Scale equality + and/or
        const jeruk = randInt(2, 4);
        const semangka = 2 * jeruk;
        const apel = 3 * jeruk;
        const leftWeight = semangka + jeruk; // 3 * jeruk
        const isBalanced = leftWeight === apel && apel !== 5;
        const { options, correctLabel } = makeOptions(
          isBalanced ? "True" : "False",
          isBalanced ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `ta-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "scale",
          scaleLeft: "🍉 + 🍊",
          scaleRight: "🍎",
          codeLines: [
            `jeruk = ${jeruk}`,
            `semangka = 2 * jeruk`,
            `apel = 3 * jeruk`,
            `kiri = semangka + jeruk`,
            `print(kiri == apel and apel != 5)`,
          ],
          promptText: "Apakah timbangan seimbang DAN apel != 5 bernilai True atau False?",
          traceSteps: [
            `kiri = ${semangka} + ${jeruk} = ${leftWeight}`,
            `apel = ${apel}, kiri == apel (True) and ${apel} != 5 (${apel !== 5 ? "True" : "False"})`,
          ],
          options,
          correctLabel,
          explanationText: `kiri = ${leftWeight} == apel (${apel}), dan ${apel} != 5 bernilai ${isBalanced ? "True" : "False"}!`,
          wrongHint: `Hitung semangka + jeruk, lalu bandingkan dengan apel dan cek != 5.`,
        });
      } else {
        // Loop + variable update
        const bunga = randInt(3, 5);
        const kepik = bunga + randInt(2, 4);
        const total = kepik * 3;
        const { options, correctLabel } = makeOptions(
          String(total),
          String(bunga * 3),
          String(total + kepik),
          i,
        );
        list.push({
          id: `ta-34-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "equations",
          equations: [
            { left: "🌸", right: String(bunga) },
            { left: "🐞", right: `🌸 + ${kepik - bunga}` },
          ],
          codeLines: [
            `bunga = ${bunga}`,
            `kepik = bunga + ${kepik - bunga}`,
            `total = 0`,
            `for i in range(3):`,
            `    total += kepik`,
            `print(total)`,
          ],
          promptText: "Cari nilai kepik lalu hitung hasil akhir total setelah loop!",
          traceSteps: [
            `kepik = ${kepik}`,
            `3 × ${kepik} = ${total}`,
          ],
          options,
          correctLabel,
          explanationText: `kepik = ${kepik}, ditambahkan 3 kali dalam loop → total = ${total}!`,
          wrongHint: `Hitung dulu nilai kepik, lalu kalikan 3 (karena range(3)).`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        const jeruk = randInt(2, 4);
        const semangka = 2 * jeruk;
        const apel = 3 * jeruk;
        const ans = apel * semangka - jeruk;
        const { options, correctLabel } = makeOptions(
          String(ans),
          String(apel * semangka + jeruk),
          String(apel + semangka - jeruk),
          i,
        );
        list.push({
          id: `ta-56-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "scale",
          scaleLeft: "🍉",
          scaleRight: "🍊🍊",
          codeLines: [
            `jeruk = ${jeruk}`,
            `semangka = 2 * jeruk`,
            `apel = 3 * jeruk`,
            `print(apel * semangka - jeruk)`,
          ],
          promptText: "Hitung nilai ekspresi apel * semangka - jeruk!",
          traceSteps: [
            `semangka = ${semangka}, apel = ${apel}`,
            `${apel} * ${semangka} - ${jeruk} = ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `${apel} × ${semangka} = ${apel * semangka}, dikurangi ${jeruk} = ${ans}!`,
          wrongHint: `Ingat perkalian (*) dikerjakan sebelum pengurangan (-).`,
        });
      } else if (i < 14) {
        const bunga = randInt(4, 7);
        const kepik = bunga + 3;
        const penyiram = kepik - 2;
        const isOk = !(bunga > penyiram) && kepik === bunga + 3;
        const { options, correctLabel } = makeOptions(
          isOk ? "True" : "False",
          isOk ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `ta-56-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "equations",
          equations: [
            { left: "🌸", right: String(bunga) },
            { left: "🐞", right: "🌸 + 3" },
            { left: "🚿", right: "🐞 - 2" },
          ],
          codeLines: [
            `bunga = ${bunga}`,
            `kepik = bunga + 3`,
            `penyiram = kepik - 2`,
            `print(not (bunga > penyiram) and kepik == bunga + 3)`,
          ],
          promptText: "Evaluasi ekspresi not dan and pada variabel taman di atas!",
          traceSteps: [
            `bunga=${bunga}, kepik=${kepik}, penyiram=${penyiram}`,
            `bunga > penyiram adalah False → not False = True`,
            `True and True = True`,
          ],
          options,
          correctLabel,
          explanationText: `penyiram = ${penyiram} (> bunga), jadi not (${bunga} > ${penyiram}) adalah True, dan kepik == bunga + 3 juga True → True!`,
          wrongHint: `Hitung bunga, kepik, dan penyiram terlebih dahulu, lalu evaluasi not (...).`,
        });
      } else {
        // Coordinate simulation using solved variables
        const jeruk = randInt(1, 2);
        const semangka = 2 * jeruk;
        const apel = 3 * jeruk;
        const x = apel;
        const y = semangka + jeruk;
        const ans = `(${x}, ${y})`;
        const d1 = `(${y}, ${x})`;
        const d2 = `(${semangka}, ${apel})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `ta-56-${i + 1}`,
          stageLabel,
          tier,
          visualKind: "scale",
          scaleLeft: "🍎",
          scaleRight: "🍊🍊🍊",
          codeLines: [
            `jeruk = ${jeruk}`,
            `semangka = 2 * jeruk`,
            `apel = 3 * jeruk`,
            `x, y = 0, 0`,
            `x += apel`,
            `y += semangka + jeruk`,
            `print((x, y))`,
          ],
          promptText: "Berapa koordinat (x, y) yang dicetak Python?",
          traceSteps: [
            `x = ${apel}`,
            `y = ${semangka} + ${jeruk} = ${y}`,
            `Koordinat = ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `x = ${apel} dan y = ${semangka} + ${jeruk} = ${y}, jadi hasilnya ${ans}!`,
          wrongHint: `Hitung apel untuk x, dan semangka + jeruk untuk y.`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, AlgebraPythonQuestion[]> = {
  "1-2": generateAlgebraPythonQuestions("1-2"),
  "3-4": generateAlgebraPythonQuestions("3-4"),
  "5-6": generateAlgebraPythonQuestions("5-6"),
};

interface TimbanganAljabarPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const TimbanganAljabarPythonMission: React.FC<
  TimbanganAljabarPythonMissionProps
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
    return scores["timbangan-aljabar-python"] ?? 0;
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

  const handleSelectOption = (opt: AlgebraOption) => {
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
      saveGameBestScore("timbangan-aljabar-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:timbangan-aljabar-python:${gradeLevel}`,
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-emerald-50/70 to-amber-50 p-3 shadow-sm">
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
                key={`ta-dot-${qIdx + 1}`}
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
            ⚖️
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Variabel &amp; Aljabar Python!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua timbangan &amp; substitusi variabel dengan{" "}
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
            {/* Panel Kiri: Visual Timbangan / Persamaan Taman */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                {currentQ.visualKind === "scale" ? (
                  <BalanceScaleSvg
                    leftLabel={currentQ.scaleLeft ?? "🍉"}
                    rightLabel={currentQ.scaleRight ?? "🍊🍊"}
                  />
                ) : (
                  <div className="w-full max-w-xs space-y-2">
                    {(currentQ.equations ?? []).map((eq, eIdx) => (
                      <div
                        key={`eq-${eIdx}`}
                        className="flex items-center justify-between rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-base font-black text-slate-800 shadow-xs"
                      >
                        <span>{eq.left}</span>
                        <span className="text-indigo-500">=</span>
                        <span className="font-mono">{eq.right}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Panel Kanan: Kode Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>aljabar_variabel.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  <div className="text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`acl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.traceSteps.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Substitusi Variabel:
                      </div>
                      {currentQ.traceSteps.map((tr, tIdx) => (
                        <div key={`atr-${tIdx}`}># {tr}</div>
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
