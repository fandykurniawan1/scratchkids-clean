export type GradeLevel = "1-2" | "3-4" | "5-6";

export const GRADE_STORAGE_KEY = "nalarkode_selected_grade";
export const Z2_GRADE_STORAGE_KEY = "nalarkode_z2_grade";

export const GRADE_MISSION_IDS: Record<GradeLevel, string[]> = {
  "1-2": [
    "l1-cari-kembaran",
    "l1-dekomposisi",
    "l1-hitung-objek",
    "l1-school-combined",
    "l1-pola-bertumbuh",
    "l1-pola-berulang",
    "l1-pola-bintang-kilau",
    "l1-pola-blok",
    "l1-puzzle-tepi",
    "l1-susun-gambar",
    "l1-timbangan-buah",
  ],
  "3-4": [
    "l1-fondasi",
    "l1-school-combined",
    "l1-koordinat-tabel",
    "l1-detektif-blok",
    "l1-sandi-segitiga",
    "l1-sandi-cuaca",
    "l1-pola-berulang",
    "l1-pola-bintang-kilau",
    "l1-pola-blok",
    "l1-puzzle-tepi",
    "l1-susun-gambar",
    "l1-timbangan-buah",
    "l1-jalan-angka",
  ],
  "5-6": [
    "l1-gabung-grid",
    "l1-radar-koordinat",
    "l1-algoritma-arah",
    "l1-sandi-cuaca",
    "l1-detektif-blok",
    "l1-pola-berulang",
    "l1-pola-bintang-kilau",
    "l1-pola-blok",
    "l1-puzzle-tepi",
    "l1-susun-gambar",
    "l1-timbangan-buah",
    "l1-jalan-angka",
  ],
};

export const GRADE_BOSS_ID: Record<GradeLevel, string> = {
  "1-2": "l1-timbangan-buah",
  "3-4": "l1-jalan-angka",
  "5-6": "l1-jalan-angka",
};

export function getGradeMissionKey(grade: GradeLevel, missionId: string): string {
  const prefix = grade === "1-2" ? "k12" : grade === "3-4" ? "k34" : "k56";
  return `${prefix}:${missionId}`;
}

export const GRADE_Z2_MISSION_IDS: Record<GradeLevel, string[]> = {
  "1-2": [
    "l2-parkir-mobil",
    "l2-sandi-cupcake",
    "l2-ukur-panjang",
    "l2-pola-nanas",
    "l2-pola-pir",
    "l2-rantai-angka",
    "l2-tebak-operator",
    "l2-cari-mainan",
    "l2-gambar-kode",
    "l2-logika-suwit",
    "l2-cari-tanpa-pasangan",
    "l2-urutan-lapisan",
    "l2-tampak-atas-menara",
    "l2-urutkan-hasil",
    "l2-hitung-dadu-mainan",
    "l2-timbangan-angka",
    "l2-aljabar-buah",
    "l2-aljabar-kue",
    "l2-aljabar-grid",
    "l2-setara-nilai",
    "l2-pola-segi-titik",
    "l2-timbangan-buah",
    "l2-putar-benda",
    "l2-aljabar-taman",
    "l2-tabel-pola-angka",
    "l2-matriks-panah",
    "l2-timbangan-bentuk",
    "l2-jejak-panah",
    "l2-gerak-grid",
    "l2-putar-bianglala",
    "l2-jalur-profesi",
  ],
  "3-4": [
    "l2-parkir-mobil",
    "l2-sandi-mobil-kata",
    "l2-sandi-cupcake",
    "l2-ukur-panjang",
    "l2-pola-nanas",
    "l2-pola-pir",
    "l2-rantai-angka",
    "l2-tebak-operator",
    "l2-cari-mainan",
    "l2-gambar-kode",
    "l2-logika-suwit",
    "l2-cari-tanpa-pasangan",
    "l2-urutan-lapisan",
    "l2-tampak-atas-menara",
    "l2-urutkan-hasil",
    "l2-hitung-dadu-mainan",
    "l2-timbangan-angka",
    "l2-aljabar-buah",
    "l2-aljabar-kue",
    "l2-aljabar-grid",
    "l2-setara-nilai",
    "l2-pola-segi-titik",
    "l2-timbangan-buah",
    "l2-putar-benda",
    "l2-aljabar-taman",
    "l2-tabel-pola-angka",
    "l2-matriks-panah",
    "l2-timbangan-bentuk",
    "l2-jejak-panah",
    "l2-gerak-grid",
    "l2-putar-bianglala",
    "l2-jalur-profesi",
  ],
  "5-6": [
    "l2-sandi-mobil-kata",
    "l2-ukur-panjang",
    "l2-parkir-mobil",
    "l2-pola-nanas",
    "l2-pola-pir",
    "l2-rantai-angka",
    "l2-tebak-operator",
    "l2-cari-mainan",
    "l2-gambar-kode",
    "l2-logika-suwit",
    "l2-cari-tanpa-pasangan",
    "l2-urutan-lapisan",
    "l2-tampak-atas-menara",
    "l2-urutkan-hasil",
    "l2-hitung-dadu-mainan",
    "l2-timbangan-angka",
    "l2-aljabar-buah",
    "l2-aljabar-kue",
    "l2-aljabar-grid",
    "l2-setara-nilai",
    "l2-pola-segi-titik",
    "l2-timbangan-buah",
    "l2-putar-benda",
    "l2-aljabar-taman",
    "l2-tabel-pola-angka",
    "l2-matriks-panah",
    "l2-timbangan-bentuk",
    "l2-jejak-panah",
    "l2-gerak-grid",
    "l2-putar-bianglala",
    "l2-jalur-profesi",
  ],
};

export function getZ2GradeMissionKey(grade: GradeLevel, missionId: string): string {
  const prefix = grade === "1-2" ? "k12" : grade === "3-4" ? "k34" : "k56";
  return `z2:${prefix}:${missionId}`;
}

export function loadSelectedZ2Grade(): GradeLevel {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return "3-4";
    }
    const raw = window.localStorage.getItem(Z2_GRADE_STORAGE_KEY);
    if (raw === "1-2" || raw === "3-4" || raw === "5-6") {
      return raw;
    }
    return "3-4";
  } catch {
    return "3-4";
  }
}

export function saveSelectedZ2Grade(grade: GradeLevel): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(Z2_GRADE_STORAGE_KEY, grade);
  } catch {
    // Abaikan error penyimpanan
  }
}

export interface GradeOptionMeta {
  id: GradeLevel;
  label: string;
  shortTag: string;
  description: string;
  pillActiveClass: string;
  pillIdleClass: string;
  badgeClass: string;
  dotClass: string;
}

export const GRADE_OPTIONS: GradeOptionMeta[] = [
  {
    id: "1-2",
    label: "Kelas 1–2",
    shortTag: "Dasar",
    description: "Petunjuk lebih jelas & langkah lebih ringkas",
    pillActiveClass:
      "border-emerald-600 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-md ring-2 ring-emerald-200",
    pillIdleClass:
      "border-emerald-200 bg-white/95 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-50",
    badgeClass: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300",
    dotClass: "bg-emerald-500",
  },
  {
    id: "3-4",
    label: "Kelas 3–4",
    shortTag: "Standar",
    description: "Soal lengkap & aturan standar",
    pillActiveClass:
      "border-sky-600 bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-md ring-2 ring-sky-200",
    pillIdleClass:
      "border-sky-200 bg-white/95 text-sky-800 hover:border-sky-400 hover:bg-sky-50",
    badgeClass: "bg-sky-100 text-sky-800 ring-1 ring-sky-300",
    dotClass: "bg-sky-500",
  },
  {
    id: "5-6",
    label: "Kelas 5–6",
    shortTag: "Tantangan",
    description: "Tanpa petunjuk awal, opsi acak, +5 ⭐ bonus",
    pillActiveClass:
      "border-violet-600 bg-gradient-to-b from-violet-500 to-purple-600 text-white shadow-md ring-2 ring-amber-200",
    pillIdleClass:
      "border-violet-200 bg-white/95 text-violet-800 hover:border-violet-400 hover:bg-violet-50",
    badgeClass: "bg-violet-100 text-violet-800 ring-1 ring-violet-300",
    dotClass: "bg-amber-500",
  },
];

export function getGradeMeta(grade: GradeLevel): GradeOptionMeta {
  return GRADE_OPTIONS.find((g) => g.id === grade) ?? GRADE_OPTIONS[1];
}

export function loadSelectedGrade(): GradeLevel {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return "3-4";
    }
    const raw = window.localStorage.getItem(GRADE_STORAGE_KEY);
    if (raw === "1-2" || raw === "3-4" || raw === "5-6") {
      return raw;
    }
    return "3-4";
  } catch {
    return "3-4";
  }
}

export function saveSelectedGrade(grade: GradeLevel): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(GRADE_STORAGE_KEY, grade);
  } catch {
    // Abaikan error penyimpanan
  }
}

/** Deterministic shuffle using a linear congruential generator */
export function shuffleDeterministic<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = (seed * 9301 + 49297) % 233280;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (state * 9301 + 49297) % 233280;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Adapts a standard 3-option ("a" | "b" | "c") question for Grade 5-6 by
 * deterministically shuffling the options and re-assigning "a", "b", "c" labels.
 */
export function adaptThreeOptions<T extends { label: "a" | "b" | "c" }>(
  options: T[],
  correctLabel: "a" | "b" | "c",
  grade: GradeLevel,
  seed: number,
): { options: T[]; correctLabel: "a" | "b" | "c" } {
  if (grade !== "5-6") {
    return { options, correctLabel };
  }
  const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
  const shuffled = shuffleDeterministic(options, seed + 17);
  let nextCorrect: "a" | "b" | "c" = correctLabel;
  const relabeled = shuffled.map((opt, idx) => {
    const newLabel = labels[idx] ?? opt.label;
    if (opt.label === correctLabel) {
      nextCorrect = newLabel;
    }
    return { ...opt, label: newLabel };
  });
  return { options: relabeled, correctLabel: nextCorrect };
}
