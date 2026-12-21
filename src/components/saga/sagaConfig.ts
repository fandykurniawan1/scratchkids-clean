import type { LevelId } from "@/data/logicData";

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

export const SAGA_NODE_POSITIONS_ZONA1_MAP: { xPct: number; yPct: number }[] = [
  { xPct: 38, yPct: 90 },
  { xPct: 72, yPct: 74 },
  { xPct: 42, yPct: 58 },
  { xPct: 64, yPct: 31 },
  { xPct: 56, yPct: 10 },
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
      { shortTitle: "Fondasi Logika", ...SAGA_NODE_POSITIONS_ZONA1_MAP[0] },
      { shortTitle: "Kode Alat Sekolah", ...SAGA_NODE_POSITIONS_ZONA1_MAP[1] },
      { shortTitle: "Logika Alat Sekolah", ...SAGA_NODE_POSITIONS_ZONA1_MAP[2] },
      { shortTitle: "Timbangan Buah", ...SAGA_NODE_POSITIONS_ZONA1_MAP[3] },
      { shortTitle: "Jalan Angka", isBoss: true, ...SAGA_NODE_POSITIONS_ZONA1_MAP[4] },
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
      { shortTitle: "Tebak Benda Misterius", ...SAGA_NODE_POSITIONS[0] },
      { shortTitle: "Aturan ATAU + DAN", ...SAGA_NODE_POSITIONS[1] },
      { shortTitle: "Aturan Janji (Implikasi)", ...SAGA_NODE_POSITIONS[2] },
      { shortTitle: "Biimplikasi", ...SAGA_NODE_POSITIONS[3] },
      { shortTitle: "Debugging Aturan Rusak", ...SAGA_NODE_POSITIONS[4] },
      { shortTitle: "Boss Lembah", isBoss: true, ...SAGA_NODE_POSITIONS[5] },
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
    svgHeight: 820,
    nodes: [
      { shortTitle: "Dictionary Python", ...SAGA_NODE_POSITIONS[0] },
      { shortTitle: "Operator not & !=", ...SAGA_NODE_POSITIONS[1] },
      { shortTitle: "Operator and / or", ...SAGA_NODE_POSITIONS[2] },
      { shortTitle: "Tabel Kebenaran", ...SAGA_NODE_POSITIONS[3] },
      { shortTitle: "Kontraposisi", ...SAGA_NODE_POSITIONS[4] },
      { shortTitle: "Boss Akhir Python", isBoss: true, ...SAGA_NODE_POSITIONS[5] },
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
