import type { LevelId } from "@/data/logicData";
import type { GradeLevel } from "@/lib/gradeLevel";

export interface SagaNodeMeta {
  shortTitle: string;
  isBoss?: boolean;
  xPct: number;
  yPct: number;
}

export interface ZoneConfig {
  id: LevelId;
  badgePill: string;
  title: string;
  subtitle: string;
  targetLabel: string;
  badgeName: string;
  badgeEmoji: string;
  bgGradient: string;
  roadOuterColor: string;
  roadInnerColor: string;
  pillBg: string;
  pillText: string;
  tabActiveClass: string;
  svgHeight: number;
  nodes: SagaNodeMeta[];
}

// Koordinat zigzag S-curve (persentase) yang sinkron dengan SVG viewBox
export const SAGA_NODE_POSITIONS: { xPct: number; yPct: number }[] = [
  { xPct: 26, yPct: 12 },
  { xPct: 73, yPct: 27 },
  { xPct: 27, yPct: 43 },
  { xPct: 73, yPct: 58 },
  { xPct: 28, yPct: 73 },
  { xPct: 52, yPct: 88 },
];

export const SAGA_NODE_POSITIONS_7: { xPct: number; yPct: number }[] = [
  { xPct: 26, yPct: 10 },
  { xPct: 73, yPct: 23 },
  { xPct: 27, yPct: 37 },
  { xPct: 73, yPct: 50 },
  { xPct: 27, yPct: 64 },
  { xPct: 72, yPct: 77 },
  { xPct: 50, yPct: 90 },
];

export const SAGA_NODE_POSITIONS_8: { xPct: number; yPct: number }[] = [
  { xPct: 26, yPct: 9 },
  { xPct: 73, yPct: 20 },
  { xPct: 27, yPct: 32 },
  { xPct: 73, yPct: 44 },
  { xPct: 27, yPct: 56 },
  { xPct: 73, yPct: 68 },
  { xPct: 28, yPct: 80 },
  { xPct: 52, yPct: 91 },
];

export const SAGA_NODE_POSITIONS_9: { xPct: number; yPct: number }[] = [
  { xPct: 26, yPct: 8 },
  { xPct: 73, yPct: 18 },
  { xPct: 27, yPct: 29 },
  { xPct: 73, yPct: 39 },
  { xPct: 27, yPct: 50 },
  { xPct: 73, yPct: 60 },
  { xPct: 27, yPct: 71 },
  { xPct: 72, yPct: 82 },
  { xPct: 50, yPct: 92 },
];

export const SAGA_NODE_POSITIONS_10: { xPct: number; yPct: number }[] = [
  { xPct: 52, yPct: 93 },
  { xPct: 28, yPct: 83 },
  { xPct: 73, yPct: 73 },
  { xPct: 27, yPct: 64 },
  { xPct: 73, yPct: 54 },
  { xPct: 27, yPct: 45 },
  { xPct: 73, yPct: 35 },
  { xPct: 27, yPct: 26 },
  { xPct: 73, yPct: 16 },
  { xPct: 48, yPct: 7 },
];

export interface GradeNodeLayout {
  id: string;
  shortTitle: string;
  isBoss?: boolean;
  xPct: number;
  yPct: number;
}

export const ZONA1_GRADE_NODE_LAYOUTS: Record<GradeLevel, GradeNodeLayout[]> = {
  "1-2": [
    { id: "l1-cari-kembaran", shortTitle: "Cari Kembaran (==)", xPct: 38, yPct: 92 },
    { id: "l1-dekomposisi", shortTitle: "Dekomposisi Bangun", xPct: 72, yPct: 83 },
    { id: "l1-hitung-objek", shortTitle: "Hitung Objek", xPct: 42, yPct: 74 },
    { id: "l1-school-combined", shortTitle: "Alat Sekolah", xPct: 26, yPct: 65 },
    { id: "l1-pola-bertumbuh", shortTitle: "Pola Bertumbuh", xPct: 64, yPct: 56 },
    { id: "l1-pola-berulang", shortTitle: "Pola Berulang", xPct: 38, yPct: 47 },
    { id: "l1-pola-bintang-kilau", shortTitle: "Bintang & Kilau", xPct: 70, yPct: 39 },
    { id: "l1-pola-blok", shortTitle: "Pola Blok", xPct: 34, yPct: 31 },
    { id: "l1-puzzle-tepi", shortTitle: "Puzzle Tepi", xPct: 66, yPct: 23 },
    { id: "l1-susun-gambar", shortTitle: "Susun Gambar", xPct: 38, yPct: 15 },
    { id: "l1-timbangan-buah", shortTitle: "Timbangan Buah", isBoss: true, xPct: 54, yPct: 7 },
  ],
  "3-4": [
    { id: "l1-fondasi", shortTitle: "Fondasi Logika", xPct: 38, yPct: 94 },
    { id: "l1-school-combined", shortTitle: "Alat Sekolah", xPct: 72, yPct: 86 },
    { id: "l1-koordinat-tabel", shortTitle: "Koordinat Tabel", xPct: 42, yPct: 79 },
    { id: "l1-detektif-blok", shortTitle: "Detektif Blok", xPct: 26, yPct: 71 },
    { id: "l1-sandi-segitiga", shortTitle: "Sandi Segitiga", xPct: 64, yPct: 64 },
    { id: "l1-sandi-cuaca", shortTitle: "Sandi Cuaca", xPct: 38, yPct: 56 },
    { id: "l1-pola-berulang", shortTitle: "Pola Berulang", xPct: 70, yPct: 49 },
    { id: "l1-pola-bintang-kilau", shortTitle: "Bintang & Kilau", xPct: 30, yPct: 41 },
    { id: "l1-pola-blok", shortTitle: "Pola Blok", xPct: 66, yPct: 34 },
    { id: "l1-puzzle-tepi", shortTitle: "Puzzle Tepi", xPct: 34, yPct: 26 },
    { id: "l1-susun-gambar", shortTitle: "Susun Gambar", xPct: 68, yPct: 19 },
    { id: "l1-timbangan-buah", shortTitle: "Timbangan Buah", xPct: 38, yPct: 12 },
    { id: "l1-jalan-angka", shortTitle: "Jalan Angka", isBoss: true, xPct: 54, yPct: 5 },
  ],
  "5-6": [
    { id: "l1-gabung-grid", shortTitle: "Gabung Grid (OR)", xPct: 38, yPct: 93 },
    { id: "l1-radar-koordinat", shortTitle: "Radar Koordinat", xPct: 72, yPct: 85 },
    { id: "l1-algoritma-arah", shortTitle: "Algoritma Arah", xPct: 42, yPct: 77 },
    { id: "l1-sandi-cuaca", shortTitle: "Sandi Cuaca", xPct: 26, yPct: 69 },
    { id: "l1-detektif-blok", shortTitle: "Detektif Blok", xPct: 64, yPct: 61 },
    { id: "l1-pola-berulang", shortTitle: "Pola Berulang", xPct: 38, yPct: 53 },
    { id: "l1-pola-bintang-kilau", shortTitle: "Bintang & Kilau", xPct: 70, yPct: 45 },
    { id: "l1-pola-blok", shortTitle: "Pola Blok", xPct: 32, yPct: 37 },
    { id: "l1-puzzle-tepi", shortTitle: "Puzzle Tepi", xPct: 66, yPct: 29 },
    { id: "l1-susun-gambar", shortTitle: "Susun Gambar", xPct: 36, yPct: 21 },
    { id: "l1-timbangan-buah", shortTitle: "Timbangan Buah", xPct: 66, yPct: 13 },
    { id: "l1-jalan-angka", shortTitle: "Jalan Angka", isBoss: true, xPct: 50, yPct: 6 },
  ],
};

export const ZONA2_GRADE_NODE_LAYOUTS: Record<
  GradeLevel,
  { svgHeight: number; nodes: GradeNodeLayout[] }
> = {
  "1-2": {
    svgHeight: 3320,
    nodes: [
      { id: "l2-parkir-mobil", shortTitle: "Parkir Mobil 1–20", xPct: 32, yPct: 96 },
      { id: "l2-sandi-cupcake", shortTitle: "Sandi Cupcake", xPct: 72, yPct: 92 },
      { id: "l2-ukur-panjang", shortTitle: "Ukur Panjang", xPct: 28, yPct: 89 },
      { id: "l2-pola-nanas", shortTitle: "Pola Bilangan Nanas", xPct: 72, yPct: 86 },
      { id: "l2-pola-pir", shortTitle: "Pola Bilangan Pir", xPct: 28, yPct: 83 },
      { id: "l2-rantai-angka", shortTitle: "Rantai Angka", xPct: 72, yPct: 80 },
      { id: "l2-tebak-operator", shortTitle: "Tebak Operator", xPct: 28, yPct: 76 },
      { id: "l2-cari-mainan", shortTitle: "Cari Mainan", xPct: 72, yPct: 73 },
      { id: "l2-gambar-kode", shortTitle: "Gambar Kode", xPct: 28, yPct: 70 },
      { id: "l2-logika-suwit", shortTitle: "Logika Suwit", xPct: 72, yPct: 67 },
      { id: "l2-cari-tanpa-pasangan", shortTitle: "Cari Tanpa Pasangan", xPct: 28, yPct: 64 },
      { id: "l2-urutan-lapisan", shortTitle: "Urutan Lapisan", xPct: 72, yPct: 60 },
      { id: "l2-tampak-atas-menara", shortTitle: "Tampak Atas Menara", xPct: 28, yPct: 57 },
      { id: "l2-urutkan-hasil", shortTitle: "Urutkan Hasil", xPct: 72, yPct: 54 },
      { id: "l2-hitung-dadu-mainan", shortTitle: "Hitung Dadu & Mainan", xPct: 28, yPct: 51 },
      { id: "l2-timbangan-angka", shortTitle: "Timbangan Angka", xPct: 72, yPct: 48 },
      { id: "l2-aljabar-buah", shortTitle: "Aljabar Buah", xPct: 28, yPct: 44 },
      { id: "l2-aljabar-kue", shortTitle: "Aljabar Kue", xPct: 72, yPct: 41 },
      { id: "l2-aljabar-grid", shortTitle: "Aljabar Grid", xPct: 28, yPct: 38 },
      { id: "l2-setara-nilai", shortTitle: "Setara Nilai", xPct: 72, yPct: 35 },
      { id: "l2-pola-segi-titik", shortTitle: "Pola Segi & Titik", xPct: 28, yPct: 32 },
      { id: "l2-timbangan-buah", shortTitle: "Timbangan Buah", xPct: 72, yPct: 28 },
      { id: "l2-putar-benda", shortTitle: "Putar Benda", xPct: 28, yPct: 25 },
      { id: "l2-aljabar-taman", shortTitle: "Aljabar Taman", xPct: 72, yPct: 22 },
      { id: "l2-tabel-pola-angka", shortTitle: "Tabel Pola Angka", xPct: 28, yPct: 19 },
      { id: "l2-matriks-panah", shortTitle: "Matriks Panah", xPct: 72, yPct: 16 },
      { id: "l2-timbangan-bentuk", shortTitle: "Timbangan Bentuk", xPct: 28, yPct: 12.5 },
      { id: "l2-jejak-panah", shortTitle: "Jejak Panah", xPct: 72, yPct: 9.5 },
      { id: "l2-gerak-grid", shortTitle: "Gerak Grid", xPct: 28, yPct: 7 },
      { id: "l2-putar-bianglala", shortTitle: "Putar Bianglala", xPct: 72, yPct: 4.8 },
      {
        id: "l2-jalur-profesi",
        shortTitle: "Jalur Profesi (Pola & Loop)",
        isBoss: true,
        xPct: 48,
        yPct: 2.5,
      },
    ],
  },
  "3-4": {
    svgHeight: 3420,
    nodes: [
      { id: "l2-parkir-mobil", shortTitle: "Parkir Mobil 1–20", xPct: 32, yPct: 96 },
      { id: "l2-sandi-mobil-kata", shortTitle: "Sandi Mobil Kata", xPct: 72, yPct: 92 },
      { id: "l2-sandi-cupcake", shortTitle: "Sandi Cupcake", xPct: 28, yPct: 89 },
      { id: "l2-ukur-panjang", shortTitle: "Ukur Panjang", xPct: 72, yPct: 86 },
      { id: "l2-pola-nanas", shortTitle: "Pola Bilangan Nanas", xPct: 28, yPct: 83 },
      { id: "l2-pola-pir", shortTitle: "Pola Bilangan Pir", xPct: 72, yPct: 80 },
      { id: "l2-rantai-angka", shortTitle: "Rantai Angka", xPct: 28, yPct: 77 },
      { id: "l2-tebak-operator", shortTitle: "Tebak Operator", xPct: 72, yPct: 74 },
      { id: "l2-cari-mainan", shortTitle: "Cari Mainan", xPct: 28, yPct: 71 },
      { id: "l2-gambar-kode", shortTitle: "Gambar Kode", xPct: 72, yPct: 68 },
      { id: "l2-logika-suwit", shortTitle: "Logika Suwit", xPct: 28, yPct: 65 },
      { id: "l2-cari-tanpa-pasangan", shortTitle: "Cari Tanpa Pasangan", xPct: 72, yPct: 62 },
      { id: "l2-urutan-lapisan", shortTitle: "Urutan Lapisan", xPct: 28, yPct: 58 },
      { id: "l2-tampak-atas-menara", shortTitle: "Tampak Atas Menara", xPct: 72, yPct: 55 },
      { id: "l2-urutkan-hasil", shortTitle: "Urutkan Hasil", xPct: 28, yPct: 52 },
      { id: "l2-hitung-dadu-mainan", shortTitle: "Hitung Dadu & Mainan", xPct: 72, yPct: 49 },
      { id: "l2-timbangan-angka", shortTitle: "Timbangan Angka", xPct: 28, yPct: 46 },
      { id: "l2-aljabar-buah", shortTitle: "Aljabar Buah", xPct: 72, yPct: 43 },
      { id: "l2-aljabar-kue", shortTitle: "Aljabar Kue", xPct: 28, yPct: 40 },
      { id: "l2-aljabar-grid", shortTitle: "Aljabar Grid", xPct: 72, yPct: 37 },
      { id: "l2-setara-nilai", shortTitle: "Setara Nilai", xPct: 28, yPct: 34 },
      { id: "l2-pola-segi-titik", shortTitle: "Pola Segi & Titik", xPct: 72, yPct: 31 },
      { id: "l2-timbangan-buah", shortTitle: "Timbangan Buah", xPct: 28, yPct: 28 },
      { id: "l2-putar-benda", shortTitle: "Putar Benda", xPct: 72, yPct: 24 },
      { id: "l2-aljabar-taman", shortTitle: "Aljabar Taman", xPct: 28, yPct: 21 },
      { id: "l2-tabel-pola-angka", shortTitle: "Tabel Pola Angka", xPct: 72, yPct: 18 },
      { id: "l2-matriks-panah", shortTitle: "Matriks Panah", xPct: 28, yPct: 15 },
      { id: "l2-timbangan-bentuk", shortTitle: "Timbangan Bentuk", xPct: 72, yPct: 12 },
      { id: "l2-jejak-panah", shortTitle: "Jejak Panah", xPct: 28, yPct: 9.5 },
      { id: "l2-gerak-grid", shortTitle: "Gerak Grid", xPct: 72, yPct: 7 },
      { id: "l2-putar-bianglala", shortTitle: "Putar Bianglala", xPct: 28, yPct: 4.8 },
      {
        id: "l2-jalur-profesi",
        shortTitle: "Jalur Profesi (Pola & Loop)",
        isBoss: true,
        xPct: 54,
        yPct: 2.5,
      },
    ],
  },
  "5-6": {
    svgHeight: 3320,
    nodes: [
      { id: "l2-sandi-mobil-kata", shortTitle: "Sandi Mobil Kata", xPct: 32, yPct: 96 },
      { id: "l2-ukur-panjang", shortTitle: "Ukur Panjang", xPct: 72, yPct: 92 },
      { id: "l2-parkir-mobil", shortTitle: "Parkir Mobil 1–20", xPct: 28, yPct: 89 },
      { id: "l2-pola-nanas", shortTitle: "Pola Bilangan Nanas", xPct: 72, yPct: 86 },
      { id: "l2-pola-pir", shortTitle: "Pola Bilangan Pir", xPct: 28, yPct: 83 },
      { id: "l2-rantai-angka", shortTitle: "Rantai Angka", xPct: 72, yPct: 80 },
      { id: "l2-tebak-operator", shortTitle: "Tebak Operator", xPct: 28, yPct: 76 },
      { id: "l2-cari-mainan", shortTitle: "Cari Mainan", xPct: 72, yPct: 73 },
      { id: "l2-gambar-kode", shortTitle: "Gambar Kode", xPct: 28, yPct: 70 },
      { id: "l2-logika-suwit", shortTitle: "Logika Suwit", xPct: 72, yPct: 67 },
      { id: "l2-cari-tanpa-pasangan", shortTitle: "Cari Tanpa Pasangan", xPct: 28, yPct: 64 },
      { id: "l2-urutan-lapisan", shortTitle: "Urutan Lapisan", xPct: 72, yPct: 60 },
      { id: "l2-tampak-atas-menara", shortTitle: "Tampak Atas Menara", xPct: 28, yPct: 57 },
      { id: "l2-urutkan-hasil", shortTitle: "Urutkan Hasil", xPct: 72, yPct: 54 },
      { id: "l2-hitung-dadu-mainan", shortTitle: "Hitung Dadu & Mainan", xPct: 28, yPct: 51 },
      { id: "l2-timbangan-angka", shortTitle: "Timbangan Angka", xPct: 72, yPct: 48 },
      { id: "l2-aljabar-buah", shortTitle: "Aljabar Buah", xPct: 28, yPct: 44 },
      { id: "l2-aljabar-kue", shortTitle: "Aljabar Kue", xPct: 72, yPct: 41 },
      { id: "l2-aljabar-grid", shortTitle: "Aljabar Grid", xPct: 28, yPct: 38 },
      { id: "l2-setara-nilai", shortTitle: "Setara Nilai", xPct: 72, yPct: 35 },
      { id: "l2-pola-segi-titik", shortTitle: "Pola Segi & Titik", xPct: 28, yPct: 32 },
      { id: "l2-timbangan-buah", shortTitle: "Timbangan Buah", xPct: 72, yPct: 28 },
      { id: "l2-putar-benda", shortTitle: "Putar Benda", xPct: 28, yPct: 25 },
      { id: "l2-aljabar-taman", shortTitle: "Aljabar Taman", xPct: 72, yPct: 22 },
      { id: "l2-tabel-pola-angka", shortTitle: "Tabel Pola Angka", xPct: 28, yPct: 19 },
      { id: "l2-matriks-panah", shortTitle: "Matriks Panah", xPct: 72, yPct: 16 },
      { id: "l2-timbangan-bentuk", shortTitle: "Timbangan Bentuk", xPct: 28, yPct: 12.5 },
      { id: "l2-jejak-panah", shortTitle: "Jejak Panah", xPct: 72, yPct: 9.5 },
      { id: "l2-gerak-grid", shortTitle: "Gerak Grid", xPct: 28, yPct: 7 },
      { id: "l2-putar-bianglala", shortTitle: "Putar Bianglala", xPct: 72, yPct: 4.8 },
      {
        id: "l2-jalur-profesi",
        shortTitle: "Jalur Profesi (Pola & Loop)",
        isBoss: true,
        xPct: 48,
        yPct: 2.5,
      },
    ],
  },
};

export const SAGA_NODE_POSITIONS_ZONA1_MAP: { xPct: number; yPct: number }[] = [
  { xPct: 38, yPct: 90 },
  { xPct: 72, yPct: 74 },
  { xPct: 42, yPct: 62 },
  { xPct: 26, yPct: 52 },
  { xPct: 54, yPct: 44 },
  { xPct: 68, yPct: 35 },
  { xPct: 44, yPct: 29 },
  { xPct: 24, yPct: 24 },
  { xPct: 36, yPct: 18 },
  { xPct: 60, yPct: 17 },
  { xPct: 76, yPct: 12 },
  { xPct: 40, yPct: 11 },
  { xPct: 24, yPct: 8 },
  { xPct: 72, yPct: 8 },
  { xPct: 54, yPct: 6 },
];

export const ZONES: Record<LevelId, ZoneConfig> = {
  1: {
    id: 1,
    badgePill: "LEVEL 1 • ZONA TAMAN HIJAU",
    title: "Taman Hijau: Logika Bermain",
    subtitle: "Kenali tabel kode gambar, cek fakta, negasi, serta aturan DAN & ATAU",
    targetLabel: "🎯 Target Akurasi ≥ 80%",
    badgeName: "Detektif Taman Hijau",
    badgeEmoji: "🏆",
    bgGradient: "from-emerald-50 via-teal-50/90 to-green-100/80",
    roadOuterColor: "#047857",
    roadInnerColor: "#10b981",
    pillBg: "bg-emerald-100",
    pillText: "text-emerald-800",
    tabActiveClass: "bg-emerald-600 text-white shadow-sm",
    svgHeight: 1060,
    nodes: [
      { shortTitle: "Cari Kembaran (==)", ...SAGA_NODE_POSITIONS_ZONA1_MAP[0] },
      { shortTitle: "Dekomposisi Bangun", ...SAGA_NODE_POSITIONS_ZONA1_MAP[1] },
      { shortTitle: "Alat Sekolah: Kode & Logika", ...SAGA_NODE_POSITIONS_ZONA1_MAP[2] },
      { shortTitle: "Fondasi Logika", ...SAGA_NODE_POSITIONS_ZONA1_MAP[3] },
      { shortTitle: "Timbangan Buah", ...SAGA_NODE_POSITIONS_ZONA1_MAP[4] },
      { shortTitle: "Gabung Grid (OR)", ...SAGA_NODE_POSITIONS_ZONA1_MAP[5] },
      { shortTitle: "Koordinat Tabel", ...SAGA_NODE_POSITIONS_ZONA1_MAP[6] },
      { shortTitle: "Radar Koordinat", ...SAGA_NODE_POSITIONS_ZONA1_MAP[7] },
      { shortTitle: "Hitung Objek", ...SAGA_NODE_POSITIONS_ZONA1_MAP[8] },
      { shortTitle: "Detektif Blok", ...SAGA_NODE_POSITIONS_ZONA1_MAP[9] },
      { shortTitle: "Sandi Segitiga", ...SAGA_NODE_POSITIONS_ZONA1_MAP[10] },
      { shortTitle: "Pola Bertumbuh", ...SAGA_NODE_POSITIONS_ZONA1_MAP[11] },
      { shortTitle: "Algoritma Arah", ...SAGA_NODE_POSITIONS_ZONA1_MAP[12] },
      { shortTitle: "Sandi Cuaca", ...SAGA_NODE_POSITIONS_ZONA1_MAP[13] },
      { shortTitle: "Jalan Angka", isBoss: true, ...SAGA_NODE_POSITIONS_ZONA1_MAP[14] },
    ],
  },
  2: {
    id: 2,
    badgePill: "LEVEL 2 • ZONA LEMBAH BIRU",
    title: "Lembah Biru: Kreator Aturan",
    subtitle: "Uji aturan janji Jika–Maka, tebak misteri, dan perbaiki aturan rusak",
    targetLabel: "🎯 Target Akurasi ≥ 80%",
    badgeName: "Arsitek Lembah Biru",
    badgeEmoji: "🧭",
    bgGradient: "from-sky-50 via-cyan-50/90 to-blue-100/80",
    roadOuterColor: "#0369a1",
    roadInnerColor: "#0ea5e9",
    pillBg: "bg-sky-100",
    pillText: "text-sky-800",
    tabActiveClass: "bg-sky-600 text-white shadow-sm",
    svgHeight: 820,
    nodes: [
      { shortTitle: "Parkir Mobil 1–20", xPct: 32, yPct: 88 },
      { shortTitle: "Sandi Mobil Kata", xPct: 72, yPct: 69 },
      { shortTitle: "Sandi Cupcake", xPct: 30, yPct: 50 },
      { shortTitle: "Ukur Panjang", xPct: 70, yPct: 31 },
      { shortTitle: "Jalur Profesi (Pola & Loop)", isBoss: true, xPct: 48, yPct: 12 },
    ],
  },
  3: {
    id: 3,
    badgePill: "LEVEL 3 • ZONA KOTA GALAKSI",
    title: "Kota Galaksi: Logika & Python",
    subtitle: "Hubungkan aturan logika visual dengan kode Python nyata",
    targetLabel: "🎯 Target Akurasi ≥ 80%",
    badgeName: "Kapten Kota Galaksi",
    badgeEmoji: "🚀",
    bgGradient: "from-indigo-50 via-violet-50/90 to-purple-100/80",
    roadOuterColor: "#4338ca",
    roadInnerColor: "#6366f1",
    pillBg: "bg-indigo-100",
    pillText: "text-indigo-800",
    tabActiveClass: "bg-indigo-600 text-white shadow-sm",
    svgHeight: 1120,
    nodes: [
      { shortTitle: "Radar Koordinat (grid[r][c])", xPct: 50, yPct: 92 },
      { shortTitle: "Hitung Objek & Detektif Blok", xPct: 72, yPct: 80 },
      { shortTitle: "Sandi Segitiga & Cuaca (dict)", xPct: 28, yPct: 68 },
      { shortTitle: "Pola Bilangan & Tabel (for loop)", xPct: 72, yPct: 56 },
      { shortTitle: "Tebak Operator & Rantai Angka", xPct: 28, yPct: 44 },
      { shortTitle: "Gelombang & Sinyal", xPct: 72, yPct: 32 },
      { shortTitle: "Ombak & Lompatan", xPct: 28, yPct: 20 },
      { shortTitle: "Boss Akhir Python", isBoss: true, xPct: 50, yPct: 8 },
    ],
  },
};

export function buildSmoothRoadPath(
  positions: { xPct: number; yPct: number }[],
  width = 400,
  height = 820,
): string {
  if (positions.length === 0) return "";
  const pts = positions.map((p) => ({
    x: (p.xPct / 100) * width,
    y: (p.yPct / 100) * height,
  }));

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midY = (curr.y + next.y) / 2;
    d += ` C ${curr.x} ${midY}, ${next.x} ${midY}, ${next.x} ${next.y}`;
  }
  return d;
}
