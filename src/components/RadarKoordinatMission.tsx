import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Radar,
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

interface RadarKoordinatMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const ALL_COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;
const ALL_ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

type ColLetter = (typeof ALL_COLS)[number];
type RowNum = (typeof ALL_ROWS)[number];

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

interface RadarItem {
  emoji: string;
  label: string;
}

const RADAR_ITEMS: RadarItem[] = [
  { emoji: "✈️", label: "Pesawat" },
  { emoji: "🚀", label: "Roket" },
  { emoji: "🚗", label: "Mobil" },
  { emoji: "⛵", label: "Perahu" },
  { emoji: "🚁", label: "Helikopter" },
  { emoji: "🏀", label: "Bola basket" },
  { emoji: "⚽", label: "Bola sepak" },
  { emoji: "🏠", label: "Rumah" },
  { emoji: "🐠", label: "Ikan kuning" },
  { emoji: "🐦", label: "Burung" },
  { emoji: "🧸", label: "Beruang" },
  { emoji: "⭐", label: "Bintang" },
  { emoji: "🚲", label: "Sepeda" },
  { emoji: "🛸", label: "UFO" },
  { emoji: "🚂", label: "Kereta" },
  { emoji: "🎈", label: "Balon" },
];

interface PlacedObject extends RadarItem {
  colIdx: number;
  rowIdx: number;
  col: ColLetter;
  row: RowNum;
}

interface RadarOption {
  id: "a" | "b" | "c";
  emoji?: string;
  label: string;
}

interface Stage1RadarQuestion {
  id: string;
  tierLabel: string;
  size: number; // grid size (4..9)
  objects: PlacedObject[];
  prompt: string;
  targetColIdx: number;
  targetRowIdx: number;
  startColIdx?: number;
  startRowIdx?: number;
  highlightTargetCell: boolean;
  options: RadarOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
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

function placeObjects(
  size: number,
  count: number,
  seed: number,
  reservedCells: Array<{ c: number; r: number }> = [],
): PlacedObject[] {
  const rng = createSeededRng(seed);
  const items = shuffleDeterministic(RADAR_ITEMS, seed + 5).slice(0, count);
  const used = new Set<string>(reservedCells.map((p) => `${p.c}-${p.r}`));
  const placed: PlacedObject[] = [];

  for (const item of items) {
    let tries = 0;
    while (tries < 60) {
      tries += 1;
      const c = seededInt(rng, 0, size - 1);
      const r = seededInt(rng, 0, size - 1);
      const key = `${c}-${r}`;
      if (!used.has(key)) {
        used.add(key);
        placed.push({
          ...item,
          colIdx: c,
          rowIdx: r,
          col: ALL_COLS[c],
          row: ALL_ROWS[r],
        });
        break;
      }
    }
  }
  return placed;
}

function build50RadarQuestions(grade: GradeLevel): Stage1RadarQuestion[] {
  const baseSeed = grade === "1-2" ? 1081 : grade === "3-4" ? 3084 : 5086;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1RadarQuestion[] = [];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1400) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 19;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 4x4 atau 5x5 dengan 3-4 ikon besar berbeda
        const size = index < 7 ? 4 : 5;
        const objCount = index < 7 ? 3 : 4;
        const objects = placeObjects(size, objCount, qSeed);
        const target = objects[0];
        const sig = `12-easy-${size}-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        const wrong1Col = ALL_COLS[(target.colIdx + 1) % size];
        const wrong2Row = ALL_ROWS[(target.rowIdx + 1) % size];
        const rawOpts = shuffleDeterministic(
          [
            { label: `${target.col}, ${target.row}`, isCorrect: true },
            { label: `${wrong1Col}, ${target.row}`, isCorrect: false },
            { label: `${target.col}, ${wrong2Row}`, isCorrect: false },
          ],
          qSeed + 7,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-12-${index + 1}`,
          tierLabel: `Mudah • ${size}×${size}`,
          size,
          objects,
          prompt: `Di mana posisi ${target.emoji} ${target.label} di radar ini?`,
          targetColIdx: target.colIdx,
          targetRowIdx: target.rowIdx,
          highlightTargetCell: true,
          options,
          correctOptionId,
          hintText: `Ikuti sinar huruf dari atas dan sinar angka dari kiri ke kotak ${target.emoji}!`,
          okFeedback: `Hebat! ${target.emoji} ${target.label} ada di (${target.col}, ${target.row})!`,
          didYouKnow: `Di Python, lokasi ${target.label} ditulis sebagai ("${target.col}", ${target.row}).`,
          pythonToast: `posisi["${target.label.toLowerCase()}"] == ("${target.col}", ${target.row}) ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 5x5 atau 6x6, campuran cari koordinat dan cari ikon
        const size = index % 2 === 0 ? 5 : 6;
        const objCount = 5;
        const objects = placeObjects(size, objCount, qSeed);
        const target = objects[0];
        const askIcon = index % 2 === 1;
        const sig = `12-med-${askIcon ? "icon" : "coord"}-${size}-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        if (askIcon) {
          const others = objects.slice(1, 3);
          const rawOpts = shuffleDeterministic(
            [
              { emoji: target.emoji, label: target.label, isCorrect: true },
              { emoji: others[0].emoji, label: others[0].label, isCorrect: false },
              { emoji: others[1].emoji, label: others[1].label, isCorrect: false },
            ],
            qSeed + 11,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, emoji: o.emoji, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `rk-12-${index + 1}`,
            tierLabel: `Sedang • ${size}×${size}`,
            size,
            objects,
            prompt: `Benda apa yang ada di (${target.col}, ${target.row})?`,
            targetColIdx: target.colIdx,
            targetRowIdx: target.rowIdx,
            highlightTargetCell: false,
            options,
            correctOptionId,
            hintText: `Cari huruf ${target.col} di atas, lalu turun ke angka ${target.row}!`,
            okFeedback: `Tepat! Di (${target.col}, ${target.row}) ada ${target.emoji} ${target.label}!`,
            didYouKnow: `Huruf (${target.col}) selalu menunjukkan kolom, dan angka (${target.row}) menunjukkan baris!`,
            pythonToast: `radar["${target.col}"][${target.row}] == "${target.label}" ✓`,
          });
        } else {
          const wrong1Col = ALL_COLS[(target.colIdx + 1) % size];
          const wrong2Row = ALL_ROWS[(target.rowIdx + 1) % size];
          const rawOpts = shuffleDeterministic(
            [
              { label: `${target.col}, ${target.row}`, isCorrect: true },
              { label: `${wrong1Col}, ${target.row}`, isCorrect: false },
              { label: `${target.col}, ${wrong2Row}`, isCorrect: false },
            ],
            qSeed + 13,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `rk-12-${index + 1}`,
            tierLabel: `Sedang • ${size}×${size}`,
            size,
            objects,
            prompt: `Di mana posisi ${target.emoji} ${target.label} di radar ini?`,
            targetColIdx: target.colIdx,
            targetRowIdx: target.rowIdx,
            highlightTargetCell: true,
            options,
            correctOptionId,
            hintText: `Baca huruf di atas kotak ${target.emoji} dulu, lalu angka di sebelah kiri!`,
            okFeedback: `Benar! ${target.emoji} ${target.label} berada di (${target.col}, ${target.row})!`,
            didYouKnow: `Komputer menyimpan lokasi ${target.label} sebagai ("${target.col}", ${target.row}).`,
            pythonToast: `posisi["${target.label.toLowerCase()}"] == ("${target.col}", ${target.row}) ✓`,
          });
        }
      } else {
        // Soal 36-50 (Susah): 6x6 atau 7x7 dengan pengecoh berdekatan (selisih 1 langkah)
        const size = index % 2 === 0 ? 6 : 7;
        const objects = placeObjects(size, 6, qSeed);
        const target = objects[0];
        const sig = `12-hard-${size}-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        const adjCol = target.colIdx + 1 < size ? target.colIdx + 1 : target.colIdx - 1;
        const adjRow = target.rowIdx + 1 < size ? target.rowIdx + 1 : target.rowIdx - 1;
        const rawOpts = shuffleDeterministic(
          [
            { label: `${target.col}, ${target.row}`, isCorrect: true },
            { label: `${ALL_COLS[adjCol]}, ${target.row}`, isCorrect: false },
            { label: `${target.col}, ${ALL_ROWS[adjRow]}`, isCorrect: false },
          ],
          qSeed + 17,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-12-${index + 1}`,
          tierLabel: `Tantangan • ${size}×${size}`,
          size,
          objects,
          prompt: `Lihat teliti! Di mana posisi ${target.emoji} ${target.label}?`,
          targetColIdx: target.colIdx,
          targetRowIdx: target.rowIdx,
          highlightTargetCell: true,
          options,
          correctOptionId,
          hintText: `Ketuk kotak ${target.emoji} agar sinar biru & hijau menunjuk huruf dan angkanya!`,
          okFeedback: `Pintar! ${target.emoji} tepat di (${target.col}, ${target.row})!`,
          didYouKnow: `Ketelitian membaca koordinat mencegah robot meleset 1 langkah di peta!`,
          pythonToast: `posisi["${target.label.toLowerCase()}"] == ("${target.col}", ${target.row}) ✓`,
        });
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 6x6 s.d. 7x7, campuran baca koordinat & cari benda
        const size = index < 8 ? 6 : 7;
        const objects = placeObjects(size, 6, qSeed);
        const target = objects[0];
        const askIcon = index % 2 === 1;
        const sig = `34-easy-${askIcon ? "i" : "c"}-${size}-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        if (askIcon) {
          const others = objects.slice(1, 3);
          const rawOpts = shuffleDeterministic(
            [
              { emoji: target.emoji, label: target.label, isCorrect: true },
              { emoji: others[0].emoji, label: others[0].label, isCorrect: false },
              { emoji: others[1].emoji, label: others[1].label, isCorrect: false },
            ],
            qSeed + 5,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, emoji: o.emoji, label: o.label };
          });
          seen.add(sig);
          list.push({
            id: `rk-34-${index + 1}`,
            tierLabel: `Mudah • ${size}×${size}`,
            size,
            objects,
            prompt: `Objek apa yang terdeteksi di radar (${target.col}, ${target.row})?`,
            targetColIdx: target.colIdx,
            targetRowIdx: target.rowIdx,
            highlightTargetCell: false,
            options,
            correctOptionId,
            hintText: `Lacak kolom ${target.col} dari atas dan baris ${target.row} dari kiri!`,
            okFeedback: `Benar! Di (${target.col}, ${target.row}) ada ${target.emoji} ${target.label}!`,
            didYouKnow: `Dalam Python: radar[("${target.col}", ${target.row})] == "${target.label}".`,
            pythonToast: `radar[("${target.col}", ${target.row})] == "${target.label}" ✓`,
          });
        } else {
          const wrong1Col = ALL_COLS[(target.colIdx + 1) % size];
          const wrong2Row = ALL_ROWS[(target.rowIdx + 1) % size];
          const rawOpts = shuffleDeterministic(
            [
              { label: `${target.col}, ${target.row}`, isCorrect: true },
              { label: `${wrong1Col}, ${target.row}`, isCorrect: false },
              { label: `${target.col}, ${wrong2Row}`, isCorrect: false },
            ],
            qSeed + 9,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, label: o.label };
          });
          seen.add(sig);
          list.push({
            id: `rk-34-${index + 1}`,
            tierLabel: `Mudah • ${size}×${size}`,
            size,
            objects,
            prompt: `Tentukan koordinat (Huruf, Angka) untuk ${target.emoji} ${target.label}!`,
            targetColIdx: target.colIdx,
            targetRowIdx: target.rowIdx,
            highlightTargetCell: true,
            options,
            correctOptionId,
            hintText: `Baca huruf kolom di atas dulu, lalu angka baris di kiri!`,
            okFeedback: `Tepat! ${target.emoji} berada di (${target.col}, ${target.row})!`,
            didYouKnow: `Urutan (kolom, baris) adalah standar koordinat peta.`,
            pythonToast: `posisi["${target.label.toLowerCase()}"] == ("${target.col}", ${target.row}) ✓`,
          });
        }
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 7x7 s.d. 9x9 dengan 6-8 objek sekaligus
        const size = index < 25 ? 7 : 9;
        const objCount = index < 25 ? 7 : 8;
        const objects = placeObjects(size, objCount, qSeed);
        const target = objects[0];
        const sig = `34-med-${size}-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        const adjCol = target.colIdx + 1 < size ? target.colIdx + 1 : target.colIdx - 1;
        const adjRow = target.rowIdx + 1 < size ? target.rowIdx + 1 : target.rowIdx - 1;
        const rawOpts = shuffleDeterministic(
          [
            { label: `${target.col}, ${target.row}`, isCorrect: true },
            { label: `${ALL_COLS[adjCol]}, ${target.row}`, isCorrect: false },
            { label: `${target.col}, ${ALL_ROWS[adjRow]}`, isCorrect: false },
          ],
          qSeed + 11,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-34-${index + 1}`,
          tierLabel: `Sedang • ${size}×${size}`,
          size,
          objects,
          prompt: `Pada radar ${size}×${size}, di koordinat mana ${target.emoji} ${target.label} berada?`,
          targetColIdx: target.colIdx,
          targetRowIdx: target.rowIdx,
          highlightTargetCell: true,
          options,
          correctOptionId,
          hintText: `Gunakan sinar radar (ketuk sel) untuk memastikan huruf dan angkanya!`,
          okFeedback: `Mantap! ${target.emoji} ada di (${target.col}, ${target.row})!`,
          didYouKnow: `Pada radar ${size}×${size} terdapat ${size * size} sel koordinat unik.`,
          pythonToast: `posisi["${target.label.toLowerCase()}"] == ("${target.col}", ${target.row}) ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Soal 2 langkah geser
        const size = 8;
        const sc = seededInt(rng, 1, 5);
        const sr = seededInt(rng, 1, 5);
        const dc = index % 2 === 0 ? 2 : -1;
        const dr = index % 3 === 0 ? 2 : 1;
        const tc = sc + dc;
        const tr = sr + dr;
        const dirText = `${dc > 0 ? `${dc} langkah ke kanan` : `${Math.abs(dc)} langkah ke kiri`} dan ${dr} langkah ke bawah`;
        const sig = `34-hard-${sc}-${sr}-${tc}-${tr}`;
        if (seen.has(sig)) continue;

        const objects = placeObjects(size, 6, qSeed, [
          { c: sc, r: sr },
          { c: tc, r: tr },
        ]);
        const targetCol = ALL_COLS[tc];
        const targetRow = ALL_ROWS[tr];
        const rawOpts = shuffleDeterministic(
          [
            { label: `${targetCol}, ${targetRow}`, isCorrect: true },
            { label: `${ALL_COLS[tc]}, ${ALL_ROWS[sr]}`, isCorrect: false },
            { label: `${ALL_COLS[sc]}, ${ALL_ROWS[tr]}`, isCorrect: false },
          ],
          qSeed + 19,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-34-${index + 1}`,
          tierLabel: "Tantangan • 2 Langkah",
          size,
          objects,
          prompt: `Mulai dari (${ALL_COLS[sc]}, ${ALL_ROWS[sr]}), geser ${dirText} — ada di koordinat mana?`,
          targetColIdx: tc,
          targetRowIdx: tr,
          startColIdx: sc,
          startRowIdx: sr,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Mulai dari kotak ungu (${ALL_COLS[sc]}, ${ALL_ROWS[sr]}), lalu hitung langkahnya!`,
          okFeedback: `Hebat! Dari (${ALL_COLS[sc]}, ${ALL_ROWS[sr]}) tiba di (${targetCol}, ${targetRow})!`,
          didYouKnow: `Dalam Python, geser koordinat berarti col += ${dc}, row += ${dr}.`,
          pythonToast: `col, row = ("${targetCol}", ${targetRow}) ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        // Soal 1-15 (Mudah): 9x9 objek padat & pengecoh ketat
        const size = 9;
        const objects = placeObjects(size, 12, qSeed);
        const target = objects[0];
        const sig = `56-easy-${target.col}-${target.row}-${target.label}`;
        if (seen.has(sig)) continue;

        const adjCol = target.colIdx + 1 < size ? target.colIdx + 1 : target.colIdx - 1;
        const adjRow = target.rowIdx + 1 < size ? target.rowIdx + 1 : target.rowIdx - 1;
        const rawOpts = shuffleDeterministic(
          [
            { label: `${target.col}, ${target.row}`, isCorrect: true },
            { label: `${ALL_COLS[adjCol]}, ${target.row}`, isCorrect: false },
            { label: `${target.col}, ${ALL_ROWS[adjRow]}`, isCorrect: false },
          ],
          qSeed + 7,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-56-${index + 1}`,
          tierLabel: "Mudah • Radar 9×9",
          size,
          objects,
          prompt: `Temukan koordinat tepat untuk ${target.emoji} ${target.label} pada radar 9×9!`,
          targetColIdx: target.colIdx,
          targetRowIdx: target.rowIdx,
          highlightTargetCell: true,
          options,
          correctOptionId,
          hintText: `Cek kolom ${target.col} dan baris ${target.row} agar tidak meleset 1 sel!`,
          okFeedback: `Akurat! ${target.emoji} berada di (${target.col}, ${target.row})!`,
          didYouKnow: `Dalam array 2D Python, indeksnya adalah grid[${target.rowIdx}][${target.colIdx}].`,
          pythonToast: `grid[${target.rowIdx}][${target.colIdx}] == "${target.label}" ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Rute 2-4 arah di radar 9x9
        const size = 9;
        const sc = seededInt(rng, 2, 6);
        const sr = seededInt(rng, 2, 6);
        const routePatterns = [
          [
            { dc: 1, dr: 0, sym: "→" },
            { dc: 0, dr: 1, sym: "↓" },
            { dc: 1, dr: 0, sym: "→" },
          ],
          [
            { dc: -1, dr: 0, sym: "←" },
            { dc: 0, dr: 1, sym: "↓" },
            { dc: 0, dr: 1, sym: "↓" },
          ],
          [
            { dc: 0, dr: -1, sym: "↑" },
            { dc: 1, dr: 0, sym: "→" },
            { dc: 0, dr: 1, sym: "↓" },
            { dc: 1, dr: 0, sym: "→" },
          ],
          [
            { dc: 0, dr: 1, sym: "↓" },
            { dc: -1, dr: 0, sym: "←" },
          ],
        ];
        const steps = routePatterns[index % routePatterns.length];
        let tc = sc;
        let tr = sr;
        for (const st of steps) {
          tc += st.dc;
          tr += st.dr;
        }
        const routeStr = steps.map((s) => s.sym).join(" ");
        const sig = `56-med-${sc}-${sr}-${routeStr}`;
        if (seen.has(sig)) continue;

        const objects = placeObjects(size, 10, qSeed, [
          { c: sc, r: sr },
          { c: tc, r: tr },
        ]);
        const targetItem = RADAR_ITEMS[(index + 4) % RADAR_ITEMS.length];
        const placedTarget: PlacedObject = {
          ...targetItem,
          colIdx: tc,
          rowIdx: tr,
          col: ALL_COLS[tc],
          row: ALL_ROWS[tr],
        };
        const fullObjects = [
          placedTarget,
          ...objects.filter((o) => o.label !== targetItem.label).slice(0, 9),
        ];
        const others = fullObjects.slice(1, 3);
        const rawOpts = shuffleDeterministic(
          [
            { emoji: placedTarget.emoji, label: placedTarget.label, isCorrect: true },
            { emoji: others[0].emoji, label: others[0].label, isCorrect: false },
            { emoji: others[1].emoji, label: others[1].label, isCorrect: false },
          ],
          qSeed + 13,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, emoji: o.emoji, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-56-${index + 1}`,
          tierLabel: "Sedang • Rute 9×9",
          size,
          objects: fullObjects,
          prompt: `Mulai dari (${ALL_COLS[sc]}, ${ALL_ROWS[sr]}), ikuti rute ${routeStr} — objek apa tujuannya?`,
          targetColIdx: tc,
          targetRowIdx: tr,
          startColIdx: sc,
          startRowIdx: sr,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Mulai dari kotak ungu (${ALL_COLS[sc]}, ${ALL_ROWS[sr]}), ikuti panah ${routeStr}!`,
          okFeedback: `Luar biasa! Rute berakhir di (${placedTarget.col}, ${placedTarget.row}) = ${placedTarget.emoji} ${placedTarget.label}!`,
          didYouKnow: `Simulasi rute panah di grid adalah dasar algoritma navigasi robot.`,
          pythonToast: `target == ("${placedTarget.col}", ${placedTarget.row}, "${placedTarget.label}") ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Membandingkan 2 koordinat dengan DAN / ATAU / BUKAN
        const size = 9;
        const objects = placeObjects(size, 10, qSeed);
        const target = objects[0];
        const excludeCol = ALL_COLS[(target.colIdx + 1) % size];
        const d1 = objects.find((o) => o.label !== target.label) ?? objects[1];
        const d2 = objects.find((o) => o.label !== target.label && o.label !== d1.label) ?? objects[2];
        const sig = `56-hard-${target.col}-${target.row}-${excludeCol}-${target.label}`;
        if (seen.has(sig)) continue;

        const rawOpts = shuffleDeterministic(
          [
            { emoji: target.emoji, label: target.label, isCorrect: true },
            { emoji: d1.emoji, label: d1.label, isCorrect: false },
            { emoji: d2.emoji, label: d2.label, isCorrect: false },
          ],
          qSeed + 17,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, emoji: o.emoji, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `rk-56-${index + 1}`,
          tierLabel: "Tantangan • Logika",
          size,
          objects,
          prompt: `Pilih objek yang ada di Kolom ${target.col} DAN Baris ${target.row} (BUKAN di Kolom ${excludeCol})!`,
          targetColIdx: target.colIdx,
          targetRowIdx: target.rowIdx,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Cek dua syarat: kolom == ${target.col} sekaligus baris == ${target.row}!`,
          okFeedback: `Tepat! ${target.emoji} ${target.label} memenuhi (${target.col}, ${target.row})!`,
          didYouKnow: `Dalam Python: (col == "${target.col}") and (row == ${target.row}) and (col != "${excludeCol}").`,
          pythonToast: `(col == "${target.col}") and (row == ${target.row}) ✓`,
        });
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2 (Cek Fakta & Negasi — 9×9 Radar)
 * ========================================================================== */
const GRID_OBJECTS_S2: PlacedObject[] = [
  { colIdx: 0, rowIdx: 0, col: "A", row: 1, label: "Mobil merah", emoji: "🚗" },
  { colIdx: 6, rowIdx: 0, col: "G", row: 1, label: "Boneka beruang", emoji: "🧸" },
  { colIdx: 2, rowIdx: 1, col: "C", row: 2, label: "Bola basket", emoji: "🏀" },
  { colIdx: 8, rowIdx: 1, col: "I", row: 2, label: "Gunting", emoji: "✂️" },
  { colIdx: 4, rowIdx: 2, col: "E", row: 3, label: "Pesawat biru", emoji: "✈️" },
  { colIdx: 7, rowIdx: 3, col: "H", row: 4, label: "Ikan kuning", emoji: "🐠" },
  { colIdx: 3, rowIdx: 4, col: "D", row: 5, label: "Ikan oranye", emoji: "🐟" },
  { colIdx: 1, rowIdx: 5, col: "B", row: 6, label: "Helikopter", emoji: "🚁" },
  { colIdx: 8, rowIdx: 7, col: "I", row: 8, label: "Bola sepak", emoji: "⚽" },
  { colIdx: 1, rowIdx: 8, col: "B", row: 9, label: "Rumah", emoji: "🏠" },
  { colIdx: 6, rowIdx: 8, col: "G", row: 9, label: "Burung merah", emoji: "🐦" },
];

interface RadarStage2Question {
  id: string;
  tag: string;
  prompt: string;
  hintCol?: ColLetter;
  hintRow?: RowNum;
  choices: Array<{ id: string; label: string }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildRadarStage2Questions(grade: GradeLevel): RadarStage2Question[] {
  const isBasic = grade === "1-2";
  return [
    {
      id: "rc-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: 🚗 Mobil merah ada di (A, 1)?"
        : "Cek Fakta: Mobil merah (🚗) berada di koordinat (A, 1).",
      hintCol: "A",
      hintRow: 1,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Mobil merah berada di kolom A baris 1.",
      didYouKnow: 'Di Python, pasangan ("A", 1) disebut tuple untuk menyimpan lokasi tetap!',
      badFeedback: "✗ Lihat pojok kiri atas radar: 🚗 ada di (A, 1).",
    },
    {
      id: "rc-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: ✈️ Pesawat ada di kolom E DAN baris 3?"
        : "Cek Fakta Ganda: Pesawat (✈️) berada di kolom E DAN baris 3.",
      hintCol: "E",
      hintRow: 3,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! ✈️ terletak tepat di pertemuan kolom E dan baris 3.",
      didYouKnow: 'Syarat DAN (and) berarti kolom == "E" and baris == 3 harus sama-sama benar!',
      badFeedback: "✗ Cek kolom E dan baris 3 pada peta radar: di sana ada ✈️.",
    },
    {
      id: "rc-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana benda yang BUKAN ada di baris 2?"
        : "Pilih benda yang BUKAN berada di baris 2!",
      hintRow: 2,
      choices: [
        { id: "a", label: "Bola basket (🏀)" },
        { id: "b", label: "Gunting (✂️)" },
        { id: "c", label: "Helikopter (🚁)" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Helikopter ada di (B, 6), jadi BUKAN di baris 2.",
      didYouKnow: 'Kata BUKAN dalam koding ditulis != atau not, misalnya baris != 2.',
      badFeedback: "✗ Bola basket (C, 2) dan Gunting (I, 2) ada di baris 2.",
    },
    {
      id: "rc-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: 🏠 Rumah TIDAK ada di kolom G?"
        : "Pernyataan: Rumah (🏠) TIDAK berada di kolom G.",
      hintCol: "B",
      hintRow: 9,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Rumah ada di kolom B baris 9, jadi memang TIDAK di kolom G.",
      didYouKnow: 'Pernyataan "TIDAK di kolom G" sama dengan kolom != "G" yang bernilai True!',
      badFeedback: "✗ Di (G, 9) ada burung merah 🐦, sedangkan rumah 🏠 di (B, 9).",
    },
    {
      id: "rc-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana benda yang BUKAN di baris 1, tapi ada di kolom G?"
        : "Pilih objek yang BUKAN berada di baris 1, TETAPI berada di kolom G!",
      hintCol: "G",
      choices: [
        { id: "a", label: "Boneka beruang (🧸)" },
        { id: "b", label: "Burung merah (🐦)" },
        { id: "c", label: "Rumah (🏠)" },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Burung merah ada di (G, 9): bukan baris 1 DAN di kolom G.",
      didYouKnow: 'Kita baru saja memakai dua syarat sekaligus: kolom == "G" and baris != 1!',
      badFeedback: "✗ 🧸 ada di baris 1 (G, 1), sedangkan 🏠 ada di kolom B.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Detektif Radar! 📡 (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface RadarBonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  size: number;
  objects: PlacedObject[];
  prompt: string;
  targetCells: Array<{ c: number; r: number }>;
  options?: Array<{ id: string; label: string; isCorrect: boolean }>;
}

function buildRadarBonusChallenges(): RadarBonusChallenge[] {
  const rng = createSeededRng(8808);
  const challenges: RadarBonusChallenge[] = [];

  // Ronde 1 (5 soal): Ketuk Target Radar
  for (let i = 0; i < 5; i++) {
    const size = i < 2 ? 4 : 5;
    const objects = placeObjects(size, 4, 9100 + i * 17);
    const c = seededInt(rng, 0, size - 1);
    const r = seededInt(rng, 0, size - 1);
    challenges.push({
      id: `rb-1-${i + 1}`,
      round: 1,
      size,
      objects,
      prompt: `Ketuk kotak (${ALL_COLS[c]}, ${ALL_ROWS[r]}) di radar!`,
      targetCells: [{ c, r }],
    });
  }

  // Ronde 2 (5 soal): Tebak Koordinat dari ikon berkedip
  for (let i = 0; i < 5; i++) {
    const size = 5;
    const objects = placeObjects(size, 5, 9200 + i * 23);
    const target = objects[0];
    const adjC = (target.colIdx + 1) % size;
    const adjR = (target.rowIdx + 1) % size;
    const options = shuffleDeterministic(
      [
        { id: "a", label: `${target.col}, ${target.row}`, isCorrect: true },
        { id: "b", label: `${ALL_COLS[adjC]}, ${target.row}`, isCorrect: false },
        { id: "c", label: `${target.col}, ${ALL_ROWS[adjR]}`, isCorrect: false },
      ],
      9250 + i,
    );
    challenges.push({
      id: `rb-2-${i + 1}`,
      round: 2,
      size,
      objects,
      prompt: `Tebak koordinat ${target.emoji} ${target.label} yang berkedip!`,
      targetCells: [{ c: target.colIdx, r: target.rowIdx }],
      options,
    });
  }

  // Ronde 3 (5 soal): Cari Pasangan Benda (semua benda di Kolom X atau benda di Baris Y)
  for (let i = 0; i < 5; i++) {
    const size = 5;
    if (i % 2 === 0) {
      const targetCol = i % 3;
      const obj1: PlacedObject = {
        ...RADAR_ITEMS[i % RADAR_ITEMS.length],
        colIdx: targetCol,
        rowIdx: 0,
        col: ALL_COLS[targetCol],
        row: ALL_ROWS[0],
      };
      const obj2: PlacedObject = {
        ...RADAR_ITEMS[(i + 3) % RADAR_ITEMS.length],
        colIdx: targetCol,
        rowIdx: 3,
        col: ALL_COLS[targetCol],
        row: ALL_ROWS[3],
      };
      const decoys = placeObjects(size, 3, 9300 + i * 29, [
        { c: targetCol, r: 0 },
        { c: targetCol, r: 3 },
      ]).filter((d) => d.colIdx !== targetCol);

      challenges.push({
        id: `rb-3-${i + 1}`,
        round: 3,
        size,
        objects: [obj1, obj2, ...decoys],
        prompt: `Ketuk semua benda di Kolom ${ALL_COLS[targetCol]}!`,
        targetCells: [
          { c: targetCol, r: 0 },
          { c: targetCol, r: 3 },
        ],
      });
    } else {
      const targetRow = 1;
      const targetCol = (i + 1) % size;
      const item = RADAR_ITEMS[(i + 5) % RADAR_ITEMS.length];
      const targetObj: PlacedObject = {
        ...item,
        colIdx: targetCol,
        rowIdx: targetRow,
        col: ALL_COLS[targetCol],
        row: ALL_ROWS[targetRow],
      };
      const decoys = placeObjects(size, 3, 9350 + i * 31, [{ c: targetCol, r: targetRow }]);
      challenges.push({
        id: `rb-3-${i + 1}`,
        round: 3,
        size,
        objects: [targetObj, ...decoys],
        prompt: `Ketuk ${item.emoji} ${item.label} di Baris ${ALL_ROWS[targetRow]}!`,
        targetCells: [{ c: targetCol, r: targetRow }],
      });
    }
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

function DetektifRadarBonusGame({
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
  const challenges = useMemo(() => buildRadarBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedKeys, setPickedKeys] = useState<string[]>([]);
  const [wrongKey, setWrongKey] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hoverPos, setHoverPos] = useState<{ c: number | null; r: number | null }>({
    c: null,
    r: null,
  });

  const ch = challenges[step];
  if (!ch) return null;

  const objMap = new Map<string, PlacedObject>(ch.objects.map((o) => [`${o.colIdx}-${o.rowIdx}`, o]));
  const neededCount = ch.round === 3 ? ch.targetCells.length : 1;

  const handleTapCell = (c: number, r: number) => {
    setHoverPos({ c, r });
    if (ch.round === 2 || solved) return;
    const key = `${c}-${r}`;
    if (pickedKeys.includes(key)) return;

    const isHit = ch.targetCells.some((t) => t.c === c && t.r === r);
    if (isHit) {
      const nextPicked = [...pickedKeys, key];
      setPickedKeys(nextPicked);
      if (nextPicked.length >= neededCount) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setScore((s) => s + 100 * Math.min(4, nextStreak));
        setSolved(true);
        playStreakChimeSound(soundMuted, nextStreak);
        onBurst();
      } else {
        playNodeClickSound(soundMuted);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongKey(key);
      window.setTimeout(() => setWrongKey((prev) => (prev === key ? null : prev)), 320);
    }
  };

  const handleTapOption = (opt: { id: string; label: string; isCorrect: boolean }) => {
    if (solved) return;
    if (opt.isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setSolved(true);
      setPickedKeys([opt.id]);
      playStreakChimeSound(soundMuted, nextStreak);
      onBurst();
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setWrongKey(opt.id);
      window.setTimeout(() => setWrongKey((prev) => (prev === opt.id ? null : prev)), 320);
    }
  };

  const handleNext = () => {
    if (step + 1 >= challenges.length) {
      const finalScore = Math.max(score, 600);
      saveGameBestScore("radar-koordinat", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedKeys([]);
      setWrongKey(null);
      setSolved(false);
      setHoverPos({ c: null, r: null });
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-sky-300 bg-gradient-to-b from-sky-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`rb-conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-sky-100 text-3xl shadow-xs">
            📡
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Detektif Radar Hebat!
          </h3>
          <p className="text-xs font-bold text-slate-600 sm:text-sm">
            Kamu menyelesaikan semua 3 ronde Detektif Radar dengan skor{" "}
            <span className="font-black text-emerald-700">{score}</span>!
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setStep(0);
                setScore(0);
                setStreak(0);
                setPickedKeys([]);
                setWrongKey(null);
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
      ? "Ronde 1 • Ketuk Target Radar"
      : ch.round === 2
        ? "Ronde 2 • Tebak Koordinat"
        : "Ronde 3 • Cari Pasangan Benda";

  const solvedTarget = solved && ch.round === 1 ? ch.targetCells[0] : null;
  const gridColsClass = ch.size === 4 ? "grid-cols-5" : "grid-cols-6";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-sky-600 px-3 py-1 text-white">{roundTitle}</span>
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

      <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/70 via-white to-emerald-50/40 p-3 text-center shadow-sm sm:p-4">
        <p className="mb-3 text-sm font-black text-slate-900 sm:text-base">{ch.prompt}</p>

        <div className="w-full overflow-x-auto">
          <div
            onMouseLeave={() => setHoverPos({ c: null, r: null })}
            className={`mx-auto grid w-full max-w-[332px] ${gridColsClass} gap-1 sm:max-w-[460px] sm:gap-1.5`}
          >
            <div className="flex aspect-square min-w-0 items-center justify-center rounded-md border border-slate-200 bg-white p-0.5 text-[10px] font-bold text-slate-500">
              H/A
            </div>
            {ALL_COLS.slice(0, ch.size).map((col, c) => (
              <div
                key={`rb-c-${col}`}
                className={`flex aspect-square min-w-0 items-center justify-center rounded-md border p-0.5 text-xs font-bold ${
                  solvedTarget?.c === c
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : hoverPos.c === c
                      ? "border-sky-400 bg-sky-200 text-sky-950"
                      : "border-sky-200 bg-sky-100 text-sky-900"
                }`}
              >
                {col}
              </div>
            ))}

            {ALL_ROWS.slice(0, ch.size).map((row, r) => (
              <div key={`rb-r-${row}`} className="contents">
                <div
                  className={`flex aspect-square min-w-0 items-center justify-center rounded-md border p-0.5 text-xs font-bold ${
                    solvedTarget?.r === r
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : hoverPos.r === r
                        ? "border-emerald-400 bg-emerald-200 text-emerald-950"
                        : "border-emerald-200 bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {row}
                </div>
                {ALL_COLS.slice(0, ch.size).map((_, c) => {
                  const key = `${c}-${r}`;
                  const obj = objMap.get(key);
                  const isPicked = pickedKeys.includes(key);
                  const isWrong = wrongKey === key;
                  const isCrosshair =
                    (solvedTarget && (solvedTarget.c === c || solvedTarget.r === r)) ||
                    hoverPos.c === c ||
                    hoverPos.r === r;
                  const isR2Target =
                    ch.round === 2 && ch.targetCells[0].c === c && ch.targetCells[0].r === r;

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={ch.round === 2 || solved}
                      onMouseEnter={() => setHoverPos({ c, r })}
                      onClick={() => handleTapCell(c, r)}
                      className={`relative flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 p-0.5 text-base transition-all sm:text-xl ${
                        isPicked
                          ? "animate-pop-in border-emerald-500 bg-emerald-100 ring-2 ring-emerald-300"
                          : isWrong
                            ? "animate-gentle-shake border-rose-400 bg-rose-50"
                            : isR2Target
                              ? `border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300 ${
                                  prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                }`
                              : isCrosshair
                                ? "border-sky-300 bg-sky-50"
                                : "border-slate-200 bg-white hover:border-sky-400 active:scale-95"
                      }`}
                    >
                      {isPicked && !prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                        />
                      )}
                      <span>{obj ? obj.emoji : isPicked ? "📡" : ""}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {ch.round === 2 && ch.options && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {ch.options.map((opt) => {
              const isPicked = pickedKeys.includes(opt.id);
              const isWrong = wrongKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={solved}
                  onClick={() => handleTapOption(opt)}
                  className={`relative min-h-[52px] cursor-pointer overflow-hidden rounded-2xl border-2 border-b-4 px-2 py-2 font-mono text-sm font-black transition-all ${
                    isPicked
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-sky-400 active:scale-95"
                  }`}
                >
                  ({opt.label})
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
            {step + 1 >= challenges.length ? "Lihat Hasil Detektif Radar! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: RadarKoordinatMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function RadarKoordinatMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: RadarKoordinatMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50RadarQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildRadarStage2Questions(gradeLevel), [gradeLevel]);
  const stage1Count = stage1Questions.length;
  const totalRounds = Math.ceil(stage1Count / QUESTIONS_PER_ROUND);

  const [idx, setIdx] = useState(0);
  const [stage2Mode, setStage2Mode] = useState(false);
  const [showBonusTab, setShowBonusTab] = useState(false);

  const [s2Idx, setS2Idx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);

  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [s2Shaking, setS2Shaking] = useState<string | null>(null);

  const [showHint, setShowHint] = useState(false);
  const [radarColIdx, setRadarColIdx] = useState<number | null>(null);
  const [radarRowIdx, setRadarRowIdx] = useState<number | null>(null);
  const [s2Col, setS2Col] = useState<ColLetter | null>(null);
  const [s2Row, setS2Row] = useState<RowNum | null>(null);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:radar-koordinat:solved:${gradeLevel}`);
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["radar-koordinat"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:radar-koordinat:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const clearCrosshair = () => {
    setRadarColIdx(null);
    setRadarRowIdx(null);
    setS2Col(null);
    setS2Row(null);
  };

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
      const saved = saveGameBestScore("radar-koordinat", nextScore);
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
    clearCrosshair();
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
    clearCrosshair();
    if (isLastS1) {
      const saved = saveGameBestScore("radar-koordinat", score);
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
  const activeS2Col = s2Col ?? (showHint || s2Status === "correct" ? q2?.hintCol ?? null : null);
  const activeS2Row = s2Row ?? (showHint || s2Status === "correct" ? q2?.hintRow ?? null : null);

  const activeColIdx =
    radarColIdx !== null ? radarColIdx : q && (showHint || status === "correct") ? q.targetColIdx : null;
  const activeRowIdx =
    radarRowIdx !== null ? radarRowIdx : q && (showHint || status === "correct") ? q.targetRowIdx : null;

  const gridColsClassMap: Record<number, string> = {
    4: "grid-cols-5",
    5: "grid-cols-6",
    6: "grid-cols-7",
    7: "grid-cols-8",
    8: "grid-cols-9",
    9: "grid-cols-10",
  };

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
              clearCrosshair();
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && !stage2Mode
                ? "border-sky-400 bg-sky-100 text-sky-900 ring-2 ring-sky-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Radar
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
              clearCrosshair();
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
              clearCrosshair();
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
          <DetektifRadarBonusGame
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

            <div className="space-y-2.5 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-sky-50/40 p-2.5 text-center shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">
                  Ketuk huruf atau angka untuk sinar radar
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

              <div className="w-full overflow-x-auto">
                <div
                  onMouseLeave={() => {
                    setS2Col(null);
                    setS2Row(null);
                  }}
                  className="mx-auto grid w-full min-w-[290px] max-w-[332px] grid-cols-10 gap-0.5 sm:max-w-[460px] sm:gap-1"
                >
                  <div className="flex aspect-square min-w-0 items-center justify-center rounded-md bg-slate-100 p-0.5 text-[10px] font-bold text-slate-500 sm:text-xs">
                    H/A
                  </div>
                  {ALL_COLS.map((c) => {
                    const isColActive = activeS2Col === c;
                    const isHintCol = showHint && q2.hintCol === c;
                    return (
                      <button
                        key={`s2c-${c}`}
                        type="button"
                        onMouseEnter={() => setS2Col(c)}
                        onClick={() => setS2Col((prev) => (prev === c ? null : c))}
                        className={`flex aspect-square min-w-0 cursor-pointer flex-col items-center justify-center rounded-md border p-0.5 text-[10px] font-bold transition sm:text-xs ${
                          isColActive
                            ? "border-sky-500 bg-sky-500 text-white"
                            : "border-sky-200 bg-sky-100 text-sky-900 hover:bg-sky-200"
                        } ${isHintCol && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                      >
                        {c}
                      </button>
                    );
                  })}

                  {ALL_ROWS.map((r) => {
                    const isRowActive = activeS2Row === r;
                    const isHintRow = showHint && q2.hintRow === r;
                    return (
                      <div key={`s2r-${r}`} className="contents">
                        <button
                          type="button"
                          onMouseEnter={() => setS2Row(r)}
                          onClick={() => setS2Row((prev) => (prev === r ? null : r))}
                          className={`flex aspect-square min-w-0 cursor-pointer items-center justify-center rounded-md border p-0.5 text-[10px] font-bold transition sm:text-xs ${
                            isRowActive
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-emerald-200 bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                          } ${isHintRow && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                        >
                          {r}
                        </button>
                        {ALL_COLS.map((c) => {
                          const obj = GRID_OBJECTS_S2.find((o) => o.col === c && o.row === r);
                          const inCol = activeS2Col === c;
                          const inRow = activeS2Row === r;
                          const isMeet = inCol && inRow;
                          return (
                            <button
                              key={`s2cell-${c}-${r}`}
                              type="button"
                              onClick={() => {
                                if (s2Col === c && s2Row === r) {
                                  setS2Col(null);
                                  setS2Row(null);
                                } else {
                                  setS2Col(c);
                                  setS2Row(r);
                                }
                              }}
                              className={`flex aspect-square min-w-0 cursor-pointer items-center justify-center rounded-md border p-0.5 text-sm transition sm:text-lg ${
                                isMeet
                                  ? "border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300"
                                  : inCol
                                    ? "border-sky-300 bg-sky-100/75"
                                    : inRow
                                      ? "border-emerald-300 bg-emerald-100/75"
                                      : "border-slate-200/90 bg-white"
                              }`}
                            >
                              {obj?.emoji ?? ""}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div key={q2.id} className="animate-slide-fade-in pt-1">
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
                    className={`relative flex min-h-[56px] cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all duration-200 ${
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
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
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
                          key={`rk-s2-star-${sIdx}`}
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
                        const saved = saveGameBestScore("radar-koordinat", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:radar-koordinat:stage2:${gradeLevel}`,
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
                      clearCrosshair();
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
            <div className="space-y-2 rounded-2xl border border-sky-100 bg-sky-50/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span className="rounded-full bg-sky-600 px-3 py-1 text-white">
                  Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                  {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                  {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-sky-800 ring-1 ring-sky-200">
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
                      key={`rk-rnd-${r}`}
                      type="button"
                      onClick={() => jumpToRound(r)}
                      className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        currentRoundIdx === r
                          ? "bg-sky-600 text-white shadow-xs"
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
                <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-800 ring-1 ring-sky-200">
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

            {/* Radar Grid Card */}
            <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/90 via-white to-emerald-50/40 p-2.5 shadow-sm sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-sky-900 shadow-xs ring-1 ring-sky-200 sm:text-xs">
                  <Radar className="size-3.5 text-sky-600" />
                  Ketuk huruf / angka untuk sinar radar
                </span>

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
                <div className="animate-slide-fade-in mb-2.5 flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-950">
                  <Lightbulb className="size-4 shrink-0 text-amber-600" />
                  <span>{q.hintText}</span>
                </div>
              )}

              <div className="w-full overflow-x-auto">
                <div
                  onMouseLeave={() => {
                    setRadarColIdx(null);
                    setRadarRowIdx(null);
                  }}
                  className={`mx-auto grid w-full max-w-[332px] ${
                    gridColsClassMap[q.size] ?? "grid-cols-6"
                  } ${
                    q.size <= 6
                      ? "gap-1 sm:max-w-[460px] sm:gap-1.5"
                      : "min-w-[290px] gap-0.5 sm:max-w-[460px] sm:gap-1"
                  }`}
                >
                  <div className="flex aspect-square min-w-0 flex-col items-center justify-center rounded-md border border-slate-200 bg-white p-0.5 text-[9px] font-bold leading-none text-slate-500 sm:text-[10px]">
                    <span className="text-sky-700">H ↓</span>
                    <span className="text-emerald-700">A →</span>
                  </div>

                  {ALL_COLS.slice(0, q.size).map((c, cIdx) => {
                    const isSolvedCol = status === "correct" && q.targetColIdx === cIdx;
                    const isActiveCol = activeColIdx === cIdx;
                    const isHintCol = showHint && q.targetColIdx === cIdx;
                    return (
                      <button
                        key={`c-${c}`}
                        type="button"
                        onMouseEnter={() => setRadarColIdx(cIdx)}
                        onClick={() => setRadarColIdx((prev) => (prev === cIdx ? null : cIdx))}
                        className={`flex aspect-square min-w-0 cursor-pointer flex-col items-center justify-center rounded-md border p-0.5 font-bold transition ${
                          q.size <= 6 ? "text-xs" : "text-[10px] sm:text-xs"
                        } ${
                          isSolvedCol
                            ? "border-emerald-600 bg-emerald-500 text-white shadow-xs"
                            : isActiveCol
                              ? "border-sky-500 bg-sky-500 text-white"
                              : "border-sky-200 bg-sky-100 text-sky-900 hover:bg-sky-200"
                        } ${isHintCol && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                      >
                        <span>{c}</span>
                        {isHintCol && (
                          <ArrowDown
                            className={`size-2.5 ${prefersReducedMotion ? "" : "animate-bounce"}`}
                          />
                        )}
                      </button>
                    );
                  })}

                  {ALL_ROWS.slice(0, q.size).map((r, rIdx) => {
                    const isSolvedRow = status === "correct" && q.targetRowIdx === rIdx;
                    const isActiveRow = activeRowIdx === rIdx;
                    const isHintRow = showHint && q.targetRowIdx === rIdx;

                    return (
                      <div key={`r-${r}`} className="contents">
                        <button
                          type="button"
                          onMouseEnter={() => setRadarRowIdx(rIdx)}
                          onClick={() => setRadarRowIdx((prev) => (prev === rIdx ? null : rIdx))}
                          className={`flex aspect-square min-w-0 cursor-pointer items-center justify-center gap-0.5 rounded-md border p-0.5 font-bold transition ${
                            q.size <= 6 ? "text-xs" : "text-[10px] sm:text-xs"
                          } ${
                            isSolvedRow
                              ? "border-emerald-600 bg-emerald-500 text-white shadow-xs"
                              : isActiveRow
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : "border-emerald-200 bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                          } ${isHintRow && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                        >
                          <span>{r}</span>
                          {isHintRow && (
                            <ArrowRight
                              className={`size-2.5 ${prefersReducedMotion ? "" : "animate-pulse"}`}
                            />
                          )}
                        </button>

                        {ALL_COLS.slice(0, q.size).map((c, cIdx) => {
                          const obj = q.objects.find((o) => o.colIdx === cIdx && o.rowIdx === rIdx);
                          const isTarget = q.targetColIdx === cIdx && q.targetRowIdx === rIdx;
                          const isStart = q.startColIdx === cIdx && q.startRowIdx === rIdx;
                          const inCol = activeColIdx === cIdx;
                          const inRow = activeRowIdx === rIdx;
                          const isMeet = inCol && inRow;

                          return (
                            <button
                              key={`${c}-${r}`}
                              type="button"
                              onMouseEnter={() => {
                                setRadarColIdx(cIdx);
                                setRadarRowIdx(rIdx);
                              }}
                              onClick={() => {
                                if (radarColIdx === cIdx && radarRowIdx === rIdx) {
                                  clearCrosshair();
                                } else {
                                  setRadarColIdx(cIdx);
                                  setRadarRowIdx(rIdx);
                                }
                              }}
                              className={`flex aspect-square min-w-0 cursor-pointer items-center justify-center rounded-md border p-0.5 transition-all ${
                                q.size <= 6 ? "text-base sm:text-xl" : "text-sm sm:text-lg"
                              } ${
                                isTarget && status === "correct"
                                  ? "animate-pop-in border-emerald-500 bg-emerald-200 ring-2 ring-emerald-400"
                                  : isTarget && q.highlightTargetCell
                                    ? `border-amber-400 bg-amber-100/90 ring-2 ring-amber-300 ${
                                        prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                      }`
                                    : isStart
                                      ? "border-purple-500 bg-purple-100 ring-2 ring-purple-300"
                                      : isMeet
                                        ? "border-indigo-400 bg-indigo-100"
                                        : inCol
                                          ? "border-sky-300 bg-sky-100/75"
                                          : inRow
                                            ? "border-emerald-300 bg-emerald-100/75"
                                            : "border-slate-200/90 bg-white"
                              }`}
                              title={obj ? `${obj.label} (${c}, ${r})` : `(${c}, ${r})`}
                            >
                              {obj ? <span className="leading-none select-none">{obj.emoji}</span> : null}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div key={q.id} className="animate-slide-fade-in space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q.prompt}</p>
              </div>

              <div
                className={`grid w-full min-w-0 gap-2.5 ${
                  q.options.some((o) => Boolean(o.emoji))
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

                      {opt.emoji && <span className="text-xl sm:text-2xl">{opt.emoji}</span>}
                      <span className="text-center font-mono text-xs font-black text-slate-900 sm:text-sm">
                        {opt.emoji ? opt.label : `(${opt.label})`}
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
                    Baca <strong className="text-sky-700">huruf di atas</strong> dulu, baru{" "}
                    <strong className="text-emerald-700">angka di kiri</strong> (atau ketuk{" "}
                    <strong>Petunjuk 💡</strong>)!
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
                  Ketuk pilihan (a, b, atau c) yang sesuai di atas ya!
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
