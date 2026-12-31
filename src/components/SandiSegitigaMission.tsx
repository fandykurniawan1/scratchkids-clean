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

interface SandiSegitigaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

type CodeNum = 1 | 2 | 3 | 4;
const ALL_NUMS: CodeNum[] = [1, 2, 3, 4];

const LEGEND: { num: CodeNum; label: string; hex: string }[] = [
  { num: 1, label: "Biru", hex: "#4f7ec9" },
  { num: 2, label: "Kuning", hex: "#fce282" },
  { num: 3, label: "Merah", hex: "#d84343" },
  { num: 4, label: "Hijau", hex: "#98bd54" },
];

const HEX_BY_NUM: Record<CodeNum, string> = {
  1: "#4f7ec9",
  2: "#fce282",
  3: "#d84343",
  4: "#98bd54",
};

const LABEL_BY_NUM: Record<CodeNum, string> = {
  1: "Biru",
  2: "Kuning",
  3: "Merah",
  4: "Hijau",
};

type TriTuple = [CodeNum, CodeNum, CodeNum, CodeNum]; // [top, midInverted, bottomLeft, bottomRight]

function FourPartTriangleSvg({
  numbers,
  colored,
  highlightTop = false,
  sizeClass = "h-28 w-32",
}: {
  numbers: TriTuple;
  colored: boolean;
  highlightTop?: boolean;
  sizeClass?: string;
}) {
  const fills = colored
    ? numbers.map((n) => HEX_BY_NUM[n])
    : ["#f8fafc", "#f8fafc", "#f8fafc", "#f8fafc"];

  return (
    <svg
      viewBox="0 0 120 104"
      className={`${sizeClass} h-auto max-w-full shrink-0 drop-shadow-xs`}
      aria-label="Segitiga 4 bagian"
    >
      {/* 0: Atas */}
      <polygon
        points="60,6 34,51 86,51"
        fill={!colored && highlightTop ? "#fef3c7" : fills[0]}
        stroke={!colored && highlightTop ? "#d97706" : "#1e293b"}
        strokeWidth={!colored && highlightTop ? "3" : "2.2"}
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 1: Tengah terbalik */}
      <polygon
        points="34,51 86,51 60,96"
        fill={fills[1]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 2: Kiri bawah */}
      <polygon
        points="34,51 8,96 60,96"
        fill={fills[2]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />
      {/* 3: Kanan bawah */}
      <polygon
        points="86,51 60,96 112,96"
        fill={fills[3]}
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="transition-colors duration-300"
      />

      {!colored && (
        <>
          <text x="60" y="38" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[0]}
          </text>
          <text x="60" y="70" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[1]}
          </text>
          <text x="34" y="84" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[2]}
          </text>
          <text x="86" y="84" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
            {numbers[3]}
          </text>
        </>
      )}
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

interface TriOption {
  id: "a" | "b" | "c";
  colors?: TriTuple;
  label?: string;
}

interface Stage1TriQuestion {
  id: string;
  tierLabel: string;
  puzzle: TriTuple;
  puzzleColored: boolean;
  prompt: string;
  options: TriOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
}

function tupleKey(t: TriTuple): string {
  return t.join("-");
}

function build50TriQuestions(grade: GradeLevel): Stage1TriQuestion[] {
  const baseSeed = grade === "1-2" ? 1111 : grade === "3-4" ? 3114 : 5116;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1TriQuestion[] = [];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1800) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 17;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 4 angka berbeda, pengecoh jelas berbeda
        const p = shuffleDeterministic(ALL_NUMS, qSeed) as TriTuple;
        const sig = `12-easy-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = [p[1], p[2], p[3], p[0]];
        const d2: TriTuple = [p[2], p[3], p[0], p[1]];
        const raw = shuffleDeterministic(
          [
            { colors: p, isCorrect: true },
            { colors: d1, isCorrect: false },
            { colors: d2, isCorrect: false },
          ],
          qSeed + 5,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, colors: o.colors };
        });

        seen.add(sig);
        list.push({
          id: `ss-12-${index + 1}`,
          tierLabel: "Mudah",
          puzzle: p,
          puzzleColored: false,
          prompt: "Mana segitiga warna yang cocok dengan angka di atas?",
          options,
          correctOptionId,
          hintText: `Amati gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya! (Atas: ${p[0]} = ${LABEL_BY_NUM[p[0]]})`,
          okFeedback: `Hebat! Jawabanmu tepat sekali!`,
          didYouKnow: `Di komputer, mengubah angka 1–4 menjadi warna memakai kamus (dict)!`,
          pythonToast: `decode([${p.join(",")}]) ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): angka boleh berulang & pengecoh menukar 1 pasangan
        const p: TriTuple = [
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
        ];
        if (p[2] === p[3] || p[0] === p[1]) continue;
        const sig = `12-med-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = [p[0], p[1], p[3], p[2]];
        const d2: TriTuple = [p[1], p[0], p[2], p[3]];
        if (tupleKey(d1) === tupleKey(p) || tupleKey(d2) === tupleKey(p)) continue;

        const raw = shuffleDeterministic(
          [
            { colors: p, isCorrect: true },
            { colors: d1, isCorrect: false },
            { colors: d2, isCorrect: false },
          ],
          qSeed + 7,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, colors: o.colors };
        });

        seen.add(sig);
        list.push({
          id: `ss-12-${index + 1}`,
          tierLabel: "Sedang",
          puzzle: p,
          puzzleColored: false,
          prompt: "Mana segitiga warna yang cocok dengan angka di atas?",
          options,
          correctOptionId,
          hintText: `Cek bagian bawah kiri (${p[2]} = ${LABEL_BY_NUM[p[2]]}) dan kanan (${p[3]} = ${LABEL_BY_NUM[p[3]]})!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali!`,
          didYouKnow: `Setiap posisi segitiga punya urutan tetap: [atas, tengah, kiri, kanan].`,
          pythonToast: `decode([${p.join(",")}]) ✓`,
        });
      } else {
        // Soal 36-50 (Susah): 2 langkah / cari warna/angka bagian tengah atau atas
        const p = shuffleDeterministic(ALL_NUMS, qSeed) as TriTuple;
        const askColor = index % 2 === 0;
        const sig = `12-hard-${askColor ? "col" : "num"}-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        if (askColor) {
          const midNum = p[1];
          const others = shuffleDeterministic(
            ALL_NUMS.filter((n) => n !== midNum),
            qSeed + 3,
          ).slice(0, 2);
          const raw = shuffleDeterministic(
            [
              { label: LABEL_BY_NUM[midNum], isCorrect: true },
              { label: LABEL_BY_NUM[others[0]], isCorrect: false },
              { label: LABEL_BY_NUM[others[1]], isCorrect: false },
            ],
            qSeed + 9,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `ss-12-${index + 1}`,
            tierLabel: "Tantangan",
            puzzle: p,
            puzzleColored: false,
            prompt: "Segitiga terbalik di TENGAH warnanya apa ya?",
            options,
            correctOptionId,
            hintText: `Lihat angka di tengah segitiga (${midNum}), lalu cocokkan dengan tabel warna!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Angka ${midNum} berwarna ${LABEL_BY_NUM[midNum]}.`,
            didYouKnow: `Mengambil satu bagian saja di list Python memakai indeks: tri[1] == "${LABEL_BY_NUM[midNum]}".`,
            pythonToast: `warna_tengah == "${LABEL_BY_NUM[midNum]}" ✓`,
          });
        } else {
          const topNum = p[0];
          const others = shuffleDeterministic(
            ALL_NUMS.filter((n) => n !== topNum),
            qSeed + 3,
          ).slice(0, 2);
          const raw = shuffleDeterministic(
            [
              { label: String(topNum), isCorrect: true },
              { label: String(others[0]), isCorrect: false },
              { label: String(others[1]), isCorrect: false },
            ],
            qSeed + 11,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = raw.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `ss-12-${index + 1}`,
            tierLabel: "Tantangan",
            puzzle: p,
            puzzleColored: true,
            prompt: "Angka berapa yang cocok untuk segitiga bagian ATAS?",
            options,
            correctOptionId,
            hintText: `Lihat warna bagian paling atas (${LABEL_BY_NUM[topNum]}), lalu cari angkanya di tabel!`,
            okFeedback: `Hebat! Jawabanmu tepat sekali! Warna ${LABEL_BY_NUM[topNum]} berkode ${topNum}.`,
            didYouKnow: `Mengubah warna kembali ke angka adalah kebalikan dari menyandikan!`,
            pythonToast: `kode_atas == ${topNum} ✓`,
          });
        }
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 4 angka campuran
        const p: TriTuple = [
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
        ];
        if (p[2] === p[3] && p[0] === p[1]) continue;
        const sig = `34-easy-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = p[2] !== p[3] ? [p[0], p[1], p[3], p[2]] : [p[1], p[0], p[2], p[3]];
        const d2: TriTuple = [p[3], p[2], p[1], p[0]];
        if (tupleKey(d1) === tupleKey(p) || tupleKey(d2) === tupleKey(p) || tupleKey(d1) === tupleKey(d2))
          continue;

        const raw = shuffleDeterministic(
          [
            { colors: p, isCorrect: true },
            { colors: d1, isCorrect: false },
            { colors: d2, isCorrect: false },
          ],
          qSeed + 5,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, colors: o.colors };
        });

        seen.add(sig);
        list.push({
          id: `ss-34-${index + 1}`,
          tierLabel: "Mudah",
          puzzle: p,
          puzzleColored: false,
          prompt: "Ubah 4 angka pada segitiga menjadi susunan warna yang tepat!",
          options,
          correctOptionId,
          hintText: "Cocokkan satu per satu posisi atas, tengah, kiri bawah, dan kanan bawah!",
          okFeedback: "Hebat! Jawabanmu tepat sekali!",
          didYouKnow: `decode([${p.join(",")}]) memetakan setiap angka ke warna.`,
          pythonToast: `decode([${p.join(",")}]) ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Hitung jumlah kode 4 bagian dari segitiga berwarna
        const p: TriTuple = [
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
        ];
        const sum = p[0] + p[1] + p[2] + p[3];
        const sig = `34-med-sum-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1 = sum - 1;
        const d2 = sum + 2;
        const raw = shuffleDeterministic(
          [
            { label: String(sum), isCorrect: true },
            { label: String(d1), isCorrect: false },
            { label: String(d2), isCorrect: false },
          ],
          qSeed + 9,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `ss-34-${index + 1}`,
          tierLabel: "Sedang • Hitung Sandi",
          puzzle: p,
          puzzleColored: true,
          prompt: "Ubah keempat warna menjadi angka, lalu jumlahkan semuanya!",
          options,
          correctOptionId,
          hintText: `Tambahkan angka untuk ${LABEL_BY_NUM[p[0]]} + ${LABEL_BY_NUM[p[1]]} + ${LABEL_BY_NUM[p[2]]} + ${LABEL_BY_NUM[p[3]]}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! ${p.join(" + ")} = ${sum}.`,
          didYouKnow: `sum([${p.join(",")}]) == ${sum}.`,
          pythonToast: `sum([${p.join(",")}]) == ${sum} ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Tebak urutan angka [a, b, c, d] dari segitiga berwarna
        const p = shuffleDeterministic(ALL_NUMS, qSeed) as TriTuple;
        const sig = `34-hard-rev-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = [p[0], p[1], p[3], p[2]];
        const d2: TriTuple = [p[1], p[0], p[2], p[3]];
        const raw = shuffleDeterministic(
          [
            { label: `[${p.join(", ")}]`, isCorrect: true },
            { label: `[${d1.join(", ")}]`, isCorrect: false },
            { label: `[${d2.join(", ")}]`, isCorrect: false },
          ],
          qSeed + 13,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `ss-34-${index + 1}`,
          tierLabel: "Tantangan • Kode Balik",
          puzzle: p,
          puzzleColored: true,
          prompt: "Urutan angka [Atas, Tengah, Kiri, Kanan] yang tepat adalah...",
          options,
          correctOptionId,
          hintText: "Baca dari paling atas, tengah, kiri bawah, lalu kanan bawah!",
          okFeedback: `Hebat! Jawabanmu tepat sekali! Urutannya [${p.join(", ")}].`,
          didYouKnow: `encode(warna) menghasilkan list [${p.join(", ")}].`,
          pythonToast: `encode(segitiga) == [${p.join(", ")}] ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        // Soal 1-15 (Mudah): pengecoh ketat
        const p: TriTuple = [
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
        ];
        if (p[2] === p[3] || p[0] === p[1]) continue;
        const sig = `56-easy-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = [p[0], p[1], p[3], p[2]];
        const d2: TriTuple = [p[1], p[0], p[2], p[3]];
        const raw = shuffleDeterministic(
          [
            { colors: p, isCorrect: true },
            { colors: d1, isCorrect: false },
            { colors: d2, isCorrect: false },
          ],
          qSeed + 5,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, colors: o.colors };
        });

        seen.add(sig);
        list.push({
          id: `ss-56-${index + 1}`,
          tierLabel: "Mudah • Ketelitian",
          puzzle: p,
          puzzleColored: false,
          prompt: "Pilih susunan warna yang 100% sesuai dengan sandi angka!",
          options,
          correctOptionId,
          hintText: "Perhatikan urutan kiri bawah dan kanan bawah yang sering tertukar!",
          okFeedback: "Hebat! Jawabanmu tepat sekali!",
          didYouKnow: `decode([${p.join(",")}]) berhasil diverifikasi.`,
          pythonToast: `decode([${p.join(",")}]) ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Pengecekan silang dua kondisi (Atas == X DAN Kanan != Y)
        const p = shuffleDeterministic(ALL_NUMS, qSeed) as TriTuple;
        const sig = `56-med-cond-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1: TriTuple = [p[0], p[1], p[3], p[2]]; // same top, wrong bottomRight
        const d2: TriTuple = [p[1], p[0], p[2], p[3]]; // wrong top
        const raw = shuffleDeterministic(
          [
            { colors: p, isCorrect: true },
            { colors: d1, isCorrect: false },
            { colors: d2, isCorrect: false },
          ],
          qSeed + 11,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, colors: o.colors };
        });

        seen.add(sig);
        list.push({
          id: `ss-56-${index + 1}`,
          tierLabel: "Sedang • 2 Syarat",
          puzzle: p,
          puzzleColored: false,
          prompt: `Pilih segitiga yang atasnya ${LABEL_BY_NUM[p[0]]} DAN kanan-bawahnya ${LABEL_BY_NUM[p[3]]}!`,
          options,
          correctOptionId,
          hintText: `Cek dua syarat: Atas == ${LABEL_BY_NUM[p[0]]} sekaligus Kanan Bawah == ${LABEL_BY_NUM[p[3]]}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali!`,
          didYouKnow: `(atas == "${LABEL_BY_NUM[p[0]]}") and (kanan == "${LABEL_BY_NUM[p[3]]}").`,
          pythonToast: `(atas == ${p[0]}) and (kanan == ${p[3]}) ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Multi-langkah (Atas + Tengah) * Kiri Bawah
        const p: TriTuple = [
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
          ALL_NUMS[seededInt(rng, 0, 3)],
        ];
        const result = (p[0] + p[1]) * p[2];
        const sig = `56-hard-calc-${tupleKey(p)}`;
        if (seen.has(sig)) continue;

        const d1 = result + 2;
        const d2 = result - 2 >= 1 ? result - 2 : result + 4;
        const raw = shuffleDeterministic(
          [
            { label: String(result), isCorrect: true },
            { label: String(d1), isCorrect: false },
            { label: String(d2), isCorrect: false },
          ],
          qSeed + 17,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = raw.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `ss-56-${index + 1}`,
          tierLabel: "Tantangan • Multi-Langkah",
          puzzle: p,
          puzzleColored: true,
          prompt: "Hitung nilai (Atas + Tengah) × Kiri Bawah dari warna segitiga di atas!",
          options,
          correctOptionId,
          hintText: `Atas=${p[0]}, Tengah=${p[1]}, Kiri Bawah=${p[2]} → (${p[0]} + ${p[1]}) × ${p[2]}!`,
          okFeedback: `Hebat! Jawabanmu tepat sekali! (${p[0]} + ${p[1]}) × ${p[2]} = ${result}.`,
          didYouKnow: `(tri[0] + tri[1]) * tri[2] == ${result}.`,
          pythonToast: `(${p[0]} + ${p[1]}) * ${p[2]} == ${result} ✓`,
        });
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2: Cek Fakta & Negasi (5 Soal)
 * ========================================================================== */
interface TriStage2Question {
  id: string;
  tag: string;
  prompt: string;
  referencePuzzle: TriTuple;
  referenceColored: boolean;
  highlightNum?: CodeNum;
  choices: Array<{ id: string; label: string; colorNum?: CodeNum; triColors?: TriTuple }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildTriStage2Questions(grade: GradeLevel): TriStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "ss-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Angka 1 adalah warna Biru?"
        : "Cek Fakta: Pada tabel sandi segitiga, angka 1 berpasangan dengan warna Biru.",
      referencePuzzle: [1, 2, 3, 4],
      referenceColored: false,
      highlightNum: 1,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Angka 1 memang berwarna Biru.",
      didYouKnow: 'Di Python, pasangan angka dan warna ditulis kamus[1] == "Biru" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ss-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Bagian atas segitiga ini Hijau DAN tengahnya Kuning?"
        : "Cek Fakta Ganda: Segitiga [4, 2, 3, 1] memiliki bagian atas Hijau DAN tengah Kuning.",
      referencePuzzle: [4, 2, 3, 1],
      referenceColored: true,
      highlightNum: 4,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Atasnya Hijau (4) DAN tengahnya Kuning (2).",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua warna yang dicek sama-sama tepat!",
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ss-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana yang BUKAN warna dari angka 3?"
        : "Pilih warna yang BUKAN pasangan dari angka 3!",
      referencePuzzle: [3, 1, 2, 4],
      referenceColored: false,
      highlightNum: 3,
      choices: [
        { id: "a", label: "Merah", colorNum: 3 },
        { id: "b", label: "Kuning", colorNum: 2 },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Angka 3 adalah Merah, jadi Kuning BUKAN warna angka 3.",
      didYouKnow: 'Kata BUKAN di koding ditulis !=, misalnya warna != "Merah".',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ss-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Angka 4 TIDAK berwarna Merah?"
        : "Pernyataan: Angka 4 TIDAK berwarna Merah.",
      referencePuzzle: [4, 3, 2, 1],
      referenceColored: false,
      highlightNum: 4,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Hebat! Angka 4 berwarna Hijau, jadi memang TIDAK berwarna Merah.",
      didYouKnow: 'Pernyataan "TIDAK Merah" sama dengan kode[4] != "Merah" (True!).',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
    {
      id: "ss-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana segitiga yang atasnya BUKAN Merah, tapi berwarna Hijau?"
        : "Pilih segitiga yang bagian atasnya BUKAN Merah, TETAPI berwarna Hijau!",
      referencePuzzle: [4, 2, 3, 1],
      referenceColored: false,
      highlightNum: 4,
      choices: [
        { id: "a", label: "Pilihan A", triColors: [3, 2, 4, 1] },
        { id: "b", label: "Pilihan B", triColors: [4, 2, 3, 1] },
        { id: "c", label: "Pilihan C", triColors: [1, 3, 2, 4] },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Jawabanmu tepat sekali! Pilihan B bagian atasnya berwarna Hijau.",
      didYouKnow: 'Kita baru saja menggabungkan dua aturan: atas != "Merah" and atas == "Hijau"!',
      badFeedback: "✗ Hampir benar! Coba cek lagi pelan-pelan ya.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Tebak Sandi Segitiga! 🔺 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface TriBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  prompt: string;
  referencePuzzle: TriTuple;
  referenceColored: boolean;
  hintText?: string;
  options: Array<{ id: string; label: string; triColors?: TriTuple; isCorrect: boolean }>;
}

function buildTriBonusChallenges(): TriBonusChallenge[] {
  const challenges: TriBonusChallenge[] = [];

  // Ronde 1 (5 soal): Cocok Cepat (ketuk segitiga berwarna yang sama dengan target)
  for (let i = 0; i < 5; i++) {
    const p = shuffleDeterministic(ALL_NUMS, 9700 + i * 17) as TriTuple;
    const d1: TriTuple = [p[1], p[2], p[3], p[0]];
    const d2: TriTuple = [p[2], p[3], p[0], p[1]];
    const options = shuffleDeterministic(
      [
        { id: `tb1-${i}-a`, label: "Cocok!", triColors: p, isCorrect: true },
        { id: `tb1-${i}-b`, label: "Beda", triColors: d1, isCorrect: false },
        { id: `tb1-${i}-c`, label: "Beda", triColors: d2, isCorrect: false },
      ],
      9720 + i,
    );
    challenges.push({
      id: `tb-1-${i + 1}`,
      round: 1,
      prompt: "Ketuk segitiga yang warnanya SAMA PERSIS dengan target di atas!",
      referencePuzzle: p,
      referenceColored: true,
      options,
    });
  }

  // Ronde 2 (5 soal): Detektif Cepat (BENAR / SALAH untuk fakta visual)
  for (let i = 0; i < 5; i++) {
    const p = shuffleDeterministic(ALL_NUMS, 9800 + i * 19) as TriTuple;
    const isTrue = i % 2 === 0;
    const claimedNum = isTrue ? p[0] : p[1];
    challenges.push({
      id: `tb-2-${i + 1}`,
      round: 2,
      prompt: `Benar atau Salah: Bagian ATAS segitiga ini berwarna ${LABEL_BY_NUM[claimedNum]}?`,
      referencePuzzle: p,
      referenceColored: true,
      options: [
        { id: "true", label: "BENAR", isCorrect: isTrue },
        { id: "false", label: "SALAH", isCorrect: !isTrue },
      ],
    });
  }

  // Ronde 3 (5 soal): Tantangan Campur (1 dari 4 kartu besar + Petunjuk 💡)
  for (let i = 0; i < 5; i++) {
    const p = shuffleDeterministic(ALL_NUMS, 9900 + i * 23) as TriTuple;
    const d1: TriTuple = [p[0], p[1], p[3], p[2]];
    const d2: TriTuple = [p[1], p[0], p[2], p[3]];
    const d3: TriTuple = [p[3], p[2], p[1], p[0]];
    const options = shuffleDeterministic(
      [
        { id: `tb3-${i}-0`, label: "Kartu 1", triColors: p, isCorrect: true },
        { id: `tb3-${i}-1`, label: "Kartu 2", triColors: d1, isCorrect: false },
        { id: `tb3-${i}-2`, label: "Kartu 3", triColors: d2, isCorrect: false },
        { id: `tb3-${i}-3`, label: "Kartu 4", triColors: d3, isCorrect: false },
      ],
      9930 + i,
    );
    challenges.push({
      id: `tb-3-${i + 1}`,
      round: 3,
      prompt: `Pilih segitiga yang cocok dengan angka [${p.join(", ")}]!`,
      referencePuzzle: p,
      referenceColored: false,
      hintText: `Cek dari atas (${p[0]} = ${LABEL_BY_NUM[p[0]]}) hingga kanan bawah (${p[3]} = ${LABEL_BY_NUM[p[3]]})!`,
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

function SandiSegitigaBonusGame({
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
  const challenges = useMemo(() => buildTriBonusChallenges(), []);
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
      saveGameBestScore("sandi-segitiga", finalScore);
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
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`tb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-100 text-3xl shadow-xs">
            🔺
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Tebak Sandi Segitiga Selesai!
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
        <span className="rounded-full bg-amber-600 px-3 py-1 text-white">{roundTitle}</span>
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

      <div className="space-y-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 via-white to-emerald-50/40 p-3 text-center shadow-sm sm:p-4">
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

        <div className="flex flex-wrap items-center justify-center gap-2">
          {LEGEND.map((item) => (
            <div
              key={`tb-leg-${item.num}`}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs font-black text-slate-900"
            >
              <span
                style={{ backgroundColor: item.hex }}
                className="size-3.5 rounded-full border border-slate-700"
              />
              <span>= {item.num}</span>
            </div>
          ))}
        </div>

        <div className="mx-auto inline-flex rounded-2xl border-2 border-amber-300 bg-white p-3 shadow-xs">
          <FourPartTriangleSvg
            numbers={ch.referencePuzzle}
            colored={ch.referenceColored}
            sizeClass="h-24 w-28 sm:h-28 sm:w-32"
          />
        </div>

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
                className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-2 text-xs font-extrabold transition-all sm:text-sm ${
                  isPicked
                    ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                    : isWrong
                      ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                      : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-amber-400 active:scale-95"
                }`}
              >
                {isPicked && !prefersReducedMotion && (
                  <span
                    aria-hidden="true"
                    className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                  />
                )}
                {opt.triColors ? (
                  <FourPartTriangleSvg
                    numbers={opt.triColors}
                    colored
                    sizeClass="h-16 w-20 sm:h-20 sm:w-24"
                  />
                ) : (
                  <span>{opt.label}</span>
                )}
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
            {step + 1 >= challenges.length ? "Lihat Hasil Sandi Segitiga! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: SandiSegitigaMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function SandiSegitigaMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SandiSegitigaMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50TriQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildTriStage2Questions(gradeLevel), [gradeLevel]);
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
  const [showHint, setShowHint] = useState(false);
  const [legendCollapsed, setLegendCollapsed] = useState(false);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:sandi-segitiga:solved:${gradeLevel}`);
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["sandi-segitiga"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:sandi-segitiga:solved:${gradeLevel}`,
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
      const saved = saveGameBestScore("sandi-segitiga", nextScore);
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

  const jumpToRound = (roundIdx: number) => {
    setShowBonusTab(false);
    setStage2Mode(false);
    setIdx(roundIdx * QUESTIONS_PER_ROUND);
    setSelectedId(null);
    setStatus("idle");
    setShowHint(false);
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
    if (isLastS1) {
      const saved = saveGameBestScore("sandi-segitiga", score);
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

      <div className="relative z-10 w-full min-w-0 space-y-3.5 sm:space-y-4">
        {/* Stage & Bonus Game Stepper */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              setStage2Mode(false);
              setShowHint(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && !stage2Mode
                ? "border-amber-400 bg-amber-100 text-amber-900 ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Sandi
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
          <SandiSegitigaBonusGame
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
                  Lihat kode warna dan segitiga acuan di bawah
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

              <div className="flex flex-wrap items-center justify-center gap-2">
                {LEGEND.map((item) => {
                  const isHintNum = showHint && q2.highlightNum === item.num;
                  return (
                    <div
                      key={`s2-leg-${item.num}`}
                      className={`flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 shadow-xs transition ${
                        isHintNum
                          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-300"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <svg viewBox="0 0 32 28" className="size-5 shrink-0" aria-label={item.label}>
                        <polygon
                          points="16,2 30,26 2,26"
                          fill={item.hex}
                          stroke="#1e293b"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="font-mono text-xs font-black text-slate-900 sm:text-sm">
                        = {item.num}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mx-auto inline-flex rounded-2xl bg-white p-2.5 shadow-xs ring-1 ring-purple-200">
                <FourPartTriangleSvg
                  numbers={q2.referencePuzzle}
                  colored={q2.referenceColored}
                  highlightTop={showHint}
                  sizeClass="h-24 w-28 sm:h-28 sm:w-32"
                />
              </div>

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
                    {ch.colorNum && (
                      <svg viewBox="0 0 32 28" className="size-8 shrink-0" aria-hidden="true">
                        <polygon
                          points="16,2 30,26 2,26"
                          fill={HEX_BY_NUM[ch.colorNum]}
                          stroke="#1e293b"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    {ch.triColors && (
                      <FourPartTriangleSvg numbers={ch.triColors} colored sizeClass="h-16 w-20" />
                    )}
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
                          key={`ss-s2-star-${sIdx}`}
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
                        const saved = saveGameBestScore("sandi-segitiga", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:sandi-segitiga:stage2:${gradeLevel}`,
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
                      key={`ss-rnd-${r}`}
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

            {/* Legend + Main Puzzle Triangle */}
            <div className="flex flex-col items-center gap-2.5 rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-2.5 text-center shadow-sm sm:gap-3 sm:p-4">
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 sm:text-xs">
                  Kode Warna 1–4
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLegendCollapsed((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 md:hidden"
                  >
                    {legendCollapsed ? "Lihat Acuan ▾" : "Sembunyikan ▴"}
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
                <div className="animate-slide-fade-in flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>{q.hintText}</span>
                </div>
              )}

              <div
                className={`w-full flex-wrap items-center justify-center gap-2 ${
                  legendCollapsed ? "hidden md:flex" : "flex"
                }`}
              >
                {LEGEND.map((item) => {
                  const isHintTopNum = showHint && q.puzzle[0] === item.num;
                  return (
                    <div
                      key={item.num}
                      className={`flex items-center gap-1.5 rounded-2xl border px-2.5 py-1 shadow-xs transition sm:py-1.5 ${
                        isHintTopNum
                          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-300"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <svg
                        viewBox="0 0 32 28"
                        className="size-5 shrink-0 sm:size-6"
                        aria-label={item.label}
                      >
                        <polygon
                          points="16,2 30,26 2,26"
                          fill={item.hex}
                          stroke="#1e293b"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="font-mono text-xs font-black text-slate-900 sm:text-sm">
                        = {item.num}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                className={`rounded-2xl bg-white p-2.5 shadow-xs ring-1 sm:p-3 ${
                  status === "correct"
                    ? "animate-pop-in ring-2 ring-emerald-400"
                    : !prefersReducedMotion
                      ? "animate-target-pulse-glow ring-amber-200"
                      : "ring-amber-200"
                }`}
              >
                <FourPartTriangleSvg
                  numbers={q.puzzle}
                  colored={q.puzzleColored || status === "correct"}
                  highlightTop={showHint}
                  sizeClass="h-24 w-28 sm:h-32 sm:w-36"
                />
              </div>
            </div>

            <div key={q.id} className="animate-slide-fade-in space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q.prompt}</p>
              </div>

              {/* 3 Squishy Choice Cards */}
              <div
                className={`grid w-full min-w-0 gap-2.5 sm:gap-3 ${
                  q.options.some((o) => Boolean(o.label && o.label.length > 6))
                    ? "grid-cols-1 sm:grid-cols-3"
                    : "grid-cols-3"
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
                      className={`relative flex min-h-[88px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-[5px] px-1.5 py-2.5 shadow-sm transition-all duration-200 ${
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

                      {opt.colors ? (
                        <FourPartTriangleSvg
                          numbers={opt.colors}
                          colored
                          sizeClass="h-16 w-20 sm:h-20 sm:w-24"
                        />
                      ) : (
                        <span className="font-mono text-base font-black text-slate-900 sm:text-lg">
                          {opt.label}
                        </span>
                      )}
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
