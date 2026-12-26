import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type ViewMode = "dual" | "visual" | "python";
type DirArrow = "→" | "←" | "↓" | "↑";

const DIR_DELTA: Record<DirArrow, [number, number]> = {
  "→": [1, 0],
  "←": [-1, 0],
  "↓": [0, 1],
  "↑": [0, -1],
};

interface TrailGridOption {
  label: "a" | "b" | "c";
  display: string;
}

interface TrailGridQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  size: 3 | 4;
  start: [number, number]; // [x, y] where x=col, y=row
  pathCoords: Array<[number, number]>; // [x, y]
  cellItems: Record<string, string>; // "x,y" -> emoji
  wrapAround: boolean;
  codeLines: string[];
  promptText: string;
  traceSteps: string[];
  options: TrailGridOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  wrongHint: string;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function simulatePath(
  start: [number, number],
  dirs: DirArrow[],
  size: 3 | 4,
  wrap: boolean,
): Array<[number, number]> | null {
  const coords: Array<[number, number]> = [start];
  let [x, y] = start;
  for (const d of dirs) {
    const [dx, dy] = DIR_DELTA[d];
    x += dx;
    y += dy;
    if (wrap) {
      x = mod(x, size);
      y = mod(y, size);
    } else if (x < 0 || x >= size || y < 0 || y >= size) {
      return null;
    }
    coords.push([x, y]);
  }
  return coords;
}

function generateTrailGridQuestions(
  grade: GradeLevel,
): TrailGridQuestion[] {
  const list: TrailGridQuestion[] = [];
  const seed = grade === "1-2" ? 16071 : grade === "3-4" ? 26071 : 36071;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
  ): { options: TrailGridOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 61,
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

  const allDirs: DirArrow[] = ["→", "←", "↓", "↑"];

  for (let i = 0; i < 20; i += 1) {
    const stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan" =
      i < 7 ? "Tahap Awal" : i < 14 ? "Tahap Menengah" : "Tahap Lanjutan";
    const tier: "Mudah" | "Sedang" | "Susah" =
      i < 7 ? "Mudah" : i < 14 ? "Sedang" : "Susah";

    const size: 3 | 4 = grade === "1-2" ? 3 : 4;
    const wrap =
      (grade === "1-2" && i >= 14) ||
      (grade === "3-4" && i >= 14) ||
      (grade === "5-6" && (i < 7 || i >= 14));

    const start: [number, number] =
      wrap && grade !== "1-2"
        ? [randInt(1, size - 1), randInt(1, size - 1)]
        : [0, 0];

    let dirs: DirArrow[] = [];
    let pathCoords: Array<[number, number]> | null = null;
    let guard = 0;
    while (!pathCoords && guard < 200) {
      guard += 1;
      const len = i < 7 ? 3 : 4;
      dirs = Array.from(
        { length: len },
        () => allDirs[Math.floor(rng() * allDirs.length)],
      );
      pathCoords = simulatePath(start, dirs, size, wrap);
    }
    if (!pathCoords) {
      dirs = ["→", "↓", "→"];
      pathCoords = simulatePath([0, 0], dirs, size, wrap)!;
    }

    const finalPos = pathCoords[pathCoords.length - 1];
    const [fx, fy] = finalPos;

    if (grade === "1-2") {
      if (i < 7) {
        if (i % 3 === 2) {
          // Missing last arrow ?
          const missingDir = dirs[dirs.length - 1];
          const wrongDirs = allDirs.filter((d) => d !== missingDir);
          const { options, correctLabel } = makeOptions(
            `"${missingDir}"`,
            `"${wrongDirs[0]}"`,
            `"${wrongDirs[1]}"`,
            i,
          );
          const shownDirs = [...dirs.slice(0, -1).map((d) => `"${d}"`), "?"];
          list.push({
            id: `jg-12-${i + 1}`,
            stageLabel,
            tier,
            size,
            start,
            pathCoords,
            cellItems: { [`${fx},${fy}`]: "🏁" },
            wrapAround: false,
            codeLines: [
              `x, y = ${start[0]}, ${start[1]}`,
              `perintah = [${shownDirs.join(", ")}]`,
              `# Target akhir: 🏁 (${fx}, ${fy})`,
            ],
            promptText: `Panah apa yang menggantikan ? agar sampai di 🏁 (${fx}, ${fy})?`,
            traceSteps: pathCoords.map(
              ([px, py], idx) =>
                idx === 0
                  ? `Mulai: (${px}, ${py})`
                  : `${dirs[idx - 1]} → (${px}, ${py})`,
            ),
            options,
            correctLabel,
            explanationText: `Langkah terakhir ${missingDir} membawa karakter tepat ke (${fx}, ${fy})!`,
            wrongHint: `Ikuti panah dari (${start[0]}, ${start[1]}) lalu lihat arah menuju 🏁.`,
          });
        } else {
          const ans = `(${fx}, ${fy})`;
          const d1 = `(${fy}, ${fx === fy ? mod(fx + 1, size) : fx})`;
          const d2 = `(${mod(fx + 1, size)}, ${fy})`;
          const { options, correctLabel } = makeOptions(ans, d1, d2, i);
          list.push({
            id: `jg-12-${i + 1}`,
            stageLabel,
            tier,
            size,
            start,
            pathCoords,
            cellItems: { [`${fx},${fy}`]: "⭐" },
            wrapAround: false,
            codeLines: [
              `x, y = ${start[0]}, ${start[1]}`,
              `perintah = [${dirs.map((d) => `"${d}"`).join(", ")}]`,
              `# x: kanan(+1)/kiri(-1), y: bawah(+1)/atas(-1)`,
              `print((x, y))`,
            ],
            promptText: "Di mana posisi akhir (x, y) setelah menjalankan perintah?",
            traceSteps: pathCoords.map(
              ([px, py], idx) =>
                idx === 0
                  ? `Mulai: (${px}, ${py})`
                  : `${dirs[idx - 1]} → (${px}, ${py})`,
            ),
            options,
            correctLabel,
            explanationText: `Mengikuti seluruh panah secara berurutan berakhir di koordinat ${ans}!`,
            wrongHint: `Ingat: x bergerak mendatar (kolom), y bergerak ke bawah/atas (baris).`,
          });
        }
      } else if (i < 14) {
        const isTrue = i % 2 === 0;
        const checkX = isTrue ? fx : mod(fx + 1, size);
        const { options, correctLabel } = makeOptions(
          isTrue ? "True" : "False",
          isTrue ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `jg-12-${i + 1}`,
          stageLabel,
          tier,
          size,
          start,
          pathCoords,
          cellItems: { [`${fx},${fy}`]: "⭐" },
          wrapAround: false,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x += 1`,
            `    elif p == "←": x -= 1`,
            `    elif p == "↓": y += 1`,
            `    elif p == "↑": y -= 1`,
            `print(x == ${checkX} and y == ${fy})`,
          ],
          promptText: `Apakah kondisi (x == ${checkX} and y == ${fy}) bernilai True atau False?`,
          traceSteps: pathCoords.map(
            ([px, py], idx) =>
              idx === 0
                ? `Mulai: (${px}, ${py})`
                : `${dirs[idx - 1]} → (${px}, ${py})`,
          ),
          options,
          correctLabel,
          explanationText: `Posisi akhir adalah (${fx}, ${fy}), sehingga x == ${checkX} and y == ${fy} bernilai ${isTrue ? "True" : "False"}!`,
          wrongHint: `Cari koordinat akhir (x, y) dulu, baru cek apakah sama dengan (${checkX}, ${fy}).`,
        });
      } else {
        // Tahap Lanjutan: wrap-around % 3 + landing on beach icon
        const icons = ["🌴", "☀️", "🏰", "⭐"];
        const targetIcon = icons[i % icons.length];
        const otherIcons = icons.filter((ic) => ic !== targetIcon);
        const { options, correctLabel } = makeOptions(
          targetIcon,
          otherIcons[0],
          otherIcons[1],
          i,
        );
        const cellItems: Record<string, string> = {
          [`${fx},${fy}`]: targetIcon,
          [`${mod(fx + 1, 3)},${fy}`]: otherIcons[0],
          [`${fx},${mod(fy + 1, 3)}`]: otherIcons[1],
        };
        list.push({
          id: `jg-12-${i + 1}`,
          stageLabel,
          tier,
          size: 3,
          start,
          pathCoords,
          cellItems,
          wrapAround: true,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x = (x + 1) % 3`,
            `    elif p == "←": x = (x - 1) % 3`,
            `    elif p == "↓": y = (y + 1) % 3`,
            `    elif p == "↑": y = (y - 1) % 3`,
            `print(grid[y][x])`,
          ],
          promptText: "Dengan aturan tembus tepi (% 3), ikon apa yang dicapai?",
          traceSteps: pathCoords.map(
            ([px, py], idx) =>
              idx === 0
                ? `Mulai: (${px}, ${py})`
                : `${dirs[idx - 1]} → (${px}, ${py})`,
          ),
          options,
          correctLabel,
          explanationText: `Jejak panah berakhir di (${fx}, ${fy}) yang berisi ${targetIcon}!`,
          wrongHint: `Jika keluar dari tepi grid 3×3, posisi memutar kembali ke sisi seberangnya.`,
        });
      }
    } else if (grade === "3-4") {
      if (i < 7) {
        const ans = `(${fx}, ${fy})`;
        const d1 = `(${fy}, ${fx === fy ? mod(fx + 1, 4) : fx})`;
        const d2 = `(${mod(fx + 1, 4)}, ${fy})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `jg-34-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords,
          cellItems: { [`${fx},${fy}`]: "🏁" },
          wrapAround: false,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `perintah = [${dirs.map((d) => `"${d}"`).join(", ")}]`,
            `for p in perintah:`,
            `    if p == "→": x += 1`,
            `    elif p == "←": x -= 1`,
            `    elif p == "↓": y += 1`,
            `    elif p == "↑": y -= 1`,
            `print((x, y))`,
          ],
          promptText: "Di mana koordinat akhir (x, y) pada grid 4×4?",
          traceSteps: pathCoords.map(
            ([px, py], idx) =>
              idx === 0
                ? `Mulai: (${px}, ${py})`
                : `${dirs[idx - 1]} → (${px}, ${py})`,
          ),
          options,
          correctLabel,
          explanationText: `Perjalanan berakhir di (${fx}, ${fy})!`,
          wrongHint: `Telusuri satu per satu setiap panah di dalam list perintah.`,
        });
      } else if (i < 14) {
        const isTrue = i % 2 === 0;
        const obsX = isTrue ? mod(fx + 1, 4) : fx;
        const obsY = isTrue ? fy : fy;
        const { options, correctLabel } = makeOptions(
          isTrue ? "True" : "False",
          isTrue ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `jg-34-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords,
          cellItems: { [`${obsX},${obsY}`]: "🪨" },
          wrapAround: false,
          codeLines: [
            `# Posisi akhir: (x, y), batu 🪨 di (${obsX}, ${obsY})`,
            `aman = (x != ${obsX}) or (y != ${obsY})`,
            `print(aman)`,
          ],
          promptText: "Apakah posisi akhir aman (tidak menabrak batu 🪨)?",
          traceSteps: [
            `Posisi akhir: (${fx}, ${fy})`,
            `Batu di (${obsX}, ${obsY}) → aman = ${isTrue ? "True" : "False"}`,
          ],
          options,
          correctLabel,
          explanationText: `Posisi akhir (${fx}, ${fy}) ${isTrue ? "berbeda dari batu" : "tepat di atas batu"}, sehingga aman = ${isTrue ? "True" : "False"}!`,
          wrongHint: `Bandingkan koordinat akhir (x, y) dengan posisi batu (${obsX}, ${obsY}).`,
        });
      } else {
        // Wrap-around % 4
        const ans = `(${fx}, ${fy})`;
        const d1 = `(${mod(fx + 1, 4)}, ${fy})`;
        const d2 = `(${fx}, ${mod(fy + 1, 4)})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `jg-34-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords,
          cellItems: { [`${fx},${fy}`]: "⭐" },
          wrapAround: true,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x = (x + 1) % 4`,
            `    elif p == "←": x = (x - 1) % 4`,
            `    elif p == "↓": y = (y + 1) % 4`,
            `    elif p == "↑": y = (y - 1) % 4`,
            `print((x, y))`,
          ],
          promptText: "Dengan modulo % 4 (wrap-around), di mana posisi akhir (x, y)?",
          traceSteps: pathCoords.map(
            ([px, py], idx) =>
              idx === 0
                ? `Mulai: (${px}, ${py})`
                : `${dirs[idx - 1]} → (${px}, ${py})`,
          ),
          options,
          correctLabel,
          explanationText: `Dengan % 4, setiap keluar tepi akan memutar ke sisi seberang → berakhir di ${ans}!`,
          wrongHint: `Gunakan sisa bagi 4 (% 4) jika koordinat melewati 3 atau kurang dari 0.`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        const ans = `(${fx}, ${fy})`;
        const d1 = `(${fy}, ${fx === fy ? mod(fx + 1, 4) : fx})`;
        const d2 = `(${mod(fx + 2, 4)}, ${fy})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `jg-56-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords,
          cellItems: { [`${fx},${fy}`]: "🌴" },
          wrapAround: true,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x = (x + 1) % 4`,
            `    elif p == "←": x = (x - 1) % 4`,
            `    elif p == "↓": y = (y + 1) % 4`,
            `    elif p == "↑": y = (y - 1) % 4`,
            `print((x, y))`,
          ],
          promptText: "Lacak koordinat (x, y) pada grid wrap-around 4×4!",
          traceSteps: pathCoords.map(
            ([px, py], idx) =>
              idx === 0
                ? `Mulai: (${px}, ${py})`
                : `${dirs[idx - 1]} → (${px}, ${py})`,
          ),
          options,
          correctLabel,
          explanationText: `Semua langkah dengan modulo % 4 berakhir di ${ans}!`,
          wrongHint: `Catat x dan y pada setiap iterasi loop dengan aturan % 4.`,
        });
      } else if (i < 14) {
        const isEvenSum = (fx + fy) % 2 === 0;
        const { options, correctLabel } = makeOptions(
          isEvenSum ? "True" : "False",
          isEvenSum ? "False" : "True",
          "Error",
          i,
        );
        list.push({
          id: `jg-56-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords,
          cellItems: { [`${fx},${fy}`]: "☀️" },
          wrapAround: false,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x += 1`,
            `    elif p == "←": x -= 1`,
            `    elif p == "↓": y += 1`,
            `    elif p == "↑": y -= 1`,
            `print((x + y) % 2 == 0 and x >= 0)`,
          ],
          promptText: "Evaluasi ekspresi and setelah loop selesai!",
          traceSteps: [
            `Akhir: (${fx}, ${fy})`,
            `(${fx} + ${fy}) % 2 == 0 → ${isEvenSum ? "True" : "False"}`,
          ],
          options,
          correctLabel,
          explanationText: `Posisi akhir (${fx}, ${fy}), jumlah x + y = ${fx + fy} (${isEvenSum ? "genap → True" : "ganjil → False"})!`,
          wrongHint: `Hitung dulu (x, y) akhir, lalu cek apakah (x + y) genap.`,
        });
      } else {
        // Bonus conditional step after loop
        const bonusEven = (fx + fy) % 2 === 0;
        const finalX = bonusEven ? mod(fx + 1, 4) : fx;
        const finalCoords: Array<[number, number]> = bonusEven
          ? [...pathCoords, [finalX, fy]]
          : pathCoords;
        const ans = `(${finalX}, ${fy})`;
        const d1 = `(${fx}, ${mod(fy + 1, 4)})`;
        const d2 = `(${mod(finalX + 1, 4)}, ${fy})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i);
        list.push({
          id: `jg-56-${i + 1}`,
          stageLabel,
          tier,
          size: 4,
          start,
          pathCoords: finalCoords,
          cellItems: { [`${finalX},${fy}`]: "🏰" },
          wrapAround: true,
          codeLines: [
            `x, y = ${start[0]}, ${start[1]}`,
            `for p in [${dirs.map((d) => `"${d}"`).join(", ")}]:`,
            `    if p == "→": x = (x + 1) % 4`,
            `    elif p == "←": x = (x - 1) % 4`,
            `    elif p == "↓": y = (y + 1) % 4`,
            `    elif p == "↑": y = (y - 1) % 4`,
            `if (x + y) % 2 == 0:`,
            `    x = (x + 1) % 4`,
            `print((x, y))`,
          ],
          promptText: "Termasuk langkah bonus if (x + y) % 2 == 0, di mana posisi akhir?",
          traceSteps: [
            `Setelah loop: (${fx}, ${fy})`,
            bonusEven
              ? `x+y=${fx + fy} genap → bonus x=(x+1)%4 → ${ans}`
              : `x+y=${fx + fy} ganjil → tidak ada bonus → ${ans}`,
          ],
          options,
          correctLabel,
          explanationText: `Setelah loop di (${fx}, ${fy}), ${bonusEven ? "x + y genap sehingga x maju +1 (% 4)" : "x + y ganjil sehingga tetap"} → ${ans}!`,
          wrongHint: `Cek apakah x + y setelah loop bernilai genap untuk mengetahui apakah bonus dijalankan.`,
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, TrailGridQuestion[]> = {
  "1-2": generateTrailGridQuestions("1-2"),
  "3-4": generateTrailGridQuestions("3-4"),
  "5-6": generateTrailGridQuestions("5-6"),
};

interface JejakGerakPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const JejakGerakPythonMission: React.FC<
  JejakGerakPythonMissionProps
> = ({ gradeLevel = "3-4", soundMuted = false, onWrongAttempt, onAllSolved }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("dual");
  const [revealedSteps, setRevealedSteps] = useState(0);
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
    return scores["jejak-gerak-python"] ?? 0;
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
    setRevealedSteps(0);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    if (!isSolvedStep || !currentQ) return;
    const totalSegs = Math.max(0, currentQ.pathCoords.length - 1);
    if (revealedSteps >= totalSegs) return;
    const timer = window.setTimeout(() => {
      setRevealedSteps((prev) => prev + 1);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [isSolvedStep, revealedSteps, currentQ]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ) return null;

  const handleSelectOption = (opt: TrailGridOption) => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(currentQ.explanationText);
      setIsSolvedStep(true);
      setRevealedSteps(1);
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
      setRevealedSteps(0);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("jejak-gerak-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:jejak-gerak-python:${gradeLevel}`,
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
    setRevealedSteps(0);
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

  const endPos = currentQ.pathCoords[currentQ.pathCoords.length - 1];

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-sky-50/70 to-emerald-50 p-3 shadow-sm">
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
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500"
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
                key={`jg-dot-${qIdx + 1}`}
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
            🤖
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Jejak Panah &amp; Gerak Grid!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan semua simulasi list, if, x/y &amp; modulo dengan{" "}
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
            {/* Panel Kiri: Visual Grid + Animated Red Arrow Trail */}
            {viewMode !== "python" && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-sm">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                  <span>x (kolom 0–{currentQ.size - 1}) • y (baris 0–{currentQ.size - 1})</span>
                  {currentQ.wrapAround && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                      Wrap-Around % {currentQ.size}
                    </span>
                  )}
                </div>

                <div className="relative overflow-hidden rounded-2xl border-2 border-blue-700 bg-white shadow-sm">
                  <div
                    className="grid divide-x-2 divide-y-2 divide-blue-700"
                    style={{
                      gridTemplateColumns: `repeat(${currentQ.size}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from(
                      { length: currentQ.size * currentQ.size },
                      (_, idx) => {
                        const y = Math.floor(idx / currentQ.size);
                        const x = idx % currentQ.size;
                        const isStart =
                          x === currentQ.start[0] && y === currentQ.start[1];
                        const isEnd =
                          isSolvedStep && x === endPos[0] && y === endPos[1];
                        const item = currentQ.cellItems[`${x},${y}`];
                        const cellCls =
                          currentQ.size === 4
                            ? "h-12 w-12 sm:h-14 sm:w-14"
                            : "h-14 w-14 sm:h-16 sm:w-16";

                        return (
                          <div
                            key={`cell-${x}-${y}`}
                            className={`relative flex items-center justify-center ${cellCls} ${
                              isEnd
                                ? "bg-emerald-100 ring-2 ring-inset ring-emerald-500"
                                : isStart
                                  ? "bg-amber-50"
                                  : "bg-white"
                            }`}
                          >
                            <span className="absolute top-0.5 left-1 font-mono text-[9px] font-bold text-slate-400">
                              {x},{y}
                            </span>
                            {isStart ? (
                              <span className="text-2xl">🤖</span>
                            ) : item ? (
                              <span className="text-2xl">{item}</span>
                            ) : null}
                          </div>
                        );
                      },
                    )}
                  </div>

                  {/* Animated Step-by-Step Red Arrow Overlay after solving */}
                  {isSolvedStep && revealedSteps > 0 && (
                    <svg
                      viewBox={`0 0 ${currentQ.size * 100} ${currentQ.size * 100}`}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      aria-hidden="true"
                    >
                      <defs>
                        <marker
                          id="jg-red-arrow"
                          markerWidth="6"
                          markerHeight="6"
                          refX="4"
                          refY="3"
                          orient="auto"
                        >
                          <path d="M0,0 L6,3 L0,6 Z" fill="#EF4444" />
                        </marker>
                      </defs>
                      {currentQ.pathCoords
                        .slice(0, revealedSteps)
                        .map(([x1, y1], sIdx) => {
                          const [x2, y2] = currentQ.pathCoords[sIdx + 1];
                          const isWrapJump =
                            Math.abs(x2 - x1) > 1 || Math.abs(y2 - y1) > 1;
                          return (
                            <line
                              key={`seg-${sIdx}`}
                              x1={x1 * 100 + 50}
                              y1={y1 * 100 + 50}
                              x2={x2 * 100 + 50}
                              y2={y2 * 100 + 50}
                              stroke="#EF4444"
                              strokeWidth="6"
                              strokeDasharray={isWrapJump ? "8 6" : undefined}
                              strokeLinecap="round"
                              markerEnd="url(#jg-red-arrow)"
                            />
                          );
                        })}
                    </svg>
                  )}
                </div>
              </div>
            )}

            {/* Panel Kanan: Kode Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>jejak_gerak.py</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                      {currentQ.stageLabel}
                    </span>
                  </div>

                  <div className="text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`jcl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.traceSteps.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Jejak Koordinat:
                      </div>
                      {currentQ.traceSteps.map((tr, tIdx) => (
                        <div key={`jtr-${tIdx}`}># {tr}</div>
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
