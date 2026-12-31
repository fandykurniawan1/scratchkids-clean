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

interface HitungObjekMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

type CollageShapeKind =
  | "heart"
  | "circle"
  | "star"
  | "triangle"
  | "square"
  | "rect"
  | "oval"
  | "octagon";

const ALL_KINDS: CollageShapeKind[] = [
  "heart",
  "circle",
  "star",
  "triangle",
  "square",
  "rect",
  "oval",
  "octagon",
];

const SHAPE_META: Record<CollageShapeKind, { label: string; fill: string; isRedTone?: boolean }> = {
  heart: { label: "Hati toska", fill: "#00b4c6" },
  circle: { label: "Lingkaran oranye", fill: "#f4a261" },
  star: { label: "Bintang kuning", fill: "#f4c430" },
  triangle: { label: "Segitiga merah", fill: "#ef4444", isRedTone: true },
  square: { label: "Persegi hijau", fill: "#7cb518" },
  rect: { label: "Persegi panjang biru", fill: "#3498db" },
  oval: { label: "Oval biru tua", fill: "#1f618d" },
  octagon: { label: "Oktagon pink", fill: "#f6b8b0" },
};

function ShapeVector({ kind, fill }: { kind: CollageShapeKind; fill: string }) {
  if (kind === "heart") {
    return (
      <path
        d="M0 12 C0 12 -14 3 -14 -5 C-14 -10 -10 -13 -5 -13 C-2 -13 0 -10 0 -8 C0 -10 2 -13 5 -13 C10 -13 14 -10 14 -5 C14 3 0 12 0 12 Z"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "circle") {
    return <circle cx="0" cy="0" r="12" fill={fill} stroke="#1e293b" strokeWidth="1.6" />;
  }
  if (kind === "star") {
    return (
      <polygon
        points="0,-13 3.5,-4.5 13,-4 5.5,2 8,11 0,6 -8,11 -5.5,2 -13,-4 -3.5,-4.5"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "triangle") {
    return (
      <polygon
        points="0,-12 13,11 -13,11"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === "square") {
    return (
      <rect
        x="-11"
        y="-11"
        width="22"
        height="22"
        rx="3"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
      />
    );
  }
  if (kind === "rect") {
    return (
      <rect
        x="-14"
        y="-8"
        width="28"
        height="16"
        rx="3"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="1.6"
      />
    );
  }
  if (kind === "oval") {
    return <ellipse cx="0" cy="0" rx="14" ry="9" fill={fill} stroke="#1e293b" strokeWidth="1.6" />;
  }
  return (
    <polygon
      points="-5,-12 5,-12 12,-5 12,5 5,12 -5,12 -12,5 -12,-5"
      fill={fill}
      stroke="#1e293b"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  );
}

function ShapeBadgeIcon({ kind, sizeClass = "size-7" }: { kind: CollageShapeKind; sizeClass?: string }) {
  return (
    <svg viewBox="-17 -17 34 34" className={`${sizeClass} shrink-0`} aria-hidden="true">
      <ShapeVector kind={kind} fill={SHAPE_META[kind].fill} />
    </svg>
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

interface TokenObject {
  id: string;
  kind: CollageShapeKind;
  row?: number; // 0-indexed when gridMode is used
}

interface CountOption {
  id: "a" | "b" | "c";
  label: string;
  shapeKind?: CollageShapeKind;
}

interface Stage1CountQuestion {
  id: string;
  tierLabel: string;
  badgeLabel: string;
  targetKind: CollageShapeKind;
  tokens: TokenObject[];
  gridCols?: number;
  highlightRows?: number[]; // e.g. [0, 1] for rows 1-2
  prompt: string;
  options: CountOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
}

function makeNumericOptions(correct: number, spread: number, seed: number): {
  options: CountOption[];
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

function build50CountQuestions(grade: GradeLevel): Stage1CountQuestion[] {
  const baseSeed = grade === "1-2" ? 1091 : grade === "3-4" ? 3094 : 5096;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1CountQuestion[] = [];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1400) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 17;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 5-8 objek (2 jenis), target 2-5 buah, pengecoh jelas berbeda
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 2);
        const targetKind = kinds[0];
        const otherKind = kinds[1];
        const targetCount = seededInt(rng, 2, 5);
        const otherCount = seededInt(rng, 2, 8 - targetCount);
        const sig = `12-easy-${targetKind}-${targetCount}-${otherKind}-${otherCount}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(targetCount).fill(targetKind),
          ...Array(otherCount).fill(otherKind),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 3).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(targetCount, 2, qSeed + 7);

        seen.add(sig);
        list.push({
          id: `ho-12-${index + 1}`,
          tierLabel: "Mudah",
          badgeLabel: SHAPE_META[targetKind].label,
          targetKind,
          tokens,
          prompt: `Ada berapa banyak ${SHAPE_META[targetKind].label} di kotak ini?`,
          options,
          correctOptionId,
          hintText: "Tunjuk dan ketuk gambarnya pelan-pelan dari kiri ke kanan ya!",
          okFeedback: `Benar! Ada tepat ${targetCount} ${SHAPE_META[targetKind].label}!`,
          didYouKnow: `Di komputer, menghitung benda yang sama seperti ini disebut count()!`,
          pythonToast: `kotak.count("${targetKind}") == ${targetCount} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 8-12 objek (3 jenis), target 3-7 buah, pengecoh ±1
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 3);
        const targetKind = kinds[0];
        const targetCount = seededInt(rng, 3, 6);
        const c1 = seededInt(rng, 2, 3);
        const c2 = seededInt(rng, 2, 3);
        const sig = `12-med-${targetKind}-${targetCount}-${kinds[1]}-${c1}-${kinds[2]}-${c2}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(targetCount).fill(targetKind),
          ...Array(c1).fill(kinds[1]),
          ...Array(c2).fill(kinds[2]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(targetCount, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `ho-12-${index + 1}`,
          tierLabel: "Sedang",
          badgeLabel: SHAPE_META[targetKind].label,
          targetKind,
          tokens,
          prompt: `Ada berapa banyak ${SHAPE_META[targetKind].label} di kotak ini?`,
          options,
          correctOptionId,
          hintText: "Ketuk satu per satu agar muncul angka hijau 1, 2, 3...",
          okFeedback: `Hebat! Jumlah ${SHAPE_META[targetKind].label} adalah ${targetCount}!`,
          didYouKnow: `Fungsi count() membantu komputer menghitung benda di tengah banyak gambar lain!`,
          pythonToast: `kotak.count("${targetKind}") == ${targetCount} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Campuran hitung 1 jenis & membandingkan paling banyak / paling sedikit
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 3);
        const counts = shuffleDeterministic([2, 4, 6], qSeed + 2);
        const askMost = index % 2 === 0;
        const winnerIdx = askMost ? counts.indexOf(6) : counts.indexOf(2);
        const winnerKind = kinds[winnerIdx];
        const sig = `12-hard-${askMost ? "most" : "least"}-${kinds.join("-")}-${counts.join("-")}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(counts[0]).fill(kinds[0]),
          ...Array(counts[1]).fill(kinds[1]),
          ...Array(counts[2]).fill(kinds[2]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 7).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const rawOpts = shuffleDeterministic(
          kinds.map((k, idx2) => ({
            shapeKind: k,
            label: SHAPE_META[k].label,
            isCorrect: idx2 === winnerIdx,
          })),
          qSeed + 11,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label, shapeKind: o.shapeKind };
        });

        seen.add(sig);
        list.push({
          id: `ho-12-${index + 1}`,
          tierLabel: "Tantangan",
          badgeLabel: askMost ? "Paling Banyak" : "Paling Sedikit",
          targetKind: winnerKind,
          tokens,
          prompt: askMost
            ? "Mana gambar yang jumlahnya PALING BANYAK?"
            : "Mana gambar yang jumlahnya PALING SEDIKIT?",
          options,
          correctOptionId,
          hintText: "Hitung masing-masing gambar dulu, lalu bandingkan jumlahnya!",
          okFeedback: `Pintar! ${SHAPE_META[winnerKind].label} jumlahnya ${
            askMost ? "paling banyak (6)" : "paling sedikit (2)"
          }!`,
          didYouKnow: `Membandingkan jumlah terbanyak/tersedikit di Python memakai max() dan min()!`,
          pythonToast: `${askMost ? "max" : "min"}(counts) == "${winnerKind}" ✓`,
        });
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 10-14 objek (3-4 jenis), termasuk pengecoh mirip
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 4);
        const targetKind = kinds[0];
        const targetCount = seededInt(rng, 3, 5);
        const c1 = seededInt(rng, 2, 3);
        const c2 = seededInt(rng, 2, 3);
        const c3 = seededInt(rng, 2, 3);
        const sig = `34-easy-${targetKind}-${targetCount}-${c1}-${c2}-${c3}-${kinds[1]}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(targetCount).fill(targetKind),
          ...Array(c1).fill(kinds[1]),
          ...Array(c2).fill(kinds[2]),
          ...Array(c3).fill(kinds[3]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(targetCount, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `ho-34-${index + 1}`,
          tierLabel: "Mudah",
          badgeLabel: SHAPE_META[targetKind].label,
          targetKind,
          tokens,
          prompt: `Hitung jumlah ${SHAPE_META[targetKind].label} di dalam kotak!`,
          options,
          correctOptionId,
          hintText: "Ketuk setiap gambar target untuk menandainya sambil berhitung!",
          okFeedback: `Benar! Ada ${targetCount} ${SHAPE_META[targetKind].label}!`,
          didYouKnow: `kotak.count("${targetKind}") mengembalikan ${targetCount}.`,
          pythonToast: `kotak.count("${targetKind}") == ${targetCount} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Gabungan 2 jenis objek (A + B) atau selisih (A - B)
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 3);
        const isSum = index % 2 === 0;
        const cA = seededInt(rng, 4, 6);
        const cB = seededInt(rng, 1, 3);
        const cC = seededInt(rng, 2, 4);
        const ans = isSum ? cA + cB : cA - cB;
        const sig = `34-med-${isSum ? "sum" : "diff"}-${kinds[0]}-${cA}-${kinds[1]}-${cB}-${cC}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(cA).fill(kinds[0]),
          ...Array(cB).fill(kinds[1]),
          ...Array(cC).fill(kinds[2]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(ans, 1, qSeed + 13);

        seen.add(sig);
        list.push({
          id: `ho-34-${index + 1}`,
          tierLabel: "Sedang • 2 Langkah",
          badgeLabel: `${SHAPE_META[kinds[0]].label} & ${SHAPE_META[kinds[1]].label}`,
          targetKind: kinds[0],
          tokens,
          prompt: isSum
            ? `Berapa jumlah ${SHAPE_META[kinds[0]].label} + ${SHAPE_META[kinds[1]].label}?`
            : `Berapa selisih ${SHAPE_META[kinds[0]].label} dikurangi ${SHAPE_META[kinds[1]].label}?`,
          options,
          correctOptionId,
          hintText: `Hitung ${SHAPE_META[kinds[0]].label} dulu (${cA}), lalu hitung ${SHAPE_META[kinds[1]].label}!`,
          okFeedback: `Tepat! ${cA} ${isSum ? "+" : "-"} ${cB} = ${ans}!`,
          didYouKnow: `Dalam Python: count("${kinds[0]}") ${isSum ? "+" : "-"} count("${kinds[1]}") == ${ans}.`,
          pythonToast: `count("${kinds[0]}") ${isSum ? "+" : "-"} count("${kinds[1]}") == ${ans} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Syarat BUKAN (mis. BUKAN Segitiga merah)
        const nonTgt = shuffleDeterministic(
          ALL_KINDS.filter((k) => k !== "triangle"),
          qSeed,
        ).slice(0, 2);
        const redCount = seededInt(rng, 2, 4);
        const c1 = seededInt(rng, 3, 5);
        const c2 = seededInt(rng, 2, 4);
        const notRedCount = c1 + c2;
        const sig = `34-hard-not-${redCount}-${nonTgt[0]}-${c1}-${nonTgt[1]}-${c2}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(redCount).fill("triangle"),
          ...Array(c1).fill(nonTgt[0]),
          ...Array(c2).fill(nonTgt[1]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(notRedCount, 2, qSeed + 15);

        seen.add(sig);
        list.push({
          id: `ho-34-${index + 1}`,
          tierLabel: "Tantangan • BUKAN",
          badgeLabel: "Bukan Segitiga Merah",
          targetKind: nonTgt[0],
          tokens,
          prompt: "Berapa banyak benda yang BUKAN Segitiga merah?",
          options,
          correctOptionId,
          hintText: "Abaikan Segitiga merah, lalu hitung semua benda lainnya!",
          okFeedback: `Mantap! Ada ${notRedCount} benda yang BUKAN Segitiga merah!`,
          didYouKnow: `Dalam Python: sum(1 for x in kotak if x != "triangle") == ${notRedCount}.`,
          pythonToast: `len([x for x in kotak if x != "triangle"]) == ${notRedCount} ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        // Soal 1-15 (Mudah): Kotak padat 14-18 objek (4-5 jenis) dengan pengecoh ketat (±1)
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 5);
        const targetKind = kinds[0];
        const targetCount = seededInt(rng, 3, 6);
        const c1 = seededInt(rng, 3, 4);
        const c2 = seededInt(rng, 3, 4);
        const c3 = seededInt(rng, 2, 3);
        const c4 = seededInt(rng, 2, 3);
        const sig = `56-easy-${targetKind}-${targetCount}-${c1}-${c2}-${c3}-${c4}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(targetCount).fill(targetKind),
          ...Array(c1).fill(kinds[1]),
          ...Array(c2).fill(kinds[2]),
          ...Array(c3).fill(kinds[3]),
          ...Array(c4).fill(kinds[4]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const { options, correctOptionId } = makeNumericOptions(targetCount, 1, qSeed + 9);

        seen.add(sig);
        list.push({
          id: `ho-56-${index + 1}`,
          tierLabel: "Mudah • Padat",
          badgeLabel: SHAPE_META[targetKind].label,
          targetKind,
          tokens,
          prompt: `Hitung tepat jumlah ${SHAPE_META[targetKind].label} di kotak padat ini!`,
          options,
          correctOptionId,
          hintText: "Ketuk setiap target satu per satu supaya tidak salah hitung!",
          okFeedback: `Akurat! Ada tepat ${targetCount} ${SHAPE_META[targetKind].label}!`,
          didYouKnow: `kotak.count("${targetKind}") == ${targetCount}.`,
          pythonToast: `kotak.count("${targetKind}") == ${targetCount} ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Grid 4x4 atau 5x5, hitung di baris 1-2 saja!
        const gridCols = index % 2 === 0 ? 4 : 5;
        const totalCells = gridCols * 4;
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 4);
        const targetKind = kinds[0];
        const tokens: TokenObject[] = Array.from({ length: totalCells }, (_, i) => {
          const row = Math.floor(i / gridCols);
          const pickIdx = Math.floor(((i + index) * 7) % kinds.length);
          return {
            id: `g-${index}-${i}`,
            kind: kinds[pickIdx],
            row,
          };
        });
        const countRows12 = tokens.filter((t) => (t.row ?? 0) < 2 && t.kind === targetKind).length;
        if (countRows12 < 1) continue;
        const sig = `56-med-${gridCols}-${targetKind}-${countRows12}-${tokens.slice(0, 6).map((t) => t.kind).join("")}`;
        if (seen.has(sig)) continue;

        const { options, correctOptionId } = makeNumericOptions(countRows12, 1, qSeed + 11);

        seen.add(sig);
        list.push({
          id: `ho-56-${index + 1}`,
          tierLabel: `Sedang • Grid ${gridCols}×4`,
          badgeLabel: `${SHAPE_META[targetKind].label} (Baris 1–2)`,
          targetKind,
          tokens,
          gridCols,
          highlightRows: [0, 1],
          prompt: `Hitung ${SHAPE_META[targetKind].label} di Baris 1 dan Baris 2 saja!`,
          options,
          correctOptionId,
          hintText: "Fokus hanya pada 2 baris teratas (berbingkai biru lembut)!",
          okFeedback: `Tepat! Di Baris 1–2 ada ${countRows12} ${SHAPE_META[targetKind].label}!`,
          didYouKnow: `Dalam Python, memotong 2 baris pertama ditulis grid[:2]!`,
          pythonToast: `sum(row.count("${targetKind}") for row in grid[:2]) == ${countRows12} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Logika DAN / ATAU / BUKAN berbasis jumlah
        const kinds = shuffleDeterministic(ALL_KINDS, qSeed).slice(0, 3);
        const targetCount = 4; // genap DAN > 3
        const oddCount = 5; // ganjil (> 3 tapi bukan genap)
        const smallEven = 2; // genap (tapi tidak > 3)
        const counts = [targetCount, oddCount, smallEven];
        const sig = `56-hard-${kinds.join("-")}-${index % 3}`;
        if (seen.has(sig)) continue;

        const rawTokens: CollageShapeKind[] = [
          ...Array(counts[0]).fill(kinds[0]),
          ...Array(counts[1]).fill(kinds[1]),
          ...Array(counts[2]).fill(kinds[2]),
        ];
        const tokens: TokenObject[] = shuffleDeterministic(rawTokens, qSeed + 5).map((k, i) => ({
          id: `t-${index}-${i}`,
          kind: k,
        }));
        const rawOpts = shuffleDeterministic(
          kinds.map((k, idx2) => ({
            shapeKind: k,
            label: SHAPE_META[k].label,
            isCorrect: idx2 === 0,
          })),
          qSeed + 17,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label, shapeKind: o.shapeKind };
        });

        seen.add(sig);
        list.push({
          id: `ho-56-${index + 1}`,
          tierLabel: "Tantangan • Logika",
          badgeLabel: "Genap DAN > 3",
          targetKind: kinds[0],
          tokens,
          prompt: "Pilih benda yang jumlahnya GENAP DAN lebih dari 3!",
          options,
          correctOptionId,
          hintText: "Hitung tiap jenis: cari yang angkanya genap sekaligus > 3!",
          okFeedback: `Jenius! ${SHAPE_META[kinds[0]].label} berjumlah 4 (genap DAN > 3)!`,
          didYouKnow: `Dalam Python: (n % 2 == 0) and (n > 3).`,
          pythonToast: `(count % 2 == 0) and (count > 3) == True ✓`,
        });
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2: Cek Fakta & Negasi (5 Soal)
 * ========================================================================== */
const COLLAGE_KINDS_S2: CollageShapeKind[] = [
  "heart", "triangle", "circle", "star", "square", "oval", "rect",
  "star", "heart", "square", "triangle", "octagon", "heart", "circle",
  "triangle", "oval", "heart", "rect", "star", "triangle", "square",
  "octagon", "circle", "square", "star", "oval", "heart", "triangle",
];

const COLLAGE_ITEMS_S2 = COLLAGE_KINDS_S2.map((kind, i) => {
  const col = i % 7;
  const row = Math.floor(i / 7);
  const dx = ((i * 7) % 9) - 4;
  const dy = ((i * 5) % 7) - 3;
  const rot = ((i * 19) % 24) - 12;
  return {
    id: `s2obj-${i}`,
    kind,
    cx: 26 + col * 44 + dx,
    cy: 28 + row * 46 + dy,
    rot,
  };
});

interface HitungStage2Question {
  id: string;
  tag: string;
  prompt: string;
  hintKinds?: CollageShapeKind[];
  choices: Array<{ id: string; label: string; shapeKind?: CollageShapeKind }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildHitungStage2Questions(grade: GradeLevel): HitungStage2Question[] {
  const isBasic = grade === "1-2";
  const isUpper = grade === "5-6";
  return [
    {
      id: "ho-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Pada kolase gambar, terdapat 5 buah Segitiga merah."
        : isBasic
          ? "Benar atau Salah: Jumlah Hati toska ada 5?"
          : "Cek Fakta: Pada kolase gambar, terdapat 5 buah Hati toska.",
      hintKinds: isUpper ? ["triangle"] : ["heart"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Benar! Ada tepat 5 buah Segitiga merah di dalam kolase."
        : "✓ Benar! Ada tepat 5 buah Hati toska di dalam kolase.",
      didYouKnow: 'Cek fakta seperti ini di Python ditulis: kolase.count("hati") == 5 (True!).',
      badFeedback: "✗ Hitung lagi pada kolase gambar di atas: jumlahnya tepat 5 buah.",
    },
    {
      id: "ho-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Ada 4 Bintang kuning DAN 2 Oktagon pink?"
        : "Cek Fakta Ganda: Ada 4 buah Bintang kuning DAN ada 2 buah Oktagon pink di dalam kolase.",
      hintKinds: ["star", "octagon"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Bintang kuning berjumlah 4 DAN Oktagon pink berjumlah 2.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua jumlahnya sama-sama tepat!",
      badFeedback: "✗ Cek kedua jumlah pada gambar: 4 Bintang kuning dan 2 Oktagon pink.",
    },
    {
      id: "ho-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana gambar yang jumlahnya BUKAN 4?"
        : "Pilih bentuk yang jumlahnya BUKAN 4 buah di dalam kolase!",
      hintKinds: ["circle"],
      choices: [
        { id: "a", label: "Bintang kuning", shapeKind: "star" },
        { id: "b", label: "Persegi hijau", shapeKind: "square" },
        { id: "c", label: "Lingkaran oranye", shapeKind: "circle" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Lingkaran oranye berjumlah 3 buah, jadi BUKAN 4 buah.",
      didYouKnow: 'Kata BUKAN dalam koding ditulis !=, misalnya jumlah != 4.',
      badFeedback: "✗ Bintang kuning dan Persegi hijau masing-masing berjumlah 4 buah.",
    },
    {
      id: "ho-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Persegi panjang biru TIDAK lebih banyak dari Hati toska?"
        : "Pernyataan: Jumlah Persegi panjang biru TIDAK lebih banyak dari jumlah Hati toska.",
      hintKinds: ["rect", "heart"],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Persegi panjang biru ada 2, sedangkan Hati toska ada 5 (2 tidak > 5).",
      didYouKnow: "Membandingkan dua jumlah seperti 2 <= 5 sangat sering dipakai di koding!",
      badFeedback: "✗ Karena 2 lebih sedikit dari 5, pernyataan 'TIDAK lebih banyak' bernilai BENAR.",
    },
    {
      id: "ho-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana gambar yang BUKAN hijau, tapi jumlahnya 4?"
        : "Pilih bentuk yang BUKAN berwarna hijau, TETAPI jumlahnya di kolase sama dengan 4!",
      hintKinds: ["star"],
      choices: [
        { id: "a", label: "Persegi hijau", shapeKind: "square" },
        { id: "b", label: "Bintang kuning", shapeKind: "star" },
        { id: "c", label: "Oval biru tua", shapeKind: "oval" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Bintang kuning bukan hijau DAN jumlahnya tepat 4 buah.",
      didYouKnow: 'Kita baru saja menggabungkan dua syarat: warna != "hijau" and jumlah == 4!',
      badFeedback: "✗ Syaratnya dua: BUKAN hijau DAN jumlahnya 4 buah.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Tangkap & Hitung Cepat! 🎯 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface CountBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  targetKind: CollageShapeKind;
  tokens?: TokenObject[];
  options?: Array<{ id: string; label: string; isCorrect: boolean }>;
  groups?: Array<{ id: string; kind: CollageShapeKind; count: number; isCorrect: boolean }>;
}

function buildCountBonusChallenges(): CountBonusChallenge[] {
  const rng = createSeededRng(9909);
  const challenges: CountBonusChallenge[] = [];

  // Ronde 1 (5 soal): Ketuk Semua Target!
  for (let i = 0; i < 5; i++) {
    const kinds = shuffleDeterministic(ALL_KINDS, 9100 + i * 17).slice(0, 2);
    const targetKind = kinds[0];
    const targetCount = seededInt(rng, 3, 5);
    const otherCount = seededInt(rng, 3, 4);
    const raw = shuffleDeterministic(
      [...Array(targetCount).fill(targetKind), ...Array(otherCount).fill(kinds[1])],
      9120 + i,
    );
    challenges.push({
      id: `cb-1-${i + 1}`,
      round: 1,
      prompt: `Ketuk semua ${SHAPE_META[targetKind].label}!`,
      targetKind,
      tokens: raw.map((k, idx2) => ({ id: `cb1-${i}-${idx2}`, kind: k })),
    });
  }

  // Ronde 2 (5 soal): Cepat Pilih Angka
  for (let i = 0; i < 5; i++) {
    const kinds = shuffleDeterministic(ALL_KINDS, 9200 + i * 19).slice(0, 2);
    const targetKind = kinds[0];
    const targetCount = seededInt(rng, 3, 7);
    const otherCount = seededInt(rng, 2, 3);
    const raw = shuffleDeterministic(
      [...Array(targetCount).fill(targetKind), ...Array(otherCount).fill(kinds[1])],
      9220 + i,
    );
    const d1 = targetCount - 1 >= 1 ? targetCount - 1 : targetCount + 2;
    const d2 = targetCount + 1;
    const options = shuffleDeterministic(
      [
        { id: "a", label: String(targetCount), isCorrect: true },
        { id: "b", label: String(d1), isCorrect: false },
        { id: "c", label: String(d2), isCorrect: false },
      ],
      9250 + i,
    );
    challenges.push({
      id: `cb-2-${i + 1}`,
      round: 2,
      prompt: `Cepat pilih jumlah ${SHAPE_META[targetKind].label}!`,
      targetKind,
      tokens: raw.map((k, idx2) => ({ id: `cb2-${i}-${idx2}`, kind: k })),
      options,
    });
  }

  // Ronde 3 (5 soal): Paling Banyak / Paling Sedikit Mana?
  for (let i = 0; i < 5; i++) {
    const kinds = shuffleDeterministic(ALL_KINDS, 9300 + i * 23).slice(0, 3);
    const counts = shuffleDeterministic([2, 4, 6], 9320 + i);
    const askMost = i % 2 === 0;
    const winnerVal = askMost ? 6 : 2;
    challenges.push({
      id: `cb-3-${i + 1}`,
      round: 3,
      prompt: askMost
        ? "Ketuk kelompok yang jumlahnya PALING BANYAK!"
        : "Ketuk kelompok yang jumlahnya PALING SEDIKIT!",
      targetKind: kinds[0],
      groups: kinds.map((k, idx2) => ({
        id: `grp-${idx2}`,
        kind: k,
        count: counts[idx2],
        isCorrect: counts[idx2] === winnerVal,
      })),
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

function TangkapHitungBonusGame({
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
  const challenges = useMemo(() => buildCountBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);

  const ch = challenges[step];
  if (!ch) return null;

  const targetTotal =
    ch.round === 1 && ch.tokens ? ch.tokens.filter((t) => t.kind === ch.targetKind).length : 1;

  const handleTapToken = (tok: TokenObject) => {
    if (ch.round !== 1 || solved || pickedIds.includes(tok.id)) return;
    if (tok.kind === ch.targetKind) {
      const nextPicked = [...pickedIds, tok.id];
      setPickedIds(nextPicked);
      playStreakChimeSound(soundMuted, nextPicked.length);
      if (nextPicked.length >= targetTotal) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setScore((s) => s + 100 * Math.min(4, nextStreak));
        setSolved(true);
        onBurst();
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongId(tok.id);
      window.setTimeout(() => setWrongId((prev) => (prev === tok.id ? null : prev)), 320);
    }
  };

  const handleTapChoice = (id: string, isCorrect: boolean) => {
    if (solved) return;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setSolved(true);
      setPickedIds([id]);
      playStreakChimeSound(soundMuted, nextStreak);
      onBurst();
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongId(id);
      window.setTimeout(() => setWrongId((prev) => (prev === id ? null : prev)), 320);
    }
  };

  const handleNext = () => {
    if (step + 1 >= challenges.length) {
      const finalScore = Math.max(score, 600);
      saveGameBestScore("hitung-objek", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedIds([]);
      setWrongId(null);
      setSolved(false);
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`cb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-3xl shadow-xs">
            🎯
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Tangkap &amp; Hitung Cepat Selesai!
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
                setPickedIds([]);
                setWrongId(null);
                setSolved(false);
                setFinished(false);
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
      ? "Ronde 1 • Ketuk Semua Target!"
      : ch.round === 2
        ? "Ronde 2 • Cepat Pilih Angka"
        : "Ronde 3 • Paling Banyak Mana?";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-emerald-600 px-3 py-1 text-white">{roundTitle}</span>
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

      <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
        <p className="mb-3 text-sm font-black text-slate-900 sm:text-base">{ch.prompt}</p>

        {ch.tokens && (
          <div className="mx-auto flex w-full max-w-[340px] flex-wrap items-center justify-center gap-2.5 overflow-visible rounded-2xl border border-slate-200 bg-white p-3 sm:max-w-[520px] sm:gap-3">
            {ch.tokens.map((tok) => {
              const markIdx = pickedIds.indexOf(tok.id);
              const isWrong = wrongId === tok.id;
              return (
                <button
                  key={tok.id}
                  type="button"
                  disabled={ch.round !== 1 || solved}
                  onClick={() => handleTapToken(tok)}
                  className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center overflow-visible rounded-xl border-2 p-2 text-2xl transition-all sm:text-3xl ${
                    ch.round === 1 ? "cursor-pointer active:scale-95" : "cursor-default"
                  } ${
                    markIdx >= 0
                      ? "animate-pop-in border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 bg-rose-50"
                        : "border-slate-200 bg-slate-50/60 hover:border-emerald-300"
                  }`}
                >
                  <ShapeBadgeIcon kind={tok.kind} sizeClass="size-8" />
                  {markIdx >= 0 && (
                    <span className="animate-pop-in absolute -top-2 -right-2 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-white">
                      {markIdx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {ch.round === 2 && ch.options && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {ch.options.map((opt) => {
              const isPicked = pickedIds.includes(opt.id);
              const isWrong = wrongId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={solved}
                  onClick={() => handleTapChoice(opt.id, opt.isCorrect)}
                  className={`relative min-h-[54px] cursor-pointer overflow-hidden rounded-2xl border-2 border-b-4 px-3 py-2 font-mono text-lg font-black transition-all ${
                    isPicked
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-emerald-400 active:scale-95"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {ch.round === 3 && ch.groups && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {ch.groups.map((grp) => {
              const isPicked = pickedIds.includes(grp.id);
              const isWrong = wrongId === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  disabled={solved}
                  onClick={() => handleTapChoice(grp.id, grp.isCorrect)}
                  className={`relative flex min-h-[76px] cursor-pointer flex-wrap items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all ${
                    isPicked
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                        : "border-slate-200 border-b-slate-300 bg-white hover:-translate-y-1 hover:border-emerald-400 active:scale-95"
                  }`}
                >
                  {Array.from({ length: grp.count }, (_, idx2) => (
                    <ShapeBadgeIcon key={`${grp.id}-${idx2}`} kind={grp.kind} sizeClass="size-6" />
                  ))}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {solved && (
        <div className="animate-slide-fade-in">
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
          >
            {step + 1 >= challenges.length ? "Lihat Hasil Tangkap & Hitung! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: HitungObjekMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function HitungObjekMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: HitungObjekMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50CountQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildHitungStage2Questions(gradeLevel), [gradeLevel]);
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

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:hitung-objek:solved:${gradeLevel}`);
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["hitung-objek"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:hitung-objek:solved:${gradeLevel}`,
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
      const saved = saveGameBestScore("hitung-objek", nextScore);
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

  const handleToggleMark = (objId: string) => {
    if (status === "correct" && !stage2Mode) return;
    if (s2Status === "correct" && stage2Mode) return;
    if (markedIds.includes(objId)) {
      playNodeClickSound(soundMuted);
      setMarkedIds((prev) => prev.filter((id) => id !== objId));
    } else {
      const nextCount = markedIds.length + 1;
      playStreakChimeSound(soundMuted, nextCount);
      setMarkedIds((prev) => [...prev, objId]);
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
      const saved = saveGameBestScore("hitung-objek", score);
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
            Tahap 1: 50 Soal Hitung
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
          <TangkapHitungBonusGame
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
                  Ketuk gambar untuk memberi tanda hitung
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

              <div className="mx-auto flex max-w-sm items-center justify-center rounded-2xl border border-purple-200 bg-white p-2.5 shadow-xs sm:p-3">
                <svg viewBox="0 0 320 194" className="h-40 w-full" role="img" aria-label="Kolase bentuk acuan">
                  {COLLAGE_ITEMS_S2.map((item) => {
                    const markIdx = markedIds.indexOf(item.id);
                    const isHinted = showHint && q2.hintKinds?.includes(item.kind);
                    return (
                      <g
                        key={item.id}
                        transform={`translate(${item.cx}, ${item.cy}) rotate(${item.rot})`}
                        onClick={() => handleToggleMark(item.id)}
                        className="cursor-pointer"
                      >
                        <ShapeVector kind={item.kind} fill={SHAPE_META[item.kind].fill} />
                        {isHinted && (
                          <circle
                            cx="0"
                            cy="0"
                            r="17"
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="2.5"
                            className={prefersReducedMotion ? "" : "animate-pulse"}
                          />
                        )}
                        {markIdx >= 0 && (
                          <g transform={`rotate(${-item.rot})`}>
                            <circle cx="11" cy="-11" r="7.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.4" />
                            <text
                              x="11"
                              y="-7.5"
                              textAnchor="middle"
                              fontSize="9"
                              fontWeight="bold"
                              fill="#ffffff"
                            >
                              {markIdx + 1}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div key={q2.id} className="animate-slide-fade-in">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
              </div>
            </div>

            <div
              key={`${q2.id}-choices`}
              className={`animate-slide-fade-in grid gap-2.5 ${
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
                    className={`relative flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all duration-200 ${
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
                    {ch.shapeKind && <ShapeBadgeIcon kind={ch.shapeKind} sizeClass="size-8" />}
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
                          key={`ho-s2-star-${sIdx}`}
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
                        const saved = saveGameBestScore("hitung-objek", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:hitung-objek:stage2:${gradeLevel}`,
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
                      key={`ho-rnd-${r}`}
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

            {/* Interactive Object Box */}
            <div className="space-y-2.5 rounded-3xl border-2 border-slate-800 bg-white p-3 shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-950 ${
                    !prefersReducedMotion && status !== "correct" ? "animate-target-pulse-glow" : ""
                  }`}
                >
                  <span>HITUNG INI:</span>
                  <ShapeBadgeIcon kind={q.targetKind} sizeClass="size-5" />
                  <span>{q.badgeLabel}</span>
                </div>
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

              {showHint && (
                <div className="animate-slide-fade-in flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>{q.hintText}</span>
                </div>
              )}

              {q.gridCols ? (
                <div
                  className={`mx-auto grid w-full max-w-[320px] gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5 sm:max-w-[380px] ${
                    q.gridCols === 4 ? "grid-cols-4" : "grid-cols-5"
                  }`}
                >
                  {q.tokens.map((tok) => {
                    const markIdx = markedIds.indexOf(tok.id);
                    const inTargetRow = q.highlightRows?.includes(tok.row ?? -1);
                    const isHintTarget = showHint && inTargetRow && tok.kind === q.targetKind;
                    const isSolvedTarget = status === "correct" && inTargetRow && tok.kind === q.targetKind;

                    return (
                      <button
                        key={tok.id}
                        type="button"
                        disabled={status === "correct"}
                        onClick={() => handleToggleMark(tok.id)}
                        className={`relative flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center overflow-visible rounded-xl border-2 p-1 transition-all active:scale-95 ${
                          isSolvedTarget
                            ? "animate-pop-in border-emerald-500 bg-emerald-100"
                            : isHintTarget
                              ? "border-amber-400 bg-amber-50 animate-pulse"
                              : inTargetRow
                                ? "border-sky-300 bg-sky-50/90 hover:border-sky-400"
                                : "border-slate-200 bg-white opacity-70"
                        }`}
                      >
                        <ShapeBadgeIcon kind={tok.kind} sizeClass="size-7 sm:size-8" />
                        {markIdx >= 0 && !isSolvedTarget && (
                          <span className="animate-pop-in absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-white">
                            {markIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mx-auto flex w-full max-w-[340px] flex-wrap items-center justify-center gap-2.5 overflow-visible rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:max-w-[520px] sm:gap-3">
                  {q.tokens.map((tok, tIdx) => {
                    const markIdx = markedIds.indexOf(tok.id);
                    const isHintTarget = showHint && tok.kind === q.targetKind;
                    const isSolvedTarget = status === "correct" && tok.kind === q.targetKind;

                    return (
                      <button
                        key={tok.id}
                        type="button"
                        disabled={status === "correct"}
                        onClick={() => handleToggleMark(tok.id)}
                        style={
                          isHintTarget && !prefersReducedMotion
                            ? { animationDelay: `${(tIdx % 5) * 0.15}s` }
                            : undefined
                        }
                        className={`relative flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center overflow-visible rounded-xl border-2 p-2 text-2xl transition-all active:scale-95 sm:text-3xl ${
                          isSolvedTarget
                            ? "animate-pop-in border-emerald-500 bg-emerald-100 ring-2 ring-emerald-200"
                            : isHintTarget
                              ? `border-amber-400 bg-amber-50 ${prefersReducedMotion ? "" : "animate-pulse"}`
                              : markIdx >= 0
                                ? "border-emerald-400 bg-emerald-50"
                                : "border-slate-200 bg-white hover:border-indigo-300"
                        }`}
                      >
                        <ShapeBadgeIcon kind={tok.kind} sizeClass="size-8 sm:size-9" />
                        {markIdx >= 0 && !isSolvedTarget && (
                          <span className="animate-pop-in absolute -top-2 -right-2 inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-white">
                            {markIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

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
                  q.options.some((o) => Boolean(o.shapeKind))
                    ? "grid-cols-1 gap-2.5 sm:grid-cols-3"
                    : "grid-cols-3 gap-2 sm:gap-3"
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
                      className={`relative flex min-h-[64px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-2 border-b-[5px] px-2 py-2.5 shadow-sm transition-all duration-200 ${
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

                      {opt.shapeKind && <ShapeBadgeIcon kind={opt.shapeKind} sizeClass="size-8" />}
                      <span
                        className={`font-black text-slate-900 ${
                          opt.shapeKind ? "text-xs" : "font-mono text-lg"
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
                  <p>
                    Coba ketuk gambarnya satu per satu (atau ketuk <strong>Petunjuk 💡</strong>)
                    agar tidak terlewat!
                  </p>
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
