import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

interface DetektifBlokMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

type BlockShapeId = "T" | "Z" | "U" | "O" | "ZZ";
const ALL_SHAPES: BlockShapeId[] = ["T", "Z", "U", "O", "ZZ"];

const BLOCK_MATRICES: Record<BlockShapeId, { label: string; cells: number; matrix: number[][] }> = {
  T: {
    label: "Blok T",
    cells: 4,
    matrix: [
      [1, 1, 1],
      [0, 1, 0],
    ],
  },
  Z: {
    label: "Z Vertikal",
    cells: 4,
    matrix: [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  U: {
    label: "Blok U",
    cells: 5,
    matrix: [
      [1, 0, 1],
      [1, 1, 1],
    ],
  },
  O: {
    label: "Kotak 2×2",
    cells: 4,
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  ZZ: {
    label: "Zigzag Panjang",
    cells: 5,
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [1, 0, 0],
    ],
  },
};

const ARENA_BLOCKS_S2: { id: string; shape: BlockShapeId; offsetClass: string }[] = [
  { id: "b-0", shape: "T", offsetClass: "translate-y-0" },
  { id: "b-1", shape: "Z", offsetClass: "translate-y-1.5" },
  { id: "b-2", shape: "O", offsetClass: "-translate-y-1" },
  { id: "b-3", shape: "T", offsetClass: "translate-y-1" },
  { id: "b-4", shape: "ZZ", offsetClass: "-translate-y-0.5" },
  { id: "b-5", shape: "U", offsetClass: "translate-y-1.5" },
  { id: "b-6", shape: "Z", offsetClass: "-translate-y-1" },
  { id: "b-7", shape: "T", offsetClass: "translate-y-0.5" },
  { id: "b-8", shape: "ZZ", offsetClass: "translate-y-1" },
  { id: "b-9", shape: "O", offsetClass: "-translate-y-0.5" },
  { id: "b-10", shape: "U", offsetClass: "translate-y-1" },
  { id: "b-11", shape: "Z", offsetClass: "-translate-y-1" },
  { id: "b-12", shape: "T", offsetClass: "translate-y-0.5" },
];

function PolyominoGrid({
  shape,
  cellSizeClass = "size-3.5 sm:size-4",
  fillClass = "bg-[#111111]",
}: {
  shape: BlockShapeId;
  cellSizeClass?: string;
  fillClass?: string;
}) {
  const { matrix } = BLOCK_MATRICES[shape];
  const cols = matrix[0]?.length ?? 2;

  return (
    <div
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      className="inline-grid gap-[2px]"
    >
      {matrix.flatMap((row, rIdx) =>
        row.map((val, cIdx) => (
          <span
            key={`${rIdx}-${cIdx}`}
            className={`${cellSizeClass} rounded-[2px] ${
              val === 1 ? fillClass : "bg-transparent"
            }`}
          />
        )),
      )}
    </div>
  );
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

interface BlockOption {
  id: "a" | "b" | "c";
  label: string;
  shape?: BlockShapeId;
}

interface Stage1BlockQuestion {
  id: string;
  tierLabel: string;
  targetShape: BlockShapeId;
  badgeLabel: string;
  arenaBlocks: { id: string; shape: BlockShapeId; offsetClass: string }[];
  prompt: string;
  options: BlockOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
}

function makeNumericOptions(correct: number, spread: number, seed: number): {
  options: BlockOption[];
  correctOptionId: "a" | "b" | "c";
} {
  const d1 = correct - spread >= 1 ? correct - spread : correct + spread + 1;
  const d2 = correct + spread;
  const raw = shuffleDeterministic(
    [
      { label: String(correct), isCorrect: true },
      { label: String(d1), isCorrect: false },
      { label: String(d2 === d1 ? d2 + 1 : d2), isCorrect: false },
    ],
    seed,
  );
  const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
  let correctOptionId: "a" | "b" | "c" = "a";
  const options = raw.map((o, i) => {
    const id = ids[i];
    if (o.isCorrect) correctOptionId = id;
    return { id, label: o.label };
  });
  return { options, correctOptionId };
}

function build50BlockQuestions(grade: GradeLevel): Stage1BlockQuestion[] {
  const baseSeed = grade === "1-2" ? 1101 : grade === "3-4" ? 3104 : 5106;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1BlockQuestion[] = [];
  const offsets = [
    "translate-y-0",
    "translate-y-1",
    "-translate-y-1",
    "translate-y-0.5",
    "-translate-y-0.5",
  ];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1400) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 19;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 6-8 blok (2 jenis), target 2-4, pengecoh jelas (±2)
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 2);
        const targetShape = shapes[0];
        const otherShape = shapes[1];
        const count = seededInt(rng, 2, 4);
        const otherCount = seededInt(rng, 2, 4);
        const sig = `12-easy-${targetShape}-${count}-${otherShape}-${otherCount}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [...Array(count).fill(targetShape), ...Array(otherCount).fill(otherShape)],
          qSeed + 3,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(count, 2, qSeed + 7);

        seen.add(sig);
        list.push({
          id: `db-12-${index + 1}`,
          tierLabel: "Mudah",
          targetShape,
          badgeLabel: BLOCK_MATRICES[targetShape].label,
          arenaBlocks,
          prompt: `Ada berapa banyak ${BLOCK_MATRICES[targetShape].label} di arena ini?`,
          options,
          correctOptionId,
          hintText: "Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!",
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${count} ${BLOCK_MATRICES[targetShape].label}.`,
          didYouKnow: `Di komputer, menghitung blok yang sama memakai aturan == target!`,
          pythonToast: `jumlah(blok == "${targetShape}") == ${count} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 9-11 blok (3 jenis), target 2-5, pengecoh ±1
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 3);
        const targetShape = shapes[0];
        const count = seededInt(rng, 2, 5);
        const c1 = seededInt(rng, 2, 3);
        const c2 = seededInt(rng, 2, 3);
        const sig = `12-med-${targetShape}-${count}-${shapes[1]}-${c1}-${shapes[2]}-${c2}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(count).fill(targetShape),
            ...Array(c1).fill(shapes[1]),
            ...Array(c2).fill(shapes[2]),
          ],
          qSeed + 5,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(count, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `db-12-${index + 1}`,
          tierLabel: "Sedang",
          targetShape,
          badgeLabel: BLOCK_MATRICES[targetShape].label,
          arenaBlocks,
          prompt: `Ada berapa banyak ${BLOCK_MATRICES[targetShape].label} di arena ini?`,
          options,
          correctOptionId,
          hintText: "Ketuk setiap blok yang sama agar muncul angka hijau 1, 2, 3...",
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${count} ${BLOCK_MATRICES[targetShape].label}.`,
          didYouKnow: `Komputer memeriksa bentuk blok satu demi satu dengan perulangan!`,
          pythonToast: `jumlah(blok == "${targetShape}") == ${count} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): 2 langkah sederhana atau posisi target (?) "Blok apa yang jumlahnya N?"
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 3);
        const counts = shuffleDeterministic([2, 3, 5], qSeed + 2);
        const askSum = index % 2 === 0;
        const sig = `12-hard-${askSum ? "sum" : "which"}-${shapes.join("-")}-${counts.join("-")}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(counts[0]).fill(shapes[0]),
            ...Array(counts[1]).fill(shapes[1]),
            ...Array(counts[2]).fill(shapes[2]),
          ],
          qSeed + 7,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));

        if (askSum) {
          const total = counts[0] + counts[1];
          const { options, correctOptionId } = makeNumericOptions(total, 1, qSeed + 11);
          seen.add(sig);
          list.push({
            id: `db-12-${index + 1}`,
            tierLabel: "Tantangan • 2 Langkah",
            targetShape: shapes[0],
            badgeLabel: `${BLOCK_MATRICES[shapes[0]].label} + ${BLOCK_MATRICES[shapes[1]].label}`,
            arenaBlocks,
            prompt: `Berapa jumlah ${BLOCK_MATRICES[shapes[0]].label} + ${BLOCK_MATRICES[shapes[1]].label}?`,
            options,
            correctOptionId,
            hintText: `Hitung ${BLOCK_MATRICES[shapes[0]].label} dulu, lalu tambahkan dengan ${BLOCK_MATRICES[shapes[1]].label}!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! ${counts[0]} + ${counts[1]} = ${total}.`,
            didYouKnow: `Menggabungkan dua hitungan di Python memakai tanda +.`,
            pythonToast: `count("${shapes[0]}") + count("${shapes[1]}") == ${total} ✓`,
          });
        } else {
          const targetIdx = counts.indexOf(5);
          const targetShape = shapes[targetIdx];
          const rawOpts = shuffleDeterministic(
            shapes.map((sh, i) => ({
              shape: sh,
              label: BLOCK_MATRICES[sh].label,
              isCorrect: i === targetIdx,
            })),
            qSeed + 13,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, label: o.label, shape: o.shape };
          });
          seen.add(sig);
          list.push({
            id: `db-12-${index + 1}`,
            tierLabel: "Tantangan • Tebak Blok",
            targetShape,
            badgeLabel: "Jumlah = 5",
            arenaBlocks,
            prompt: "Blok mana yang jumlahnya tepat 5 buah di arena?",
            options,
            correctOptionId,
            hintText: "Hitung masing-masing blok di arena, cari yang jumlahnya 5!",
            okFeedback: `Hebat! Jawabanmu tepat sekali! ${BLOCK_MATRICES[targetShape].label} berjumlah 5.`,
            didYouKnow: `Mencari benda yang jumlahnya == 5 adalah dasar pencarian data!`,
            pythonToast: `cari_jumlah(5) == "${targetShape}" ✓`,
          });
        }
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 10-12 blok (3-4 jenis)
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 4);
        const targetShape = shapes[0];
        const count = seededInt(rng, 2, 5);
        const c1 = seededInt(rng, 2, 3);
        const c2 = seededInt(rng, 2, 3);
        const c3 = seededInt(rng, 1, 3);
        const sig = `34-easy-${targetShape}-${count}-${c1}-${c2}-${c3}-${shapes[1]}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(count).fill(targetShape),
            ...Array(c1).fill(shapes[1]),
            ...Array(c2).fill(shapes[2]),
            ...Array(c3).fill(shapes[3]),
          ],
          qSeed + 5,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(count, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `db-34-${index + 1}`,
          tierLabel: "Mudah",
          targetShape,
          badgeLabel: BLOCK_MATRICES[targetShape].label,
          arenaBlocks,
          prompt: `Temukan dan hitung jumlah ${BLOCK_MATRICES[targetShape].label} di arena!`,
          options,
          correctOptionId,
          hintText: "Ketuk setiap blok yang sama persis dengan target!",
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${count} ${BLOCK_MATRICES[targetShape].label}.`,
          didYouKnow: `jumlah(blok == "${targetShape}") == ${count}.`,
          pythonToast: `jumlah(blok == "${targetShape}") == ${count} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Hitungan berantai / gabungan 2 blok
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 4);
        const isSum = index % 2 === 0;
        const cA = seededInt(rng, 4, 6);
        const cB = seededInt(rng, 1, 3);
        const cC = seededInt(rng, 2, 3);
        const cD = seededInt(rng, 1, 3);
        const ans = isSum ? cA + cB : cA - cB;
        const sig = `34-med-${isSum ? "sum" : "diff"}-${shapes[0]}-${cA}-${shapes[1]}-${cB}-${cC}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(cA).fill(shapes[0]),
            ...Array(cB).fill(shapes[1]),
            ...Array(cC).fill(shapes[2]),
            ...Array(cD).fill(shapes[3]),
          ],
          qSeed + 5,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(ans, 1, qSeed + 11);

        seen.add(sig);
        list.push({
          id: `db-34-${index + 1}`,
          tierLabel: "Sedang • 2 Blok",
          targetShape: shapes[0],
          badgeLabel: `${BLOCK_MATRICES[shapes[0]].label} & ${BLOCK_MATRICES[shapes[1]].label}`,
          arenaBlocks,
          prompt: isSum
            ? `Berapa jumlah ${BLOCK_MATRICES[shapes[0]].label} + ${BLOCK_MATRICES[shapes[1]].label}?`
            : `Berapa selisih ${BLOCK_MATRICES[shapes[0]].label} dikurangi ${BLOCK_MATRICES[shapes[1]].label}?`,
          options,
          correctOptionId,
          hintText: `Hitung ${BLOCK_MATRICES[shapes[0]].label} (${cA}), lalu hitung ${BLOCK_MATRICES[shapes[1]].label}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${cA} ${isSum ? "+" : "-"} ${cB} = ${ans}.`,
          didYouKnow: `count("${shapes[0]}") ${isSum ? "+" : "-"} count("${shapes[1]}") == ${ans}.`,
          pythonToast: `count("${shapes[0]}") ${isSum ? "+" : "-"} count("${shapes[1]}") == ${ans} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Syarat BUKAN
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 4);
        const excludeShape = shapes[0];
        const exCount = seededInt(rng, 2, 4);
        const c1 = seededInt(rng, 2, 4);
        const c2 = seededInt(rng, 2, 4);
        const c3 = seededInt(rng, 2, 3);
        const notCount = c1 + c2 + c3;
        const sig = `34-hard-not-${excludeShape}-${exCount}-${c1}-${c2}-${c3}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(exCount).fill(excludeShape),
            ...Array(c1).fill(shapes[1]),
            ...Array(c2).fill(shapes[2]),
            ...Array(c3).fill(shapes[3]),
          ],
          qSeed + 7,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(notCount, 2, qSeed + 13);

        seen.add(sig);
        list.push({
          id: `db-34-${index + 1}`,
          tierLabel: "Tantangan • BUKAN",
          targetShape: excludeShape,
          badgeLabel: `Bukan ${BLOCK_MATRICES[excludeShape].label}`,
          arenaBlocks,
          prompt: `Berapa banyak blok yang BUKAN ${BLOCK_MATRICES[excludeShape].label}?`,
          options,
          correctOptionId,
          hintText: `Abaikan ${BLOCK_MATRICES[excludeShape].label}, lalu hitung semua blok lainnya!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${notCount} blok yang BUKAN ${BLOCK_MATRICES[excludeShape].label}.`,
          didYouKnow: `len([b for b in arena if b != "${excludeShape}"]) == ${notCount}.`,
          pythonToast: `count(blok != "${excludeShape}") == ${notCount} ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        // Soal 1-15 (Mudah): 13-15 blok (5 jenis)
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed);
        const targetShape = shapes[0];
        const count = seededInt(rng, 3, 5);
        const counts = [count, seededInt(rng, 2, 3), seededInt(rng, 2, 3), seededInt(rng, 2, 3), seededInt(rng, 2, 3)];
        const sig = `56-easy-${targetShape}-${counts.join("-")}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          shapes.flatMap((sh, i) => Array(counts[i]).fill(sh)),
          qSeed + 5,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(count, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `db-56-${index + 1}`,
          tierLabel: "Mudah • 5 Bentuk",
          targetShape,
          badgeLabel: BLOCK_MATRICES[targetShape].label,
          arenaBlocks,
          prompt: `Hitung tepat jumlah ${BLOCK_MATRICES[targetShape].label} di arena padat ini!`,
          options,
          correctOptionId,
          hintText: "Ketuk setiap target satu per satu supaya tidak salah hitung!",
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${count} ${BLOCK_MATRICES[targetShape].label}.`,
          didYouKnow: `jumlah(blok == "${targetShape}") == ${count}.`,
          pythonToast: `jumlah(blok == "${targetShape}") == ${count} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Pengecekan silang dua kondisi (BUKAN A dan BUKAN B)
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 4);
        const ex1 = shapes[0];
        const ex2 = shapes[1];
        const cEx1 = seededInt(rng, 2, 3);
        const cEx2 = seededInt(rng, 2, 3);
        const cKeep1 = seededInt(rng, 2, 4);
        const cKeep2 = seededInt(rng, 2, 4);
        const ans = cKeep1 + cKeep2;
        const sig = `56-med-${ex1}-${ex2}-${cEx1}-${cEx2}-${cKeep1}-${cKeep2}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(cEx1).fill(ex1),
            ...Array(cEx2).fill(ex2),
            ...Array(cKeep1).fill(shapes[2]),
            ...Array(cKeep2).fill(shapes[3]),
          ],
          qSeed + 7,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(ans, 1, qSeed + 11);

        seen.add(sig);
        list.push({
          id: `db-56-${index + 1}`,
          tierLabel: "Sedang • 2 Syarat",
          targetShape: shapes[2],
          badgeLabel: `Bukan ${ex1} & Bukan ${ex2}`,
          arenaBlocks,
          prompt: `Berapa blok yang BUKAN ${BLOCK_MATRICES[ex1].label} DAN BUKAN ${BLOCK_MATRICES[ex2].label}?`,
          options,
          correctOptionId,
          hintText: `Singkirkan ${BLOCK_MATRICES[ex1].label} dan ${BLOCK_MATRICES[ex2].label}, lalu hitung sisanya!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! Ada ${ans} blok yang memenuhi kedua syarat.`,
          didYouKnow: `(blok != "${ex1}") and (blok != "${ex2}") bernilai True sebanyak ${ans} kali.`,
          pythonToast: `count(b not in ("${ex1}", "${ex2}")) == ${ans} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Multi-langkah (total kotak hitam penyusun blok target, atau GENAP DAN > 2)
        const shapes = shuffleDeterministic(ALL_SHAPES, qSeed).slice(0, 3);
        const targetShape = shapes[0];
        const count = seededInt(rng, 2, 4);
        const totalBlackSquares = count * BLOCK_MATRICES[targetShape].cells;
        const c1 = seededInt(rng, 2, 3);
        const c2 = seededInt(rng, 2, 3);
        const sig = `56-hard-${targetShape}-${count}-${c1}-${c2}`;
        if (seen.has(sig)) continue;

        const raw = shuffleDeterministic(
          [
            ...Array(count).fill(targetShape),
            ...Array(c1).fill(shapes[1]),
            ...Array(c2).fill(shapes[2]),
          ],
          qSeed + 9,
        );
        const arenaBlocks = raw.map((sh, k) => ({
          id: `b-${index}-${k}`,
          shape: sh,
          offsetClass: offsets[k % offsets.length],
        }));
        const { options, correctOptionId } = makeNumericOptions(
          totalBlackSquares,
          BLOCK_MATRICES[targetShape].cells,
          qSeed + 15,
        );

        seen.add(sig);
        list.push({
          id: `db-56-${index + 1}`,
          tierLabel: "Tantangan • Multi-Langkah",
          targetShape,
          badgeLabel: `Total Kotak ${BLOCK_MATRICES[targetShape].label}`,
          arenaBlocks,
          prompt: `Hitung jumlah ${BLOCK_MATRICES[targetShape].label}, lalu kalikan dengan jumlah kotak hitam penyusunnya!`,
          options,
          correctOptionId,
          hintText: `Ada ${count} ${BLOCK_MATRICES[targetShape].label}, masing-masing tersusun dari ${BLOCK_MATRICES[targetShape].cells} kotak hitam!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${count} × ${BLOCK_MATRICES[targetShape].cells} = ${totalBlackSquares} kotak hitam.`,
          didYouKnow: `count("${targetShape}") * ${BLOCK_MATRICES[targetShape].cells} == ${totalBlackSquares}.`,
          pythonToast: `count("${targetShape}") * ${BLOCK_MATRICES[targetShape].cells} == ${totalBlackSquares} ✓`,
        });
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2: Cek Fakta & Negasi (5 Soal)
 * ========================================================================== */
interface BlockStage2Question {
  id: string;
  tag: string;
  prompt: string;
  hintShapes?: BlockShapeId[];
  choices: Array<{ id: string; label: string; shape?: BlockShapeId }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildBlockStage2Questions(grade: GradeLevel): BlockStage2Question[] {
  const isBasic = grade === "1-2";
  const isUpper = grade === "5-6";
  return [
    {
      id: "db-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Pada arena acuan, terdapat 3 buah blok Z Vertikal."
        : isBasic
          ? "Benar atau Salah: Ada 4 buah Blok T di gambar ini?"
          : "Cek Fakta: Pada arena acuan, terdapat 4 buah blok T.",
      hintShapes: isUpper ? ["Z"] : ["T"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Hebat! Ada tepat 3 blok Z Vertikal di dalam arena acuan."
        : "✓ Hebat! Ada tepat 4 blok T di dalam arena acuan.",
      didYouKnow: 'Pengecekan seperti ini di Python ditulis: jumlah(blok == "T") == 4 (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "db-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Ada 2 Kotak 2×2 DAN 2 Blok U?"
        : "Cek Fakta Ganda: Terdapat 2 buah Kotak 2×2 DAN 2 buah Blok U di dalam arena.",
      hintShapes: ["O", "U"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Kotak 2×2 ada 2 DAN Blok U ada 2.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua syaratnya sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "db-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana blok yang jumlahnya BUKAN 2?"
        : "Pilih blok yang jumlahnya BUKAN 2 buah di arena!",
      hintShapes: ["T"],
      choices: [
        { id: "a", label: "Blok U", shape: "U" },
        { id: "b", label: "Kotak 2×2", shape: "O" },
        { id: "c", label: "Blok T", shape: "T" },
      ],
      correctId: "c",
      okFeedback: "✓ Hebat! Blok T berjumlah 4 buah, jadi BUKAN 2 buah.",
      didYouKnow: "Kata BUKAN dalam koding ditulis !=, misalnya jumlah != 2.",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "db-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Zigzag Panjang TIDAK lebih banyak dari Blok T?"
        : "Pernyataan: Blok Zigzag Panjang TIDAK lebih banyak daripada Blok T.",
      hintShapes: ["ZZ", "T"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Zigzag Panjang ada 2, sedangkan Blok T ada 4 (2 tidak > 4).",
      didYouKnow: "Membandingkan dua jumlah (2 <= 4) sering digunakan di program komputer!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "db-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana blok yang BUKAN Kotak 2×2, tapi jumlahnya 3?"
        : "Pilih blok yang BUKAN berbentuk Kotak 2×2, TETAPI jumlahnya di arena sama dengan 3!",
      hintShapes: ["Z"],
      choices: [
        { id: "a", label: "Kotak 2×2", shape: "O" },
        { id: "b", label: "Z Vertikal", shape: "Z" },
        { id: "c", label: "Blok T", shape: "T" },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Z Vertikal bukan Kotak 2×2 DAN jumlahnya tepat 3 buah.",
      didYouKnow: 'Kita baru saja memakai dua aturan sekaligus: bentuk != "O" and jumlah == 3!',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Detektif Blok Cepat! 🧩 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface BlockBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  targetShape?: BlockShapeId;
  arenaBlocks?: { id: string; shape: BlockShapeId }[];
  hintText?: string;
  options: Array<{ id: string; label: string; shape?: BlockShapeId; isCorrect: boolean }>;
}

function buildBlockBonusChallenges(): BlockBonusChallenge[] {
  const rng = createSeededRng(1010);
  const challenges: BlockBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat (ketuk blok yang sama persis dengan target)
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_SHAPES, 9400 + i * 17).slice(0, 3);
    const targetShape = shapes[0];
    const options = shuffleDeterministic(
      shapes.map((sh, idx2) => ({
        id: `r1-${i}-${idx2}`,
        label: BLOCK_MATRICES[sh].label,
        shape: sh,
        isCorrect: idx2 === 0,
      })),
      9420 + i,
    );
    challenges.push({
      id: `bb-1-${i + 1}`,
      round: 1,
      prompt: `Ketuk blok yang SAMA PERSIS dengan ${BLOCK_MATRICES[targetShape].label}!`,
      targetShape,
      options,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat (BENAR / SALAH untuk fakta visual singkat)
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_SHAPES, 9500 + i * 19).slice(0, 3);
    const targetShape = shapes[0];
    const actualCount = seededInt(rng, 2, 4);
    const isFactTrue = i % 2 === 0;
    const claimedCount = isFactTrue ? actualCount : actualCount + 1;
    const raw = shuffleDeterministic(
      [
        ...Array(actualCount).fill(targetShape),
        ...Array(2).fill(shapes[1]),
        ...Array(2).fill(shapes[2]),
      ],
      9520 + i,
    );
    challenges.push({
      id: `bb-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Ada ${claimedCount} buah ${BLOCK_MATRICES[targetShape].label} di kotak?`,
      targetShape,
      arenaBlocks: raw.map((sh, idx2) => ({ id: `bb2-${i}-${idx2}`, shape: sh })),
      options: [
        { id: "true", label: "BENAR", isCorrect: isFactTrue },
        { id: "false", label: "SALAH", isCorrect: !isFactTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur (1 dari 4 kartu besar + tombol Petunjuk 💡)
  for (let i = 0; i < 5; i++) {
    const shapes = shuffleDeterministic(ALL_SHAPES, 9600 + i * 23).slice(0, 4);
    const counts = shuffleDeterministic([1, 2, 3, 5], 9620 + i);
    const askMost = i % 2 === 0;
    const winnerVal = askMost ? 5 : 1;
    const raw = shuffleDeterministic(
      shapes.flatMap((sh, idx2) => Array(counts[idx2]).fill(sh)),
      9640 + i,
    );
    const options = shuffleDeterministic(
      shapes.map((sh, idx2) => ({
        id: `r3-${i}-${idx2}`,
        label: BLOCK_MATRICES[sh].label,
        shape: sh,
        isCorrect: counts[idx2] === winnerVal,
      })),
      9660 + i,
    );
    challenges.push({
      id: `bb-3-${i + 1}`,
      round: 3,
      prompt: askMost
        ? "Pilih blok yang jumlahnya PALING BANYAK di kotak!"
        : "Pilih blok yang jumlahnya PALING SEDIKIT di kotak!",
      arenaBlocks: raw.map((sh, idx2) => ({ id: `bb3-${i}-${idx2}`, shape: sh })),
      hintText: askMost
        ? "Hitung masing-masing dari 4 blok di atas, cari yang paling banyak (5 buah)!"
        : "Cari blok yang hanya muncul 1 kali di kotak!",
      options,
    });
  }

  return challenges;
}

const CONFETTI_PIECES = [
  { left: "10%", color: "#f59e0b", delay: "0s" },
  { left: "24%", color: "#10b981", delay: "0.15s" },
  { left: "40%", color: "#3b82f6", delay: "0.08s" },
  { left: "58%", color: "#ec4899", delay: "0.22s" },
  { left: "74%", color: "#8b5cf6", delay: "0.12s" },
  { left: "88%", color: "#f97316", delay: "0.25s" },
];

function DetektifBlokBonusGame({
  soundMuted,
  onBurst,
  onCelebrate,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onCelebrate: () => void;
  onBackToMission: () => void;
}) {
  const { prefersReducedMotion } = useAnimation3D();
  const challenges = useMemo(() => buildBlockBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const ch = challenges[step];
  if (!ch) return null;

  const handleTapOption = (opt: { id: string; isCorrect: boolean }) => {
    if (solved) return;
    if (opt.isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setSolved(true);
      setPickedId(opt.id);
      playStreakChimeSound(soundMuted, nextStreak);
      onBurst();
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongId(opt.id);
      window.setTimeout(() => setWrongId((prev) => (prev === opt.id ? null : prev)), 320);
    }
  };

  const handleNext = () => {
    setShowHint(false);
    if (step + 1 >= challenges.length) {
      const finalScore = Math.max(score, 600);
      saveGameBestScore("detektif-blok", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedId(null);
      setWrongId(null);
      setSolved(false);
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`bb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-100 text-3xl shadow-xs">
            🧩
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Detektif Blok Cepat Selesai!
          </h3>
          <p className="text-xs font-bold text-slate-600 sm:text-sm">
            Kamu menyelesaikan semua 3 ronde dengan skor{" "}
            <span className="font-black text-emerald-700">{score}</span>!
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setStep(0);
                setScore(0);
                setStreak(0);
                setPickedId(null);
                setWrongId(null);
                setSolved(false);
                setFinished(false);
                setShowHint(false);
              }}
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-4 py-2 text-sm font-extrabold text-white"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onBackToMission}
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2 text-sm font-extrabold text-white"
            >
              Kembali ke Misi
            </button>
          </div>
        </div>
      </div>
    );
  }

  const roundTitle =
    ch.round === 1
      ? "Ronde 1 • Cocok Cepat"
      : ch.round === 2
        ? "Ronde 2 • Detektif Cepat"
        : "Ronde 3 • Tantangan Campur";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">{roundTitle}</span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-700 ring-1 ring-orange-200">
            <Flame className="mr-1 inline size-3.5" />
            {streak}
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-200">
            Skor {score}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {step + 1} / {challenges.length}
          </span>
        </div>
      </div>

      <div className="space-y-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-black text-slate-900 sm:text-base">{ch.prompt}</p>
          {ch.hintText && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs font-extrabold text-amber-800 hover:bg-amber-50"
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              Petunjuk 💡
            </button>
          )}
        </div>

        {showHint && ch.hintText && (
          <div className="animate-slide-fade-in rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
            {ch.hintText}
          </div>
        )}

        {ch.round === 1 && ch.targetShape && (
          <div className="mx-auto inline-flex flex-col items-center gap-2 rounded-2xl border-2 border-indigo-300 bg-white px-6 py-4 shadow-xs">
            <span className="text-[11px] font-black uppercase tracking-wide text-indigo-700">
              TARGET
            </span>
            <PolyominoGrid shape={ch.targetShape} cellSizeClass="size-5 sm:size-6" />
          </div>
        )}

        {ch.arenaBlocks && (
          <div className="mx-auto flex w-full max-w-md flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3">
            {ch.arenaBlocks.map((blk) => (
              <div key={blk.id} className="p-1">
                <PolyominoGrid shape={blk.shape} cellSizeClass="size-2.5 sm:size-3" />
              </div>
            ))}
          </div>
        )}

        <div
          className={`grid w-full min-w-0 gap-2.5 ${
            ch.round === 2
              ? "grid-cols-2"
              : ch.round === 3
                ? "grid-cols-2 sm:grid-cols-4"
                : "grid-cols-3"
          }`}
        >
          {ch.options.map((opt) => {
            const isPicked = pickedId === opt.id;
            const isWrong = wrongId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={solved}
                onClick={() => handleTapOption(opt)}
                className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-xs font-extrabold transition-all sm:text-sm ${
                  isPicked
                    ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                    : isWrong
                      ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                      : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-indigo-400 active:scale-95"
                }`}
              >
                {isPicked && !prefersReducedMotion && (
                  <span
                    aria-hidden="true"
                    className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                  />
                )}
                {opt.shape && <PolyominoGrid shape={opt.shape} cellSizeClass="size-3.5 sm:size-4" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {solved && (
        <div className="animate-slide-fade-in">
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
          >
            {step + 1 >= challenges.length ? "Lihat Hasil Detektif Blok! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: DetektifBlokMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function DetektifBlokMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: DetektifBlokMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50BlockQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildBlockStage2Questions(gradeLevel), [gradeLevel]);
  const stage1Count = stage1Questions.length;
  const totalRounds = Math.ceil(stage1Count / QUESTIONS_PER_ROUND);

  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [showBonusTab, setShowBonusTab] = useState(false);

  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [s2Shaking, setS2Shaking] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [arenaCollapsed, setArenaCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:detektif-blok:solved:${gradeLevel}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const countedCorrectRef = useRef<Set<string>>(new Set());

  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["detektif-blok"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:detektif-blok:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const registerCorrect = (questionId: string, isFinalCelebration: boolean, isStage1: boolean) => {
    if (isStage1) {
      setSolvedS1Ids((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
    }
    if (!countedCorrectRef.current.has(questionId)) {
      countedCorrectRef.current.add(questionId);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const nextScore = score + 100 * Math.min(5, nextStreak);
      setScore(nextScore);
      playStreakChimeSound(soundMuted, nextStreak);
      const saved = saveGameBestScore("detektif-blok", nextScore);
      setBestScore(saved.bestScore);
    } else {
      playStreakChimeSound(soundMuted, Math.max(1, streak));
    }

    if (isFinalCelebration) {
      setCelebrateKey((k) => k + 1);
    } else {
      setBurstKey((k) => k + 1);
    }
  };

  const handleToggleBlock = (blockId: string) => {
    if (!stage2Mode && status === "correct") return;
    if (stage2Mode && s2Status === "correct") return;
    if (markedIds.includes(blockId)) {
      playNodeClickSound(soundMuted);
      setMarkedIds((prev) => prev.filter((id) => id !== blockId));
    } else {
      const nextCount = markedIds.length + 1;
      playStreakChimeSound(soundMuted, nextCount);
      setMarkedIds((prev) => [...prev, blockId]);
    }
  };

  const jumpToRound = (roundIdx: number) => {
    setShowBonusTab(false);
    setStage2Mode(false);
    setIdx(roundIdx * QUESTIONS_PER_ROUND);
    setSelectedId(null);
    setStatus("idle");
    setShowHint(false);
    setMarkedIds([]);
  };

  const q = stage1Questions[idx];
  const currentRoundIdx = Math.floor(idx / QUESTIONS_PER_ROUND);
  const isLastS1 = idx === stage1Count - 1;
  const solvedCount = solvedS1Ids.length;
  const progressPct = Math.round((solvedCount / stage1Count) * 100);

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (!q || status === "correct") return;
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      setStatus("correct");
      registerCorrect(q.id, isLastS1, true);
    } else {
      playSoftBoopSound(soundMuted);
      setStatus("wrong");
      setStreak(0);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 320);
    }
  };

  const handleNextOrFinish = () => {
    setShowHint(false);
    setMarkedIds([]);
    if (isLastS1) {
      const saved = saveGameBestScore("detektif-blok", score);
      setBestScore(saved.bestScore);
      setStage2Mode(true);
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const q2 = stage2Questions[s2Idx];
  const isLastS2 = s2Idx === stage2Questions.length - 1;

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-0.5 sm:p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 w-full min-w-0 space-y-3.5">
        {/* Stage & Bonus Game Stepper */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              setStage2Mode(false);
              setShowHint(false);
              setMarkedIds([]);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && !stage2Mode
                ? "border-amber-400 bg-amber-100 text-amber-900 ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Blok
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              setStage2Mode(true);
              setS2Idx(0);
              setS2Selected(null);
              setS2Status("idle");
              setShowHint(false);
              setMarkedIds([]);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && stage2Mode
                ? "border-purple-400 bg-purple-100 text-purple-900 ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(true);
              setShowHint(false);
              setMarkedIds([]);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              showBonusTab
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 ring-2 ring-indigo-200"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            🎮 Game Bonus
          </button>
        </div>

        {showBonusTab ? (
          <DetektifBlokBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onCelebrate={() => setCelebrateKey((k) => k + 1)}
            onBackToMission={() => setShowBonusTab(false)}
          />
        ) : stage2Mode && q2 ? (
          <div className="space-y-3.5 sm:space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                  Tahap 2 • {q2.tag}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                      streak > 1
                        ? "bg-orange-50 text-orange-700 ring-orange-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                    }`}
                  >
                    <Flame className="size-3.5" />
                    {streak}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
                    {s2Idx + 1} / {stage2Questions.length}
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
                <div
                  style={{
                    width: `${Math.round(
                      ((s2Idx + (s2Status === "correct" ? 1 : 0)) / stage2Questions.length) * 100,
                    )}%`,
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-emerald-500 transition-all duration-500 ease-out"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">
                  Ketuk blok untuk menandai hitungan (1, 2, 3...)
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                    showHint
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                  }`}
                >
                  <Lightbulb className="size-3.5 text-amber-500" />
                  {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
                </button>
              </div>

              {showHint && (
                <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!</span>
                </div>
              )}

              <div className="mx-auto flex w-full max-w-md flex-wrap items-center justify-center gap-2.5 overflow-visible rounded-2xl border border-purple-200 bg-white p-3 shadow-xs">
                {ARENA_BLOCKS_S2.map((blk) => {
                  const s2Id = `s2-${blk.id}`;
                  const markIdx = markedIds.indexOf(s2Id);
                  const isHinted = showHint && q2.hintShapes?.includes(blk.shape);
                  return (
                    <button
                      key={s2Id}
                      type="button"
                      disabled={s2Status === "correct"}
                      onClick={() => handleToggleBlock(s2Id)}
                      className={`relative flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center overflow-visible rounded-xl p-1.5 transition active:scale-95 ${
                        blk.offsetClass
                      } ${
                        isHinted
                          ? `bg-amber-50 ring-2 ring-amber-400 ${prefersReducedMotion ? "" : "animate-pulse"}`
                          : markIdx >= 0
                            ? "bg-emerald-50 ring-2 ring-emerald-400"
                            : "hover:bg-slate-100"
                      }`}
                    >
                      <PolyominoGrid shape={blk.shape} cellSizeClass="size-2.5 sm:size-3" />
                      {markIdx >= 0 && (
                        <span className="animate-pop-in absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-white">
                          {markIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {markedIds.length > 0 && s2Status !== "correct" && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200">
                  <span>Sudah diketuk: {markedIds.length}</span>
                  <button
                    type="button"
                    onClick={() => setMarkedIds([])}
                    className="cursor-pointer font-extrabold underline hover:text-emerald-950"
                  >
                    Reset Tanda
                  </button>
                </div>
              )}

              <div key={q2.id} className="animate-slide-fade-in">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
              </div>
            </div>

            <div
              key={`${q2.id}-choices`}
              className={`animate-slide-fade-in grid gap-3 ${
                q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
              }`}
            >
              {q2.choices.map((ch) => {
                const isSelected = s2Selected === ch.id;
                const isCorrect = s2Status === "correct" && ch.id === q2.correctId;
                const isWrong = s2Status === "wrong" && isSelected;
                const isShaking = s2Shaking === ch.id;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={s2Status === "correct"}
                    onClick={() => {
                      setS2Selected(ch.id);
                      if (ch.id === q2.correctId) {
                        setS2Status("correct");
                        registerCorrect(q2.id, isLastS2, false);
                      } else {
                        playSoftBoopSound(soundMuted);
                        setS2Status("wrong");
                        setStreak(0);
                        setS2Shaking(ch.id);
                        onWrongAttempt();
                        window.setTimeout(() => {
                          setS2Shaking((prev) => (prev === ch.id ? null : prev));
                        }, 320);
                      }
                    }}
                    className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all duration-200 ${
                      isCorrect
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                        : isWrong
                          ? "border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                          : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-purple-400 active:scale-95"
                    } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                  >
                    {isCorrect && !prefersReducedMotion && (
                      <span
                        aria-hidden="true"
                        className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                      />
                    )}
                    {ch.shape && <PolyominoGrid shape={ch.shape} cellSizeClass="size-3.5" />}
                    <div className="flex items-center gap-1.5">
                      {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                      {ch.id === "false" && <X className="size-4 text-rose-600" />}
                      <span>{ch.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {s2Status === "correct" && (
              <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold sm:text-sm">{q2.okFeedback}</p>
                  {isLastS2 && (
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map((sIdx) => (
                        <span
                          key={`db-s2-star-${sIdx}`}
                          style={{ animationDelay: `${sIdx * 0.16}s` }}
                          className="animate-star-reveal text-lg"
                        >
                          ⭐
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                  <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                  {q2.didYouKnow}
                </div>
              </div>
            )}
            {s2Status === "wrong" && (
              <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
                <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                <p>{q2.badFeedback}</p>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {s2Status === "correct" ? (
                isLastS2 ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        playNodeClickSound(soundMuted);
                        setShowBonusTab(true);
                      }}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      <Gamepad2 className="size-4" />
                      Main Game Bonus 🎮
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const bonus = gradeLevel === "5-6" ? 150 : 0;
                        const finalScore = Math.max(score, 500) + bonus;
                        const saved = saveGameBestScore("detektif-blok", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:detektif-blok:stage2:${gradeLevel}`,
                            JSON.stringify({ done: true, score: finalScore }),
                          );
                        } catch {
                          // Ignore storage errors
                        }
                        onAllSolved();
                      }}
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
                    >
                      Lanjut ➡️
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowHint(false);
                      setMarkedIds([]);
                      setS2Idx((i) => i + 1);
                      setS2Selected(null);
                      setS2Status("idle");
                    }}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                  >
                    Lanjut Soal Berikutnya
                    <ChevronRight className="size-4" />
                  </button>
                )
              ) : s2Status === "wrong" ? (
                <button
                  type="button"
                  onClick={() => {
                    setS2Selected(null);
                    setS2Status("idle");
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
        ) : q ? (
          <>
            {/* Round Switcher (10 Ronde × 5 Soal) */}
            <div className="space-y-2 rounded-2xl border border-amber-100 bg-amber-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span className="rounded-full bg-amber-600 px-3 py-1 text-white">
                  Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                  {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                  {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-amber-900 ring-1 ring-amber-200">
                  {solvedCount} / {stage1Count} Selesai
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: totalRounds }, (_, r) => {
                  const rItems = stage1Questions.slice(
                    r * QUESTIONS_PER_ROUND,
                    (r + 1) * QUESTIONS_PER_ROUND,
                  );
                  const rDone = rItems.every((it) => solvedS1Ids.includes(it.id));
                  return (
                    <button
                      key={`db-rnd-${r}`}
                      type="button"
                      onClick={() => jumpToRound(r)}
                      className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        currentRoundIdx === r
                          ? "bg-amber-600 text-white shadow-xs"
                          : rDone
                            ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                            : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      R{r + 1} {rDone ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Progress & Score Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
                  {idx + 1}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
                  {q.tierLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                    streak > 1
                      ? "bg-orange-50 text-orange-700 ring-orange-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  <Flame className="size-3.5" />
                  {streak}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700 ring-1 ring-indigo-200">
                  <Sparkles className="size-3.5" />
                  {score}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">
                  <Trophy className="size-3.5 text-amber-500" />
                  Best {Math.max(bestScore, score)}
                </span>
              </div>
            </div>

            {/* Gradient Progress Bar */}
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
              />
            </div>

            {/* Block Arena */}
            <div className="space-y-2.5 rounded-3xl border-2 border-slate-800 bg-white p-2.5 shadow-sm sm:space-y-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-950 ${
                    !prefersReducedMotion && status !== "correct" ? "animate-target-pulse-glow" : ""
                  }`}
                >
                  <span>CARI BLOK:</span>
                  <PolyominoGrid shape={q.targetShape} cellSizeClass="size-3" />
                  <span>{q.badgeLabel}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setArenaCollapsed((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 md:hidden"
                  >
                    {arenaCollapsed ? "Lihat Acuan ▾" : "Sembunyikan ▴"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition sm:text-xs ${
                      showHint
                        ? "border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-200"
                        : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                    }`}
                  >
                    <Lightbulb className="size-3.5 text-amber-500" />
                    {showHint ? "Tutup Petunjuk" : "Petunjuk 💡"}
                  </button>
                </div>
              </div>

              {showHint && (
                <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>{q.hintText}</span>
                </div>
              )}

              <div
                className={`mx-auto w-full max-w-[340px] flex-wrap items-center justify-center gap-2.5 overflow-visible sm:max-w-[520px] sm:gap-4 ${
                  arenaCollapsed ? "hidden md:flex" : "flex"
                }`}
              >
                {q.arenaBlocks.map((blk) => {
                  const markIdx = markedIds.indexOf(blk.id);
                  const isSolvedTarget = status === "correct" && blk.shape === q.targetShape;
                  const isHintTarget = showHint && blk.shape === q.targetShape;

                  return (
                    <button
                      key={blk.id}
                      type="button"
                      disabled={status === "correct"}
                      onClick={() => handleToggleBlock(blk.id)}
                      aria-label={`Blok ${BLOCK_MATRICES[blk.shape].label}`}
                      className={`relative flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center overflow-visible rounded-2xl p-2 transition active:scale-95 ${
                        blk.offsetClass
                      } ${
                        isSolvedTarget
                          ? "animate-pop-in bg-emerald-50 ring-3 ring-emerald-500"
                          : isHintTarget
                            ? `bg-amber-50 ring-2 ring-amber-400 ${prefersReducedMotion ? "" : "animate-pulse"}`
                            : markIdx >= 0
                              ? "bg-emerald-50 ring-2 ring-emerald-400"
                              : "hover:bg-slate-100"
                      }`}
                    >
                      <PolyominoGrid shape={blk.shape} cellSizeClass="size-3.5 sm:size-4" />
                      {markIdx >= 0 && !isSolvedTarget && (
                        <span className="animate-pop-in absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-white">
                          {markIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {markedIds.length > 0 && status !== "correct" && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200">
                  <span>Sudah diketuk: {markedIds.length}</span>
                  <button
                    type="button"
                    onClick={() => setMarkedIds([])}
                    className="cursor-pointer font-extrabold underline hover:text-emerald-950"
                  >
                    Reset Tanda
                  </button>
                </div>
              )}
            </div>

            <div key={q.id} className="animate-slide-fade-in space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q.prompt}</p>
              </div>

              <div
                className={`grid w-full min-w-0 ${
                  q.options.some((o) => Boolean(o.shape))
                    ? "grid-cols-1 gap-2.5 sm:grid-cols-3"
                    : "grid-cols-3 gap-2.5 sm:gap-3"
                }`}
              >
                {q.options.map((opt) => {
                  const isSelected = selectedId === opt.id;
                  const isCorrect = status === "correct" && opt.id === q.correctOptionId;
                  const isWrong = status === "wrong" && isSelected;
                  const isShaking = shakingOpt === opt.id;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={status === "correct"}
                      onClick={() => handleChoose(opt.id)}
                      className={`relative flex min-h-[88px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-[5px] px-2 py-2.5 shadow-sm transition-all duration-200 ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                          : isWrong
                            ? "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200"
                            : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-1 hover:border-indigo-400 hover:shadow-md active:scale-95 active:border-b-2"
                      } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                    >
                      {isCorrect && !prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                        />
                      )}

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-extrabold uppercase ${
                            isCorrect
                              ? "bg-emerald-500 text-white"
                              : isWrong
                                ? "bg-rose-500 text-white"
                                : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {opt.id}
                        </span>
                        {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                      </div>

                      {opt.shape && <PolyominoGrid shape={opt.shape} cellSizeClass="size-3.5" />}
                      <span
                        className={`font-black text-slate-900 ${
                          opt.shape ? "text-xs" : "font-mono text-xl"
                        }`}
                      >
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {status === "correct" && (
                <div className="animate-slide-fade-in space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                  <p className="text-xs font-extrabold sm:text-sm">{q.okFeedback}</p>
                  {isBasic ? (
                    <div className="rounded-xl border border-emerald-200 bg-white/85 p-2.5 text-xs font-semibold text-slate-700">
                      <span className="font-black text-emerald-800">Tahukah Kamu? 💡 </span>
                      {q.didYouKnow}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                      {q.pythonToast}
                    </p>
                  )}
                </div>
              )}

              {status === "wrong" && (
                <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900 sm:text-sm">
                  <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  <p>Hampir benar! Coba cek lagi pelan-pelan ya.</p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              {status === "correct" ? (
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  {isLastS1 ? (
                    <>
                      <Sparkles className="size-4" />
                      Lanjut ke Tahap 2!
                    </>
                  ) : (
                    <>
                      Lanjut Soal Berikutnya
                      <ChevronRight className="size-4" />
                    </>
                  )}
                </button>
              ) : status === "wrong" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setStatus("idle");
                  }}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  <RotateCcw className="size-4" />
                  Pilih Lagi
                </button>
              ) : (
                <p className="text-center text-xs font-semibold text-slate-500">
                  Pilih jawaban yang tepat (a, b, atau c) di atas ya!
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
