export type LevelId = 1 | 2 | 3;

export interface CodeItem {
  id: number;
  name: string;
  key: string;
  emoji: string;
  colorLabel: string;
  useRedHoseSvg?: boolean;
  customSvg?: "red-hose" | "yellow-bottle" | "red-sharpener" | "red-crayon" | "dragon-fruit";
}

export const CODE_TABLE: CodeItem[] = [
  { id: 1, name: "Payung", key: "payung", emoji: "☂️", colorLabel: "Ungu" },
  { id: 2, name: "Ember", key: "ember", emoji: "🪣", colorLabel: "Biru" },
  { id: 3, name: "Gayung", key: "gayung", emoji: "🫗", colorLabel: "Biru Muda" },
  { id: 4, name: "Jas Hujan", key: "jas_hujan", emoji: "🧥", colorLabel: "Cokelat" },
  {
    id: 5,
    name: "Selang",
    key: "selang",
    emoji: "〰️",
    colorLabel: "Merah",
    useRedHoseSvg: true,
  },
  { id: 6, name: "Bola", key: "bola", emoji: "⚽", colorLabel: "Hitam Putih" },
  { id: 7, name: "Shower", key: "shower", emoji: "🚿", colorLabel: "Perak" },
  { id: 8, name: "Handuk", key: "handuk", emoji: "🧻", colorLabel: "Putih" },
  { id: 9, name: "Bebek", key: "bebek", emoji: "🦆", colorLabel: "Hijau Kuning" },
];

export function getCodeItem(id: number): CodeItem | undefined {
  return CODE_TABLE.find((item) => item.id === id);
}

// Dataset terpisah tema Alat Sekolah 1–9
export const schoolCodeTable: CodeItem[] = [
  { id: 1, name: "Pensil", key: "pensil", emoji: "✏️", colorLabel: "Kuning" },
  { id: 2, name: "Buku", key: "buku", emoji: "📖", colorLabel: "Biru Putih" },
  { id: 3, name: "Tas", key: "tas", emoji: "🎒", colorLabel: "Oranye Biru" },
  { id: 4, name: "Bola", key: "bola", emoji: "⚽", colorLabel: "Hitam Putih" },
  {
    id: 5,
    name: "Krayon",
    key: "krayon",
    emoji: "🖍️",
    colorLabel: "Merah",
    customSvg: "red-crayon",
  },
  { id: 6, name: "Sepatu", key: "sepatu", emoji: "👟", colorLabel: "Hitam Putih" },
  {
    id: 7,
    name: "Botol Minum",
    key: "botol_minum",
    emoji: "🧴",
    colorLabel: "Kuning",
    customSvg: "yellow-bottle",
  },
  { id: 8, name: "Pulpen", key: "pulpen", emoji: "🖊️", colorLabel: "Abu Hitam" },
  {
    id: 9,
    name: "Rautan",
    key: "rautan",
    emoji: "🟥",
    colorLabel: "Merah",
    customSvg: "red-sharpener",
  },
];

export function getSchoolCodeItem(id: number): CodeItem | undefined {
  return schoolCodeTable.find((item) => item.id === id);
}

export interface CodeFillCard {
  id: string;
  leftItemId: number;
  rightItemId: number;
  operator: "+" | "-";
  resultItemId: number;
}

export type SchoolCodeCard = CodeFillCard;

export const SCHOOL_CODE_CARDS: CodeFillCard[] = [
  { id: "sc-1", leftItemId: 3, rightItemId: 4, operator: "+", resultItemId: 7 }, // Tas + Bola = Botol Minum
  { id: "sc-2", leftItemId: 5, rightItemId: 1, operator: "+", resultItemId: 6 }, // Krayon + Pensil = Sepatu
  { id: "sc-3", leftItemId: 6, rightItemId: 2, operator: "+", resultItemId: 8 }, // Sepatu + Buku = Pulpen
  { id: "sc-4", leftItemId: 9, rightItemId: 7, operator: "-", resultItemId: 2 }, // Rautan - Botol Minum = Buku
  { id: "sc-5", leftItemId: 8, rightItemId: 4, operator: "-", resultItemId: 4 }, // Pulpen - Bola = Bola
  { id: "sc-6", leftItemId: 3, rightItemId: 1, operator: "-", resultItemId: 2 }, // Tas - Pensil = Buku
];

// Dataset Tabel Berat Buah (Variabel & Aljabar Dasar)
export const fruitWeightTable: CodeItem[] = [
  { id: 5, name: "Nanas", key: "nanas", emoji: "🍍", colorLabel: "Kuning" },
  { id: 2, name: "Stroberi", key: "stroberi", emoji: "🍓", colorLabel: "Merah" },
  { id: 3, name: "Apel", key: "apel", emoji: "🍎", colorLabel: "Merah" },
  {
    id: 6,
    name: "Buah Naga",
    key: "buah_naga",
    emoji: "🐉",
    colorLabel: "Pink Hijau",
    customSvg: "dragon-fruit",
  },
  { id: 3, name: "Jeruk", key: "jeruk", emoji: "🍊", colorLabel: "Oranye" },
  { id: 4, name: "Pisang", key: "pisang", emoji: "🍌", colorLabel: "Kuning" },
];

export function getFruitItem(key: string): CodeItem | undefined {
  return fruitWeightTable.find((item) => item.key === key);
}

export interface FruitScaleQuestion {
  id: string;
  leftKeys: string[];
  rightKeys: string[];
  operator: "+" | "-";
  answer: number;
  stepText: string;
}

export const FRUIT_SCALE_QUESTIONS: FruitScaleQuestion[] = [
  {
    id: "fs-1",
    leftKeys: ["buah_naga"],
    rightKeys: ["apel"],
    operator: "+",
    answer: 9,
    stepText: "6 + 3 = 9",
  },
  {
    id: "fs-2",
    leftKeys: ["buah_naga", "buah_naga"],
    rightKeys: ["stroberi", "pisang"],
    operator: "-",
    answer: 6,
    stepText: "(6 + 6) − (2 + 4) = 12 − 6 = 6",
  },
  {
    id: "fs-3",
    leftKeys: ["jeruk", "apel"],
    rightKeys: ["nanas"],
    operator: "-",
    answer: 1,
    stepText: "(3 + 3) − 5 = 6 − 5 = 1",
  },
  {
    id: "fs-4",
    leftKeys: ["pisang"],
    rightKeys: ["buah_naga"],
    operator: "+",
    answer: 10,
    stepText: "4 + 6 = 10",
  },
  {
    id: "fs-5",
    leftKeys: ["jeruk", "pisang"],
    rightKeys: ["stroberi"],
    operator: "-",
    answer: 5,
    stepText: "(3 + 4) − 2 = 7 − 2 = 5",
  },
  {
    id: "fs-6",
    leftKeys: ["nanas", "jeruk"],
    rightKeys: ["apel"],
    operator: "-",
    answer: 5,
    stepText: "(5 + 3) − 3 = 8 − 3 = 5",
  },
  {
    id: "fs-7",
    leftKeys: ["apel"],
    rightKeys: ["stroberi", "stroberi", "stroberi"],
    operator: "+",
    answer: 9,
    stepText: "3 + (2 + 2 + 2) = 3 + 6 = 9",
  },
  {
    id: "fs-8",
    leftKeys: ["nanas"],
    rightKeys: ["stroberi"],
    operator: "+",
    answer: 7,
    stepText: "5 + 2 = 7",
  },
];

export const FONDASI_FILL_CARDS: CodeFillCard[] = [
  { id: "ff-1", leftItemId: 2, rightItemId: 1, operator: "+", resultItemId: 3 }, // Ember + Payung = Gayung
  { id: "ff-2", leftItemId: 4, rightItemId: 5, operator: "+", resultItemId: 9 }, // Jas Hujan + Selang = Bebek
  { id: "ff-3", leftItemId: 3, rightItemId: 6, operator: "+", resultItemId: 9 }, // Gayung + Bola = Bebek
  { id: "ff-4", leftItemId: 9, rightItemId: 8, operator: "-", resultItemId: 1 }, // Bebek - Handuk = Payung
  { id: "ff-5", leftItemId: 7, rightItemId: 5, operator: "-", resultItemId: 2 }, // Shower - Selang = Ember
  { id: "ff-6", leftItemId: 8, rightItemId: 3, operator: "-", resultItemId: 5 }, // Handuk - Gayung = Selang
];

export interface LevelInfo {
  id: LevelId;
  title: string;
  ageRange: string;
  subtitle: string;
  description: string;
  badgeName: string;
  badgeEmoji: string;
  badgeDescription: string;
  accentColor: "indigo" | "emerald" | "amber";
}

export const LEVELS: LevelInfo[] = [
  {
    id: 1,
    title: "Level 1 • Cek Fakta & Negasi",
    ageRange: "Usia 7–8 tahun",
    subtitle: "Substitusi Tabel Kode & Kata BUKAN",
    description:
      "Cocokkan gambar benda dengan angka 1–9, uji kebenaran penjumlahan atau pengurangan, dan kenali aturan negasi (BUKAN).",
    badgeName: "Detektif Fakta",
    badgeEmoji: "🔍",
    badgeDescription: "Jago mencocokkan angka kode gambar dan menemukan fakta yang tepat.",
    accentColor: "emerald",
  },
  {
    id: 2,
    title: "Level 2 • Aturan DAN, ATAU & Janji",
    ageRange: "Usia 9–12 tahun",
    subtitle: "Tebak Misteri & Logika Jika–Maka",
    description:
      "Gabungkan beberapa petunjuk menggunakan aturan DAN, ATAU, serta uji apakah sebuah janji 'Jika... maka...' dipenuhi atau dilanggar.",
    badgeName: "Arsitek Aturan",
    badgeEmoji: "🧩",
    badgeDescription: "Terampil menyaring petunjuk ganda dan menguji kebenaran janji logika.",
    accentColor: "indigo",
  },
  {
    id: 3,
    title: "Level 3 • Dual-View Logika & Python",
    ageRange: "Usia 13–15 tahun",
    subtitle: "Dictionary Python & Ekspresi Boolean",
    description:
      "Lihat hubungan langsung antara aturan visual dan kode Python nyata menggunakan dictionary `kode`, `and`, `or`, `not`, `==`, dan `!=`.",
    badgeName: "Coder Logika",
    badgeEmoji: "🐍",
    badgeDescription: "Siap membaca ekspresi boolean Python dengan penalaran runtut.",
    accentColor: "amber",
  },
];

export type QuestionType =
  | "true-false"
  | "image-choice"
  | "mystery-choice"
  | "python-bool"
  | "school-code-fill"
  | "school-logic-quiz"
  | "fondasi-quiz"
  | "fruit-scale"
  | "number-road"
  | "car-parking"
  | "school-combined"
  | "car-word-cipher"
  | "cupcake-cipher"
  | "twin-match"
  | "profession-path"
  | "shape-loop"
  | "line-symbol"
  | "wave-signal"
  | "wave-jump"
  | "shape-decompose"
  | "grid-or"
  | "table-coord"
  | "radar-coord"
  | "count-objects"
  | "block-detective"
  | "triangle-cipher"
  | "growing-pattern"
  | "repeat-pattern"
  | "star-sparkle-pattern"
  | "block-pattern"
  | "edge-puzzle"
  | "image-grid-sort"
  | "measure-length"
  | "pineapple-sequence"
  | "pear-sequence"
  | "number-chain"
  | "guess-operator"
  | "find-toy"
  | "draw-code"
  | "rps-logic"
  | "find-unpaired"
  | "layer-order"
  | "tower-top-view"
  | "sort-results"
  | "dice-toys"
  | "number-scale"
  | "fruit-algebra"
  | "cake-algebra"
  | "grid-algebra"
  | "set-equality"
  | "polygon-dot-pattern"
  | "fruit-balance-z2"
  | "rotate-object"
  | "garden-algebra"
  | "number-table-pattern"
  | "arrow-matrix"
  | "shape-seesaw"
  | "arrow-trail"
  | "grid-motion"
  | "ferris-wheel"
  | "radar-grid-python"
  | "count-logic-python"
  | "dict-cipher-python"
  | "for-loop-python"
  | "operator-chain-python"
  | "algebra-balance-python"
  | "trail-grid-python"
  | "crossword-and-python"
  | "direction-algo"
  | "weather-cipher";

export type LoopShapeKind =
  | "circle"
  | "square"
  | "triangle"
  | "heart"
  | "star"
  | "chevron"
  | "loop-knot"
  | "left-wave"
  | "c-arc"
  | "slash"
  | "wave-big"
  | "wave-small"
  | "zigzag-3"
  | "square-signal"
  | "spiral-6"
  | "wave-6-trough"
  | "mountain-6"
  | "frog-hop-5"
  | "u-bowl-4"
  | "ocean-crest-5";

export interface ShapeLoopRow {
  id: string;
  shape: LoopShapeKind;
  name: string;
  desc: string;
  repeatCount: number;
  hex: string;
  pastelFill: string;
  badgeClass: string;
  completedBadge?: string;
}

export const SHAPE_LOOP_ROWS: ShapeLoopRow[] = [
  {
    id: "sr-circle",
    shape: "circle",
    name: "Lingkaran",
    desc: "Tanpa sudut",
    repeatCount: 4,
    hex: "#ef4444",
    pastelFill: "#fee2e2",
    badgeClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  },
  {
    id: "sr-square",
    shape: "square",
    name: "Persegi",
    desc: "Empat sisi dan sudut",
    repeatCount: 4,
    hex: "#fb923c",
    pastelFill: "#ffedd5",
    badgeClass: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
  },
  {
    id: "sr-triangle",
    shape: "triangle",
    name: "Segitiga",
    desc: "Tiga sisi dan sudut",
    repeatCount: 4,
    hex: "#4ade80",
    pastelFill: "#dcfce7",
    badgeClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  },
  {
    id: "sr-heart",
    shape: "heart",
    name: "Hati",
    desc: "Simetris dan berujung bawah",
    repeatCount: 4,
    hex: "#06b6d4",
    pastelFill: "#cffafe",
    badgeClass: "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-200",
  },
  {
    id: "sr-star",
    shape: "star",
    name: "Bintang",
    desc: "Lima ujung lancip",
    repeatCount: 4,
    hex: "#a855f7",
    pastelFill: "#f3e8ff",
    badgeClass: "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
  },
];

export const LINE_SYMBOL_ROWS: ShapeLoopRow[] = [
  {
    id: "ls-chevron",
    shape: "chevron",
    name: "Chevron (<)",
    desc: "8× sudut lancip kiri",
    repeatCount: 8,
    hex: "#ef4444",
    pastelFill: "#fee2e2",
    badgeClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
  },
  {
    id: "ls-knot",
    shape: "loop-knot",
    name: "Simpul Loop",
    desc: "6× simpul bersilang",
    repeatCount: 6,
    hex: "#fb923c",
    pastelFill: "#ffedd5",
    badgeClass: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
  },
  {
    id: "ls-wave",
    shape: "left-wave",
    name: "Gelombang Kiri",
    desc: "8× gelombang kurva kiri",
    repeatCount: 8,
    hex: "#4ade80",
    pastelFill: "#dcfce7",
    badgeClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  },
  {
    id: "ls-carc",
    shape: "c-arc",
    name: "Lengkungan C",
    desc: "8× lengkungan huruf C",
    repeatCount: 8,
    hex: "#06b6d4",
    pastelFill: "#cffafe",
    badgeClass: "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-200",
  },
  {
    id: "ls-slash",
    shape: "slash",
    name: "Garis Miring (/)",
    desc: "8× garis diagonal",
    repeatCount: 8,
    hex: "#a855f7",
    pastelFill: "#f3e8ff",
    badgeClass: "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
  },
];

export const LINE_SYMBOL_LOGIC_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "lsq-1",
    logicBadge: "Cek Jumlah Loop",
    prompt: "Baris manakah yang memiliki pengulangan paling sedikit?",
    options: [
      { id: "red", label: "Merah" },
      { id: "orange", label: "Oranye" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "orange",
    explanation: "Baris Oranye (Simpul Loop) diulang 6×, lebih sedikit daripada Merah dan Ungu (8×)!",
  },
  {
    id: "lsq-2",
    logicBadge: "Simbol Matematika",
    prompt: "Apa arti simbol < dalam matematika dan Python?",
    options: [
      { id: "lt", label: "Kurang dari" },
      { id: "gt", label: "Lebih dari" },
      { id: "eq", label: "Sama dengan" },
    ],
    correctOptionId: "lt",
    explanation: "Simbol < berarti 'Kurang dari', misalnya 3 < 5 bernilai True!",
  },
  {
    id: "lsq-3",
    logicBadge: "Aturan DAN",
    prompt: "Baris yang berpola lurus tanpa lengkungan DAN digunakan untuk pembagian /?",
    options: [
      { id: "teal", label: "Toska" },
      { id: "green", label: "Hijau" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "purple",
    explanation: "Baris Ungu berisi garis lurus diagonal / yang dipakai untuk pembagian di Python!",
  },
  {
    id: "lsq-4",
    logicBadge: "Cek Fakta",
    prompt:
      "Benar atau Salah: Baris Toska (C) dan Merah (<) sama-sama diulang 8× tetapi bentuknya berbeda?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Keduanya sama-sama diulang 8×, namun Toska berbentuk lengkung C dan Merah berbentuk sudut tajam <!",
  },
];

export const WAVE_SIGNAL_ROWS: ShapeLoopRow[] = [
  {
    id: "ws-big",
    shape: "wave-big",
    name: "Ombak Besar",
    desc: "Satu bukit dan satu lembah",
    repeatCount: 1,
    hex: "#ef4444",
    pastelFill: "#fee2e2",
    badgeClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
    completedBadge: "✓ Ombak Besar Selesai!",
  },
  {
    id: "ws-small",
    shape: "wave-small",
    name: "Ombak Kecil",
    desc: "Dua puncak, lebih rapat",
    repeatCount: 1,
    hex: "#fb923c",
    pastelFill: "#ffedd5",
    badgeClass: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
    completedBadge: "✓ Ombak Kecil Selesai!",
  },
  {
    id: "ws-zigzag",
    shape: "zigzag-3",
    name: "Zig-Zag Tajam",
    desc: "Tiga puncak bersudut",
    repeatCount: 1,
    hex: "#4ade80",
    pastelFill: "#dcfce7",
    badgeClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
    completedBadge: "✓ Zig-Zag Selesai!",
  },
  {
    id: "ws-square",
    shape: "square-signal",
    name: "Gelombang Kotak",
    desc: "Empat puncak sinyal digital",
    repeatCount: 1,
    hex: "#06b6d4",
    pastelFill: "#cffafe",
    badgeClass: "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-200",
    completedBadge: "✓ Sinyal Kotak Selesai!",
  },
  {
    id: "ws-spiral",
    shape: "spiral-6",
    name: "Spiral Bersambung",
    desc: "Enam putaran loop",
    repeatCount: 1,
    hex: "#a855f7",
    pastelFill: "#f3e8ff",
    badgeClass: "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
    completedBadge: "✓ 6 Loop Selesai!",
  },
];

export const WAVE_SIGNAL_LOGIC_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "wsq-1",
    logicBadge: "Bandingkan Pola",
    prompt: "Bagaimana gelombang Oranye dibanding gelombang Merah?",
    options: [
      { id: "tighter", label: "Lebih rapat / banyak" },
      { id: "straighter", label: "Lebih lurus" },
      { id: "sparser", label: "Lebih jarang" },
    ],
    correctOptionId: "tighter",
    explanation:
      "Gelombang Oranye punya 2 puncak kecil yang lebih rapat, sedangkan Merah hanya 1 bukit dan 1 lembah besar!",
  },
  {
    id: "wsq-2",
    logicBadge: "Negasi • BUKAN",
    prompt: "Baris manakah yang tidak memiliki garis melengkung?",
    options: [
      { id: "red", label: "Merah" },
      { id: "green", label: "Hijau" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "green",
    explanation:
      "Baris Hijau berupa zig-zag tajam dengan garis lurus, tanpa garis melengkung sama sekali!",
  },
  {
    id: "wsq-3",
    logicBadge: "Cek Jumlah Loop",
    prompt: "Berapa kali putaran pada Baris Ungu?",
    options: [
      { id: "4", label: "4 kali" },
      { id: "6", label: "6 kali" },
      { id: "8", label: "8 kali" },
    ],
    correctOptionId: "6",
    explanation: "Baris Ungu memiliki spiral/loop bersambung sebanyak 6 putaran!",
  },
  {
    id: "wsq-4",
    logicBadge: "Kaitan Digital",
    prompt: "Sinyal atas (1 / True) dan bawah (0 / False) ditunjukkan oleh baris mana?",
    options: [
      { id: "red", label: "Merah" },
      { id: "teal", label: "Toska" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "teal",
    explanation:
      "Gelombang Kotak (Biru Toska) naik-turun tegas antara atas (1/True) dan bawah (0/False) seperti sinyal digital!",
  },
];

export const WAVE_JUMP_ROWS: ShapeLoopRow[] = [
  {
    id: "wj-trough",
    shape: "wave-6-trough",
    name: "Ombak Halus",
    desc: "Enam lembah rapat",
    repeatCount: 1,
    hex: "#ef4444",
    pastelFill: "#fee2e2",
    badgeClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
    completedBadge: "✓ 6 Lembah Selesai!",
  },
  {
    id: "wj-mountain",
    shape: "mountain-6",
    name: "Gunung Tinggi",
    desc: "Enam puncak zig-zag tajam",
    repeatCount: 1,
    hex: "#fb923c",
    pastelFill: "#ffedd5",
    badgeClass: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
    completedBadge: "✓ 6 Gunung Selesai!",
  },
  {
    id: "wj-frog",
    shape: "frog-hop-5",
    name: "Lompatan Katak",
    desc: "Lima lengkungan ke atas",
    repeatCount: 1,
    hex: "#4ade80",
    pastelFill: "#dcfce7",
    badgeClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
    completedBadge: "✓ 5 Lompatan!",
  },
  {
    id: "wj-ubowl",
    shape: "u-bowl-4",
    name: "Mangkuk U",
    desc: "Empat mangkuk dengan garis datar",
    repeatCount: 1,
    hex: "#06b6d4",
    pastelFill: "#cffafe",
    badgeClass: "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-200",
    completedBadge: "✓ 4 Mangkuk U Selesai!",
  },
  {
    id: "wj-ocean",
    shape: "ocean-crest-5",
    name: "Ombak Laut",
    desc: "Lima ombak menggulung tajam",
    repeatCount: 1,
    hex: "#a855f7",
    pastelFill: "#f3e8ff",
    badgeClass: "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
    completedBadge: "✓ 5 Ombak Laut!",
  },
];

export const WAVE_JUMP_LOGIC_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "wjq-1",
    logicBadge: "Perbandingan <",
    prompt: "Baris manakah yang memiliki pola paling sedikit (4 kali)?",
    options: [
      { id: "green", label: "Hijau" },
      { id: "teal", label: "Toska" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "teal",
    explanation:
      "Baris Toska (Mangkuk U) hanya diulang 4 kali (4 < 5 dan 4 < 6), paling sedikit di antara semuanya!",
  },
  {
    id: "wjq-2",
    logicBadge: "Persamaan ==",
    prompt: "Benar atau Salah: Jumlah lompatan Hijau (5) sama dengan ombak Ungu (5)?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Tepat! Lompatan Hijau berjumlah 5 dan Ombak Laut Ungu juga berjumlah 5 (5 == 5 -> True)!",
  },
  {
    id: "wjq-3",
    logicBadge: "Negasi • BUKAN",
    prompt: "Baris manakah yang tidak memiliki lengkungan sama sekali (semua garis lurus bersudut)?",
    options: [
      { id: "red", label: "Merah" },
      { id: "orange", label: "Oranye" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "orange",
    explanation:
      "Baris Oranye (Gunung Tinggi) hanya memakai garis lurus zig-zag bersudut tajam tanpa lengkungan!",
  },
  {
    id: "wjq-4",
    logicBadge: "Aturan DAN",
    prompt: "Baris manakah yang berjumlah 5 DAN berbentuk ombak laut menggulung?",
    options: [
      { id: "green", label: "Hijau" },
      { id: "teal", label: "Toska" },
      { id: "purple", label: "Ungu" },
    ],
    correctOptionId: "purple",
    explanation:
      "Hijau dan Ungu sama-sama berjumlah 5, tetapi yang berbentuk ombak laut menggulung adalah Ungu!",
  },
];

export const SHAPE_LOOP_LOGIC_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "slq-1",
    logicBadge: "Aturan DAN",
    prompt: "Bentuk dengan tiga sudut DAN bingkai hijau?",
    options: [
      { id: "circle", label: "Lingkaran" },
      { id: "square", label: "Persegi" },
      { id: "triangle", label: "Segitiga" },
    ],
    correctOptionId: "triangle",
    explanation: "Segitiga memiliki tiga sudut dan berada di baris bingkai hijau!",
  },
  {
    id: "slq-2",
    logicBadge: "Negasi • BUKAN",
    prompt: "Bentuk yang tidak memiliki sudut lancip?",
    options: [
      { id: "circle-red", label: "Lingkaran Merah" },
      { id: "triangle-green", label: "Segitiga Hijau" },
      { id: "star-purple", label: "Bintang Ungu" },
    ],
    correctOptionId: "circle-red",
    explanation:
      "Segitiga Hijau dan Bintang Ungu memiliki sudut lancip, sedangkan Lingkaran Merah melengkung tanpa sudut!",
  },
  {
    id: "slq-3",
    logicBadge: "Cek Fakta",
    prompt:
      "Benar atau Salah: Bintang Ungu memiliki lima ujung, lebih banyak daripada empat sudut Persegi Oranye?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "5 ujung Bintang lebih banyak daripada 4 sudut Persegi (5 > 4). Benar!",
  },
  {
    id: "slq-4",
    logicBadge: "Kaitan Loop Python",
    prompt: "Apa arti perintah Python: for i in range(4): gambar(bintang)?",
    options: [
      { id: "draw-4", label: "Gambar 4 bintang berurutan" },
      { id: "draw-1", label: "Gambar 1 bintang ungu" },
      { id: "del-4", label: "Hapus 4 bintang" },
    ],
    correctOptionId: "draw-4",
    explanation:
      "range(4) mengulang perintah gambar(bintang) sebanyak 4 kali secara berurutan!",
  },
];

export type ProfessionPattern = "square" | "zigzag";

export interface ProfessionTrack {
  id: string;
  title: string;
  characterEmoji: string;
  vehicleEmoji: string;
  vehicleName: string;
  pattern: ProfessionPattern;
  patternLabel: string;
  hex: string;
  badgeClass: string;
  cardBg: string;
}

export const PROFESSION_TRACKS: ProfessionTrack[] = [
  {
    id: "pilot",
    title: "Pilot",
    characterEmoji: "👨‍✈️",
    vehicleEmoji: "✈️",
    vehicleName: "Pesawat",
    pattern: "square",
    patternLabel: "Pola Kotak (→ ↑ → ↓)",
    hex: "#3B82F6",
    badgeClass: "bg-blue-100 text-blue-800 ring-1 ring-blue-200",
    cardBg: "from-blue-50/90 to-sky-50/70 border-blue-200",
  },
  {
    id: "firefighter",
    title: "Pemadam Kebakaran",
    characterEmoji: "👩‍🚒",
    vehicleEmoji: "🚒",
    vehicleName: "Mobil Pemadam",
    pattern: "zigzag",
    patternLabel: "Pola Zig-Zag (↘ ↗)",
    hex: "#EF4444",
    badgeClass: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
    cardBg: "from-rose-50/90 to-red-50/70 border-rose-200",
  },
  {
    id: "doctor",
    title: "Dokter",
    characterEmoji: "👨‍⚕️",
    vehicleEmoji: "🚑",
    vehicleName: "Ambulans",
    pattern: "square",
    patternLabel: "Pola Kotak (→ ↑ → ↓)",
    hex: "#14B8A6",
    badgeClass: "bg-teal-100 text-teal-800 ring-1 ring-teal-200",
    cardBg: "from-teal-50/90 to-emerald-50/70 border-teal-200",
  },
  {
    id: "police",
    title: "Polisi",
    characterEmoji: "👮",
    vehicleEmoji: "🚓",
    vehicleName: "Mobil Polisi",
    pattern: "zigzag",
    patternLabel: "Pola Zig-Zag (↘ ↗)",
    hex: "#6366F1",
    badgeClass: "bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200",
    cardBg: "from-indigo-50/90 to-violet-50/70 border-indigo-200",
  },
];

export const PROFESSION_LOGIC_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "pl-1",
    logicBadge: "Cek Pola Sama",
    prompt: "Pola jalur Pilot sama dengan siapa?",
    options: [
      { id: "firefighter", label: "Pemadam Kebakaran" },
      { id: "doctor", label: "Dokter" },
      { id: "police", label: "Polisi" },
    ],
    correctOptionId: "doctor",
    explanation: "Pilot dan Dokter sama-sama memakai pola kotak (→ ↑ → ↓) berulang!",
  },
  {
    id: "pl-2",
    logicBadge: "Aturan Loop",
    prompt: "Perintah ↘ ↗ yang diulang terus-menerus disebut apa?",
    options: [
      { id: "loop", label: "Loop (Perulangan)" },
      { id: "variable", label: "Variabel" },
      { id: "negation", label: "Negasi" },
    ],
    correctOptionId: "loop",
    explanation: "Mengulang perintah yang sama berkali-kali dalam koding disebut Loop (Perulangan)!",
  },
  {
    id: "pl-3",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Dokter dan Polisi memakai pola jalur yang sama?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "false",
    explanation: "Dokter memakai pola kotak (→ ↑ → ↓), sedangkan Polisi memakai pola zig-zag (↘ ↗).",
  },
  {
    id: "pl-4",
    logicBadge: "Aturan DAN",
    prompt: "Pilih pasangan yang berpola zig-zag DAN memiliki sirine di atap:",
    options: [
      { id: "pilot", label: "Pilot & Pesawat" },
      { id: "police", label: "Polisi & Mobil Polisi" },
      { id: "doctor", label: "Dokter & Ambulans" },
    ],
    correctOptionId: "police",
    explanation:
      "Pilot tidak bersirine dan Dokter berpola kotak. Hanya Polisi & Mobil Polisi yang berpola zig-zag DAN memiliki sirine!",
  },
];

export type AnimalShape = "chick" | "turtle" | "hedgehog" | "bird" | "caterpillar";
export type AnimalColor = "yellow" | "green" | "brown" | "pink" | "blue" | "orange" | "purple";

export interface TwinAnimalItem {
  id: string;
  name: string;
  shape: AnimalShape;
  color: AnimalColor;
  emoji?: string;
}

export const TWIN_ANIMALS: Record<string, TwinAnimalItem> = {
  chick: { id: "chick", name: "Ayam Kuning", shape: "chick", color: "yellow", emoji: "🐤" },
  turtle: { id: "turtle", name: "Kura-kura Hijau", shape: "turtle", color: "green", emoji: "🐢" },
  hedgehog: { id: "hedgehog", name: "Landak Cokelat", shape: "hedgehog", color: "brown", emoji: "🦔" },
  "pink-bird": { id: "pink-bird", name: "Burung Pink", shape: "bird", color: "pink" },
  caterpillar: {
    id: "caterpillar",
    name: "Ulat Hijau",
    shape: "caterpillar",
    color: "green",
    emoji: "🐛",
  },
  // Same-shape different-color decoys for Extra Challenge
  "blue-bird": { id: "blue-bird", name: "Burung Biru", shape: "bird", color: "blue" },
  "blue-chick": { id: "blue-chick", name: "Ayam Biru", shape: "chick", color: "blue", emoji: "🐤" },
  "orange-turtle": {
    id: "orange-turtle",
    name: "Kura-kura Oranye",
    shape: "turtle",
    color: "orange",
    emoji: "🐢",
  },
  "purple-caterpillar": {
    id: "purple-caterpillar",
    name: "Ulat Ungu",
    shape: "caterpillar",
    color: "purple",
    emoji: "🐛",
  },
};

export interface TwinMatchRow {
  id: string;
  targetId: string;
  optionIds: string[];
}

export const TWIN_MATCH_ROWS: TwinMatchRow[] = [
  {
    id: "tm-1",
    targetId: "chick",
    optionIds: ["hedgehog", "pink-bird", "chick", "turtle", "caterpillar"],
  },
  {
    id: "tm-2",
    targetId: "turtle",
    optionIds: ["pink-bird", "turtle", "hedgehog", "caterpillar", "chick"],
  },
  {
    id: "tm-3",
    targetId: "hedgehog",
    optionIds: ["chick", "turtle", "caterpillar", "pink-bird", "hedgehog"],
  },
  {
    id: "tm-4",
    targetId: "pink-bird",
    optionIds: ["hedgehog", "caterpillar", "pink-bird", "turtle", "chick"],
  },
  {
    id: "tm-5",
    targetId: "caterpillar",
    optionIds: ["turtle", "pink-bird", "hedgehog", "chick", "caterpillar"],
  },
];

export type CupcakeCipherLetter = "a" | "b" | "c" | "k" | "u" | "r" | "s" | "m";

export const CUPCAKE_CIPHER_TABLE: { letter: CupcakeCipherLetter; label: string }[] = [
  { letter: "a", label: "Cupcake Stroberi" },
  { letter: "b", label: "Cupcake Biskuit" },
  { letter: "c", label: "Cupcake Blueberry" },
  { letter: "k", label: "Cupcake Ceri" },
  { letter: "u", label: "Cupcake Wafer Pink" },
  { letter: "r", label: "Cupcake Mawar Pink" },
  { letter: "s", label: "Cupcake Sedotan Pink" },
  { letter: "m", label: "Cupcake Karamel" },
];

export const CUPCAKE_WORD_CHALLENGES: {
  id: string;
  letters: CupcakeCipherLetter[];
  word: string;
}[] = [
  { id: "cc-1", letters: ["a", "k", "u"], word: "aku" },
  { id: "cc-2", letters: ["s", "u", "k", "a"], word: "suka" },
  { id: "cc-3", letters: ["b", "a", "c", "a"], word: "baca" },
  { id: "cc-4", letters: ["b", "u", "k", "u"], word: "buku" },
  { id: "cc-5", letters: ["s", "a", "m", "a"], word: "sama" },
  { id: "cc-6", letters: ["m", "a", "m", "a"], word: "mama" },
];

export const CUPCAKE_BONUS_QUESTIONS: {
  id: string;
  logicBadge: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}[] = [
  {
    id: "ccb-1",
    logicBadge: "Negasi • Cek Fakta",
    prompt: "Apakah huruf r dipakai dalam kalimat 'aku suka baca buku sama mama'?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "false",
    explanation:
      "Cupcake mawar pink (r) adalah pengecoh dan tidak dipakai dalam kalimat tersebut!",
  },
  {
    id: "ccb-2",
    logicBadge: "Aturan DAN",
    prompt: "Kata mana yang memiliki 4 huruf DAN berakhiran u?",
    options: [
      { id: "suka", label: "suka" },
      { id: "buku", label: "buku" },
      { id: "mama", label: "mama" },
    ],
    correctOptionId: "buku",
    explanation: "'suka' dan 'mama' berakhiran a. Hanya 'buku' yang punya 4 huruf DAN berakhiran u!",
  },
  {
    id: "ccb-3",
    logicBadge: "Pola Huruf",
    prompt: "Kata mana yang berpola huruf A-B-A-B?",
    options: [
      { id: "baca", label: "baca" },
      { id: "sama", label: "sama" },
      { id: "mama", label: "mama" },
    ],
    correctOptionId: "mama",
    explanation: "Pada kata 'mama', huruf ke-1 & ke-3 sama (m) dan huruf ke-2 & ke-4 sama (a) → pola A-B-A-B!",
  },
];

export type CipherCarLetter = "a" | "d" | "g" | "i" | "l" | "m" | "t" | "u";

export interface CipherCarEntry {
  letter: CipherCarLetter;
  label: string;
}

export const CIPHER_CAR_TABLE: CipherCarEntry[] = [
  { letter: "a", label: "Hatchback Hijau Mint" },
  { letter: "d", label: "SUV Biru" },
  { letter: "g", label: "Pikap Dongker" },
  { letter: "i", label: "Mobil Mungil Abu" },
  { letter: "l", label: "Sedan Ungu" },
  { letter: "m", label: "Sedan Kuning" },
  { letter: "t", label: "Pikap Toska" },
  { letter: "u", label: "Pikap Ungu" },
];

export interface CipherWordChallenge {
  id: string;
  letters: [CipherCarLetter, CipherCarLetter, CipherCarLetter, CipherCarLetter];
  word: string;
}

export const CIPHER_WORD_CHALLENGES: CipherWordChallenge[] = [
  { id: "cw-1", letters: ["m", "a", "d", "u"], word: "madu" },
  { id: "cw-2", letters: ["g", "u", "l", "a"], word: "gula" },
  { id: "cw-3", letters: ["d", "a", "d", "u"], word: "dadu" },
  { id: "cw-4", letters: ["m", "a", "t", "a"], word: "mata" },
  { id: "cw-5", letters: ["t", "i", "g", "a"], word: "tiga" },
  { id: "cw-6", letters: ["g", "i", "g", "i"], word: "gigi" },
];

export interface CipherBonusQuestion {
  id: string;
  logicBadge: "Cek Fakta" | "Aturan DAN" | "Pola Huruf";
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
}

export const CIPHER_BONUS_QUESTIONS: CipherBonusQuestion[] = [
  {
    id: "cb-1",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: madu dan dadu memiliki huruf terakhir sama (u).",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Kata 'madu' dan 'dadu' sama-sama diakhiri huruf 'u'. Jadi jawabannya Benar!",
  },
  {
    id: "cb-2",
    logicBadge: "Aturan DAN",
    prompt: "Pilih kata yang berawalan huruf g DAN berakhiran huruf a:",
    options: [
      { id: "gula", label: "gula" },
      { id: "gigi", label: "gigi" },
      { id: "tiga", label: "tiga" },
    ],
    correctOptionId: "gula",
    explanation:
      "'gigi' berawalan g tapi berakhiran i, 'tiga' berakhiran a tapi berawalan t. Hanya 'gula' yang berawalan g DAN berakhiran a!",
  },
  {
    id: "cb-3",
    logicBadge: "Pola Huruf",
    prompt: "Manakah kata yang memiliki pola huruf A-B-A-B?",
    options: [
      { id: "mata", label: "mata" },
      { id: "gigi", label: "gigi" },
      { id: "dadu", label: "dadu" },
    ],
    correctOptionId: "gigi",
    explanation: "Pada kata 'gigi', huruf ke-1 & ke-3 sama (g) dan huruf ke-2 & ke-4 sama (i) → pola A-B-A-B!",
  },
];

export type ParkingCarColor =
  | "orange"
  | "dark-green"
  | "red"
  | "yellow"
  | "light-green"
  | "light-blue";

export interface ParkingCarSpot {
  number: number;
  carName: string;
  color: ParkingCarColor;
}

export const PARKING_HIDDEN_CARS: ParkingCarSpot[] = [
  { number: 3, carName: "Mobil Oranye", color: "orange" },
  { number: 5, carName: "Mobil Hijau Tua", color: "dark-green" },
  { number: 7, carName: "Mobil Merah", color: "red" },
  { number: 13, carName: "Mobil Kuning", color: "yellow" },
  { number: 16, carName: "Mobil Hijau Muda", color: "light-green" },
  { number: 19, carName: "Mobil Biru Muda", color: "light-blue" },
];

export interface ParkingBonusQuestion {
  id: string;
  logicBadge: "Cek Fakta" | "Aturan Genap" | "Aturan DAN";
  prompt: string;
  options: { id: string; label: string; carColor?: ParkingCarColor }[];
  correctOptionId: string;
  explanation: string;
}

export const PARKING_BONUS_QUESTIONS: ParkingBonusQuestion[] = [
  {
    id: "pb-bonus-1",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Mobil Oranye (3) + Mobil Merah (7) = 10?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Mobil Oranye bernilai 3 dan Mobil Merah bernilai 7. Jadi 3 + 7 = 10 (Benar!).",
  },
  {
    id: "pb-bonus-2",
    logicBadge: "Aturan Genap",
    prompt:
      "Di antara 6 mobil tadi (3, 5, 7, 13, 16, 19), mobil manakah satu-satunya yang menyembunyikan angka genap?",
    options: [
      { id: "car-3", label: "Mobil Oranye (3)", carColor: "orange" },
      { id: "car-16", label: "Mobil Hijau Muda (16)", carColor: "light-green" },
      { id: "car-19", label: "Mobil Biru Muda (19)", carColor: "light-blue" },
    ],
    correctOptionId: "car-16",
    explanation:
      "Angka 3, 5, 7, 13, dan 19 semuanya ganjil. Hanya 16 (Mobil Hijau Muda) yang merupakan bilangan genap!",
  },
  {
    id: "pb-bonus-3",
    logicBadge: "Aturan DAN",
    prompt: "Pilih mobil yang angkanya lebih dari 10 DAN bernilai ganjil:",
    options: [
      { id: "car-13", label: "Mobil Kuning (13)", carColor: "yellow" },
      { id: "car-16", label: "Mobil Hijau Muda (16)", carColor: "light-green" },
      { id: "car-7", label: "Mobil Merah (7)", carColor: "red" },
    ],
    correctOptionId: "car-13",
    explanation:
      "Mobil Merah (7) tidak lebih dari 10, dan Mobil Hijau Muda (16) genap. Yang > 10 DAN ganjil adalah Mobil Kuning (13)!",
  },
];

export type CarColor = "green" | "orange" | "pink" | "yellow" | "red";

export interface NumberRoadTrack {
  id: string;
  carName: string;
  color: CarColor;
  values: [number, number, number];
  missingIndex: 0 | 1 | 2;
  stepDelta: number;
}

export const DEFAULT_ROAD_TRACKS: NumberRoadTrack[] = [
  { id: "car-green", carName: "Mobil Hijau", color: "green", values: [2, 3, 4], missingIndex: 1, stepDelta: 1 },
  { id: "car-orange", carName: "Mobil Oranye", color: "orange", values: [7, 8, 9], missingIndex: 0, stepDelta: 1 },
  { id: "car-pink", carName: "Mobil Pink", color: "pink", values: [8, 9, 10], missingIndex: 0, stepDelta: 1 },
  { id: "car-yellow", carName: "Mobil Kuning", color: "yellow", values: [5, 6, 7], missingIndex: 0, stepDelta: 1 },
  { id: "car-red", carName: "Mobil Merah", color: "red", values: [3, 4, 5], missingIndex: 1, stepDelta: 1 },
];

export interface RoadLogicOption {
  id: string;
  label: string;
  carColor?: CarColor;
}

export interface RoadLogicQuestion {
  id: string;
  logicBadge:
    | "Cek Fakta"
    | "Negasi • BUKAN"
    | "Aturan DAN"
    | "Aturan ATAU"
    | "Aturan Janji • JIKA → MAKA"
    | "Tebak Misteri";
  prompt: string;
  options: RoadLogicOption[];
  correctOptionId: string;
  explanation: string;
}

export const ROAD_LOGIC_QUESTIONS: RoadLogicQuestion[] = [
  {
    id: "rl-1",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Angka yang hilang di jalur Mobil Hijau (2 → ? → 4) adalah 3?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Setelah 2 dan sebelum 4 adalah angka 3.",
  },
  {
    id: "rl-2",
    logicBadge: "Negasi • BUKAN",
    prompt: "Jalur mobil manakah yang TIDAK melewati angka 8?",
    options: [
      { id: "car-orange", label: "Mobil Oranye", carColor: "orange" },
      { id: "car-pink", label: "Mobil Pink", carColor: "pink" },
      { id: "car-yellow", label: "Mobil Kuning", carColor: "yellow" },
    ],
    correctOptionId: "car-yellow",
    explanation:
      "Oranye (7, 8, 9) dan Pink (8, 9, 10) sama-sama melewati 8. Hanya Kuning (5, 6, 7) yang tidak.",
  },
  {
    id: "rl-3",
    logicBadge: "Aturan DAN",
    prompt:
      "Aku sebuah mobil. Angka yang hilang di jalurku adalah genap DAN jalurku berakhir di angka 10. Mobil manakah aku?",
    options: [
      { id: "car-red", label: "Mobil Merah", carColor: "red" },
      { id: "car-green", label: "Mobil Hijau", carColor: "green" },
      { id: "car-pink", label: "Mobil Pink", carColor: "pink" },
    ],
    correctOptionId: "car-pink",
    explanation:
      "Mobil Merah memang punya angka hilang genap (4), tapi berakhir di 5. Hanya Mobil Pink (hilang 8, berakhir di 10) yang memenuhi kedua syarat!",
  },
  {
    id: "rl-4",
    logicBadge: "Aturan ATAU",
    prompt:
      "Syarat parkir: mobil boleh masuk jika angka yang hilang kurang dari 5 ATAU lebih dari 7. Mobil mana yang TIDAK boleh masuk?",
    options: [
      { id: "car-green", label: "Mobil Hijau", carColor: "green" },
      { id: "car-yellow", label: "Mobil Kuning", carColor: "yellow" },
      { id: "car-pink", label: "Mobil Pink", carColor: "pink" },
    ],
    correctOptionId: "car-yellow",
    explanation:
      "Hijau (3 < 5 ✓) dan Pink (8 > 7 ✓) boleh masuk. Kuning (5) tidak kurang dari 5 dan tidak lebih dari 7.",
  },
  {
    id: "rl-5",
    logicBadge: "Aturan Janji • JIKA → MAKA",
    prompt:
      "Aturan: Jika angka terbesar di jalur kurang dari 8, maka mobilnya harus berwarna hangat (Merah atau Kuning). Mobil manakah yang MELANGGAR aturan?",
    options: [
      { id: "car-green", label: "Mobil Hijau", carColor: "green" },
      { id: "car-red", label: "Mobil Merah", carColor: "red" },
      { id: "car-yellow", label: "Mobil Kuning", carColor: "yellow" },
      { id: "car-pink", label: "Mobil Pink", carColor: "pink" },
    ],
    correctOptionId: "car-green",
    explanation:
      "Jalur Hijau punya angka terbesar 4 (< 8), tetapi warnanya hijau—bukan merah atau kuning! Jadi Mobil Hijau melanggar janji.",
  },
  {
    id: "rl-6",
    logicBadge: "Tebak Misteri",
    prompt:
      "Semua angka di jalurku ≤ 7, aku BUKAN Mobil Hijau, DAN angka tengahku adalah 6. Mobil manakah aku?",
    options: [
      { id: "car-red", label: "Mobil Merah", carColor: "red" },
      { id: "car-yellow", label: "Mobil Kuning", carColor: "yellow" },
      { id: "car-orange", label: "Mobil Oranye", carColor: "orange" },
    ],
    correctOptionId: "car-yellow",
    explanation:
      "Mobil Merah tengahnya 4, sedangkan Mobil Oranye punya angka 8 dan 9 (> 7). Yang memenuhi semua syarat adalah Mobil Kuning (5, 6, 7)!",
  },
];

export interface FondasiQuestion {
  id: string;
  stageBadge: string;
  prompt: string;
  contextBox?: string;
  choices: ChoiceOption[];
  correctChoiceId: string;
  explanation: string;
  isCodeFillStage?: boolean;
}

export const FONDASI_QUESTIONS: FondasiQuestion[] = [
  {
    id: "l1-q1",
    stageBadge: "Cek Fakta",
    prompt: "Benar atau Salah pernyataan berikut: Ember + Payung = Gayung",
    contextBox: "Petunjuk: Ubah setiap benda menjadi angkanya di tabel kode 1–9, lalu jumlahkan!",
    choices: [
      { id: "true", label: "Benar", sublabel: "Hasilnya cocok dengan tabel" },
      { id: "false", label: "Salah", sublabel: "Hasilnya tidak cocok" },
    ],
    correctChoiceId: "true",
    explanation:
      "Ember bernilai 2 dan Payung bernilai 1. Jadi 2 + 1 = 3. Di tabel kode, angka 3 adalah Gayung. Pernyataan ini BENAR!",
  },
  {
    id: "l1-q2",
    stageBadge: "Negasi",
    prompt: "Mana operasi yang hasilnya BUKAN Bebek (9)?",
    contextBox: "Hitung masing-masing pasangan benda. Cari yang jumlahnya tidak sama dengan 9!",
    choices: [
      {
        id: "opt-a",
        label: "Jas Hujan + Selang",
        sublabel: "Cek jumlah angkanya",
        codeItemIds: [4, 5],
      },
      {
        id: "opt-b",
        label: "Bola + Gayung",
        sublabel: "Cek jumlah angkanya",
        codeItemIds: [6, 3],
      },
      {
        id: "opt-c",
        label: "Selang + Gayung",
        sublabel: "Cek jumlah angkanya",
        codeItemIds: [5, 3],
      },
      {
        id: "opt-d",
        label: "Handuk + Payung",
        sublabel: "Cek jumlah angkanya",
        codeItemIds: [8, 1],
      },
    ],
    correctChoiceId: "opt-c",
    explanation:
      "Selang (5) + Gayung (3) = 8 (Handuk), bukan 9 (Bebek). Pilihan lainnya semuanya berjumlah 9: Jas Hujan + Selang (4+5), Bola + Gayung (6+3), dan Handuk + Payung (8+1).",
  },
  {
    id: "l1-q3",
    stageBadge: "Aturan DAN",
    prompt: "Benar atau Salah pernyataan berikut: Shower - Ember = Selang",
    contextBox: "Kurangkan angka Shower dengan angka Ember, lalu cek benda hasilnya.",
    choices: [
      { id: "true", label: "Benar", sublabel: "Hasil pengurangan sesuai" },
      { id: "false", label: "Salah", sublabel: "Hasil pengurangan berbeda" },
    ],
    correctChoiceId: "true",
    explanation:
      "Shower bernilai 7 dan Ember bernilai 2. Jadi 7 - 2 = 5. Di tabel kode, angka 5 adalah Selang merah. Pernyataan ini BENAR!",
  },
  {
    id: "l1-q4",
    stageBadge: "Aturan ATAU",
    prompt: "Mana operasi pengurangan yang hasilnya BUKAN Gayung (3)?",
    choices: [
      {
        id: "opt-a",
        label: "Jas Hujan - Payung",
        codeItemIds: [4, 1],
      },
      {
        id: "opt-b",
        label: "Selang - Ember",
        codeItemIds: [5, 2],
      },
      {
        id: "opt-c",
        label: "Shower - Ember",
        codeItemIds: [7, 2],
      },
      {
        id: "opt-d",
        label: "Bola - Gayung",
        codeItemIds: [6, 3],
      },
    ],
    correctChoiceId: "opt-c",
    explanation:
      "Shower (7) - Ember (2) = 5 (Selang), bukan 3 (Gayung). Sedangkan 4 - 1 = 3, 5 - 2 = 3, dan 6 - 3 = 3.",
  },
  {
    id: "l1-q5",
    stageBadge: "Tebak Lampu",
    prompt: "Benar atau Salah pernyataan berikut: Bola + Jas Hujan = Handuk",
    choices: [
      { id: "true", label: "Benar", sublabel: "Jumlahnya sama dengan Handuk" },
      { id: "false", label: "Salah", sublabel: "Jumlahnya bukan Handuk" },
    ],
    correctChoiceId: "false",
    explanation:
      "Bola bernilai 6 dan Jas Hujan bernilai 4. Jadi 6 + 4 = 10. Sementara Handuk bernilai 8. Karena 10 ≠ 8, pernyataan ini SALAH.",
  },
  {
    id: "l1-q6",
    stageBadge: "Substitusi Kode",
    prompt: "Jika Payung + Selang digabungkan, benda kode manakah hasilnya?",
    choices: [
      { id: "item-5", label: "Selang", sublabel: "Kode 5", codeItemIds: [5] },
      { id: "item-6", label: "Bola", sublabel: "Kode 6", codeItemIds: [6] },
      { id: "item-7", label: "Shower", sublabel: "Kode 7", codeItemIds: [7] },
      { id: "item-8", label: "Handuk", sublabel: "Kode 8", codeItemIds: [8] },
    ],
    correctChoiceId: "item-6",
    explanation:
      "Payung bernilai 1 dan Selang bernilai 5. Hasil 1 + 5 = 6, yang di tabel kode adalah Bola!",
  },
  {
    id: "l1-hitung-kode",
    stageBadge: "Hitung Kode (+ / −)",
    prompt: "Perhatikan kode angka pada tabel di atas, lalu isi kotak hasil jawabannya!",
    contextBox:
      "Angka tiap benda sudah terpasang otomatis. Hitung penjumlahan atau pengurangannya lalu isi kotak hasil paling kanan!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Kamu berhasil menghitung seluruh kode penjumlahan dan pengurangan dengan tepat!",
    isCodeFillStage: true,
  },
];

export interface SchoolLogicOption {
  id: string;
  label: string;
  schoolItemId?: number;
}

export interface SchoolLogicQuestion {
  id: string;
  logicBadge: "Cek Fakta" | "Negasi" | "Aturan DAN" | "Aturan ATAU" | "Tebak Misteri";
  prompt: string;
  options: SchoolLogicOption[];
  correctOptionId: string;
  explanation: string;
}

export const SCHOOL_LOGIC_QUESTIONS: SchoolLogicQuestion[] = [
  {
    id: "sl-1",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Tas + Bola = Botol Minum?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "true",
    explanation: "Tas (3) + Bola (4) = 7, dan kode 7 adalah Botol Minum!",
  },
  {
    id: "sl-2",
    logicBadge: "Cek Fakta",
    prompt: "Benar atau Salah: Krayon + Buku = Rautan?",
    options: [
      { id: "true", label: "Benar" },
      { id: "false", label: "Salah" },
    ],
    correctOptionId: "false",
    explanation: "Krayon (5) + Buku (2) = 7 (Botol Minum), bukan Rautan (9).",
  },
  {
    id: "sl-3",
    logicBadge: "Negasi",
    prompt: "Hasil dari Pulpen − Bola adalah 4. Manakah benda yang BUKAN bernilai 4?",
    options: [
      { id: "bola", label: "Bola", schoolItemId: 4 },
      { id: "tas", label: "Tas", schoolItemId: 3 },
    ],
    correctOptionId: "tas",
    explanation: "Pulpen (8) − Bola (4) = 4 (Bola). Karena yang dicari BUKAN 4, maka jawabannya Tas (3).",
  },
  {
    id: "sl-4",
    logicBadge: "Aturan DAN",
    prompt:
      "Aku sebuah alat sekolah. Kodeku lebih besar dari 5 DAN aku bisa dipakai menulis. Siapa aku?",
    options: [
      { id: "sepatu", label: "Sepatu", schoolItemId: 6 },
      { id: "botol", label: "Botol Minum", schoolItemId: 7 },
      { id: "pulpen", label: "Pulpen", schoolItemId: 8 },
      { id: "rautan", label: "Rautan", schoolItemId: 9 },
    ],
    correctOptionId: "pulpen",
    explanation:
      "Yang kodenya lebih dari 5 ada Sepatu (6), Botol Minum (7), Pulpen (8), dan Rautan (9). Yang memenuhi syarat kedua (untuk menulis) hanya Pulpen (8)!",
  },
  {
    id: "sl-5",
    logicBadge: "Aturan ATAU",
    prompt:
      "Syarat hadiah: kode benda genap ATAU lebih kecil dari 3. Manakah yang TIDAK memenuhi syarat?",
    options: [
      { id: "pensil", label: "Pensil", schoolItemId: 1 },
      { id: "krayon", label: "Krayon", schoolItemId: 5 },
      { id: "sepatu", label: "Sepatu", schoolItemId: 6 },
    ],
    correctOptionId: "krayon",
    explanation:
      "Pensil (1) kurang dari 3 ✓, Sepatu (6) genap ✓. Krayon (5) ganjil dan tidak kurang dari 3, jadi tidak memenuhi aturan ATAU.",
  },
  {
    id: "sl-6",
    logicBadge: "Tebak Misteri",
    prompt:
      "Aku adalah hasil dari Sepatu + Buku. Kodeku BUKAN angka ganjil DAN aku dipakai di tangan untuk menulis. Siapa aku?",
    options: [
      { id: "botol", label: "Botol Minum", schoolItemId: 7 },
      { id: "pulpen", label: "Pulpen", schoolItemId: 8 },
      { id: "rautan", label: "Rautan", schoolItemId: 9 },
    ],
    correctOptionId: "pulpen",
    explanation:
      "Sepatu (6) + Buku (2) = 8 (genap, bukan ganjil) dan dipakai untuk menulis → Pulpen!",
  },
];

export interface ChoiceOption {
  id: string;
  label: string;
  sublabel?: string;
  codeItemIds?: number[];
}

export interface VisualConditionCard {
  label: string;
  expression: string;
  hint?: string;
}

export interface LogicQuestion {
  id: string;
  level: LevelId;
  type: QuestionType;
  categoryTag: string;
  storyRule?: string;
  prompt: string;
  contextBox?: string;
  choices: ChoiceOption[];
  correctChoiceId: string;
  explanation: string;
  explanationSteps?: string[];
  visualConditions?: VisualConditionCard[];
  pythonCode?: string;
  evaluationSteps?: string[];
}

export const QUESTIONS: LogicQuestion[] = [
  // ================= LEVEL 1 =================
  {
    id: "l1-cari-kembaran",
    level: 1,
    type: "twin-match",
    categoryTag: "Cari Kembaran (==)",
    prompt: "Temukan hewan yang bentuk DAN warnanya sama persis dengan TARGET!",
    contextBox:
      "Dalam koding Python, operator == bernilai True hanya jika bentuk DAN warna sama persis.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mencari gambar yang sama persis di dalam barisan seperti ini di Python ditulis dengan operator ==, misalnya if hewan == target:.",
  },
  {
    id: "l1-dekomposisi",
    level: 1,
    type: "shape-decompose",
    categoryTag: "Dekomposisi Bangun",
    prompt: "Pecah gambar utama menjadi potongan bangun datar kecil yang tepat!",
    contextBox:
      "Amati bentuk dan warna setiap bagian pada gambar utama, lalu pilih potongan penyusun (a, b, atau c) yang paling cocok.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Memecah gambar besar menjadi bagian-bagian kecil disebut Dekomposisi — teknik penting agar masalah koding mudah diselesaikan!",
  },
  {
    id: "l1-school-combined",
    level: 1,
    type: "school-combined",
    categoryTag: "Alat Sekolah: Kode & Logika",
    prompt: "Pecahkan 6 kartu kode Alat Sekolah 1–9, lalu jawab 6 soal logikanya!",
    contextBox:
      "Tahap 1: perhatikan kode angka pada tabel di atas, lalu isi kotak hasil penjumlahannya! Tahap 2: uji logika matematikamu!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Luar biasa! Kamu berhasil menuntaskan Tahap Kode Alat Sekolah dan Tahap Logika Alat Sekolah dengan cermat!",
  },
  {
    id: "l1-fondasi",
    level: 1,
    type: "fondasi-quiz",
    categoryTag: "Fondasi Logika",
    prompt: "Selesaikan 5 tantangan Fondasi Logika menggunakan Tabel Kode 1–9!",
    contextBox:
      "Mulai dari Cek Fakta, Negasi, Aturan DAN, Aturan ATAU, hingga Tebak Lampu secara berurutan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Kamu telah menuntaskan seluruh rangkaian misi Fondasi Logika dengan cermat!",
  },
  {
    id: "l1-timbangan-buah",
    level: 1,
    type: "fruit-scale",
    categoryTag: "Timbangan Buah",
    prompt: "Hitung total atau selisih berat buah di kedua piring timbangan!",
    contextBox:
      "Lihat berat masing-masing buah pada tabel di atas, perhatikan simbol + atau − di tengah, lalu ketik hasilnya.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Di koding dan aljabar, setiap buah seperti ini disebut Variabel. Perhatikan juga: Apel dan Jeruk sama-sama bernilai 3, jadi nilainya bisa saling menggantikan!",
  },
  {
    id: "l1-gabung-grid",
    level: 1,
    type: "grid-or",
    categoryTag: "Gabung Grid (OR)",
    prompt: "Gabungkan Grid A dan Grid B dengan aturan OR: jika salah satu hitam, hasilnya hitam!",
    contextBox:
      "Bayangkan dua kertas transparan ditumpuk: kotak hitam (1) tetap terlihat hitam di hasil gabungan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Mantap! Menggabungkan dua grid seperti ini di Python dan ilmu komputer disebut operasi Bitwise OR (gridA | gridB)!",
  },
  {
    id: "l1-koordinat-tabel",
    level: 1,
    type: "table-coord",
    categoryTag: "Koordinat Tabel",
    prompt: "Temukan bentuk dan warna berdasarkan posisi baris dan kolom pada tabel!",
    contextBox:
      "Ikuti baris ke kiri untuk melihat bentuknya, lalu ikuti kolom ke atas untuk melihat warnanya.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Membaca posisi baris dan kolom seperti tabel[baris][kolom] adalah dasar bekerja dengan tabel data dan matriks di Python!",
  },
  {
    id: "l1-radar-koordinat",
    level: 1,
    type: "radar-coord",
    categoryTag: "Radar Koordinat",
    prompt: "Temukan koordinat (Kolom, Baris) setiap benda pada peta grid 9×9!",
    contextBox:
      "Baca huruf kolom (A–I) di bagian atas dulu, lalu ikuti garis ke angka baris (1–9) di sebelah kiri.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Luar biasa! Menentukan posisi benda dengan pasangan (Kolom, Baris) adalah dasar koordinat peta dan game 2D di Python!",
  },
  {
    id: "l1-hitung-objek",
    level: 1,
    type: "count-objects",
    categoryTag: "Hitung Objek",
    prompt: "Hitung jumlah bangun datar yang dicari di dalam kotak kolase!",
    contextBox:
      "Kamu boleh mengetuk bentuk di dalam kotak satu per satu untuk menandainya sambil berhitung.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      'Keren! Menghitung jumlah benda tertentu di dalam kumpulan data di Python ditulis dengan data.count("objek")!',
  },
  {
    id: "l1-detektif-blok",
    level: 1,
    type: "block-detective",
    categoryTag: "Detektif Blok",
    prompt: "Temukan dan hitung jumlah blok yang bentuknya sama persis dengan target!",
    contextBox:
      "Ketuk blok di dalam arena untuk menandainya sambil menghitung, lalu pilih jumlah yang tepat.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      'Hebat! Mencocokkan bentuk blok yang sama persis lalu menghitungnya di Python memakai pola == target dan perulangan!',
  },
  {
    id: "l1-sandi-segitiga",
    level: 1,
    type: "triangle-cipher",
    categoryTag: "Sandi Segitiga",
    prompt: "Ubah 4 angka pada segitiga menjadi susunan warna yang tepat!",
    contextBox:
      "Cocokkan angka di bagian atas, tengah terbalik, kiri bawah, dan kanan bawah dengan legenda warna.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Mantap! Mengubah daftar angka menjadi daftar warna seperti warna[angka] adalah cara kerja Dictionary dan List di Python!",
  },
  {
    id: "l1-pola-bertumbuh",
    level: 1,
    type: "growing-pattern",
    categoryTag: "Pola Bertumbuh",
    prompt: "Amati pola yang bertambah di setiap langkah, lalu pilih bentuk ke-4 yang tepat!",
    contextBox:
      "Perhatikan berapa banyak lingkaran, kotak, bintang, atau titik yang bertambah dari langkah 1 ke 2 dan 3.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Pola yang bertambah secara teratur di setiap langkah adalah dasar dari perulangan for i in range(...) di Python!",
  },
  {
    id: "l1-pola-berulang",
    level: 1,
    type: "repeat-pattern",
    categoryTag: "Pola Berulang",
    prompt: "Amati urutan pola yang berulang, lalu lengkapi bagian [?] yang hilang!",
    contextBox:
      "Temukan satu siklus pola yang berulang dari awal, lalu tentukan isi kotak [?] secara berurutan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Mengenali siklus pola yang berulang adalah inti dari loop for dan operator modulo (pola[i % n]) di Python!",
  },
  {
    id: "l1-pola-bintang-kilau",
    level: 1,
    type: "star-sparkle-pattern",
    categoryTag: "Pola Bintang & Kilau",
    prompt: "Bandingkan lencana bintang dan kilau dari awal deretan, lalu lengkapi bagian [?]!",
    contextBox:
      "Amati bentuk dan jumlah sudut setiap lencana (bintang 5-sudut, kilau 4-sudut, bulan, atau hati) untuk menemukan polanya.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Membedakan detail visual dan melengkapi pola berulang adalah latihan penting untuk pengenalan pola (pattern recognition)!",
  },
  {
    id: "l1-pola-blok",
    level: 1,
    type: "block-pattern",
    categoryTag: "Pola Blok",
    prompt: "Amati urutan bentuk blok dari kiri, lalu lengkapi bagian [?] yang hilang!",
    contextBox:
      "Temukan urutan blok yang berulang dari awal deretan sebelum ia mulai mengulang kembali.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Mengidentifikasi pola bentuk blok berulang melatih logika perulangan (loop) dan prediksi urutan data!",
  },
  {
    id: "l1-puzzle-tepi",
    level: 1,
    type: "edge-puzzle",
    categoryTag: "Puzzle Tepi",
    prompt: "Cocokkan keempat sisi potongan puzzle (atas, kanan, bawah, kiri) pada kotak [?]!",
    contextBox:
      "Pastikan setiap setengah bentuk di sisi potongan puzzle menyatu sempurna dengan sisi tetangganya.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mencocokkan keempat sisi sekaligus adalah latihan logika spasial dan syarat majemuk (DAN) di Python!",
  },
  {
    id: "l1-susun-gambar",
    level: 1,
    type: "image-grid-sort",
    categoryTag: "Susun Gambar",
    prompt: "Susun potongan gambar berlabel huruf (A, B, C, ...) agar kembali menjadi gambar utuh!",
    contextBox:
      "Amati posisi langit/awan di atas, benda di tengah, dan dasar di bawah untuk menyusun matriks huruf yang tepat.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menyusun potongan gambar ke posisi baris dan kolom yang tepat adalah konsep matriks 2D (array bersarang) di Python!",
  },
  {
    id: "l1-algoritma-arah",
    level: 1,
    type: "direction-algo",
    categoryTag: "Algoritma Arah",
    prompt: "Ikuti urutan panah dari kotak START untuk menemukan kendaraan tujuan!",
    contextBox:
      "Telusuri satu panah demi satu panah mulai dari (0,0) START di pojok kiri atas.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Mengikuti langkah-langkah berurutan seperti panah arah ini adalah inti dari Algoritma di pemrograman Python!",
  },
  {
    id: "l1-sandi-cuaca",
    level: 1,
    type: "weather-cipher",
    categoryTag: "Sandi Cuaca",
    prompt:
      "Terjemahkan setiap simbol cuaca pada kotak 2×3 menjadi lingkaran (●), segitiga (▲), atau persegi (■)!",
    contextBox:
      "Gunakan kamus kode: Bintang = ●, Awan = ▲, dan Matahari = ■.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mengubah satu simbol menjadi simbol lain berdasarkan aturan kamus adalah konsep Encode & Decode dalam pemrograman!",
  },
  {
    id: "l1-jalan-angka",
    level: 1,
    type: "number-road",
    categoryTag: "Jalan Angka",
    prompt: "Lengkapi urutan angka di jalan mobil, lalu pecahkan 6 tantangan logikanya!",
    contextBox:
      "Tahap 1: isi angka yang hilang agar mobil bisa melaju. Tahap 2: jawab 6 soal logika berdasarkan ke-5 jalur mobil.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Kamu menuntaskan urutan angka (konsep Loop/range di Python) dan seluruh tantangan logika Jalan Angka!",
  },
  // ================= LEVEL 2 =================
  {
    id: "l2-parkir-mobil",
    level: 2,
    type: "car-parking",
    categoryTag: "Parkir Mobil 1–20",
    prompt: "Temukan angka yang tertutup 6 mobil di grid 1–20, lalu jawab 3 soal logikanya!",
    contextBox:
      "Ketuk setiap mobil untuk menebak angka parkirnya. Setelah semua terbuka, selesaikan 3 tantangan logika bonus!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Tabel 1–20 ini bisa dibuat otomatis di Python hanya dengan 1 baris kode: for i in range(1, 21): print(i)!",
  },
  {
    id: "l2-sandi-mobil-kata",
    level: 2,
    type: "car-word-cipher",
    categoryTag: "Sandi Mobil Kata",
    prompt: "Terjemahkan 4 gambar mobil menjadi sebuah kata, lalu jawab 3 soal logikanya!",
    contextBox:
      "Cocokkan tiap mobil dengan huruf di tabel atas. Ketuk huruf di baki bawah atau ketik lewat keyboard!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menerjemahkan gambar menjadi huruf seperti ini adalah cara kerja Enkripsi & Dictionary di Python!",
  },
  {
    id: "l2-sandi-cupcake",
    level: 2,
    type: "cupcake-cipher",
    categoryTag: "Sandi Cupcake",
    prompt: "Rangkai sandi cupcake menjadi kalimat rahasia, lalu jawab 3 soal logikanya!",
    contextBox:
      "Cocokkan tiap cupcake dengan huruf di tabel atas. Ketuk huruf di baki bawah atau ketik lewat keyboard!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Sandi cupcake ini mengenalkan konsep pemetaan simbol ke huruf seperti penggunaan dictionary di Python!",
  },
  {
    id: "l2-ukur-panjang",
    level: 2,
    type: "measure-length",
    categoryTag: "Ukur Panjang",
    prompt: "Hitung panjang benda di atas penggaris menggunakan selisih angka akhir dan angka awal!",
    contextBox:
      "Perhatikan angka awal dan angka akhir tempat benda berada di atas penggaris 0–10 cm.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menghitung selisih `akhir - awal` sama seperti menghitung panjang irisan (slicing) dan fungsi `len()` di Python!",
  },
  {
    id: "l2-pola-nanas",
    level: 2,
    type: "pineapple-sequence",
    categoryTag: "Pola Bilangan Nanas",
    prompt: "Temukan pola bilangan pada deretan 5 nanas, lalu lengkapi angka di nanas [?]!",
    contextBox:
      "Hitung selisih atau kelipatan antar angka yang bersebelahan untuk menemukan angka yang hilang.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Pola bilangan berjarak tetap seperti ini sama seperti fungsi range(awal, akhir, langkah) di Python!",
  },
  {
    id: "l2-pola-pir",
    level: 2,
    type: "pear-sequence",
    categoryTag: "Pola Bilangan Pir",
    prompt: "Temukan pola bilangan menurun pada deretan 5 pir, lalu lengkapi angka di pir [?]!",
    contextBox:
      "Hitung pengurangan atau pembagian antar angka yang bersebelahan untuk menemukan angka yang hilang.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Deret bilangan menurun seperti ini bisa dibuat di Python menggunakan langkah negatif: range(awal, akhir, -langkah)!",
  },
  {
    id: "l2-rantai-angka",
    level: 2,
    type: "number-chain",
    categoryTag: "Rantai Angka",
    prompt: "Hitung nilai akhir pada rantai angka dengan mengikuti setiap operasi panah dari kiri!",
    contextBox:
      "Mulai dari lingkaran paling kiri, lalu perbarui angkanya langkah demi langkah sampai tanda [?].",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Memperbarui angka secara berurutan seperti ini adalah cara kerja variabel di Python: x = x + 2, x = x - 3!",
  },
  {
    id: "l2-tebak-operator",
    level: 2,
    type: "guess-operator",
    categoryTag: "Tebak Operator",
    prompt: "Pilih pasangan operator (+, -, ×) yang tepat agar persamaan menghasilkan angka target!",
    contextBox:
      "Uji setiap pasangan operator dari kiri ke kanan untuk melihat apakah hasilnya sama dengan angka di sebelah kanan tanda =.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menemukan operator yang membuat persamaan bernilai True melatih logika evaluasi ekspresi seperti eval() di Python!",
  },
  {
    id: "l2-cari-mainan",
    level: 2,
    type: "find-toy",
    categoryTag: "Cari Mainan",
    prompt: "Ikuti blok arah koding dari posisi karakter untuk menemukan mainan tujuan!",
    contextBox:
      "Baca setiap blok arah dan jumlah langkahnya secara berurutan, lalu pilih mainan tempat karakter berhenti!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Mengikuti urutan blok arah berbobot seperti ini sama dengan mengeksekusi fungsi pergerakan berurutan di Python!",
  },
  {
    id: "l2-gambar-kode",
    level: 2,
    type: "draw-code",
    categoryTag: "Gambar Kode",
    prompt: "Terjemahkan blok arah koding menjadi gambar jalur garis yang tepat!",
    contextBox:
      "Mulai dari tanda titik & garis merah | sebagai awal pena, lalu ikuti setiap arah dan panjang langkah secara berurutan!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mengubah perintah arah menjadi gambar garis adalah dasar Turtle Graphics di Python!",
  },
  {
    id: "l2-logika-suwit",
    level: 2,
    type: "rps-logic",
    categoryTag: "Logika Suwit",
    prompt: "Tentukan simbol Batu, Gunting, atau Kertas yang tepat sesuai aturan kondisi!",
    contextBox:
      "Ingat aturan suwit: Batu > Gunting, Gunting > Kertas, Kertas > Batu. Baca apakah targetnya MENANG, KALAH, atau SERI!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menentukan pilihan berdasarkan kondisi lawan adalah cara kerja percabangan if / elif / else di Python!",
  },
  {
    id: "l2-cari-tanpa-pasangan",
    level: 2,
    type: "find-unpaired",
    categoryTag: "Cari Tanpa Pasangan",
    prompt: "Temukan 1 lingkaran pola titik yang tidak memiliki pasangan!",
    contextBox:
      "Pasangkan dua lingkaran yang persis sama satu per satu, lalu pilih pola tunggal yang tersisa!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mencari elemen tunggal yang jumlahnya 1 adalah cara kerja count(x) == 1 atau operator XOR di Python!",
  },
  {
    id: "l2-urutan-lapisan",
    level: 2,
    type: "layer-order",
    categoryTag: "Urutan Lapisan",
    prompt: "Tentukan gambar tumpukan bentuk yang sesuai dengan urutan lapisan dari atas ke bawah!",
    contextBox:
      "Objek paling kiri berada di lapisan paling atas (depan), sedangkan objek paling kanan berada di lapisan paling bawah (belakang).",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menentukan urutan lapisan depan ke belakang sama seperti mengatur z-index atau urutan gambar di layar!",
  },
  {
    id: "l2-tampak-atas-menara",
    level: 2,
    type: "tower-top-view",
    categoryTag: "Tampak Atas Menara",
    prompt: "Bayangkan menara cincin dilihat tepat dari atas, lalu pilih lingkaran konsentris yang sesuai!",
    contextBox:
      "Cincin paling atas menjadi lingkaran paling dalam, sedangkan cincin paling bawah menjadi lingkaran paling luar.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mengubah menara 3D menjadi lingkaran konsentris 2D melatih kemampuan proyeksi spasial dan urutan lapisan!",
  },
  {
    id: "l2-urutkan-hasil",
    level: 2,
    type: "sort-results",
    categoryTag: "Urutkan Hasil",
    prompt: "Hitung hasil ketiga ekspresi lalu pilih ekspresi yang tepat untuk mengisi kotak ?",
    contextBox:
      "Perhatikan tanda < (terkecil ke terbesar) atau > (terbesar ke terkecil), lalu bandingkan hasil ketiganya!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Membandingkan dan mengurutkan hasil perhitungan sama seperti menggunakan fungsi sorted() di Python!",
  },
  {
    id: "l2-hitung-dadu-mainan",
    level: 2,
    type: "dice-toys",
    categoryTag: "Hitung Dadu & Mainan",
    prompt: "Cari jumlah mainan yang hilang pada kotak ? agar total penjumlahannya tepat!",
    contextBox:
      "Hitung jumlah mainan dan titik dadu yang sudah ada, lalu kurangkan dari angka total di sebelah kanan tanda =.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mencari nilai yang hilang dari persamaan penjumlahan sama seperti menyelesaikan variabel x = total - a - b di Python!",
  },
  {
    id: "l2-timbangan-angka",
    level: 2,
    type: "number-scale",
    categoryTag: "Timbangan Angka",
    prompt: "Cari angka yang tepat untuk mengganti tanda ? agar kedua sisi timbangan seimbang!",
    contextBox:
      "Hitung nilai sisi timbangan yang sudah lengkap, lalu samakan sisi yang memiliki tanda ? agar kiri == kanan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menyamakan nilai kedua sisi timbangan adalah dasar persamaan aljabar dan operator == di Python!",
  },
  {
    id: "l2-aljabar-buah",
    level: 2,
    type: "fruit-algebra",
    categoryTag: "Aljabar Buah",
    prompt: "Temukan nilai setiap buah dari persamaan di atas, lalu hitung nilai tanda ?!",
    contextBox:
      "Cari nilai 1 buah dari baris pertama dan kedua, lalu substitusikan nilainya ke persamaan terakhir.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mengganti gambar buah dengan nilainya sama seperti membuat variabel apel = 10 dan jeruk = 5 di Python!",
  },
  {
    id: "l2-aljabar-kue",
    level: 2,
    type: "cake-algebra",
    categoryTag: "Aljabar Kue",
    prompt: "Temukan nilai ketiga jenis kue dari persamaan di atas, lalu hitung nilai tanda ?!",
    contextBox:
      "Cari nilai 1 kue dari setiap baris, lalu substitusikan ketiga nilainya ke persamaan terakhir.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menyelesaikan 3 variabel kue sekaligus adalah dasar substitusi variabel di Python!",
  },
  {
    id: "l2-aljabar-grid",
    level: 2,
    type: "grid-algebra",
    categoryTag: "Aljabar Grid",
    prompt: "Gunakan jumlah setiap baris dan kolom untuk menemukan nilai bentuk yang ditanyakan!",
    contextBox:
      "Mulai dari baris atau kolom yang memiliki bentuk kembar, lalu hitung nilai bentuk lainnya satu per satu!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menyelesaikan sistem persamaan pada grid baris dan kolom melatih pemecahan masalah terstruktur seperti matriks di Python!",
  },
  {
    id: "l2-setara-nilai",
    level: 2,
    type: "set-equality",
    categoryTag: "Setara Nilai",
    prompt: "Pilih himpunan bentuk yang jumlah nilainya sama dengan kotak di atas!",
    contextBox:
      "Hitung jumlah nilai bentuk di Kotak 1 dan Kotak 2 menggunakan kamus di atas, lalu cari pilihan yang jumlahnya sama!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Membandingkan jumlah dua himpunan nilai sama seperti memeriksa sum(kotak_1) == sum(kotak_2) di Python!",
  },
  {
    id: "l2-pola-segi-titik",
    level: 2,
    type: "polygon-dot-pattern",
    categoryTag: "Pola Segi & Titik",
    prompt: "Amati jumlah sisi bangun dan titik di dalamnya, lalu pilih bangun yang tepat untuk mengisi tanda ?!",
    contextBox:
      "Perhatikan dua aturan sekaligus: perubahan jumlah sisi poligon dan pola titik di dalamnya!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Mengenali beberapa aturan pola sekaligus melatih logika perulangan (loop) dan kondisi di Python!",
  },
  {
    id: "l2-timbangan-buah",
    level: 2,
    type: "fruit-balance-z2",
    categoryTag: "Timbangan Buah",
    prompt: "Gunakan timbangan petunjuk di atas untuk menyeimbangkan timbangan pertanyaan!",
    contextBox:
      "Tukar setiap buah dengan nilainya dalam satuan jeruk, lalu pilih kombinasi buah yang beratnya sama!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menukar buah dengan nilainya sama seperti substitusi variabel (x = 2, y = 3) di Python!",
  },
  {
    id: "l2-putar-benda",
    level: 2,
    type: "rotate-object",
    categoryTag: "Putar Benda",
    prompt: "Ikuti panah arah putar di atas, lalu pilih gambar hasil putaran yang paling tepat!",
    contextBox:
      "Perhatikan arah panah merah (searah atau berlawanan jarum jam) dan hati-hati terhadap jebakan gambar cermin!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Memutar objek tanpa mencerminkannya melatih logika transformasi spasial seperti rotasi gambar di Python!",
  },
  {
    id: "l2-aljabar-taman",
    level: 2,
    type: "garden-algebra",
    categoryTag: "Aljabar Taman",
    prompt: "Temukan nilai setiap ikon taman dari atas ke bawah, lalu hitung nilai tanda ?!",
    contextBox:
      "Mulai dari persamaan yang hanya punya 1 jenis ikon, lalu substitusikan nilainya ke baris berikutnya!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menyelesaikan persamaan berantai dari atas ke bawah melatih logika substitusi variabel di Python!",
  },
  {
    id: "l2-tabel-pola-angka",
    level: 2,
    type: "number-table-pattern",
    categoryTag: "Tabel Pola Angka",
    prompt: "Amati pola bilangan pada tabel 2×5 di atas, lalu temukan angka untuk mengisi tanda ?!",
    contextBox:
      "Hitung selisih antar angka yang berurutan dari kiri ke kanan, lalu lanjutkan ke baris kedua!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Membaca pola bilangan pada tabel 2×5 melatih penggunaan range() dan list di Python!",
  },
  {
    id: "l2-matriks-panah",
    level: 2,
    type: "arrow-matrix",
    categoryTag: "Matriks Panah",
    prompt: "Amati pola rotasi panah di dalam matriks 3×3, lalu pilih panah yang tepat untuk mengisi tanda ?!",
    contextBox:
      "Perhatikan perubahan sudut antar kolom dan antar baris (45° atau 90°), lalu pilih arah panah yang sesuai!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Mengenali rotasi sudut di dalam matriks 3×3 melatih logika spasial dan array 2D di Python!",
  },
  {
    id: "l2-timbangan-bentuk",
    level: 2,
    type: "shape-seesaw",
    categoryTag: "Timbangan Bentuk",
    prompt: "Gunakan dua timbangan petunjuk di atas untuk mencari nilai bentuk pada tanda ?!",
    contextBox:
      "Mulai dari timbangan yang berisi bentuk kembar (bagi rata), lalu kurangkan pada timbangan berikutnya!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menyelesaikan nilai bentuk dari dua timbangan seimbang adalah dasar aljabar dan substitusi variabel di Python!",
  },
  {
    id: "l2-jejak-panah",
    level: 2,
    type: "arrow-trail",
    categoryTag: "Jejak Panah",
    prompt: "Ikuti jejak langkah panah mulai dari karakter berlari (🏃) untuk menemukan arah yang hilang (?)!",
    contextBox:
      "Telusuri setiap langkah panah secara berurutan di atas grid hingga tepat mendarat di angka tujuan!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Melacak rute langkah demi langkah dan menemukan langkah yang hilang adalah inti dari debugging algoritma di Python!",
  },
  {
    id: "l2-gerak-grid",
    level: 2,
    type: "grid-motion",
    categoryTag: "Gerak Grid",
    prompt: "Amati pergeseran setiap objek dari Frame 1 → 2 → 3, lalu pilih gambar yang tepat untuk tanda ?!",
    contextBox:
      "Perhatikan arah gerak masing-masing objek! Jika keluar dari tepi grid, objek akan muncul di sisi seberangnya (wrap-around).",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Melacak posisi beberapa objek sekaligus dengan wrap-around melatih operasi modulo (%) pada array 2D di Python!",
  },
  {
    id: "l2-putar-bianglala",
    level: 2,
    type: "ferris-wheel",
    categoryTag: "Putar Bianglala",
    prompt: "Amati posisi hewan pada bianglala sebelum dan sesudah berputar, lalu isi kursi bertanda A? dan B?!",
    contextBox:
      "Perhatikan arah panah putaran dan urutan hewan searah jarum jam!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Melacak urutan melingkar saat bianglala berputar melatih konsep circular array & operasi modulo (%) di Python!",
  },
  {
    id: "l2-jalur-profesi",
    level: 2,
    type: "profession-path",
    categoryTag: "Jalur Profesi (Pola & Loop)",
    prompt: "Ikuti jalur pola kotak & zig-zag menuju kendaraan, lalu jawab 4 soal logikanya!",
    contextBox:
      "Tarik garis dari titik MULAI menuju kendaraan di kanan. Kamu juga bisa tekan Tampilkan Animasi untuk melihat polanya!",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Menggambar garis yang berulang seperti kotak atau zig-zag sama seperti menulis Loop (for i in range(6):) di Python!",
  },

  // ================= LEVEL 3 =================
  {
    id: "l3-radar-koordinat",
    level: 3,
    type: "radar-grid-python",
    categoryTag: "Radar Koordinat (grid[r][c])",
    prompt: "Hubungkan peta grid visual dengan indeks list 2D Python grid[baris][kolom]!",
    contextBox:
      "Ingat! Indeks Python selalu dimulai dari 0: baris pertama adalah 0, kolom pertama adalah 0.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Membaca dan menulis indeks list 2D grid[r][c] adalah fondasi penting untuk game dan matriks di Python!",
  },
  {
    id: "l3-hitung-objek-python",
    level: 3,
    type: "count-logic-python",
    categoryTag: "Hitung Objek & Detektif Blok (count(), ==, !=)",
    prompt: "Hitung jumlah objek di Panel Kiri lalu cocokan dengan kode count(), ==, !=, dan loop di Python!",
    contextBox:
      "Kamu bisa mengetuk objek di Panel Kiri untuk menandai hitunganmu sebelum memilih jawaban.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menggabungkan count(), ==, !=, dan perulangan for adalah inti dari analisis data di Python!",
  },
  {
    id: "l3-sandi-dict-python",
    level: 3,
    type: "dict-cipher-python",
    categoryTag: "Sandi Segitiga & Cuaca (dict)",
    prompt: "Gunakan kamus pasangan kunci–nilai (dict) untuk menerjemahkan pesan sandi dan melacak aksi!",
    contextBox:
      "Sorot atau ketuk simbol pada pesan untuk melihat pasangan kunci–nilai yang sesuai di kamus Python.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Dictionary (dict) di Python memudahkan kita memetakan kunci ke nilai dengan cepat dan rapi!",
  },
  {
    id: "l3-pola-bilangan-python",
    level: 3,
    type: "for-loop-python",
    categoryTag: "Pola Bilangan & Tabel Pola Angka (for loop)",
    prompt: "Hubungkan barisan & tabel pola angka visual dengan perulangan for dan range() di Python!",
    contextBox:
      "Amati nilai awal (start), batas berhenti (stop), dan besar lompatan (step) pada kode Python.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Menguasai for-loop dan range(start, stop, step) adalah dasar penting untuk mengulang aksi di Python!",
  },
  {
    id: "l3-tebak-operator-rantai-python",
    level: 3,
    type: "operator-chain-python",
    categoryTag: "Tebak Operator & Rantai Angka",
    prompt: "Lacak pembaruan variabel dan operator matematika (+, -, *) pada rantai angka di Python!",
    contextBox:
      "Hitung langkah demi langkah dari nilai awal hingga hasil akhir atau temukan operator yang hilang.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Memahami pembaruan variabel berantai dan prioritas operator adalah kunci logika pemrograman Python!",
  },
  {
    id: "l3-wave-signal",
    level: 3,
    type: "wave-signal",
    categoryTag: "Gelombang & Sinyal",
    prompt: "Tebali lintasan gelombang dari MULAI ke FINIS, lalu jawab 4 soal logikanya!",
    contextBox:
      "Ikuti garis putus-putus dari titik MULAI di kiri hingga tanda FINIS di kanan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Keren! Gelombang Kotak (Biru Toska) mirip cara komputer berpikir: hanya dua keadaan—ATAS (1 / True / Nyala) dan BAWAH (0 / False / Mati)!",
  },
  {
    id: "l3-wave-jump",
    level: 3,
    type: "wave-jump",
    categoryTag: "Lintasan Ombak & Lompatan",
    prompt: "Tebali 5 lintasan ombak & lompatan, lalu jawab 4 soal perbandingannya!",
    contextBox:
      "Ikuti garis putus-putus dari titik MULAI di kiri hingga tanda FINIS di kanan.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Mantap! Dengan membandingkan jumlah ulangan tiap baris—seperti 5 == 5 (sama) dan 4 < 6 (lebih sedikit)—kamu sudah melatih operator perbandingan di Python!",
  },
  {
    id: "l3-q6",
    level: 3,
    type: "python-bool",
    categoryTag: "Implikasi Jika–Maka di Python",
    prompt:
      "Dalam Python, janji 'Jika A maka B' dapat ditulis sebagai `(not A) or B`. Apa outputnya?",
    visualConditions: [
      {
        label: "Syarat JIKA",
        expression: "Handuk (8) > Shower (7)",
      },
      {
        label: "Syarat MAKA",
        expression: "Bebek (9) == Gayung (3) × 3",
      },
      {
        label: "Rumus Janji Python",
        expression: "(not jika_kondisi) or maka_kondisi",
      },
    ],
    pythonCode: `jika_kondisi = kode["handuk"] > kode["shower"]
maka_kondisi = kode["bebek"] == kode["gayung"] * 3
print((not jika_kondisi) or maka_kondisi)`,
    choices: [
      { id: "True", label: "True", sublabel: "Janji terpenuhi" },
      { id: "False", label: "False", sublabel: "Janji dilanggar" },
    ],
    correctChoiceId: "True",
    evaluationSteps: [
      "jika_kondisi = 8 > 7 → True",
      "maka_kondisi = (9 == 3 * 3) → 9 == 9 → True",
      "not jika_kondisi = not True → False",
      "False or True menghasilkan True",
    ],
    explanation:
      "Bagian JIKA benar (8 > 7) dan bagian MAKA juga benar (9 == 9), sehingga janji terpenuhi dan `(not True) or True` menghasilkan True.",
  },
];

export function getQuestionsByLevel(level: LevelId): LogicQuestion[] {
  return QUESTIONS.filter((q) => q.level === level);
}
