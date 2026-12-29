import { useEffect, useMemo, useState } from "react";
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
  XCircle,
} from "lucide-react";
import {
  CODE_TABLE,
  FONDASI_FILL_CARDS,
  FONDASI_QUESTIONS,
  getCodeItem,
  type ChoiceOption,
  type FondasiQuestion,
} from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { CodeFillCards } from "@/components/CodeFillCards";
import { LogicLamp3D } from "@/components/three/LogicLamp3D";
import { MissionGardenCanvas3D } from "@/components/three/MissionGardenCanvas3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

const FONDASI_CONFETTI_COLORS = ["#10b981", "#fbbf24", "#6366f1", "#f472b6", "#38bdf8", "#fb923c"];

interface FondasiLogikaMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onHighlightItems?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const STAGE_BADGE_STYLE: Record<string, string> = {
  "Cek Fakta": "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  Negasi: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  "Aturan DAN": "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
  "Aturan ATAU": "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
  "Tebak Lampu": "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
  "Substitusi Kode": "bg-violet-100 text-violet-800 ring-1 ring-violet-200",
  "Hitung Kode (+ / −)": "bg-teal-100 text-teal-800 ring-1 ring-teal-200",
};

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type FondasiMissionQuestion = FondasiQuestion & {
  displayItemIds?: number[];
  tierLabel?: string;
};

const QUESTIONS_PER_ROUND = 5;

function buildFondasi50Questions(grade: GradeLevel): FondasiMissionQuestion[] {
  const base: FondasiMissionQuestion[] =
    grade === "5-6"
      ? FONDASI_QUESTIONS.map((item, idx) =>
          item.isCodeFillStage
            ? item
            : { ...item, tierLabel: "Mudah", choices: shuffleDeterministic(item.choices, idx + 101) },
        )
      : FONDASI_QUESTIONS.map((item) => ({ ...item, tierLabel: "Mudah" }));

  const list: FondasiMissionQuestion[] = base.filter((q) => !q.isCodeFillStage);
  const seed = grade === "1-2" ? 1101 : grade === "3-4" ? 2101 : 3101;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const seen = new Set<string>(list.map((q) => q.prompt));
  let guard = 0;

  while (list.length < 50 && guard < 3000) {
    guard += 1;
    const idx = list.length;
    const tier: "Mudah" | "Sedang" | "Susah" =
      idx < 15 ? "Mudah" : idx < 35 ? "Sedang" : "Susah";

    if (grade === "1-2") {
      if (tier === "Mudah") {
        const a = randInt(1, 3);
        const b = randInt(1, 3);
        const sum = a + b;
        const isCorrectStmt = guard % 2 === 0;
        const shownId = isCorrectStmt ? sum : ((sum % 5) + 1 === sum ? sum + 1 : (sum % 5) + 1);
        const itemA = getCodeItem(a)!;
        const itemB = getCodeItem(b)!;
        const shownItem = getCodeItem(shownId)!;
        const prompt = `Benar atau Salah: ${itemA.name} (${a}) + ${itemB.name} (${b}) = ${shownItem.name} (${shownId})?`;
        if (seen.has(prompt)) continue;
        seen.add(prompt);
        list.push({
          id: `fl-12-${idx + 1}`,
          stageBadge: "Cek Fakta",
          tierLabel: tier,
          prompt,
          displayItemIds: [a, b, shownId],
          contextBox: "Lihat gambar di atas, lalu jumlahkan angkanya ya!",
          choices: [
            { id: "true", label: "BENAR", codeItemIds: [a, b] },
            { id: "false", label: "SALAH", codeItemIds: [shownId] },
          ],
          correctChoiceId: isCorrectStmt ? "true" : "false",
          explanation: `${itemA.name} (${a}) + ${itemB.name} (${b}) = ${sum} (${getCodeItem(sum)!.name}).`,
        });
      } else if (tier === "Sedang") {
        const a = randInt(2, 6);
        const b = randInt(1, 9 - a);
        const sum = a + b;
        const itemA = getCodeItem(a)!;
        const itemB = getCodeItem(b)!;
        const itemSum = getCodeItem(sum)!;
        const d1 = getCodeItem(((sum % 9) + 1))!;
        const d2 = getCodeItem((((sum + 2) % 9) + 1))!;
        const prompt = `Mana yang sama dengan ${itemA.name} (${a}) + ${itemB.name} (${b})?`;
        if (seen.has(prompt)) continue;
        seen.add(prompt);
        const raw = shuffleDeterministic(
          [
            { label: `${itemSum.name} (${sum})`, codeItemIds: [sum], ok: true },
            { label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
            { label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
          ],
          seed + idx * 17,
        );
        const labels = ["a", "b", "c"];
        list.push({
          id: `fl-12-${idx + 1}`,
          stageBadge: "Substitusi Kode",
          tierLabel: tier,
          prompt,
          displayItemIds: [a, b],
          contextBox: "Jumlahkan kedua angka gambar, lalu pilih benda hasilnya!",
          choices: raw.map((r, rIdx) => ({
            id: labels[rIdx],
            label: r.label,
            codeItemIds: r.codeItemIds,
          })),
          correctChoiceId: labels[raw.findIndex((r) => r.ok)],
          explanation: `${a} + ${b} = ${sum}, yaitu ${itemSum.name}!`,
        });
      } else {
        const a = randInt(1, 4);
        const b = randInt(1, 5);
        const sum = a + b;
        const itemA = getCodeItem(a)!;
        const itemB = getCodeItem(b)!;
        const itemSum = getCodeItem(sum)!;
        const d1 = getCodeItem(((a % 9) + 1))!;
        const d2 = getCodeItem((((a + 2) % 9) + 1))!;
        const prompt = `[ ? ] + ${itemB.name} (${b}) = ${itemSum.name} (${sum}). Apa gambar [ ? ]?`;
        if (seen.has(prompt)) continue;
        seen.add(prompt);
        const raw = shuffleDeterministic(
          [
            { label: `${itemA.name} (${a})`, codeItemIds: [a], ok: true },
            { label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
            { label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
          ],
          seed + idx * 29,
        );
        const labels = ["a", "b", "c"];
        list.push({
          id: `fl-12-${idx + 1}`,
          stageBadge: "Hitung Kode (+ / −)",
          tierLabel: tier,
          prompt,
          displayItemIds: [b, sum],
          contextBox: "Cari angka yang jika ditambah gambar tengah hasilnya sama dengan kanan.",
          choices: raw.map((r, rIdx) => ({
            id: labels[rIdx],
            label: r.label,
            codeItemIds: r.codeItemIds,
          })),
          correctChoiceId: labels[raw.findIndex((r) => r.ok)],
          explanation: `${a} + ${b} = ${sum}, jadi [ ? ] adalah ${itemA.name} (${a})!`,
        });
      }
      continue;
    }

    const a = randInt(1, 5);
    const b = randInt(1, 9 - a);
    const sum = a + b;
    const itemA = getCodeItem(a)!;
    const itemB = getCodeItem(b)!;
    const itemSum = getCodeItem(sum)!;

    if (tier === "Mudah") {
      const isCorrectStmt = guard % 2 === 0;
      const shownId = isCorrectStmt ? sum : ((sum % 9) + 1);
      const shownItem = getCodeItem(shownId)!;
      const prompt = `Benar atau Salah: ${itemA.name} (${a}) + ${itemB.name} (${b}) = ${shownItem.name} (${shownId})`;
      if (seen.has(prompt)) continue;
      seen.add(prompt);
      list.push({
        id: `fl-gen-${grade}-${idx + 1}`,
        stageBadge: "Cek Fakta",
        tierLabel: tier,
        prompt,
        displayItemIds: [a, b, shownId],
        contextBox: "Hitung nilai kode benda di sebelah kiri lalu cocokkan dengan hasilnya.",
        choices: [
          { id: "true", label: "Benar", sublabel: "Hasil cocok", codeItemIds: [a, b] },
          { id: "false", label: "Salah", sublabel: "Hasil berbeda", codeItemIds: [shownId] },
        ],
        correctChoiceId: isCorrectStmt ? "true" : "false",
        explanation: `${itemA.name} (${a}) + ${itemB.name} (${b}) = ${sum} (${itemSum.name}).`,
      });
    } else if (tier === "Sedang") {
      if (grade === "5-6" && idx % 2 === 0) {
        const c = randInt(2, 7);
        const cond1 = a + b > 5;
        const cond2 = c < 6;
        const bothTrue = cond1 && cond2;
        const itemC = getCodeItem(c)!;
        const prompt = `Cek Aturan DAN: (${itemA.name} + ${itemB.name} > 5) DAN (${itemC.name} < 6).`;
        if (seen.has(prompt)) continue;
        seen.add(prompt);
        list.push({
          id: `fl-gen-${grade}-${idx + 1}`,
          stageBadge: "Aturan DAN",
          tierLabel: tier,
          prompt,
          displayItemIds: [a, b, c],
          contextBox: "Aturan DAN bernilai Benar hanya jika KEDUA syarat terpenuhi.",
          choices: [
            { id: "true", label: "Benar", sublabel: "Keduanya terpenuhi" },
            { id: "false", label: "Salah", sublabel: "Ada syarat gagal" },
          ],
          correctChoiceId: bothTrue ? "true" : "false",
          explanation: `${a}+${b}=${sum} (>5: ${cond1}) dan ${c}<6 (${cond2}) → ${bothTrue ? "BENAR" : "SALAH"}!`,
        });
      } else {
        const d1 = getCodeItem(((sum % 9) + 1))!;
        const d2 = getCodeItem((((sum + 1) % 9) + 1))!;
        const prompt = `Benda mana yang nilainya sama dengan ${itemSum.name} − ${itemA.name} (${sum} − ${a})?`;
        if (seen.has(prompt)) continue;
        seen.add(prompt);
        const raw = shuffleDeterministic(
          [
            { label: `${itemB.name} (${b})`, codeItemIds: [b], ok: true },
            { label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
            { label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
          ],
          seed + idx * 17,
        );
        const labels = ["a", "b", "c"];
        list.push({
          id: `fl-gen-${grade}-${idx + 1}`,
          stageBadge: "Substitusi Kode",
          tierLabel: tier,
          prompt,
          displayItemIds: [sum, a],
          contextBox: "Kurangkan nilai kedua benda, lalu cari benda yang sesuai di tabel kode.",
          choices: raw.map((r, rIdx) => ({
            id: labels[rIdx],
            label: `${labels[rIdx].toUpperCase()}. ${r.label}`,
            codeItemIds: r.codeItemIds,
          })),
          correctChoiceId: labels[raw.findIndex((r) => r.ok)],
          explanation: `${sum} − ${a} = ${b}, yaitu ${itemB.name}!`,
        });
      }
    } else {
      const c = randInt(1, Math.max(1, sum - 1));
      const actualVal = sum - c;
      if (actualVal < 1 || actualVal > 9) continue;
      const actualItem = getCodeItem(actualVal)!;
      const d1 = getCodeItem(((actualVal % 9) + 1))!;
      const d2 = getCodeItem((((actualVal + 2) % 9) + 1))!;
      const itemC = getCodeItem(c)!;
      const prompt = `Hitung: ${itemA.name} (${a}) + ${itemB.name} (${b}) − ${itemC.name} (${c}) = ?`;
      if (seen.has(prompt)) continue;
      seen.add(prompt);
      const raw = shuffleDeterministic(
        [
          { label: `${actualItem.name} (${actualVal})`, codeItemIds: [actualVal], ok: true },
          { label: `${d1.name} (${d1.id})`, codeItemIds: [d1.id], ok: false },
          { label: `${d2.name} (${d2.id})`, codeItemIds: [d2.id], ok: false },
        ],
        seed + idx * 23,
      );
      const labels = ["a", "b", "c"];
      list.push({
        id: `fl-gen-${grade}-${idx + 1}`,
        stageBadge: "Hitung Kode (+ / −)",
        tierLabel: tier,
        prompt,
        displayItemIds: [a, b, c],
        contextBox: "Kerjakan penjumlahan lalu pengurangan dari kiri ke kanan.",
        choices: raw.map((r, rIdx) => ({
          id: labels[rIdx],
          label: `${labels[rIdx].toUpperCase()}. ${r.label}`,
          codeItemIds: r.codeItemIds,
        })),
        correctChoiceId: labels[raw.findIndex((r) => r.ok)],
        explanation: `${a} + ${b} − ${c} = ${actualVal} (${actualItem.name})!`,
      });
    }
  }

  return list.slice(0, 50);
}

interface Stage2FactNegQuestion {
  id: string;
  tag: string;
  prompt: string;
  displayItemIds: number[];
  choices: ChoiceOption[];
  correctChoiceId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildStage2Questions(grade: GradeLevel): Stage2FactNegQuestion[] {
  if (grade === "1-2") {
    return [
      {
        id: "fl-s2-1",
        tag: "Cek Fakta • Soal 1",
        prompt: "Benar atau Salah: Ember (2) + Gayung (3) = Selang (5)?",
        displayItemIds: [2, 3, 5],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctChoiceId: "true",
        okFeedback: "Keren! Jawabanmu tepat sekali! 2 + 3 = 5 (Selang).",
        badFeedback: "Hampir benar! Coba cek lagi pelan-pelan ya.",
      },
      {
        id: "fl-s2-2",
        tag: "Cek Fakta • Soal 2",
        prompt: "Benar atau Salah: Bola (6) berwarna Hitam Putih?",
        displayItemIds: [6],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctChoiceId: "true",
        okFeedback: "Keren! Jawabanmu tepat sekali! Bola berwarna Hitam Putih.",
        badFeedback: "Hampir benar! Coba lihat gambar Bola di atas ya.",
      },
      {
        id: "fl-s2-3",
        tag: "Negasi (BUKAN) • Soal 3",
        prompt: "Mana yang BUKAN angka genap?",
        displayItemIds: [2, 3, 6],
        choices: [
          { id: "a", label: "Ember (2)", codeItemIds: [2] },
          { id: "b", label: "Gayung (3)", codeItemIds: [3] },
          { id: "c", label: "Bola (6)", codeItemIds: [6] },
        ],
        correctChoiceId: "b",
        okFeedback: "Keren! Jawabanmu tepat sekali! Gayung bernilai 3 (bukan genap).",
        badFeedback: "Hampir benar! Coba cek lagi angkanya satu per satu ya.",
      },
      {
        id: "fl-s2-4",
        tag: "Negasi (BUKAN) • Soal 4",
        prompt: "Benar atau Salah: Handuk (8) BUKAN bernilai 5?",
        displayItemIds: [8, 5],
        choices: [
          { id: "true", label: "BENAR" },
          { id: "false", label: "SALAH" },
        ],
        correctChoiceId: "true",
        okFeedback: "Keren! Jawabanmu tepat sekali! Handuk bernilai 8, jadi bukan 5.",
        badFeedback: "Hampir benar! Coba cek angka Handuk di tabel atas ya.",
      },
      {
        id: "fl-s2-5",
        tag: "Negasi (BUKAN) • Soal 5",
        prompt: "Mana yang BUKAN berwarna Biru?",
        displayItemIds: [2, 3, 9],
        choices: [
          { id: "a", label: "Ember (2)", codeItemIds: [2] },
          { id: "b", label: "Gayung (3)", codeItemIds: [3] },
          { id: "c", label: "Bebek (9)", codeItemIds: [9] },
        ],
        correctChoiceId: "c",
        okFeedback: "Keren! Jawabanmu tepat sekali! Bebek berwarna Hijau Kuning, bukan Biru.",
        badFeedback: "Hampir benar! Coba lihat warna masing-masing gambar ya.",
      },
    ];
  }

  const isUpper = grade === "5-6";
  const a1 = isUpper ? 4 : 2; // Jas Hujan / Ember
  const b1 = isUpper ? 5 : 3; // Selang / Gayung
  const sum1 = a1 + b1;

  return [
    {
      id: "fl-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: `Cek Fakta: ${getCodeItem(a1)!.name} (${a1}) + ${getCodeItem(b1)!.name} (${b1}) bernilai ${sum1} (${getCodeItem(sum1)!.name}).`,
      displayItemIds: [a1, b1, sum1],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: `✓ Benar! ${a1} + ${b1} = ${sum1} (${getCodeItem(sum1)!.name}).`,
      badFeedback: `✗ Periksa kembali: ${a1} + ${b1} memang menghasilkan ${sum1}.`,
    },
    {
      id: "fl-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: `Cek Fakta Ganda: Bola (6) berwarna Hitam Putih DAN nilainya lebih besar dari Selang (5).`,
      displayItemIds: [6, 5],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: "✓ Benar! Bola berwarna Hitam Putih DAN 6 > 5.",
      badFeedback: "✗ Keduanya sesuai fakta di tabel: Bola Hitam Putih dan 6 > 5.",
    },
    {
      id: "fl-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih benda yang BUKAN bernilai genap (bukan kelipatan 2)!",
      displayItemIds: [2, 3, 6],
      choices: [
        { id: "a", label: "a. Ember (2)", codeItemIds: [2] },
        { id: "b", label: "b. Gayung (3)", codeItemIds: [3] },
        { id: "c", label: "c. Bola (6)", codeItemIds: [6] },
      ],
      correctChoiceId: "b",
      okFeedback: "✓ Tepat! Gayung bernilai 3 (ganjil), sehingga BUKAN bilangan genap.",
      badFeedback: "✗ Angka 2 dan 6 adalah bilangan genap; cari yang BUKAN genap.",
    },
    {
      id: "fl-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Handuk (8) BUKAN bernilai kurang dari 7.",
      displayItemIds: [8, 7],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctChoiceId: "true",
      okFeedback: "✓ Benar! Nilai Handuk adalah 8, jadi memang BUKAN kurang dari 7.",
      badFeedback: "✗ Karena 8 lebih dari 7, maka pernyataan '8 BUKAN < 7' bernilai BENAR.",
    },
    {
      id: "fl-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih benda yang BUKAN berwarna Biru/Biru Muda, TETAPI bernilai lebih dari 6!",
      displayItemIds: [2, 3, 9],
      choices: [
        { id: "a", label: "a. Ember (2)", codeItemIds: [2] },
        { id: "b", label: "b. Gayung (3)", codeItemIds: [3] },
        { id: "c", label: "c. Bebek (9)", codeItemIds: [9] },
      ],
      correctChoiceId: "c",
      okFeedback: "✓ Tepat! Bebek (9) bukan berwarna biru dan nilainya 9 (> 6).",
      badFeedback: "✗ Syaratnya dua: BUKAN biru DAN nilainya > 6.",
    },
  ];
}

const STAGE1_BY_GRADE: Record<GradeLevel, FondasiMissionQuestion[]> = {
  "1-2": buildFondasi50Questions("1-2"),
  "3-4": buildFondasi50Questions("3-4"),
  "5-6": buildFondasi50Questions("5-6"),
};

const STAGE2_BY_GRADE: Record<GradeLevel, Stage2FactNegQuestion[]> = {
  "1-2": buildStage2Questions("1-2"),
  "3-4": buildStage2Questions("3-4"),
  "5-6": buildStage2Questions("5-6"),
};

type FondasiBonusChallenge =
  | {
      round: 1;
      targetId: number;
      optionIds: number[];
    }
  | {
      round: 2;
      a: number;
      b: number;
      shownSumId: number;
      isTrue: boolean;
    }
  | {
      round: 3;
      prompt: string;
      hint: string;
      optionIds: number[];
      correctId: number;
    };

function buildFondasiBonusChallenges(): FondasiBonusChallenge[] {
  const allIds = CODE_TABLE.map((c) => c.id);
  const out: FondasiBonusChallenge[] = [];

  // Ronde 1 (5 tantangan): Cocok Cepat
  [1, 3, 5, 7, 9].forEach((targetId, i) => {
    const distractors = shuffleDeterministic(
      allIds.filter((id) => id !== targetId),
      401 + i * 17,
    ).slice(0, 3);
    out.push({
      round: 1,
      targetId,
      optionIds: shuffleDeterministic([targetId, ...distractors], 450 + i * 19),
    });
  });

  // Ronde 2 (5 tantangan): Detektif Cepat (BENAR/SALAH)
  const r2Pairs: Array<[number, number, number, boolean]> = [
    [1, 2, 3, true],
    [2, 3, 6, false],
    [4, 5, 9, true],
    [3, 4, 8, false],
    [2, 5, 7, true],
  ];
  r2Pairs.forEach(([a, b, shownSumId, isTrue]) => {
    out.push({ round: 2, a, b, shownSumId, isTrue });
  });

  // Ronde 3 (5 tantangan): Tantangan Campur (1 dari 4 kartu besar)
  const r3Items: Array<{ prompt: string; hint: string; optionIds: number[]; correctId: number }> = [
    {
      prompt: "Pilih benda yang nilainya BUKAN genap!",
      hint: "Angka ganjil: 1, 3, 5, 7, 9.",
      optionIds: [2, 3, 4, 6],
      correctId: 3,
    },
    {
      prompt: "Pilih benda yang nilainya sama dengan Payung (1) + Ember (2)!",
      hint: "1 + 2 = 3. Cari benda nomor 3!",
      optionIds: [2, 3, 4, 5],
      correctId: 3,
    },
    {
      prompt: "Pilih benda yang BUKAN kurang dari 8!",
      hint: "Cari angka 8 atau 9.",
      optionIds: [1, 4, 6, 9],
      correctId: 9,
    },
    {
      prompt: "Pilih benda yang nilainya sama dengan Bola (6) − Ember (2)!",
      hint: "6 − 2 = 4. Cari benda nomor 4!",
      optionIds: [3, 4, 5, 7],
      correctId: 4,
    },
    {
      prompt: "Pilih benda yang nilainya lebih dari 7 DAN ganjil!",
      hint: "Angka > 7 yang ganjil adalah 9.",
      optionIds: [5, 6, 8, 9],
      correctId: 9,
    },
  ];
  r3Items.forEach((item) => out.push({ round: 3, ...item }));

  return out;
}

function FondasiBonusGame({
  soundMuted,
  onBurst,
  onBackToMission,
}: {
  soundMuted: boolean;
  onBurst: () => void;
  onBackToMission: () => void;
}) {
  const challenges = useMemo(() => buildFondasiBonusChallenges(), []);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["fondasi-logika"] ?? 0,
  );

  const c = challenges[idx];
  const progressPct = Math.round(((idx + (status === "correct" ? 1 : 0)) / challenges.length) * 100);

  const handleAnswer = (val: string, expected: string) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setPicked(val);
    if (val === expected) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus("correct");
      setScore((s) => s + 100 + Math.min(nextStreak, 5) * 20);
      onBurst();
      playStreakChimeSound(soundMuted, nextStreak);
    } else {
      playSoftBoopSound(soundMuted);
      setStreak(0);
      setStatus("wrong");
    }
  };

  const handleNext = () => {
    if (idx + 1 < challenges.length) {
      setIdx((i) => i + 1);
      setPicked(null);
      setStatus("idle");
      setShowHint(false);
    } else {
      const saved = saveGameBestScore("fondasi-logika", Math.max(score, 500));
      setBestScore(saved.bestScore);
      playWinSound(soundMuted, true);
      setDone(true);
    }
  };

  if (done) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 via-white to-amber-50 p-6 text-center shadow-sm">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {FONDASI_CONFETTI_COLORS.map((color, cIdx) => (
            <span
              key={`fb-conf-${cIdx}`}
              style={{
                left: `${10 + cIdx * 15}%`,
                backgroundColor: color,
                animationDelay: `${cIdx * 0.08}s`,
              }}
              className="animate-confetti-fall absolute top-0 h-3 w-2.5 rounded-xs"
            />
          ))}
        </div>
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-center gap-2">
            {[0, 1, 2].map((sIdx) => (
              <span
                key={`fb-star-${sIdx}`}
                style={{ animationDelay: `${sIdx * 0.16}s` }}
                className="animate-star-reveal text-3xl"
              >
                ⭐
              </span>
            ))}
          </div>
          <h3 className="text-xl font-extrabold text-slate-900">
            Hebat! Semua Tantangan Game Bonus Selesai! 🎮
          </h3>
          <p className="text-sm font-semibold text-slate-600">
            Skor Kamu: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
            <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setPicked(null);
                setStatus("idle");
                setScore(0);
                setStreak(0);
                setDone(false);
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
            >
              <RotateCcw className="size-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onBackToMission}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700"
            >
              Kembali ke Misi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!c) return null;

  return (
    <div className="space-y-4 rounded-3xl border border-indigo-200 bg-white/95 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-indigo-100 px-3 py-1 font-black text-indigo-900">
          🎮 Ronde {c.round} • Tantangan {idx + 1}/{challenges.length}
        </span>
        <div className="flex items-center gap-1.5">
          {streak >= 2 && (
            <span className="animate-pop-in rounded-full bg-orange-500 px-2.5 py-0.5 text-white">
              🔥 Streak x{streak}
            </span>
          )}
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
            {score} ⭐
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
          style={{ width: `${Math.max(6, progressPct)}%` }}
        />
      </div>

      <div key={idx} className="animate-slide-fade-in space-y-4">
        {c.round === 1 && (
          <>
            <div className="animate-target-pulse-glow mx-auto flex max-w-xs flex-col items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 text-center">
              <span className="rounded-full bg-sky-700 px-3 py-0.5 text-[11px] font-black text-amber-200">
                COCOK CEPAT
              </span>
              {getCodeItem(c.targetId) && <CodeIcon item={getCodeItem(c.targetId)!} size="xl" />}
              <span className="text-sm font-extrabold text-slate-900">
                {getCodeItem(c.targetId)?.name} ({c.targetId})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {c.optionIds.map((oid) => {
                const it = getCodeItem(oid);
                if (!it) return null;
                const ok = status === "correct" && oid === c.targetId;
                const bad = status === "wrong" && picked === String(oid);
                return (
                  <button
                    key={oid}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => handleAnswer(String(oid), String(c.targetId))}
                    className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                      ok
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                        : bad
                          ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                          : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                    }`}
                  >
                    <CodeIcon item={it} size="lg" />
                    <span className="text-xs font-extrabold">{it.name}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {c.round === 2 && (
          <>
            <div className="animate-target-pulse-glow mx-auto flex max-w-sm flex-col items-center gap-2 rounded-2xl border-2 border-purple-200 bg-purple-50/50 p-4 text-center">
              <span className="rounded-full bg-purple-700 px-3 py-0.5 text-[11px] font-black text-white">
                DETEKTIF CEPAT
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold">
                {getCodeItem(c.a) && <CodeIcon item={getCodeItem(c.a)!} size="md" />}
                <span>({c.a}) +</span>
                {getCodeItem(c.b) && <CodeIcon item={getCodeItem(c.b)!} size="md" />}
                <span>({c.b}) =</span>
                {getCodeItem(c.shownSumId) && <CodeIcon item={getCodeItem(c.shownSumId)!} size="md" />}
                <span>({c.shownSumId})</span>
              </div>
              <p className="text-sm font-extrabold text-slate-900">Benar atau Salah?</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: "true", label: "BENAR" },
                { id: "false", label: "SALAH" },
              ].map((b) => {
                const expected = c.isTrue ? "true" : "false";
                const ok = status === "correct" && b.id === expected;
                const bad = status === "wrong" && picked === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => handleAnswer(b.id, expected)}
                    className={`min-h-[88px] cursor-pointer rounded-2xl border-2 border-b-4 text-base font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                      ok
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200"
                        : bad
                          ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                          : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {c.round === 3 && (
          <>
            <div className="animate-target-pulse-glow rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 text-center">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="rounded-full bg-emerald-700 px-3 py-0.5 text-[11px] font-black text-white">
                  TANTANGAN CAMPUR
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900"
                >
                  <Lightbulb className="size-3.5 text-amber-600" />
                  Petunjuk 💡
                </button>
              </div>
              {showHint && (
                <p className="mb-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
                  {c.hint}
                </p>
              )}
              <p className="text-sm font-extrabold text-slate-900">{c.prompt}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {c.optionIds.map((oid) => {
                const it = getCodeItem(oid);
                if (!it) return null;
                const ok = status === "correct" && oid === c.correctId;
                const bad = status === "wrong" && picked === String(oid);
                return (
                  <button
                    key={oid}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => handleAnswer(String(oid), String(c.correctId))}
                    className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-b-4 p-3 transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                      ok
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                        : bad
                          ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50"
                          : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                    }`}
                  >
                    <CodeIcon item={it} size="lg" />
                    <span className="text-xs font-extrabold">
                      {it.name} ({it.id})
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {status === "correct" && (
        <div className="animate-pop-in flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-extrabold text-emerald-900">
          <span>Keren! Jawabanmu tepat sekali!</span>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-white hover:bg-emerald-700"
          >
            {idx + 1 < challenges.length ? "Lanjut" : "Lihat Hasil"}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
      {status === "wrong" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-bold text-rose-800">
          Hampir benar! Coba cek lagi pelan-pelan ya.
        </div>
      )}
    </div>
  );
}

export function FondasiLogikaMission({
  gradeLevel = "3-4",
  soundMuted,
  onHighlightItems,
  onWrongAttempt,
  onAllSolved,
}: FondasiLogikaMissionProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [showBonusTab, setShowBonusTab] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showSimpleHint, setShowSimpleHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [solvedS1Ids, setSolvedS1Ids] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`nalarkode:fondasi-logika:solved:${gradeLevel}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["fondasi-logika"] ?? 0,
  );

  const stage1Questions = STAGE1_BY_GRADE[gradeLevel];
  const stage2Questions = STAGE2_BY_GRADE[gradeLevel];
  const stage1Count = stage1Questions.length;
  const totalRounds = Math.ceil(stage1Count / QUESTIONS_PER_ROUND);
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = stepIdx >= stage1Count;
  const currentRoundIdx = !isStage2 ? Math.floor(stepIdx / QUESTIONS_PER_ROUND) : totalRounds - 1;

  const q = !isStage2 ? stage1Questions[stepIdx] : null;
  const q2 = isStage2 ? stage2Questions[stepIdx - stage1Count] : null;

  useEffect(() => {
    setStepIdx(0);
    setShowBonusTab(false);
    setSelectedId(null);
    setStatus("idle");
    setShowSimpleHint(false);
    setStreak(0);
    setMistakes(0);
    try {
      const raw = window.localStorage.getItem(`nalarkode:fondasi-logika:solved:${gradeLevel}`);
      setSolvedS1Ids(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setSolvedS1Ids([]);
    }
  }, [gradeLevel]);

  if (!q && !q2) return null;

  const isLastStep = stepIdx === totalSteps - 1;
  const isStageEndCelebrate =
    status === "correct" && (stepIdx + 1 === stage1Count || isLastStep);
  const progressPct = Math.round(
    ((stepIdx + (status === "correct" ? 1 : 0)) / totalSteps) * 100,
  );

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setSelectedId(choice.id);
    if (status === "wrong") setStatus("idle");
  };

  const handleCheckAnswer = () => {
    const targetId = isStage2 ? q2?.correctChoiceId : q?.correctChoiceId;
    if (!selectedId || status === "correct" || !targetId) return;
    if (selectedId === targetId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus("correct");
      setBurstKey((k) => k + 1);
      if (!isStage2 && q) {
        setSolvedS1Ids((prev) => {
          if (prev.includes(q.id)) return prev;
          const next = [...prev, q.id];
          try {
            window.localStorage.setItem(
              `nalarkode:fondasi-logika:solved:${gradeLevel}`,
              JSON.stringify(next),
            );
          } catch {
            // Ignore storage errors
          }
          return next;
        });
      }
      if (stepIdx + 1 === stage1Count || isLastStep) {
        playWinSound(soundMuted, isLastStep);
      } else {
        playStreakChimeSound(soundMuted, nextStreak);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStatus("wrong");
      setStreak(0);
      setMistakes((m) => m + 1);
      onWrongAttempt();
    }
  };

  const handleRetry = () => {
    setSelectedId(null);
    setStatus("idle");
  };

  const handleNextOrFinish = () => {
    onHighlightItems?.([]);
    if (isLastStep) {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 60 + bonus);
      const saved = saveGameBestScore("fondasi-logika", score);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:fondasi-logika:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    } else {
      setStepIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const jumpToStage = (targetIdx: number) => {
    onHighlightItems?.([]);
    setStepIdx(targetIdx);
    setSelectedId(null);
    setStatus("idle");
  };

  const renderChoiceVisual = (choice: ChoiceOption) => {
    if (!choice.codeItemIds || choice.codeItemIds.length === 0) return null;
    return (
      <div className="mb-1.5 flex items-center justify-center gap-1.5">
        {choice.codeItemIds.map((itemId, idx) => {
          const item = getCodeItem(itemId);
          if (!item) return null;
          return (
            <span key={`${choice.id}-${itemId}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && (
                <span className="text-xs font-extrabold text-slate-400">
                  {choice.label.includes("-") ? "−" : "+"}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-xl bg-white px-2 py-1 shadow-xs ring-1 ring-slate-200">
                <CodeIcon item={item} size="sm" />
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="relative w-full min-w-0 overflow-hidden rounded-3xl p-1">
      <MissionGardenCanvas3D correctBurstKey={burstKey} />
      <div className="relative z-10 w-full min-w-0 space-y-3 sm:space-y-4">
      {/* Stage Stepper (Unlocked / Bebas Pilih) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              jumpToStage(0);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !showBonusTab && !isStage2
                ? "border-indigo-400 bg-indigo-100 text-indigo-900 shadow-xs ring-2 ring-indigo-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {isStage2 && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 50 Soal Utama
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setShowBonusTab(false);
              jumpToStage(stage1Count);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !showBonusTab && isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => setShowBonusTab(true)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              showBonusTab
                ? "border-amber-400 bg-amber-100 text-amber-900 shadow-xs ring-2 ring-amber-200"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <Gamepad2 className="size-3.5" />
            Game Bonus 🎮
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {streak >= 2 && (
            <span
              key={`fl-streak-${streak}`}
              className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-1 text-xs font-extrabold text-white"
            >
              <Flame className="size-3.5" />
              Streak x{streak}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
            <Trophy className="size-3.5 text-amber-500" />
            Best {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
      </div>

      {showBonusTab ? (
        <FondasiBonusGame
          soundMuted={soundMuted}
          onBurst={() => setBurstKey((k) => k + 1)}
          onBackToMission={() => setShowBonusTab(false)}
        />
      ) : (
        <>
          {!isStage2 && (
            <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">
                  Ronde {currentRoundIdx + 1}/{totalRounds} • Soal{" "}
                  {currentRoundIdx * QUESTIONS_PER_ROUND + 1}–
                  {Math.min((currentRoundIdx + 1) * QUESTIONS_PER_ROUND, stage1Count)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
                  {solvedS1Ids.length} / {stage1Count} Selesai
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
                      key={`fl-rnd-${r}`}
                      type="button"
                      onClick={() => jumpToStage(r * QUESTIONS_PER_ROUND)}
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
          )}

      {/* 3D Logic Lamp Stage + Stepper */}
      <div
        key={isStage2 ? q2!.id : q!.id}
        className="animate-slide-fade-in grid items-center gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-amber-50/50 p-3 sm:grid-cols-12"
      >
        <div className="sm:col-span-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/90 p-1.5 shadow-inner sm:p-2">
            <LogicLamp3D isOn={status === "correct"} className="h-16 w-full sm:h-24" />
            <span
              className={`mt-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                status === "correct"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {status === "correct" ? "Lampu Logika Menyala ✨" : "Uji Logika untuk Menyalakan"}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 sm:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <span>
              {isStage2
                ? `Tahap 2 • Soal ${stepIdx - stage1Count + 1} / ${stage2Questions.length}`
                : `Soal ${stepIdx + 1} / ${stage1Count}`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !showSimpleHint;
                  setShowSimpleHint(next);
                  if (isStage2 && q2) {
                    onHighlightItems?.(next ? q2.displayItemIds : []);
                  }
                }}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
              >
                <Lightbulb className="size-3.5 text-amber-600" />
                Petunjuk 💡
              </button>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                  isStage2
                    ? "bg-purple-100 text-purple-800 ring-1 ring-purple-200"
                    : STAGE_BADGE_STYLE[q!.stageBadge] ?? "bg-slate-100 text-slate-700"
                }`}
              >
                {isStage2 ? q2!.tag : q!.stageBadge}
              </span>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-500 transition-all duration-500 ease-out"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>

          {showSimpleHint && (
            <div className="animate-slide-fade-in flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
              <Lightbulb className="size-4 shrink-0 text-amber-600" />
              <span>
                Lihat dulu gambarnya dari kiri ke kanan, lalu cocokkan satu per satu ya!
              </span>
            </div>
          )}

          <p className="text-sm font-bold leading-snug text-slate-900 sm:text-base">
            {isStage2
              ? q2!.prompt
              : gradeLevel === "1-2"
                ? q!.prompt.replace(/^\[(Mudah|Sedang|Susah)\]\s*/i, "")
                : q!.prompt}
          </p>

          {!isStage2 && q!.contextBox && gradeLevel !== "1-2" && (
            <div className="flex items-start gap-2 rounded-xl bg-indigo-50/80 px-3 py-2 text-xs text-indigo-900 ring-1 ring-indigo-100">
              <HelpCircle className="mt-0.5 size-4 shrink-0 text-indigo-600" />
              <p>{q!.contextBox}</p>
            </div>
          )}

          {!isStage2 && q!.displayItemIds && q!.displayItemIds.length > 0 && (
            <div
              className={`animate-target-pulse-glow flex flex-wrap items-center gap-2 rounded-2xl border bg-white p-2.5 ${
                status === "correct"
                  ? "border-emerald-400 ring-2 ring-emerald-200"
                  : showSimpleHint
                    ? "border-amber-400 ring-2 ring-amber-200"
                    : "border-indigo-200"
              }`}
            >
              {q!.displayItemIds.map((id, dIdx) => {
                const it = CODE_TABLE.find((c) => c.id === id);
                if (!it) return null;
                return (
                  <span
                    key={`s1i-${id}-${dIdx}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-800 shadow-xs"
                  >
                    <CodeIcon item={it} size="sm" />
                    <span>
                      {it.name} ({it.id})
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          {isStage2 && q2!.displayItemIds.length > 0 && (
            <div
              className={`animate-target-pulse-glow flex flex-wrap items-center gap-2 rounded-2xl border bg-white p-2.5 ${
                status === "correct"
                  ? "border-emerald-400 ring-2 ring-emerald-200"
                  : showSimpleHint
                    ? "border-amber-400 ring-2 ring-amber-200"
                    : "border-purple-200"
              }`}
            >
              {q2!.displayItemIds.map((id) => {
                const it = CODE_TABLE.find((c) => c.id === id);
                if (!it) return null;
                return (
                  <span
                    key={`s2i-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-800 shadow-xs"
                  >
                    <CodeIcon item={it} size="sm" />
                    <span>
                      {it.name} ({it.id})
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Answer Choices OR Code Fill Cards */}
      {!isStage2 && q!.isCodeFillStage ? (
        <CodeFillCards
          cards={FONDASI_FILL_CARDS}
          getItem={getCodeItem}
          prefillOperands
          onActiveItemsChange={onHighlightItems}
          soundMuted={soundMuted}
          onWrongAttempt={onWrongAttempt}
          onAllSolved={() => {
            onHighlightItems?.([]);
            setStatus("correct");
          }}
        />
      ) : (
        <div
          className={`grid w-full min-w-0 grid-cols-1 gap-2.5 ${
            (isStage2 ? q2!.choices : q!.choices).length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
          {(isStage2 ? q2!.choices : q!.choices).map((choice) => {
            const targetId = isStage2 ? q2!.correctChoiceId : q!.correctChoiceId;
            const isSelected = selectedId === choice.id;
            const isCorrectChoice = choice.id === targetId;
            const isTrueFalse = choice.id === "true" || choice.id === "false";

            let buttonStyle =
              "border-2 border-slate-200 border-b-4 border-b-slate-300 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-400";

            if (isTrueFalse && status === "idle" && !isSelected) {
              buttonStyle =
                choice.id === "true"
                  ? "border-2 border-emerald-200 border-b-4 border-b-emerald-400 bg-gradient-to-b from-emerald-50 to-white text-emerald-900 hover:border-emerald-400"
                  : "border-2 border-rose-200 border-b-4 border-b-rose-400 bg-gradient-to-b from-rose-50 to-white text-rose-900 hover:border-rose-400";
            }

            if (status === "correct" && isCorrectChoice) {
              buttonStyle =
                "animate-pop-in border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200";
            } else if (status === "wrong" && isSelected) {
              buttonStyle =
                "animate-gentle-shake border-2 border-rose-400 border-b-4 border-b-rose-600 bg-rose-50 text-rose-900 ring-4 ring-rose-200";
            } else if (isSelected) {
              buttonStyle =
                "border-2 border-indigo-500 border-b-4 border-b-indigo-700 bg-indigo-50 text-indigo-950 ring-4 ring-indigo-200";
            }

            return (
              <button
                key={choice.id}
                type="button"
                disabled={status === "correct"}
                onClick={() => handleSelectChoice(choice)}
                className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl p-3.5 text-center shadow-sm transition-all duration-200 hover:-translate-y-1 active:scale-95 disabled:cursor-default disabled:hover:translate-y-0 ${buttonStyle}`}
              >
                {status === "correct" && isCorrectChoice && (
                  <span
                    aria-hidden="true"
                    className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                  />
                )}
                {renderChoiceVisual(choice)}
                <div className="flex items-center gap-2">
                  {isTrueFalse && (
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full ${
                        choice.id === "true"
                          ? "bg-emerald-500 text-white"
                          : "bg-rose-500 text-white"
                      }`}
                    >
                      {choice.id === "true" ? (
                        <Check className="size-3.5 stroke-[3]" />
                      ) : (
                        <X className="size-3.5 stroke-[3]" />
                      )}
                    </span>
                  )}
                  <span className="text-base font-extrabold">{choice.label}</span>
                  {status === "correct" && isCorrectChoice && (
                    <CheckCircle2 className="size-5 text-emerald-600" />
                  )}
                </div>
                {choice.sublabel && (
                  <span className="mt-0.5 text-xs font-medium opacity-75">{choice.sublabel}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Instant Feedback & Explanation */}
      {status !== "idle" && (
        <div
          className={`animate-pop-in relative overflow-hidden rounded-2xl border p-4 ${
            status === "correct"
              ? "border-emerald-200 bg-emerald-50/95"
              : "border-rose-200 bg-rose-50/85"
          }`}
        >
          {isStageEndCelebrate && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {FONDASI_CONFETTI_COLORS.map((color, idx) => (
                <span
                  key={`fl-conf-${idx}`}
                  style={{
                    left: `${10 + idx * 15}%`,
                    backgroundColor: color,
                    animationDelay: `${idx * 0.08}s`,
                  }}
                  className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                />
              ))}
            </div>
          )}
          <div className="relative z-10 flex items-start gap-3">
            {status === "correct" ? (
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 size-6 shrink-0 text-rose-600" />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className={`text-sm font-extrabold sm:text-base ${
                    status === "correct" ? "text-emerald-900" : "text-rose-900"
                  }`}
                >
                  {status === "correct"
                    ? "Keren! Jawabanmu tepat sekali!"
                    : gradeLevel === "1-2"
                      ? "Hampir benar! Coba cek lagi pelan-pelan ya."
                      : "Belum tepat — yuk cek penjelasan logikanya!"}
                </h3>
                {isStageEndCelebrate && (
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((sIdx) => (
                      <span
                        key={`fl-star-${sIdx}`}
                        style={{ animationDelay: `${sIdx * 0.16}s` }}
                        className="animate-star-reveal text-lg"
                      >
                        ⭐
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <p
                className={`mt-1 text-sm leading-relaxed ${
                  status === "correct" ? "text-emerald-900/90" : "text-rose-900/90"
                }`}
              >
                {isStage2
                  ? status === "correct"
                    ? q2!.okFeedback
                    : q2!.badFeedback
                  : q!.explanation}
              </p>
              {status === "correct" && gradeLevel === "1-2" && (
                <p className="mt-2 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
                  💡 <strong>Tahukah Kamu?</strong> Di koding, mencocokkan nilai seperti ini
                  memakai operator <code className="font-mono font-bold">==</code>,{" "}
                  <code className="font-mono font-bold">and</code>, dan{" "}
                  <code className="font-mono font-bold">not</code>!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom CTA (Inline, never covers choices on mobile) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {!isStage2 && q!.isCodeFillStage ? (
          status !== "correct" ? (
            <div className="space-y-1.5">
              <p className="text-center text-xs font-semibold text-slate-500">
                Isi ke-6 kartu penjumlahan &amp; pengurangan di atas dulu ya!
              </p>
              <button
                type="button"
                disabled
                className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border-b-4 border-slate-300 bg-slate-200 px-5 py-2.5 text-sm font-extrabold text-slate-500"
              >
                Lanjut Soal Berikutnya
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Lanjut Soal Berikutnya
              <ChevronRight className="size-4" />
            </button>
          )
        ) : status === "idle" ? (
          <div className="space-y-1.5">
            {!selectedId && (
              <p className="text-center text-xs font-semibold text-slate-500">
                Pilih salah satu jawaban di atas dulu ya!
              </p>
            )}
            <button
              type="button"
              disabled={!selectedId}
              onClick={handleCheckAnswer}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:hover:translate-y-0"
            >
              Cek Jawaban
            </button>
          </div>
        ) : status === "wrong" ? (
          <button
            type="button"
            onClick={handleRetry}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <RotateCcw className="size-4" />
            Coba Jawab Lagi
          </button>
        ) : isLastStep ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                setShowBonusTab(true);
              }}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <Gamepad2 className="size-4" />
              Main Game Bonus 🎮
            </button>
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Lanjut ➡️
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleNextOrFinish}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5"
          >
            {stepIdx + 1 === stage1Count ? (
              <>
                Lanjut ke Tahap 2: Cek Fakta &amp; Negasi
                <ChevronRight className="size-4" />
              </>
            ) : (
              <>
                Lanjut Soal Berikutnya
                <ChevronRight className="size-4" />
              </>
            )}
          </button>
        )}
      </div>
        </>
      )}
      </div>
    </div>
  );
}
