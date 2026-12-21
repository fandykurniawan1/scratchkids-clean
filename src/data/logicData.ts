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
  | "car-parking";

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
    prompt: "Isilah 3 kotak angka pada setiap kartu sesuai Tabel Kode Benda Air 1–9!",
    contextBox:
      "Lihat angka tiap benda di tabel atas, tuliskan di dua kotak pertama, lalu hitung hasil penjumlahan atau pengurangannya.",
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
  prompt: string;
  contextBox?: string;
  choices: ChoiceOption[];
  correctChoiceId: string;
  explanation: string;
  visualConditions?: VisualConditionCard[];
  pythonCode?: string;
  evaluationSteps?: string[];
}

export const QUESTIONS: LogicQuestion[] = [
  // ================= LEVEL 1 =================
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
    id: "l1-q-school",
    level: 1,
    type: "school-code-fill",
    categoryTag: "Kode Alat Sekolah",
    prompt: "Isilah 3 kotak angka pada setiap kartu sesuai tabel kode Alat Sekolah 1–9!",
    contextBox:
      "Lihat angka tiap benda alat sekolah di tabel atas, tuliskan di dua kotak pertama, lalu hitung hasilnya.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Hebat! Kamu baru saja memakai tabel kode baru dengan aturan yang sama. Di koding, mengganti data tabel seperti ini membuat satu program bisa dipakai untuk banyak tema!",
  },
  {
    id: "l1-q-school-logic",
    level: 1,
    type: "school-logic-quiz",
    categoryTag: "Logika Alat Sekolah",
    prompt: "Uji logika matematikamu menggunakan Tabel Kode Alat Sekolah 1–9!",
    contextBox:
      "Jawab 6 tantangan logika berikut (Cek Fakta, Negasi, DAN, ATAU, dan Tebak Misteri) dengan melihat tabel di atas.",
    choices: [],
    correctChoiceId: "all-solved",
    explanation:
      "Luar biasa! Kamu berhasil menyelesaikan seluruh tantangan Logika Alat Sekolah dengan cermat!",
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
  // ================= LEVEL 2 (Usia 9-12 th) =================
  {
    id: "l2-q1",
    level: 2,
    type: "mystery-choice",
    categoryTag: "Tebak Benda (DAN)",
    prompt: "Hasil Handuk - Gayung, DAN bukan benda hijau, DAN angka > 4. Siapa aku?",
    contextBox: "Aturan DAN mengharuskan SEMUA syarat terpenuhi sekaligus.",
    choices: [
      { id: "item-3", label: "Gayung", sublabel: "Kode 3", codeItemIds: [3] },
      { id: "item-5", label: "Selang", sublabel: "Kode 5", codeItemIds: [5] },
      { id: "item-6", label: "Bola", sublabel: "Kode 6", codeItemIds: [6] },
      { id: "item-8", label: "Handuk", sublabel: "Kode 8", codeItemIds: [8] },
    ],
    correctChoiceId: "item-5",
    explanation:
      "Handuk (8) - Gayung (3) = 5. Benda bernomor 5 adalah Selang merah (bukan hijau) dan 5 > 4. Semua syarat DAN terpenuhi!",
  },
  {
    id: "l2-q2",
    level: 2,
    type: "mystery-choice",
    categoryTag: "Aturan ATAU + DAN",
    prompt:
      "Angkaku adalah (Payung + Ember) ATAU (Bebek - Payung), DAN aku angka genap. Siapa aku?",
    contextBox: "Hitung dua kandidat dari aturan ATAU, lalu saring dengan syarat angka genap.",
    choices: [
      { id: "item-3", label: "Gayung", sublabel: "Kode 3", codeItemIds: [3] },
      { id: "item-4", label: "Jas Hujan", sublabel: "Kode 4", codeItemIds: [4] },
      { id: "item-8", label: "Handuk", sublabel: "Kode 8", codeItemIds: [8] },
      { id: "item-9", label: "Bebek", sublabel: "Kode 9", codeItemIds: [9] },
    ],
    correctChoiceId: "item-8",
    explanation:
      "Kandidat pertama: Payung (1) + Ember (2) = 3 (ganjil). Kandidat kedua: Bebek (9) - Payung (1) = 8 (genap). Karena harus angka genap, jawabannya adalah 8 = Handuk!",
  },
  {
    id: "l2-q3",
    level: 2,
    type: "true-false",
    categoryTag: "Uji Janji (Jika–Maka)",
    prompt:
      'Aturan Janji: "JIKA angka benda > 6, MAKA benda tersebut dipakai untuk mandi (Shower atau Handuk)." Apakah janji ini TETAP BENAR untuk Bebek (9)?',
    contextBox:
      "Ingat aturan janji: Janji dianggap DILANGGAR jika bagian JIKA terjadi, tetapi bagian MAKA tidak terjadi.",
    choices: [
      { id: "true", label: "Benar (Janji Ditepati)", sublabel: "Tidak melanggar aturan" },
      {
        id: "false",
        label: "Salah (Janji Dilanggar)",
        sublabel: "Syarat Jika terpenuhi, Maka gagal",
      },
    ],
    correctChoiceId: "false",
    explanation:
      "Bebek bernilai 9, sehingga syarat JIKA (9 > 6) terpenuhi. Namun Bebek bukan Shower atau Handuk! Karena bagian JIKA terjadi tetapi MAKA gagal, janji DILANGGAR (Salah).",
  },
  {
    id: "l2-q4",
    level: 2,
    type: "true-false",
    categoryTag: "Uji Janji (Jika–Maka)",
    prompt:
      'Aturan Janji: "JIKA langit hujan, MAKA pakai Payung (1) atau Jas Hujan (4)." Fakta: Hari ini CERAH (tidak hujan) dan Raka bermain Bola (6). Apakah janji ini tetap sah/benar?',
    contextBox: "Periksa apakah syarat di bagian JIKA terjadi pada hari ini.",
    choices: [
      { id: "true", label: "Benar (Janji Aman)", sublabel: "Janji tidak dilanggar" },
      { id: "false", label: "Salah (Janji Dilanggar)", sublabel: "Melanggar aturan" },
    ],
    correctChoiceId: "true",
    explanation:
      "Karena hari ini TIDAK hujan, syarat bagian JIKA tidak terpenuhi. Raka bebas bermain Bola tanpa melanggar janji. Dalam logika matematika, jika bagian 'Jika' salah, maka implikasi bernilai BENAR!",
  },
  {
    id: "l2-q5",
    level: 2,
    type: "mystery-choice",
    categoryTag: "Tebak Benda (DAN)",
    prompt:
      "Angkaku adalah hasil (Bola + Payung), DAN aku angka ganjil, DAN aku < Handuk (8). Siapa aku?",
    choices: [
      { id: "item-5", label: "Selang", sublabel: "Kode 5", codeItemIds: [5] },
      { id: "item-6", label: "Bola", sublabel: "Kode 6", codeItemIds: [6] },
      { id: "item-7", label: "Shower", sublabel: "Kode 7", codeItemIds: [7] },
      { id: "item-8", label: "Handuk", sublabel: "Kode 8", codeItemIds: [8] },
    ],
    correctChoiceId: "item-7",
    explanation:
      "Bola (6) + Payung (1) = 7. Angka 7 adalah bilangan ganjil dan 7 < 8 (Handuk). Jadi benda misteriusnya adalah Shower (7)!",
  },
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
    id: "l2-q6",
    level: 2,
    type: "mystery-choice",
    categoryTag: "Aturan DAN + Negasi",
    prompt: "Angkaku < 5, DAN aku bilangan genap, DAN aku BUKAN Ember (2). Siapa aku?",
    choices: [
      { id: "item-1", label: "Payung", sublabel: "Kode 1", codeItemIds: [1] },
      { id: "item-2", label: "Ember", sublabel: "Kode 2", codeItemIds: [2] },
      { id: "item-3", label: "Gayung", sublabel: "Kode 3", codeItemIds: [3] },
      { id: "item-4", label: "Jas Hujan", sublabel: "Kode 4", codeItemIds: [4] },
    ],
    correctChoiceId: "item-4",
    explanation:
      "Angka < 5 adalah 1, 2, 3, 4. Yang genap hanya 2 (Ember) dan 4 (Jas Hujan). Karena BUKAN Ember (2), maka jawabannya adalah Jas Hujan (4)!",
  },

  // ================= LEVEL 3 (Usia 13-15 th) =================
  {
    id: "l3-q1",
    level: 3,
    type: "python-bool",
    categoryTag: "Operator and & ==",
    prompt: "Tebak output yang akan dicetak oleh program Python di sebelah kanan!",
    visualConditions: [
      {
        label: "Kondisi 1",
        expression: "Ember (2) + Gayung (3) sama dengan Selang (5)",
        hint: "Apakah 2 + 3 == 5?",
      },
      {
        label: "Kondisi 2",
        expression: "Bebek (9) lebih besar dari Handuk (8)",
        hint: "Apakah 9 > 8?",
      },
      {
        label: "Operator Penghubung",
        expression: "DAN (and) — Keduanya harus True",
      },
    ],
    pythonCode: `hasil = (
    kode["ember"] + kode["gayung"] == kode["selang"]
) and (
    kode["bebek"] > kode["handuk"]
)
print(hasil)`,
    choices: [
      { id: "True", label: "True", sublabel: "Kedua kondisi bernilai benar" },
      { id: "False", label: "False", sublabel: "Ada kondisi yang salah" },
    ],
    correctChoiceId: "True",
    evaluationSteps: [
      'kode["ember"] + kode["gayung"] = 2 + 3 = 5',
      '5 == kode["selang"] → 5 == 5 bernilai True',
      'kode["bebek"] > kode["handuk"] → 9 > 8 bernilai True',
      "True and True menghasilkan True",
    ],
    explanation:
      "Kedua ekspresi di kiri dan kanan `and` sama-sama bernilai True, sehingga output akhirnya adalah True.",
  },
  {
    id: "l3-q2",
    level: 3,
    type: "python-bool",
    categoryTag: "Operator not & !=",
    prompt: "Perhatikan operator `!=` (tidak sama dengan) dan `not` (kebalikan). Apa outputnya?",
    visualConditions: [
      {
        label: "Langkah 1 (cek)",
        expression: "Apakah Bola (6) TIDAK SAMA DENGAN Jas Hujan (4) + Ember (2)?",
        hint: "4 + 2 = 6, lalu bandingkan 6 != 6",
      },
      {
        label: "Langkah 2 (not)",
        expression: "Ambil KEBALIKAN (not) dari hasil cek",
      },
    ],
    pythonCode: `cek = kode["bola"] != (kode["jas_hujan"] + kode["ember"])
hasil = not cek
print(hasil)`,
    choices: [
      { id: "True", label: "True", sublabel: "Kebalikan dari False" },
      { id: "False", label: "False", sublabel: "Kebalikan dari True" },
    ],
    correctChoiceId: "True",
    evaluationSteps: [
      'kode["jas_hujan"] + kode["ember"] = 4 + 2 = 6',
      'kode["bola"] != 6 → 6 != 6 bernilai False (karena nilainya sama)',
      "Variabel cek menyimpan nilai False",
      "not False membalikkan nilai menjadi True",
    ],
    explanation:
      "Ekspresi `6 != 6` bernilai False karena keduanya sama. Operator `not` membalikkan False menjadi True.",
  },
  {
    id: "l3-q3",
    level: 3,
    type: "python-bool",
    categoryTag: "Kombinasi or & and",
    prompt: "Evaluasi ekspresi gabungan `or` dan `and` berikut. Apakah hasilnya True atau False?",
    visualConditions: [
      {
        label: "bagian_a (ATAU)",
        expression: "Payung (1) > Ember (2)  ATAU  Shower (7) - Gayung (3) == Jas Hujan (4)",
      },
      {
        label: "Penggabungan (DAN)",
        expression: "bagian_a  DAN  Handuk (8) tidak sama dengan 8",
      },
    ],
    pythonCode: `bagian_a = (
    kode["payung"] > kode["ember"]
) or (
    kode["shower"] - kode["gayung"] == kode["jas_hujan"]
)
hasil = bagian_a and (kode["handuk"] != 8)
print(hasil)`,
    choices: [
      { id: "True", label: "True", sublabel: "Hasil akhir bernilai True" },
      { id: "False", label: "False", sublabel: "Hasil akhir bernilai False" },
    ],
    correctChoiceId: "False",
    evaluationSteps: [
      'kode["payung"] > kode["ember"] → 1 > 2 bernilai False',
      'kode["shower"] - kode["gayung"] == kode["jas_hujan"] → 7 - 3 == 4 bernilai True',
      "bagian_a = False or True → bernilai True",
      'kode["handuk"] != 8 → 8 != 8 bernilai False',
      "True and False menghasilkan False",
    ],
    explanation:
      "Walaupun `bagian_a` bernilai True, kondisi kedua `(8 != 8)` bernilai False. Dengan operator `and`, `True and False` menghasilkan False.",
  },
  {
    id: "l3-q4",
    level: 3,
    type: "python-bool",
    categoryTag: "Operator and + not",
    prompt: "Cek nilai dictionary `kode` dan fungsi `not` pada kondisi kedua!",
    visualConditions: [
      {
        label: "Kondisi Kiri",
        expression: "Selang (5) + Jas Hujan (4) == Bebek (9)",
      },
      {
        label: "Kondisi Kanan",
        expression: "BUKAN (Bola (6) lebih kecil dari 5)",
      },
      {
        label: "Penghubung",
        expression: "DAN (and)",
      },
    ],
    pythonCode: `hasil = (
    kode["selang"] + kode["jas_hujan"] == kode["bebek"]
) and not (kode["bola"] < 5)
print(hasil)`,
    choices: [
      { id: "True", label: "True", sublabel: "Kedua bagian menghasilkan True" },
      { id: "False", label: "False", sublabel: "Salah satu bagian False" },
    ],
    correctChoiceId: "True",
    evaluationSteps: [
      'kode["selang"] + kode["jas_hujan"] = 5 + 4 = 9',
      '9 == kode["bebek"] → 9 == 9 bernilai True',
      'kode["bola"] < 5 → 6 < 5 bernilai False',
      "not (False) berubah menjadi True",
      "True and True menghasilkan True",
    ],
    explanation:
      "Kondisi kiri bernilai True (5 + 4 == 9), dan karena Bola (6) tidak lebih kecil dari 5, `not False` juga bernilai True. Hasil akhirnya True!",
  },
  {
    id: "l3-q5",
    level: 3,
    type: "python-bool",
    categoryTag: "Modulo & Operator or",
    prompt: "Operator `%` menghitung sisa bagi. Tebak hasil program Python ini!",
    visualConditions: [
      {
        label: "apakah_genap",
        expression: "Apakah Gayung (3) habis dibagi 2?",
        hint: "3 dibagi 2 bersisa 1",
      },
      {
        label: "cek_jumlah",
        expression: "Apakah Handuk (8) == Selang (5) + Ember (2)?",
      },
      {
        label: "Penghubung",
        expression: "ATAU (or) — Cukup satu True untuk jadi True",
      },
    ],
    pythonCode: `apakah_genap = kode["gayung"] % 2 == 0
cek_jumlah = kode["handuk"] == (kode["selang"] + kode["ember"])
print(apakah_genap or cek_jumlah)`,
    choices: [
      { id: "True", label: "True", sublabel: "Minimal satu kondisi True" },
      { id: "False", label: "False", sublabel: "Kedua kondisi bernilai False" },
    ],
    correctChoiceId: "False",
    evaluationSteps: [
      'kode["gayung"] % 2 == 0 → 3 % 2 = 1, lalu 1 == 0 bernilai False',
      'kode["selang"] + kode["ember"] = 5 + 2 = 7',
      'kode["handuk"] == 7 → 8 == 7 bernilai False',
      "False or False menghasilkan False",
    ],
    explanation:
      "Operator `or` hanya bernilai False jika kedua kondisinya False. Karena Gayung (3) ganjil dan 8 ≠ 7, hasilnya False.",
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
