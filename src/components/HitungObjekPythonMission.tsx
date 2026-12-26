import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ObjEmoji = "💚" | "💙" | "❤️" | "⭐" | "🔺" | "🟪" | "🍎" | "🍊" | "🪨";

const ITEM_POOL: ObjEmoji[] = ["💚", "💙", "❤️", "⭐", "🔺", "🟪", "🍎", "🍊"];

type ViewMode = "dual" | "visual" | "python";

interface CountOption {
  label: "a" | "b" | "c";
  display: string;
  isCode?: boolean;
}

interface CountPythonQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  items?: ObjEmoji[]; // flat list
  grid?: ObjEmoji[][]; // 2D grid for 5-6
  codeLines: string[];
  promptText: string;
  highlightTarget?: ObjEmoji;
  highlightRow?: number;
  highlightCol?: number;
  options: CountOption[];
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

function buildItemList(
  types: ObjEmoji[],
  counts: number[],
  seed: number,
): ObjEmoji[] {
  const arr: ObjEmoji[] = [];
  types.forEach((t, idx) => {
    for (let k = 0; k < counts[idx]; k += 1) {
      arr.push(t);
    }
  });
  return shuffleDeterministic(arr, seed);
}

function generateCountPythonQuestions(
  grade: GradeLevel,
): CountPythonQuestion[] {
  const list: CountPythonQuestion[] = [];
  const seed = grade === "1-2" ? 44021 : grade === "3-4" ? 54021 : 64021;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
    isCode = false,
  ): { options: CountOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 37,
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

    const chosenTypes = shuffleDeterministic(ITEM_POOL, seed + i * 59);

    if (grade === "1-2") {
      const types = chosenTypes.slice(0, i % 2 === 0 ? 2 : 3);
      const counts = types.map((_, idx) =>
        idx === 0 ? randInt(2, 4) : randInt(1, 3),
      );
      // Ensure unique max when needed
      if (i % 2 === 1 && counts.length >= 2 && counts[0] === counts[1]) {
        counts[0] += 1;
      }
      const items = buildItemList(types, counts, seed + i * 101);
      const target = types[0];
      const targetCount = counts[0];

      if (i < 7) {
        // Tahap Awal: count() or max
        if (i % 3 === 2 && types.length >= 3) {
          // Max object
          const maxCount = Math.max(...counts);
          const maxIdx = counts.indexOf(maxCount);
          const maxEmoji = types[maxIdx];
          const others = types.filter((t) => t !== maxEmoji);
          const { options, correctLabel } = makeOptions(
            maxEmoji,
            others[0],
            others[1],
            i,
          );
          list.push({
            id: `ho-12-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [
              `# Hitung jumlah tiap benda dengan .count()`,
              `print(max(set(benda), key=benda.count))`,
            ],
            promptText: "Benda mana yang jumlahnya PALING BANYAK di dalam list?",
            highlightTarget: maxEmoji,
            options,
            correctLabel,
            explanationText: `${maxEmoji} muncul sebanyak ${maxCount} kali, paling banyak dibanding benda lainnya!`,
            wrongHint:
              "Ketuk satu per satu setiap jenis benda di Panel Kiri untuk membandingkan jumlahnya.",
          });
        } else {
          const { options, correctLabel } = makeOptions(
            String(targetCount),
            String(targetCount + 1),
            String(Math.max(0, targetCount - 1)),
            i,
            true,
          );
          list.push({
            id: `ho-12-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [`print(benda.count("${target}"))`],
            promptText: `Apa output dari benda.count("${target}")?`,
            highlightTarget: target,
            options,
            correctLabel,
            explanationText: `Di dalam list ada ${targetCount} buah ${target}, sehingga benda.count("${target}") menghasilkan ${targetCount}.`,
            wrongHint: `Ketuk semua ${target} di Panel Kiri untuk menghitung jumlahnya dengan teliti.`,
          });
        }
      } else if (i < 14) {
        // Tahap Menengah: ==, !=, and, or
        if (i % 3 === 0) {
          const askedNum = i % 2 === 0 ? targetCount : targetCount + 1;
          const isTrue = targetCount === askedNum;
          const { options, correctLabel } = makeOptions(
            isTrue ? "True" : "False",
            isTrue ? "False" : "True",
            "Error",
            i,
            true,
          );
          list.push({
            id: `ho-12-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [`print(benda.count("${target}") == ${askedNum})`],
            promptText: `Apakah benda.count("${target}") == ${askedNum} bernilai True atau False?`,
            highlightTarget: target,
            options,
            correctLabel,
            explanationText: `Jumlah ${target} adalah ${targetCount}, maka ${targetCount} == ${askedNum} bernilai ${isTrue ? "True" : "False"}!`,
            wrongHint: `Hitung dulu jumlah ${target}, lalu bandingkan apakah sama dengan ${askedNum}.`,
          });
        } else if (i % 3 === 1) {
          const askedNum = i % 2 === 0 ? targetCount : targetCount + 1;
          const isTrue = targetCount !== askedNum;
          const { options, correctLabel } = makeOptions(
            isTrue ? "True" : "False",
            isTrue ? "False" : "True",
            "None",
            i,
            true,
          );
          list.push({
            id: `ho-12-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [`print(benda.count("${target}") != ${askedNum})`],
            promptText: `Operator != artinya "tidak sama dengan". Apa hasilnya?`,
            highlightTarget: target,
            options,
            correctLabel,
            explanationText: `Jumlah ${target} adalah ${targetCount}, dan ${targetCount} != ${askedNum} bernilai ${isTrue ? "True" : "False"}!`,
            wrongHint: `!= bernilai True jika jumlahnya BERBEDA dari ${askedNum}.`,
          });
        } else {
          const t2 = types[1];
          const c2 = counts[1];
          const cond1 = targetCount >= 2;
          const cond2 = c2 >= 2;
          const res = cond1 && cond2;
          const { options, correctLabel } = makeOptions(
            res ? "True" : "False",
            res ? "False" : "True",
            "Error",
            i,
            true,
          );
          list.push({
            id: `ho-12-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [
              `hasil = (benda.count("${target}") >= 2) and (benda.count("${t2}") >= 2)`,
              `print(hasil)`,
            ],
            promptText: "Apakah ekspresi and di atas bernilai True atau False?",
            highlightTarget: target,
            options,
            correctLabel,
            explanationText: `${target} ada ${targetCount} dan ${t2} ada ${c2}. Karena pakai and, keduanya harus >= 2 → ${res ? "True" : "False"}!`,
            wrongHint: `Hitung ${target} dan ${t2}. Pada and, kedua syarat harus benar agar hasilnya True.`,
          });
        }
      } else {
        // Tahap Lanjutan: total = 0 with if == or !=
        const useNotEqual = i % 2 === 1;
        const ansTotal = useNotEqual ? items.length - targetCount : targetCount;
        const { options, correctLabel } = makeOptions(
          String(ansTotal),
          String(ansTotal + 1),
          String(Math.max(0, ansTotal - 1)),
          i,
          true,
        );
        list.push({
          id: `ho-12-${i + 1}`,
          stageLabel,
          tier,
          items,
          codeLines: [
            `total = 0`,
            `for x in benda:`,
            `    if x ${useNotEqual ? "!=" : "=="} "${target}":`,
            `        total += 1`,
            `print(total)`,
          ],
          promptText: `Berapa nilai akhir total yang dicetak Python?`,
          highlightTarget: target,
          options,
          correctLabel,
          explanationText: useNotEqual
            ? `Ada ${items.length} benda dan ${targetCount} di antaranya ${target}, jadi yang != "${target}" berjumlah ${ansTotal}!`
            : `Loop menghitung setiap benda yang == "${target}", sehingga total = ${ansTotal}!`,
          wrongHint: useNotEqual
            ? `!= berarti hitung semua benda yang BUKAN ${target}.`
            : `== berarti hitung semua benda yang SAMA dengan ${target}.`,
        });
      }
    } else if (grade === "3-4") {
      const types = chosenTypes.slice(0, i % 2 === 0 ? 3 : 4);
      const counts = types.map((_, idx) =>
        idx === 0 ? randInt(3, 5) : randInt(2, 4),
      );
      const items = buildItemList(types, counts, seed + i * 107);
      const a = types[0];
      const b = types[1];
      const ca = counts[0];
      const cb = counts[1];

      if (i < 7) {
        if (i % 2 === 0) {
          const { options, correctLabel } = makeOptions(
            String(ca),
            String(ca + 1),
            String(Math.max(0, ca - 1)),
            i,
            true,
          );
          list.push({
            id: `ho-34-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [`print(benda.count("${a}"))`],
            promptText: `Berapa hasil benda.count("${a}")?`,
            highlightTarget: a,
            options,
            correctLabel,
            explanationText: `Terdapat ${ca} buah ${a} di dalam list benda.`,
            wrongHint: `Tap semua ${a} di Panel Kiri untuk menghitungnya.`,
          });
        } else {
          const diff = ca - cb;
          const { options, correctLabel } = makeOptions(
            String(diff),
            String(diff + 1),
            String(diff - 1),
            i,
            true,
          );
          list.push({
            id: `ho-34-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [
              `selisih = benda.count("${a}") - benda.count("${b}")`,
              `print(selisih)`,
            ],
            promptText: `Berapa hasil selisih count("${a}") - count("${b}")?`,
            highlightTarget: a,
            options,
            correctLabel,
            explanationText: `benda.count("${a}") = ${ca} dan benda.count("${b}") = ${cb}, maka ${ca} - ${cb} = ${diff}!`,
            wrongHint: `Hitung jumlah ${a} terlebih dahulu, lalu kurangi dengan jumlah ${b}.`,
          });
        }
      } else if (i < 14) {
        if (i % 2 === 0) {
          const res = ca > cb && ca !== 4;
          const { options, correctLabel } = makeOptions(
            res ? "True" : "False",
            res ? "False" : "True",
            "Error",
            i,
            true,
          );
          list.push({
            id: `ho-34-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [
              `jumlah_a = benda.count("${a}")`,
              `jumlah_b = benda.count("${b}")`,
              `print(jumlah_a > jumlah_b and jumlah_a != 4)`,
            ],
            promptText: `Apa output boolean yang dicetak program di atas?`,
            highlightTarget: a,
            options,
            correctLabel,
            explanationText: `jumlah_a = ${ca}, jumlah_b = ${cb}. (${ca} > ${cb}) and (${ca} != 4) menghasilkan ${res ? "True" : "False"}!`,
            wrongHint: `Cek kedua syarat: apakah jumlah_a > jumlah_b DAN jumlah_a tidak sama dengan 4?`,
          });
        } else {
          const { options, correctLabel } = makeOptions(
            String(ca),
            String(ca + 2),
            String(Math.max(0, ca - 1)),
            i,
            true,
          );
          list.push({
            id: `ho-34-${i + 1}`,
            stageLabel,
            tier,
            items,
            codeLines: [
              `total = 0`,
              `for item in benda:`,
              `    if item == "${a}":`,
              `        total += 1`,
              `print(total)`,
            ],
            promptText: `Berapa nilai total yang dicetak oleh for-loop?`,
            highlightTarget: a,
            options,
            correctLabel,
            explanationText: `For-loop menambahkan 1 setiap bertemu ${a}, hasilnya sama dengan count("${a}") = ${ca}!`,
            wrongHint: `Setiap kali item sama dengan ${a}, total bertambah 1.`,
          });
        }
      } else {
        // Tahap Lanjutan: simulasi gerak posisi dari hasil hitungan
        const startPos = randInt(2, 5);
        const threshold = 3;
        const goForward = ca >= threshold;
        const finalPos = goForward ? startPos + 2 : startPos - 1;
        const altPos = goForward ? startPos - 1 : startPos + 2;
        const { options, correctLabel } = makeOptions(
          String(finalPos),
          String(altPos),
          String(startPos),
          i,
          true,
        );
        list.push({
          id: `ho-34-${i + 1}`,
          stageLabel,
          tier,
          items,
          codeLines: [
            `posisi = ${startPos}`,
            `if benda.count("${a}") >= ${threshold}:`,
            `    posisi += 2`,
            `else:`,
            `    posisi -= 1`,
            `print(posisi)`,
          ],
          promptText: `Berapa posisi akhir karakter setelah kondisi if/else dijalankan?`,
          highlightTarget: a,
          options,
          correctLabel,
          explanationText: `Jumlah ${a} adalah ${ca} (${goForward ? ">= 3, maju +2" : "< 3, mundur -1"}), jadi posisi akhir = ${finalPos}!`,
          wrongHint: `Hitung jumlah ${a}. Jika >= ${threshold}, posisi + 2; jika tidak, posisi - 1.`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        // 2D Grid count
        const target = chosenTypes[0];
        const other1 = chosenTypes[1];
        const other2 = chosenTypes[2];
        const grid: ObjEmoji[][] = [];
        let totalTarget = 0;
        for (let r = 0; r < 3; r += 1) {
          const row: ObjEmoji[] = [];
          for (let c = 0; c < 4; c += 1) {
            const pick =
              rng() < 0.35 ? target : rng() < 0.5 ? other1 : other2;
            if (pick === target) totalTarget += 1;
            row.push(pick);
          }
          grid.push(row);
        }
        const { options, correctLabel } = makeOptions(
          String(totalTarget),
          String(totalTarget + 1),
          String(Math.max(0, totalTarget - 1)),
          i,
          true,
        );
        list.push({
          id: `ho-56-${i + 1}`,
          stageLabel,
          tier,
          grid,
          codeLines: [
            `total = sum(baris.count("${target}") for baris in grid)`,
            `print(total)`,
          ],
          promptText: `Berapa jumlah seluruh ${target} di dalam grid 2D?`,
          highlightTarget: target,
          options,
          correctLabel,
          explanationText: `Setiap baris dihitung jumlah ${target}-nya lalu dijumlahkan, hasilnya = ${totalTarget}!`,
          wrongHint: `Tap setiap ${target} di grid untuk memastikan tidak ada yang terlewat.`,
        });
      } else if (i < 14) {
        // Counter ganda (cocok & beda) with for + elif
        const types = chosenTypes.slice(0, 3);
        const counts = [randInt(3, 5), randInt(2, 4), randInt(2, 4)];
        const items = buildItemList(types, counts, seed + i * 113);
        const a = types[0];
        const b = types[1];
        const cocok = counts[0];
        const beda = items.length - counts[0] - counts[1];
        const diff = cocok - beda;
        const { options, correctLabel } = makeOptions(
          String(diff),
          String(cocok + beda),
          String(cocok),
          i,
          true,
        );
        list.push({
          id: `ho-56-${i + 1}`,
          stageLabel,
          tier,
          items,
          codeLines: [
            `cocok = 0`,
            `beda = 0`,
            `for x in benda:`,
            `    if x == "${a}":`,
            `        cocok += 1`,
            `    elif x != "${b}":`,
            `        beda += 1`,
            `print(cocok - beda)`,
          ],
          promptText: `Berapa hasil print(cocok - beda)?`,
          highlightTarget: a,
          options,
          correctLabel,
          explanationText: `cocok (${a}) = ${cocok}, beda (bukan ${a} dan bukan ${b}) = ${beda}, maka ${cocok} - ${beda} = ${diff}!`,
          wrongHint: `Perhatikan elif x != "${b}": hanya benda selain ${a} dan ${b} yang menambah variabel beda.`,
        });
      } else {
        // Simulasi logika + koordinat pion (x, y) pada grid 3x3
        const grid: ObjEmoji[][] = [];
        const targetRow = randInt(0, 2);
        let rowStars = 0;
        for (let r = 0; r < 3; r += 1) {
          const row: ObjEmoji[] = [];
          for (let c = 0; c < 3; c += 1) {
            const em: ObjEmoji = rng() < 0.45 ? "⭐" : "🪨";
            if (r === targetRow && em === "⭐") rowStars += 1;
            row.push(em);
          }
          grid.push(row);
        }
        let x = 1;
        let y = 1;
        const isEven = rowStars % 2 === 0;
        if (isEven) {
          x += 1;
        } else {
          y += 1;
        }
        const correctCoord = `(${x}, ${y})`;
        const wrongCoord1 = isEven ? "(1, 2)" : "(2, 1)";
        const wrongCoord2 = "(1, 1)";
        const { options, correctLabel } = makeOptions(
          correctCoord,
          wrongCoord1,
          wrongCoord2,
          i,
          true,
        );
        list.push({
          id: `ho-56-${i + 1}`,
          stageLabel,
          tier,
          grid,
          codeLines: [
            `x, y = 1, 1`,
            `bintang = grid[${targetRow}].count("⭐")`,
            `if bintang % 2 == 0:`,
            `    x += 1`,
            `else:`,
            `    y += 1`,
            `print((x, y))`,
          ],
          promptText: `Hitung ⭐ pada baris indeks ${targetRow}, lalu tentukan koordinat akhir (x, y)!`,
          highlightTarget: "⭐",
          highlightRow: targetRow,
          options,
          correctLabel,
          explanationText: `Baris indeks ${targetRow} punya ${rowStars} bintang (${isEven ? "genap → x += 1" : "ganjil → y += 1"}), sehingga posisi akhir = ${correctCoord}!`,
          wrongHint: `Cek jumlah ⭐ hanya di baris indeks ${targetRow}, lalu cek apakah genap (% 2 == 0) atau ganjil.`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, CountPythonQuestion[]> = {
  "1-2": generateCountPythonQuestions("1-2"),
  "3-4": generateCountPythonQuestions("3-4"),
  "5-6": generateCountPythonQuestions("5-6"),
};

interface HitungObjekPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const HitungObjekPythonMission: React.FC<
  HitungObjekPythonMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("dual");
  const [markedIndices, setMarkedIndices] = useState<number[]>([]);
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
    return scores["hitung-objek-python"] ?? 0;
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
    setMarkedIndices([]);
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

  const toggleMark = (idx: number) => {
    setMarkedIndices((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
    );
  };

  const handleSelectOption = (opt: CountOption) => {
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
      setMarkedIndices([]);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("hitung-objek-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:hitung-objek-python:${gradeLevel}`,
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
    setMarkedIndices([]);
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
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-emerald-50/60 to-amber-50 p-3 shadow-sm">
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
                key={`ho-dot-${qIdx + 1}`}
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
            🔍
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Detektif count(), == &amp; != Andal!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua tantangan Python dengan{" "}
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
            {/* Left Panel: Visual Objects (Tap to count!) */}
            {viewMode !== "python" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                  <span>Tap objek untuk menandai hitungan</span>
                  <div className="flex items-center gap-2">
                    {markedIndices.length > 0 && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-black text-rose-700">
                        Ditandai: {markedIndices.length}
                      </span>
                    )}
                    {markedIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMarkedIndices([])}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600 hover:bg-slate-200"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {currentQ.grid ? (
                  <div className="flex justify-center">
                    <div className="space-y-1.5">
                      {currentQ.grid.map((row, r) => (
                        <div key={`g-r-${r}`} className="flex items-center gap-1.5">
                          <span className="w-6 text-right font-mono text-[11px] font-black text-slate-400">
                            {r}:
                          </span>
                          {row.map((em, c) => {
                            const flatIdx = r * row.length + c;
                            const isMarked = markedIndices.includes(flatIdx);
                            const isMatchSolved =
                              isSolvedStep &&
                              em === currentQ.highlightTarget &&
                              (currentQ.highlightRow === undefined ||
                                currentQ.highlightRow === r);
                            return (
                              <button
                                key={`g-c-${r}-${c}`}
                                type="button"
                                onClick={() => toggleMark(flatIdx)}
                                className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 text-2xl transition-all ${
                                  isMatchSolved
                                    ? "border-emerald-500 bg-emerald-100 ring-4 ring-emerald-300"
                                    : isMarked
                                      ? "border-rose-400 bg-rose-50 ring-2 ring-rose-300"
                                      : currentQ.highlightRow === r
                                        ? "border-indigo-300 bg-indigo-50"
                                        : "border-slate-200 bg-white hover:border-indigo-300"
                                }`}
                              >
                                {em}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
                    {(currentQ.items ?? []).map((em, idx) => {
                      const isMarked = markedIndices.includes(idx);
                      const isMatchSolved =
                        isSolvedStep && em === currentQ.highlightTarget;
                      return (
                        <button
                          key={`item-${idx}`}
                          type="button"
                          onClick={() => toggleMark(idx)}
                          className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-2xl shadow-xs transition-all active:scale-95 ${
                            isMatchSolved
                              ? "border-emerald-500 bg-emerald-100 ring-4 ring-emerald-300"
                              : isMarked
                                ? "border-rose-400 bg-rose-50 ring-2 ring-rose-300"
                                : "border-slate-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          {em}
                          {isMarked && !isMatchSolved && (
                            <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Right Panel: Dark Python Code Box */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>detektif_hitung.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  {currentQ.grid ? (
                    <div className="space-y-0.5">
                      <div className="text-sky-300">grid = [</div>
                      {currentQ.grid.map((row, r) => (
                        <div key={`pg-${r}`} className="pl-3">
                          [{row.map((e) => `"${e}"`).join(", ")}],
                        </div>
                      ))}
                      <div className="text-sky-300">]</div>
                    </div>
                  ) : (
                    <div className="break-words text-sky-300">
                      benda = [
                      {(currentQ.items ?? [])
                        .map((e) => `"${e}"`)
                        .join(", ")}
                      ]
                    </div>
                  )}

                  <div className="mt-2 border-t border-slate-800 pt-2 text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`hcl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>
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

                  <div
                    className={`py-1 text-center font-black ${
                      opt.isCode
                        ? "rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300 sm:text-sm"
                        : "text-3xl leading-none"
                    }`}
                  >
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
