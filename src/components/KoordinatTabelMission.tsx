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

interface KoordinatTabelMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const QUESTIONS_PER_ROUND = 5;
const TOTAL_STAGE1_QUESTIONS = 50;

const EMOJI_POOL = [
  { icon: "🍎", name: "Apel" },
  { icon: "🚗", name: "Mobil" },
  { icon: "🏠", name: "Rumah" },
  { icon: "⭐", name: "Bintang" },
  { icon: "🚀", name: "Roket" },
  { icon: "🐱", name: "Kucing" },
  { icon: "🌸", name: "Bunga" },
  { icon: "🎈", name: "Balon" },
  { icon: "⚽", name: "Bola" },
  { icon: "📚", name: "Buku" },
  { icon: "🍌", name: "Pisang" },
  { icon: "🐸", name: "Katak" },
  { icon: "🦋", name: "Kupu" },
  { icon: "🍩", name: "Donat" },
  { icon: "⛵", name: "Perahu" },
  { icon: "🌞", name: "Matahari" },
  { icon: "🍓", name: "Stroberi" },
  { icon: "🐶", name: "Anjing" },
  { icon: "🌳", name: "Pohon" },
  { icon: "🎁", name: "Kado" },
  { icon: "🍦", name: "Es Krim" },
  { icon: "🚲", name: "Sepeda" },
  { icon: "🐧", name: "Penguin" },
  { icon: "🔔", name: "Lonceng" },
  { icon: "💎", name: "Permata" },
];

const SYMBOL_POOL = [
  { icon: "A1", name: "A1" },
  { icon: "B2", name: "B2" },
  { icon: "C3", name: "C3" },
  { icon: "D4", name: "D4" },
  { icon: "7★", name: "7★" },
  { icon: "9◆", name: "9◆" },
  { icon: "3▲", name: "3▲" },
  { icon: "5●", name: "5●" },
  { icon: "2■", name: "2■" },
  { icon: "8✦", name: "8✦" },
  { icon: "4❖", name: "4❖" },
  { icon: "6⬢", name: "6⬢" },
  { icon: "🍎", name: "Apel" },
  { icon: "🚀", name: "Roket" },
  { icon: "⭐", name: "Bintang" },
  { icon: "💎", name: "Permata" },
  { icon: "⚡", name: "Petir" },
  { icon: "🔑", name: "Kunci" },
  { icon: "🧭", name: "Kompas" },
  { icon: "🎯", name: "Target" },
  { icon: "🛸", name: "UFO" },
  { icon: "🏆", name: "Piala" },
  { icon: "🎲", name: "Dadu" },
  { icon: "🔔", name: "Lonceng" },
  { icon: "🌈", name: "Pelangi" },
];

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

interface TableCellItem {
  icon: string;
  name: string;
}

interface CoordOption {
  id: "a" | "b" | "c";
  icon?: string;
  label: string;
}

interface Stage1CoordQuestion {
  id: string;
  tierLabel: string;
  rows: number;
  cols: number;
  grid: TableCellItem[][];
  prompt: string;
  targetRow: number; // 0-indexed
  targetCol: number; // 0-indexed
  startRow?: number;
  startCol?: number;
  highlightTargetCell: boolean;
  options: CoordOption[];
  correctOptionId: "a" | "b" | "c";
  hintText: string;
  okFeedback: string;
  didYouKnow: string;
  pythonToast: string;
}

function buildGrid(
  rows: number,
  cols: number,
  pool: TableCellItem[],
  seed: number,
): TableCellItem[][] {
  const picked = shuffleDeterministic(pool, seed).slice(0, rows * cols);
  const grid: TableCellItem[][] = [];
  for (let r = 0; r < rows; r++) {
    grid.push(picked.slice(r * cols, (r + 1) * cols));
  }
  return grid;
}

function build50CoordQuestions(grade: GradeLevel): Stage1CoordQuestion[] {
  const baseSeed = grade === "1-2" ? 1071 : grade === "3-4" ? 3074 : 5076;
  const rng = createSeededRng(baseSeed);
  const seen = new Set<string>();
  const list: Stage1CoordQuestion[] = [];

  let attempts = 0;
  while (list.length < TOTAL_STAGE1_QUESTIONS && attempts < 1200) {
    attempts += 1;
    const index = list.length;
    const qSeed = baseSeed + attempts * 17;

    if (grade === "1-2") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 3x3, cari benda di Baris B, Kolom K
        const rows = 3;
        const cols = 3;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        const c = seededInt(rng, 0, cols - 1);
        const target = grid[r][c];
        const sig = `12-easy-${r}-${c}-${target.name}`;
        if (seen.has(sig)) continue;

        const others = shuffleDeterministic(
          grid.flat().filter((it) => it.name !== target.name),
          qSeed + 3,
        ).slice(0, 2);
        const rawOpts = shuffleDeterministic(
          [
            { icon: target.icon, label: target.name, isCorrect: true },
            { icon: others[0].icon, label: others[0].name, isCorrect: false },
            { icon: others[1].icon, label: others[1].name, isCorrect: false },
          ],
          qSeed + 7,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, icon: o.icon, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `kt-12-${index + 1}`,
          tierLabel: "Mudah • 3×3",
          rows,
          cols,
          grid,
          prompt: `Benda apa yang ada di Baris ${r + 1}, Kolom ${c + 1}?`,
          targetRow: r,
          targetCol: c,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Ikuti Baris ${r + 1} ke kanan dan Kolom ${c + 1} ke bawah sampai bertemu!`,
          okFeedback: `Benar! Di Baris ${r + 1}, Kolom ${c + 1} ada ${target.icon} ${target.name}!`,
          didYouKnow: `Di Python, posisi baris dan kolom ditulis tabel[${r}][${c}] == "${target.name}".`,
          pythonToast: `tabel[${r}][${c}] == "${target.name}" ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 3x4 atau 4x4, campuran benda di (B, K) dan kebalikan "Di kotak mana gambar ini?"
        const rows = index % 2 === 0 ? 3 : 4;
        const cols = 4;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        const c = seededInt(rng, 0, cols - 1);
        const target = grid[r][c];
        const isReverse = index % 2 === 1;
        const sig = `12-med-${isReverse ? "rev" : "fwd"}-${rows}x${cols}-${r}-${c}-${target.name}`;
        if (seen.has(sig)) continue;

        if (isReverse) {
          const coordPool: Array<{ r: number; c: number }> = [];
          for (let rr = 0; rr < rows; rr++) {
            for (let cc = 0; cc < cols; cc++) {
              if (rr !== r || cc !== c) coordPool.push({ r: rr, c: cc });
            }
          }
          const wrongCoords = shuffleDeterministic(coordPool, qSeed + 5).slice(0, 2);
          const rawOpts = shuffleDeterministic(
            [
              { label: `Baris ${r + 1}, Kolom ${c + 1}`, isCorrect: true },
              {
                label: `Baris ${wrongCoords[0].r + 1}, Kolom ${wrongCoords[0].c + 1}`,
                isCorrect: false,
              },
              {
                label: `Baris ${wrongCoords[1].r + 1}, Kolom ${wrongCoords[1].c + 1}`,
                isCorrect: false,
              },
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
            id: `kt-12-${index + 1}`,
            tierLabel: `Sedang • ${rows}×${cols}`,
            rows,
            cols,
            grid,
            prompt: `Di kotak mana ${target.icon} ${target.name} berada?`,
            targetRow: r,
            targetCol: c,
            highlightTargetCell: true,
            options,
            correctOptionId,
            hintText: `Lihat angka Baris di sebelah kiri dan angka Kolom di atas gambar ${target.icon}!`,
            okFeedback: `Tepat! ${target.icon} ${target.name} ada di Baris ${r + 1}, Kolom ${c + 1}!`,
            didYouKnow: `Koordinat (${r + 1}, ${c + 1}) membantu komputer menemukan lokasi benda dengan cepat!`,
            pythonToast: `lokasi("${target.name}") == (${r + 1}, ${c + 1}) ✓`,
          });
        } else {
          const others = shuffleDeterministic(
            grid.flat().filter((it) => it.name !== target.name),
            qSeed + 5,
          ).slice(0, 2);
          const rawOpts = shuffleDeterministic(
            [
              { icon: target.icon, label: target.name, isCorrect: true },
              { icon: others[0].icon, label: others[0].name, isCorrect: false },
              { icon: others[1].icon, label: others[1].name, isCorrect: false },
            ],
            qSeed + 11,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, icon: o.icon, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `kt-12-${index + 1}`,
            tierLabel: `Sedang • ${rows}×${cols}`,
            rows,
            cols,
            grid,
            prompt: `Benda apa yang ada di Baris ${r + 1}, Kolom ${c + 1}?`,
            targetRow: r,
            targetCol: c,
            highlightTargetCell: false,
            options,
            correctOptionId,
            hintText: `Ikuti Baris ${r + 1} dari kiri dan Kolom ${c + 1} dari atas!`,
            okFeedback: `Hebat! Titik temu Baris ${r + 1} dan Kolom ${c + 1} adalah ${target.icon} ${target.name}!`,
            didYouKnow: `Di Python, tabel 2 dimensi dibaca baris dulu baru kolom: tabel[${r}][${c}].`,
            pythonToast: `tabel[${r}][${c}] == "${target.name}" ✓`,
          });
        }
      } else {
        // Soal 36-50 (Susah): 4x4 dengan pengecoh tertukar Baris vs Kolom ((B, K) vs (K, B))
        const rows = 4;
        const cols = 4;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        let c = seededInt(rng, 0, cols - 1);
        if (c === r) c = (r + 1) % cols;
        const target = grid[r][c];
        const swapped = grid[c][r];
        const sig = `12-hard-${r}-${c}-${target.name}-${swapped.name}`;
        if (seen.has(sig)) continue;

        const isReverse = index % 2 === 0;
        if (isReverse) {
          const extra = shuffleDeterministic(
            [
              { r: (r + 1) % rows, c },
              { r, c: (c + 1) % cols },
            ],
            qSeed + 3,
          )[0];
          const rawOpts = shuffleDeterministic(
            [
              { label: `Baris ${r + 1}, Kolom ${c + 1}`, isCorrect: true },
              { label: `Baris ${c + 1}, Kolom ${r + 1}`, isCorrect: false },
              { label: `Baris ${extra.r + 1}, Kolom ${extra.c + 1}`, isCorrect: false },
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
            id: `kt-12-${index + 1}`,
            tierLabel: "Tantangan • 4×4",
            rows,
            cols,
            grid,
            prompt: `Jangan tertukar! Di kotak mana ${target.icon} ${target.name} berada?`,
            targetRow: r,
            targetCol: c,
            highlightTargetCell: true,
            options,
            correctOptionId,
            hintText: `Ingat: baca Baris (kiri) terlebih dahulu, baru Kolom (atas)!`,
            okFeedback: `Pintar! ${target.icon} ada di Baris ${r + 1}, Kolom ${c + 1} (bukan terbalik)!`,
            didYouKnow: `Urutan (baris, kolom) sangat penting di komputer agar tidak salah kotak!`,
            pythonToast: `baris=${r + 1}, kolom=${c + 1} -> "${target.name}" ✓`,
          });
        } else {
          const extra = shuffleDeterministic(
            grid.flat().filter((it) => it.name !== target.name && it.name !== swapped.name),
            qSeed + 5,
          )[0];
          const rawOpts = shuffleDeterministic(
            [
              { icon: target.icon, label: target.name, isCorrect: true },
              { icon: swapped.icon, label: swapped.name, isCorrect: false },
              { icon: extra.icon, label: extra.name, isCorrect: false },
            ],
            qSeed + 15,
          );
          const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
          let correctOptionId: "a" | "b" | "c" = "a";
          const options = rawOpts.map((o, i) => {
            const id = ids[i];
            if (o.isCorrect) correctOptionId = id;
            return { id, icon: o.icon, label: o.label };
          });

          seen.add(sig);
          list.push({
            id: `kt-12-${index + 1}`,
            tierLabel: "Tantangan • 4×4",
            rows,
            cols,
            grid,
            prompt: `Hati-hati tertukar! Benda apa di Baris ${r + 1}, Kolom ${c + 1}?`,
            targetRow: r,
            targetCol: c,
            highlightTargetCell: false,
            options,
            correctOptionId,
            hintText: `Baris ${r + 1} ada di sebelah kiri, Kolom ${c + 1} ada di atas!`,
            okFeedback: `Keren! Baris ${r + 1}, Kolom ${c + 1} adalah ${target.icon} ${target.name}!`,
            didYouKnow: `tabel[${r}][${c}] berbeda dengan tabel[${c}][${r}] jika baris dan kolomnya tidak sama.`,
            pythonToast: `tabel[${r}][${c}] == "${target.name}" ✓`,
          });
        }
      }
    } else if (grade === "3-4") {
      if (index < 15) {
        // Soal 1-15 (Mudah): 4x4 campuran arah baca (Baris, Kolom) dan (Kolom, Baris)
        const rows = 4;
        const cols = 4;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        let c = seededInt(rng, 0, cols - 1);
        if (c === r) c = (r + 2) % cols;
        const target = grid[r][c];
        const colFirst = index % 2 === 1;
        const sig = `34-easy-${colFirst ? "cf" : "rf"}-${r}-${c}-${target.name}`;
        if (seen.has(sig)) continue;

        const swapped = grid[c][r];
        const extra = shuffleDeterministic(
          grid.flat().filter((it) => it.name !== target.name && it.name !== swapped.name),
          qSeed + 3,
        )[0];
        const rawOpts = shuffleDeterministic(
          [
            { icon: target.icon, label: target.name, isCorrect: true },
            { icon: swapped.icon, label: swapped.name, isCorrect: false },
            { icon: extra.icon, label: extra.name, isCorrect: false },
          ],
          qSeed + 7,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, icon: o.icon, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `kt-34-${index + 1}`,
          tierLabel: "Mudah • 4×4",
          rows,
          cols,
          grid,
          prompt: colFirst
            ? `Benda apa yang ada di Kolom ${c + 1}, Baris ${r + 1}?`
            : `Benda apa yang ada di Baris ${r + 1}, Kolom ${c + 1}?`,
          targetRow: r,
          targetCol: c,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: colFirst
            ? `Perhatikan urutannya: cari Kolom ${c + 1} di atas, lalu turun ke Baris ${r + 1}!`
            : `Cari Baris ${r + 1} di kiri, lalu geser ke Kolom ${c + 1}!`,
          okFeedback: `Tepat! Di Baris ${r + 1}, Kolom ${c + 1} ada ${target.icon} ${target.name}!`,
          didYouKnow: `Dalam Python, kita biasa menulis grid[baris][kolom] = grid[${r}][${c}].`,
          pythonToast: `grid[${r}][${c}] == "${target.name}" ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): 4x4 / 5x5 dengan soal 2 langkah
        const rows = index % 2 === 0 ? 4 : 5;
        const cols = rows;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const sr = seededInt(rng, 1, rows - 2);
        const sc = seededInt(rng, 1, cols - 2);
        const dirs = [
          { dr: 0, dc: 1, label: "1 kotak ke kanan" },
          { dr: 0, dc: -1, label: "1 kotak ke kiri" },
          { dr: 1, dc: 0, label: "1 kotak ke bawah" },
          { dr: -1, dc: 0, label: "1 kotak ke atas" },
        ];
        const dir = dirs[index % dirs.length];
        const tr = sr + dir.dr;
        const tc = sc + dir.dc;
        const target = grid[tr][tc];
        const startItem = grid[sr][sc];
        const sig = `34-med-${rows}-${sr}-${sc}-${dir.label}-${target.name}`;
        if (seen.has(sig)) continue;

        const others = shuffleDeterministic(
          grid.flat().filter((it) => it.name !== target.name && it.name !== startItem.name),
          qSeed + 5,
        ).slice(0, 2);
        const rawOpts = shuffleDeterministic(
          [
            { icon: target.icon, label: target.name, isCorrect: true },
            { icon: others[0].icon, label: others[0].name, isCorrect: false },
            { icon: others[1].icon, label: others[1].name, isCorrect: false },
          ],
          qSeed + 11,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, icon: o.icon, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `kt-34-${index + 1}`,
          tierLabel: `Sedang • ${rows}×${cols}`,
          rows,
          cols,
          grid,
          prompt: `Mulai dari (Baris ${sr + 1}, Kolom ${sc + 1}), geser ${dir.label} — benda apa yang kamu temukan?`,
          targetRow: tr,
          targetCol: tc,
          startRow: sr,
          startCol: sc,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Mulai dari ${startItem.icon} di (${sr + 1}, ${sc + 1}), lalu melangkah ${dir.label}!`,
          okFeedback: `Benar! Dari ${startItem.icon} geser ${dir.label} ketemu ${target.icon} ${target.name}!`,
          didYouKnow: `Menggeser posisi di grid sama dengan menambah/mengurangi indeks: grid[${sr}+(${dir.dr})][${sc}+(${dir.dc})].`,
          pythonToast: `grid[${tr}][${tc}] == "${target.name}" ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Membandingkan dua posisi dengan syarat DAN / BUKAN
        const rows = 4;
        const cols = 4;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        const c = seededInt(rng, 0, cols - 1);
        const excludeCol = (c + 1) % cols;
        const target = grid[r][c];
        const d1 = grid[r][excludeCol];
        const d2 = grid[(r + 1) % rows][c];
        const sig = `34-hard-${r}-${c}-${excludeCol}-${target.name}`;
        if (seen.has(sig)) continue;

        const rawOpts = shuffleDeterministic(
          [
            { icon: target.icon, label: target.name, isCorrect: true },
            { icon: d1.icon, label: d1.name, isCorrect: false },
            { icon: d2.icon, label: d2.name, isCorrect: false },
          ],
          qSeed + 13,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, icon: o.icon, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `kt-34-${index + 1}`,
          tierLabel: "Tantangan • Logika",
          rows,
          cols,
          grid,
          prompt: `Pilih benda dari pilihan berikut yang ada di Baris ${r + 1} DAN di Kolom ${c + 1} (BUKAN Kolom ${excludeCol + 1})!`,
          targetRow: r,
          targetCol: c,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Cek kedua syarat: harus di Baris ${r + 1} sekaligus di Kolom ${c + 1}!`,
          okFeedback: `Tepat! ${target.icon} ${target.name} memenuhi Baris ${r + 1} DAN Kolom ${c + 1}!`,
          didYouKnow: `Dalam Python: (row == ${r + 1}) and (col == ${c + 1}) and (col != ${excludeCol + 1}).`,
          pythonToast: `(row == ${r + 1}) and (col != ${excludeCol + 1}) ✓`,
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (index < 15) {
        // Soal 1-15 (Mudah): 5x5 kombinasi angka/simbol
        const rows = 5;
        const cols = 5;
        const grid = buildGrid(rows, cols, SYMBOL_POOL, qSeed);
        const r = seededInt(rng, 0, rows - 1);
        const c = seededInt(rng, 0, cols - 1);
        const target = grid[r][c];
        const sig = `56-easy-${r}-${c}-${target.name}`;
        if (seen.has(sig)) continue;

        const swapped = r !== c ? grid[c][r] : grid[(r + 1) % rows][c];
        const extra = shuffleDeterministic(
          grid.flat().filter((it) => it.name !== target.name && it.name !== swapped.name),
          qSeed + 3,
        )[0];
        const rawOpts = shuffleDeterministic(
          [
            { label: target.icon, isCorrect: true },
            { label: swapped.icon, isCorrect: false },
            { label: extra.icon, isCorrect: false },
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
          id: `kt-56-${index + 1}`,
          tierLabel: "Mudah • 5×5",
          rows,
          cols,
          grid,
          prompt: `Simbol/kode apa yang tersimpan pada grid[${r + 1}][${c + 1}] (Baris ${r + 1}, Kolom ${c + 1})?`,
          targetRow: r,
          targetCol: c,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Lacak Baris ${r + 1} ke kanan dan Kolom ${c + 1} ke bawah pada tabel 5×5!`,
          okFeedback: `Benar! Baris ${r + 1}, Kolom ${c + 1} berisi ${target.icon}!`,
          didYouKnow: `Pada indeks 0-based di Python, Baris ${r + 1} Kolom ${c + 1} diakses dengan grid[${r}][${c}].`,
          pythonToast: `grid[${r}][${c}] == "${target.name}" ✓`,
        });
      } else if (index < 35) {
        // Soal 16-35 (Sedang): Rute pendek 2-3 langkah arah (→ ↓ ← ↑) di 5x5
        const rows = 5;
        const cols = 5;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const sr = seededInt(rng, 1, 3);
        const sc = seededInt(rng, 1, 3);
        const patterns = [
          [
            { dr: 0, dc: 1, sym: "→" },
            { dr: 1, dc: 0, sym: "↓" },
          ],
          [
            { dr: 0, dc: -1, sym: "←" },
            { dr: 1, dc: 0, sym: "↓" },
            { dr: 0, dc: 1, sym: "→" },
          ],
          [
            { dr: -1, dc: 0, sym: "↑" },
            { dr: 0, dc: 1, sym: "→" },
            { dr: 1, dc: 0, sym: "↓" },
          ],
          [
            { dr: 1, dc: 0, sym: "↓" },
            { dr: 0, dc: -1, sym: "←" },
          ],
        ];
        const steps = patterns[index % patterns.length];
        let tr = sr;
        let tc = sc;
        for (const st of steps) {
          tr += st.dr;
          tc += st.dc;
        }
        const target = grid[tr][tc];
        const routeStr = steps.map((s) => s.sym).join(" ");
        const sig = `56-med-${sr}-${sc}-${routeStr}-${target.name}`;
        if (seen.has(sig)) continue;

        const others = shuffleDeterministic(
          grid.flat().filter((it) => it.name !== target.name && it.name !== grid[sr][sc].name),
          qSeed + 5,
        ).slice(0, 2);
        const rawOpts = shuffleDeterministic(
          [
            { icon: target.icon, label: target.name, isCorrect: true },
            { icon: others[0].icon, label: others[0].name, isCorrect: false },
            { icon: others[1].icon, label: others[1].name, isCorrect: false },
          ],
          qSeed + 11,
        );
        const ids: ("a" | "b" | "c")[] = ["a", "b", "c"];
        let correctOptionId: "a" | "b" | "c" = "a";
        const options = rawOpts.map((o, i) => {
          const id = ids[i];
          if (o.isCorrect) correctOptionId = id;
          return { id, icon: o.icon, label: o.label };
        });

        seen.add(sig);
        list.push({
          id: `kt-56-${index + 1}`,
          tierLabel: "Sedang • Rute 5×5",
          rows,
          cols,
          grid,
          prompt: `Mulai dari (${sr + 1}, ${sc + 1}), ikuti rute ${routeStr} — mendarat di benda apa?`,
          targetRow: tr,
          targetCol: tc,
          startRow: sr,
          startCol: sc,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Mulai dari ${grid[sr][sc].icon} di (${sr + 1}, ${sc + 1}), lalu ikuti panah ${routeStr} satu per satu!`,
          okFeedback: `Mantap! Rute ${routeStr} berakhir di (${tr + 1}, ${tc + 1}) yaitu ${target.icon} ${target.name}!`,
          didYouKnow: `Pelacakan rute koordinat seperti ini digunakan pada AI game dan robotika!`,
          pythonToast: `r, c = (${tr + 1}, ${tc + 1}) -> "${target.name}" ✓`,
        });
      } else {
        // Soal 36-50 (Susah): Menentukan koordinat dari 2 petunjuk posisi sekaligus
        const rows = 5;
        const cols = 5;
        const grid = buildGrid(rows, cols, EMOJI_POOL, qSeed);
        const r = seededInt(rng, 1, 3);
        const c = seededInt(rng, 1, 3);
        const refTop = grid[r - 1][c];
        const refLeft = grid[r][c - 1];
        const target = grid[r][c];
        const sig = `56-hard-${r}-${c}-${refTop.name}-${refLeft.name}`;
        if (seen.has(sig)) continue;

        const wrong1 = { r: r - 1, c: c - 1 };
        const wrong2 = { r: (r + 1) % rows, c: (c + 1) % cols };
        const rawOpts = shuffleDeterministic(
          [
            { label: `Baris ${r + 1}, Kolom ${c + 1}`, isCorrect: true },
            { label: `Baris ${wrong1.r + 1}, Kolom ${wrong1.c + 1}`, isCorrect: false },
            { label: `Baris ${wrong2.r + 1}, Kolom ${wrong2.c + 1}`, isCorrect: false },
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
          id: `kt-56-${index + 1}`,
          tierLabel: "Tantangan • 2 Petunjuk",
          rows,
          cols,
          grid,
          prompt: `Kotak ini 1 baris di bawah ${refTop.icon} DAN 1 kolom di kanan ${refLeft.icon}. Di mana kotaknya?`,
          targetRow: r,
          targetCol: c,
          highlightTargetCell: false,
          options,
          correctOptionId,
          hintText: `Cari ${refTop.icon} lalu turun 1 baris, dan cek kotak yang tepat di kanan ${refLeft.icon}!`,
          okFeedback: `Jenius! Titik temunya ada di Baris ${r + 1}, Kolom ${c + 1} (${target.icon} ${target.name})!`,
          didYouKnow: `Dua syarat posisi membentuk sistem koordinat unik: row == ${r + 1} and col == ${c + 1}.`,
          pythonToast: `(row == ${r + 1}) and (col == ${c + 1}) -> "${target.name}" ✓`,
        });
      }
    }
  }

  return list;
}

/* ============================================================================
 * STAGE 2 (Cek Fakta & Negasi — Shape × Color Table)
 * ========================================================================== */
type ShapeRowKey = "persegi" | "segitiga" | "lingkaran";
type ColorColKey = "kuning" | "merah" | "hijau" | "biru";

const S2_COLUMNS: { key: ColorColKey; label: string; hex: string }[] = [
  { key: "kuning", label: "Kuning", hex: "#ffd94a" },
  { key: "merah", label: "Merah", hex: "#f03e3e" },
  { key: "hijau", label: "Hijau", hex: "#11b561" },
  { key: "biru", label: "Biru", hex: "#0c72b8" },
];

const S2_ROWS: { key: ShapeRowKey; label: string; cells: [string, string, string, string] }[] = [
  { key: "persegi", label: "Persegi", cells: ["a", "b", "c", "d"] },
  { key: "segitiga", label: "Segitiga", cells: ["e", "f", "g", "h"] },
  { key: "lingkaran", label: "Lingkaran", cells: ["i", "j", "k", "l"] },
];

const HEX_BY_COLOR: Record<ColorColKey, string> = {
  kuning: "#ffd94a",
  merah: "#f03e3e",
  hijau: "#11b561",
  biru: "#0c72b8",
};

function ShapeGlyph({
  shape,
  fill = "#475569",
  sizeClass = "size-8",
}: {
  shape: ShapeRowKey;
  fill?: string;
  sizeClass?: string;
}) {
  return (
    <svg viewBox="0 0 40 40" className={`${sizeClass} shrink-0`} aria-hidden="true">
      {shape === "persegi" && (
        <rect
          x="6"
          y="6"
          width="28"
          height="28"
          rx="4"
          fill={fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {shape === "segitiga" && (
        <polygon
          points="20,5 35,34 5,34"
          fill={fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {shape === "lingkaran" && (
        <circle cx="20" cy="20" r="14" fill={fill} stroke="#1e293b" strokeWidth="2.2" />
      )}
    </svg>
  );
}

interface CoordStage2Question {
  id: string;
  tag: string;
  prompt: string;
  highlightRow?: ShapeRowKey;
  highlightCol?: ColorColKey;
  targetLetter?: string;
  choices: Array<{ id: string; label: string; shape?: ShapeRowKey; color?: ColorColKey }>;
  correctId: string;
  okFeedback: string;
  didYouKnow: string;
  badFeedback: string;
}

function buildCoordStage2Questions(grade: GradeLevel): CoordStage2Question[] {
  const isBasic = grade === "1-2";
  const isUpper = grade === "5-6";
  return [
    {
      id: "tc-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: isUpper
        ? "Cek Fakta: Huruf h berada pada baris Segitiga dan kolom Biru."
        : isBasic
          ? "Benar atau Salah: Huruf f ada di Baris Segitiga, Kolom Merah?"
          : "Cek Fakta: Huruf f berada pada baris Segitiga dan kolom Merah.",
      highlightRow: "segitiga",
      highlightCol: isUpper ? "biru" : "merah",
      targetLetter: isUpper ? "h" : "f",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: isUpper
        ? "✓ Benar! Pertemuan baris Segitiga dan kolom Biru berisi huruf h."
        : "✓ Benar! Baris Segitiga dan Kolom Merah bertemu tepat di huruf f.",
      didYouKnow: 'Di komputer, letak tabel dibaca dengan baris lalu kolom: tabel["segitiga"]["merah"] == "f".',
      badFeedback: "✗ Lihat garis biru dari kiri dan garis kuning dari atas: keduanya bertemu di huruf itu.",
    },
    {
      id: "tc-s2-2",
      tag: "Soal 2 • Cek Fakta",
      prompt: isBasic
        ? "Benar atau Salah: Huruf c berbentuk Persegi DAN berwarna Hijau?"
        : "Cek Fakta Ganda: Huruf c berbentuk Persegi DAN berwarna Hijau.",
      highlightRow: "persegi",
      highlightCol: "hijau",
      targetLetter: "c",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Huruf c ada di Baris Persegi DAN Kolom Hijau.",
      didYouKnow: "Aturan DAN (and) bernilai benar jika kedua syaratnya (bentuk dan warna) sama-sama terpenuhi!",
      badFeedback: "✗ Periksa Baris Persegi dan Kolom Hijau di tabel: titik temunya adalah c.",
    },
    {
      id: "tc-s2-3",
      tag: "Soal 3 • BUKAN",
      prompt: isBasic
        ? "Mana huruf yang BUKAN ada di Baris Persegi?"
        : "Pilih huruf yang BUKAN berada di baris Persegi!",
      highlightRow: "persegi",
      choices: [
        { id: "a", label: "Huruf b", shape: "persegi", color: "merah" },
        { id: "b", label: "Huruf d", shape: "persegi", color: "biru" },
        { id: "c", label: "Huruf k", shape: "lingkaran", color: "hijau" },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Huruf k ada di Baris Lingkaran, jadi BUKAN di Baris Persegi.",
      didYouKnow: 'Kata BUKAN dalam koding disebut negasi (not atau !=), misalnya baris != "persegi".',
      badFeedback: "✗ Huruf b dan d ada di Baris Persegi; cari yang BUKAN di Baris Persegi ya.",
    },
    {
      id: "tc-s2-4",
      tag: "Soal 4 • TIDAK",
      prompt: isBasic
        ? "Benar atau Salah: Huruf j TIDAK berwarna Kuning?"
        : "Pernyataan: Huruf j TIDAK berwarna Kuning.",
      highlightRow: "lingkaran",
      highlightCol: "merah",
      targetLetter: "j",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Huruf j ada di Kolom Merah, jadi memang TIDAK berwarna Kuning.",
      didYouKnow: 'Pernyataan "TIDAK Kuning" sama dengan syarat warna != "kuning" yang bernilai True!',
      badFeedback: "✗ Di tabel, huruf j ada di Kolom Merah (bukan Kuning), jadi jawabannya BENAR.",
    },
    {
      id: "tc-s2-5",
      tag: "Soal 5 • Tantangan",
      prompt: isBasic
        ? "Mana huruf yang BUKAN Kuning, tapi berbentuk Lingkaran?"
        : "Pilih huruf yang BUKAN di kolom Kuning, TETAPI berbentuk Lingkaran!",
      highlightRow: "lingkaran",
      choices: [
        { id: "a", label: "Huruf i", shape: "lingkaran", color: "kuning" },
        { id: "b", label: "Huruf l", shape: "lingkaran", color: "biru" },
        { id: "c", label: "Huruf g", shape: "segitiga", color: "hijau" },
      ],
      correctId: "b",
      okFeedback: "✓ Hebat! Huruf l ada di Kolom Biru (bukan Kuning) DAN Baris Lingkaran.",
      didYouKnow: 'Kita baru saja menggabungkan dua aturan: bentuk == "lingkaran" and warna != "kuning"!',
      badFeedback: "✗ Huruf i berwarna Kuning, sedangkan g berbentuk Segitiga.",
    },
  ];
}

/* ============================================================================
 * MINI-GAME BONUS: Cari Harta di Tabel! 🗺️ (3 Ronde × 5 Tantangan Cepat)
 * ========================================================================== */
interface BonusChallenge {
  id: string;
  round: 1 | 2 | 3;
  rows: number;
  cols: number;
  grid: TableCellItem[][];
  prompt: string;
  targetCells: Array<{ r: number; c: number }>;
  options?: Array<{ id: string; label: string; isCorrect: boolean }>;
}

function buildBonusChallenges(): BonusChallenge[] {
  const rng = createSeededRng(7707);
  const challenges: BonusChallenge[] = [];

  // Ronde 1 (5 soal): Ketuk Kotaknya!
  for (let i = 0; i < 5; i++) {
    const rows = i < 2 ? 3 : 4;
    const cols = i < 2 ? 3 : 4;
    const grid = buildGrid(rows, cols, EMOJI_POOL, 8100 + i * 19);
    const r = seededInt(rng, 0, rows - 1);
    const c = seededInt(rng, 0, cols - 1);
    challenges.push({
      id: `bonus-r1-${i + 1}`,
      round: 1,
      rows,
      cols,
      grid,
      prompt: `Ketuk kotak Baris ${r + 1}, Kolom ${c + 1}!`,
      targetCells: [{ r, c }],
    });
  }

  // Ronde 2 (5 soal): Detektif Posisi (pilih koordinat dari 3 tombol besar)
  for (let i = 0; i < 5; i++) {
    const rows = 4;
    const cols = 4;
    const grid = buildGrid(rows, cols, EMOJI_POOL, 8200 + i * 23);
    const r = seededInt(rng, 0, rows - 1);
    let c = seededInt(rng, 0, cols - 1);
    if (c === r) c = (r + 1) % cols;
    const item = grid[r][c];
    const extraR = (r + 1) % rows;
    const rawOpts = shuffleDeterministic(
      [
        { id: "a", label: `Baris ${r + 1}, Kolom ${c + 1}`, isCorrect: true },
        { id: "b", label: `Baris ${c + 1}, Kolom ${r + 1}`, isCorrect: false },
        { id: "c", label: `Baris ${extraR + 1}, Kolom ${c + 1}`, isCorrect: false },
      ],
      8250 + i,
    );
    challenges.push({
      id: `bonus-r2-${i + 1}`,
      round: 2,
      rows,
      cols,
      grid,
      prompt: `Di mana letak ${item.icon} ${item.name}?`,
      targetCells: [{ r, c }],
      options: rawOpts,
    });
  }

  // Ronde 3 (5 soal): Berburu Bintang ⭐ (multi-tap baris/kolom atau kotak di bawah benda)
  for (let i = 0; i < 5; i++) {
    const rows = 3;
    const cols = 3;
    const grid = buildGrid(rows, cols, EMOJI_POOL, 8300 + i * 29);
    if (i % 2 === 0) {
      const targetRow = i % rows;
      challenges.push({
        id: `bonus-r3-${i + 1}`,
        round: 3,
        rows,
        cols,
        grid,
        prompt: `Ketuk 2 kotak mana saja di Baris ${targetRow + 1}!`,
        targetCells: [
          { r: targetRow, c: 0 },
          { r: targetRow, c: 1 },
          { r: targetRow, c: 2 },
        ],
      });
    } else {
      const refR = seededInt(rng, 0, 1);
      const refC = seededInt(rng, 0, cols - 1);
      const refItem = grid[refR][refC];
      challenges.push({
        id: `bonus-r3-${i + 1}`,
        round: 3,
        rows,
        cols,
        grid,
        prompt: `Ketuk kotak tepat di bawah ${refItem.icon} ${refItem.name}!`,
        targetCells: [{ r: refR + 1, c: refC }],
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

function CariHartaTabelBonusGame({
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
  const challenges = useMemo(() => buildBonusChallenges(), []);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedKeys, setPickedKeys] = useState<string[]>([]);
  const [wrongKey, setWrongKey] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);

  const ch = challenges[step];
  if (!ch) return null;

  const isMultiPick = ch.round === 3 && ch.targetCells.length > 1;
  const neededCount = isMultiPick ? 2 : 1;

  const handleTapCell = (r: number, c: number) => {
    if (ch.round === 2 || solved) return;
    const key = `${r}-${c}`;
    if (pickedKeys.includes(key)) return;

    const isHit = ch.targetCells.some((t) => t.r === r && t.c === c);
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
      saveGameBestScore("koordinat-tabel", finalScore);
      playWinSound(soundMuted, false);
      onCelebrate();
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setPickedKeys([]);
      setWrongKey(null);
      setSolved(false);
    }
  };

  if (finished) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 via-white to-emerald-50 p-5 text-center shadow-sm">
        {!prefersReducedMotion &&
          CONFETTI_PIECES.map((p, idx) => (
            <span
              key={`conf-${idx}`}
              style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
              className="animate-confetti-fall pointer-events-none absolute top-0 size-2.5 rounded-sm"
            />
          ))}
        <div className="relative z-10 space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-100 text-3xl shadow-xs">
            🗺️
          </div>
          <h3 className="text-lg font-black text-slate-900 sm:text-xl">
            Harta Karun Tabel Ditemukan!
          </h3>
          <p className="text-xs font-bold text-slate-600 sm:text-sm">
            Kamu menyelesaikan semua 3 ronde Cari Harta di Tabel dengan skor{" "}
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
      ? "Ronde 1 • Ketuk Kotaknya!"
      : ch.round === 2
        ? "Ronde 2 • Detektif Posisi"
        : "Ronde 3 • Berburu Bintang ⭐";

  const activeSolvedCell = solved && ch.round === 1 ? ch.targetCells[0] : null;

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

      <div className="rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/70 via-white to-amber-50/40 p-3 text-center shadow-sm sm:p-4">
        <p className="mb-3 text-sm font-black text-slate-900 sm:text-base">{ch.prompt}</p>

        <div className="mx-auto w-full max-w-[320px] sm:max-w-[440px]">
          <table className="w-full table-fixed border-separate border-spacing-1 text-center">
            <thead>
              <tr>
                <th className="w-[18%] p-0.5 text-[10px] font-bold text-slate-500 sm:text-xs">
                  <div className="flex flex-col leading-tight">
                    <span className="text-amber-700">K ↓</span>
                    <span className="text-sky-700">B →</span>
                  </div>
                </th>
                {Array.from({ length: ch.cols }, (_, c) => (
                  <th key={`bc-${c}`} className="p-0.5">
                    <span
                      className={`flex min-h-[36px] items-center justify-center rounded-lg border py-1 text-xs font-bold sm:text-sm ${
                        activeSolvedCell?.c === c
                          ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      K{c + 1}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ch.grid.map((row, r) => (
                <tr key={`br-${r}`}>
                  <th className="p-0.5">
                    <span
                      className={`flex min-h-[44px] items-center justify-center rounded-lg border py-1 text-xs font-bold sm:text-sm ${
                        activeSolvedCell?.r === r
                          ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                          : "border-sky-200 bg-sky-50 text-sky-900"
                      }`}
                    >
                      B{r + 1}
                    </span>
                  </th>
                  {row.map((cell, c) => {
                    const key = `${r}-${c}`;
                    const isPicked = pickedKeys.includes(key);
                    const isWrong = wrongKey === key;
                    const isCrosshair =
                      activeSolvedCell &&
                      (activeSolvedCell.r === r || activeSolvedCell.c === c);
                    const isR2Target =
                      ch.round === 2 && ch.targetCells[0].r === r && ch.targetCells[0].c === c;

                    return (
                      <td key={key} className="p-0.5">
                        <button
                          type="button"
                          disabled={ch.round === 2 || solved}
                          onClick={() => handleTapCell(r, c)}
                          className={`relative flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 text-lg transition-all sm:text-2xl ${
                            isPicked
                              ? "animate-pop-in border-emerald-500 bg-emerald-100 ring-2 ring-emerald-300"
                              : isWrong
                                ? "animate-gentle-shake border-rose-400 bg-rose-50"
                                : isR2Target
                                  ? `border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300 ${
                                      prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                    }`
                                  : isCrosshair
                                    ? "border-emerald-300 bg-emerald-50"
                                    : "border-slate-200 bg-white hover:border-indigo-400 active:scale-95"
                          }`}
                        >
                          {isPicked && !prefersReducedMotion && (
                            <span
                              aria-hidden="true"
                              className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                            />
                          )}
                          <span>{isMultiPick && isPicked ? "⭐" : cell.icon}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {ch.round === 2 && ch.options && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {ch.options.map((opt) => {
              const isPicked = pickedKeys.includes(opt.id);
              const isWrong = wrongKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={solved}
                  onClick={() => handleTapOption(opt)}
                  className={`relative min-h-[48px] cursor-pointer overflow-hidden rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                    isPicked
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:-translate-y-1 hover:border-indigo-400 active:scale-95"
                  }`}
                >
                  {opt.label}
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
            {step + 1 >= challenges.length ? "Lihat Hasil Harta Karun! 🏆" : "Tantangan Berikutnya"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN COMPONENT: KoordinatTabelMission (50 Soal + Tahap 2 + Game Bonus)
 * ========================================================================== */
export function KoordinatTabelMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: KoordinatTabelMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const isBasic = gradeLevel === "1-2";

  const stage1Questions = useMemo(() => build50CoordQuestions(gradeLevel), [gradeLevel]);
  const stage2Questions = useMemo(() => buildCoordStage2Questions(gradeLevel), [gradeLevel]);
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
  const [hoverRow, setHoverRow] = useState<number | null>(null);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [s2HoverRow, setS2HoverRow] = useState<ShapeRowKey | null>(null);
  const [s2HoverCol, setS2HoverCol] = useState<ColorColKey | null>(null);

  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:koordinat-tabel:solved:${gradeLevel}`);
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
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["koordinat-tabel"] ?? 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `nalarkode:koordinat-tabel:solved:${gradeLevel}`,
        JSON.stringify(solvedS1Ids),
      );
    } catch {
      // Ignore storage errors
    }
  }, [gradeLevel, solvedS1Ids]);

  const clearCrosshair = () => {
    setHoverRow(null);
    setHoverCol(null);
    setS2HoverRow(null);
    setS2HoverCol(null);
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
      const saved = saveGameBestScore("koordinat-tabel", nextScore);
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
      const saved = saveGameBestScore("koordinat-tabel", score);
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
  const activeS2Row =
    s2HoverRow ?? (showHint || s2Status === "correct" ? q2?.highlightRow ?? null : null);
  const activeS2Col =
    s2HoverCol ?? (showHint || s2Status === "correct" ? q2?.highlightCol ?? null : null);

  const activeRow =
    hoverRow !== null ? hoverRow : q && (showHint || status === "correct") ? q.targetRow : null;
  const activeCol =
    hoverCol !== null ? hoverCol : q && (showHint || status === "correct") ? q.targetCol : null;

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
              clearCrosshair();
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition hover:brightness-95 ${
              !showBonusTab && !stage2Mode
                ? "border-amber-400 bg-amber-100 text-amber-900 ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {stage2Mode && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Koordinat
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
          <CariHartaTabelBonusGame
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
                <span className="text-[11px] font-bold text-slate-500">
                  Ketuk baris atau kolom untuk melacak titik temu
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

              <div className="mx-auto w-full max-w-[320px] rounded-2xl border border-purple-200 bg-white p-2 shadow-xs sm:max-w-[440px] sm:p-3">
                <table className="w-full table-fixed border-separate border-spacing-1 text-center">
                  <thead>
                    <tr>
                      <th className="w-[22%] p-0.5 text-[9px] font-extrabold text-slate-500">
                        <div className="flex flex-col items-center leading-tight">
                          <span className="text-amber-700">Kolom ↓</span>
                          <span className="text-sky-700">Baris →</span>
                        </div>
                      </th>
                      {S2_COLUMNS.map((col) => {
                        const isColActive = activeS2Col === col.key;
                        return (
                          <th key={`s2c-${col.key}`} className="p-0.5">
                            <button
                              type="button"
                              onMouseEnter={() => setS2HoverCol(col.key)}
                              onMouseLeave={() => setS2HoverCol(null)}
                              onClick={() =>
                                setS2HoverCol((prev) => (prev === col.key ? null : col.key))
                              }
                              className={`mx-auto flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-1 py-1 transition ${
                                isColActive
                                  ? "border-amber-400 bg-amber-100 ring-2 ring-amber-300"
                                  : "border-amber-200/80 bg-amber-50/70 hover:bg-amber-100/70"
                              }`}
                            >
                              <span
                                style={{ backgroundColor: col.hex }}
                                className="size-4 rounded-full border-2 border-slate-700 sm:size-5"
                                title={col.label}
                              />
                              <span className="text-[9px] font-extrabold text-amber-950 sm:text-[10px]">
                                {col.label}
                              </span>
                              {showHint && q2.highlightCol === col.key && (
                                <ArrowDown
                                  className={`size-3 text-amber-700 ${
                                    prefersReducedMotion ? "" : "animate-bounce"
                                  }`}
                                />
                              )}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {S2_ROWS.map((row) => {
                      const isRowActive = activeS2Row === row.key;
                      return (
                        <tr key={`s2r-${row.key}`}>
                          <th className="p-0.5">
                            <button
                              type="button"
                              onMouseEnter={() => setS2HoverRow(row.key)}
                              onMouseLeave={() => setS2HoverRow(null)}
                              onClick={() =>
                                setS2HoverRow((prev) => (prev === row.key ? null : row.key))
                              }
                              className={`flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border px-1 py-1 transition ${
                                isRowActive
                                  ? "border-sky-400 bg-sky-100 ring-2 ring-sky-300"
                                  : "border-sky-200/80 bg-sky-50/70 hover:bg-sky-100/70"
                              }`}
                            >
                              <ShapeGlyph
                                shape={row.key}
                                fill="#e2e8f0"
                                sizeClass="size-5 sm:size-6"
                              />
                              {showHint && q2.highlightRow === row.key && (
                                <ArrowRight
                                  className={`size-3 shrink-0 text-sky-700 ${
                                    prefersReducedMotion ? "" : "animate-pulse"
                                  }`}
                                />
                              )}
                            </button>
                          </th>
                          {row.cells.map((letter, cIdx) => {
                            const colKey = S2_COLUMNS[cIdx].key;
                            const inRow = activeS2Row === row.key;
                            const inCol = activeS2Col === colKey;
                            const isIntersection = inRow && inCol;
                            const isTargetLetter = q2.targetLetter === letter;

                            return (
                              <td key={`s2l-${letter}`} className="p-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (s2HoverRow === row.key && s2HoverCol === colKey) {
                                      setS2HoverRow(null);
                                      setS2HoverCol(null);
                                    } else {
                                      setS2HoverRow(row.key);
                                      setS2HoverCol(colKey);
                                    }
                                  }}
                                  className={`flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center rounded-lg border font-mono text-base font-black transition sm:text-lg ${
                                    isIntersection
                                      ? "border-indigo-500 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300"
                                      : isTargetLetter && (showHint || s2Status === "correct")
                                        ? `border-purple-500 bg-purple-100 text-purple-950 ring-2 ring-purple-300 ${
                                            prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                          }`
                                        : inRow
                                          ? "border-sky-300 bg-sky-50 text-sky-900"
                                          : inCol
                                            ? "border-amber-300 bg-amber-50 text-amber-900"
                                            : "border-slate-300 bg-slate-50 text-slate-800 hover:border-slate-400"
                                  }`}
                                >
                                  {letter}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div key={q2.id} className="animate-slide-fade-in">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
              </div>
            </div>

            <div
              key={`${q2.id}-choices`}
              className={`animate-slide-fade-in grid gap-2.5 ${
                q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-3"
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
                    className={`relative flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-2.5 text-xs font-extrabold transition-all duration-200 sm:p-3 sm:text-sm ${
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
                    {ch.shape && ch.color && (
                      <ShapeGlyph
                        shape={ch.shape}
                        fill={HEX_BY_COLOR[ch.color]}
                        sizeClass="size-8"
                      />
                    )}
                    <div className="flex items-center gap-1">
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
                          key={`kt-s2-star-${sIdx}`}
                          style={{ animationDelay: `${sIdx * 0.16}s` }}
                          className="animate-star-reveal text-lg"
                        >
                          ⭐
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-emerald-200 bg-white/80 p-2.5 text-xs font-semibold text-slate-700">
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
                        const saved = saveGameBestScore("koordinat-tabel", finalScore);
                        setBestScore(saved.bestScore);
                        try {
                          window.localStorage.setItem(
                            `nalarkode:koordinat-tabel:stage2:${gradeLevel}`,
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
            <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">
                  Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                  {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                  {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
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
                      key={`kt-rnd-${r}`}
                      type="button"
                      onClick={() => jumpToRound(r)}
                      className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        currentRoundIdx === r
                          ? "bg-indigo-600 text-white shadow-xs"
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
                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-900 ring-1 ring-amber-200">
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

            {/* Coordinate Table Card */}
            <div className="rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-2.5 shadow-sm sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-600 sm:text-xs">
                  Ketuk header Baris/Kolom untuk garis bantu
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

              <div className="w-full">
                <table className="mx-auto w-full max-w-[320px] table-fixed border-separate border-spacing-1 text-center sm:max-w-[440px] sm:border-spacing-1.5">
                  <thead>
                    <tr>
                      <th className="w-[18%] p-0.5 text-[10px] font-bold leading-tight sm:text-xs">
                        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white/90 py-1">
                          <span className="text-amber-700">K ↓</span>
                          <span className="text-sky-700">B →</span>
                        </div>
                      </th>
                      {Array.from({ length: q.cols }, (_, c) => {
                        const isColActive = activeCol === c;
                        const isHintCol = showHint && q.targetCol === c;
                        return (
                          <th key={`c-${c}`} className="p-0.5">
                            <button
                              type="button"
                              onMouseEnter={() => setHoverCol(c)}
                              onMouseLeave={() => setHoverCol(null)}
                              onClick={() => setHoverCol((prev) => (prev === c ? null : c))}
                              className={`mx-auto flex min-h-[36px] w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 transition ${
                                isColActive
                                  ? "border-amber-500 bg-amber-100 ring-2 ring-amber-300"
                                  : "border-amber-200/80 bg-amber-50/75 hover:bg-amber-100/70"
                              } ${isHintCol && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                            >
                              <span className="text-xs font-bold text-amber-950 sm:text-sm">
                                {c + 1}
                              </span>
                              {isHintCol && (
                                <ArrowDown
                                  className={`size-3 text-amber-700 ${
                                    prefersReducedMotion ? "" : "animate-bounce"
                                  }`}
                                />
                              )}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {q.grid.map((row, r) => {
                      const isRowActive = activeRow === r;
                      const isHintRow = showHint && q.targetRow === r;
                      return (
                        <tr key={`r-${r}`}>
                          <th className="p-0.5">
                            <button
                              type="button"
                              onMouseEnter={() => setHoverRow(r)}
                              onMouseLeave={() => setHoverRow(null)}
                              onClick={() => setHoverRow((prev) => (prev === r ? null : r))}
                              className={`flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center gap-0.5 rounded-xl border px-1 py-1 transition ${
                                isRowActive
                                  ? "border-sky-500 bg-sky-100 ring-2 ring-sky-300"
                                  : "border-sky-200/80 bg-sky-50/75 hover:bg-sky-100/70"
                              } ${isHintRow && !prefersReducedMotion ? "animate-target-pulse-glow" : ""}`}
                            >
                              <span className="text-xs font-bold text-sky-950 sm:text-sm">
                                {r + 1}
                              </span>
                              {isHintRow && (
                                <ArrowRight
                                  className={`size-3 text-sky-700 ${
                                    prefersReducedMotion ? "" : "animate-pulse"
                                  }`}
                                />
                              )}
                            </button>
                          </th>
                          {row.map((cell, c) => {
                            const isTarget = r === q.targetRow && c === q.targetCol;
                            const isStart = r === q.startRow && c === q.startCol;
                            const inRow = activeRow === r;
                            const inCol = activeCol === c;
                            const isIntersection = inRow && inCol;

                            return (
                              <td key={`cell-${r}-${c}`} className="p-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (hoverRow === r && hoverCol === c) {
                                      clearCrosshair();
                                    } else {
                                      setHoverRow(r);
                                      setHoverCol(c);
                                    }
                                  }}
                                  className={`flex aspect-square min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center rounded-xl border-2 text-lg font-black transition-all sm:text-2xl ${
                                    isTarget && status === "correct"
                                      ? "animate-pop-in border-emerald-500 bg-emerald-500 text-white shadow-md ring-4 ring-emerald-200"
                                      : isTarget && q.highlightTargetCell
                                        ? `border-indigo-500 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300 ${
                                            prefersReducedMotion ? "" : "animate-target-pulse-glow"
                                          }`
                                        : isStart
                                          ? "border-purple-500 bg-purple-100 text-purple-950 ring-2 ring-purple-300"
                                          : isIntersection
                                            ? "border-indigo-400 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                                            : inRow
                                              ? "border-sky-300 bg-sky-50 text-sky-900"
                                              : inCol
                                                ? "border-amber-300 bg-amber-50 text-amber-900"
                                                : "border-slate-200 bg-white text-slate-800 hover:border-slate-300"
                                  }`}
                                >
                                  {cell.icon}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Prompt & 3 Choice Cards */}
            <div key={q.id} className="animate-slide-fade-in space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-center shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q.prompt}</p>
              </div>

              <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                      className={`relative flex min-h-[72px] w-full min-w-0 cursor-pointer flex-row items-center justify-start gap-3 overflow-hidden rounded-2xl border-2 border-b-[5px] px-4 py-2.5 text-left shadow-sm transition-all duration-200 sm:min-h-[96px] sm:flex-col sm:justify-center sm:gap-1 sm:px-3.5 sm:text-center ${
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

                      <span
                        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold uppercase sm:size-7 sm:text-xs ${
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : isWrong
                              ? "bg-rose-500 text-white"
                              : "bg-indigo-100 text-indigo-800"
                        }`}
                      >
                        {opt.id}
                      </span>

                      {opt.icon && <span className="text-2xl sm:text-3xl">{opt.icon}</span>}

                      <div className="flex items-center justify-center gap-1">
                        <span className="text-[11px] font-extrabold leading-tight text-slate-800 sm:text-xs">
                          {opt.label}
                        </span>
                        {isCorrect && (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                        )}
                      </div>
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
                    Coba ketuk header <strong className="text-sky-700">Baris (kiri)</strong> dan{" "}
                    <strong className="text-amber-700">Kolom (atas)</strong> atau tombol{" "}
                    <strong>Petunjuk 💡</strong>!
                  </p>
                </div>
              )}
            </div>

            {/* Bottom CTA */}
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
                  Ketuk salah satu kartu pilihan (a, b, atau c) di atas ya!
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
