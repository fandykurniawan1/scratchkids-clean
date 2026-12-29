import { useState } from "react";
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
  Star,
  Trophy,
  X,
} from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { RakitBangunBonusGame } from "@/components/RakitBangunBonusGame";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

const DECOMPOSE_CONFETTI_COLORS = [
  "#10b981",
  "#fbbf24",
  "#6366f1",
  "#f472b6",
  "#38bdf8",
  "#fb923c",
];

interface DekomposisiBangunMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onMarkCompleted?: () => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type ShapePieceKind =
  | "rect"
  | "square"
  | "half-oval"
  | "triangle"
  | "circle"
  | "half-circle"
  | "two-triangles"
  | "two-circles"
  | "heart"
  | "star"
  | "diamond";

interface ShapePart {
  kind: ShapePieceKind;
  fill: string;
  label: string;
}

type VehicleKind = "submarine" | "helicopter" | "plane" | "dark-car" | "train" | "pink-pickup";

interface DecomposeOption {
  id: "a" | "b" | "c";
  parts?: ShapePart[];
  countPairs?: { kind: ShapePieceKind; label: string; count: number }[];
  robotVariant?: "square-antenna" | "flipped-arms" | "exact";
  duoVariant?: "no-flower" | "with-flower" | "flipped-no-flower";
  pirateVariant?: "no-tail" | "exact" | "no-hook";
  treesVariant?: "exact" | "wrong-bushy" | "wrong-tall";
  objectChoice?: "blue-book" | "soccer-ball" | "yellow-car";
  quadrantLetters?: [string, string, string, string]; // [TL, TR, BL, BR]
  lineMergeVariant?: "x-vertical" | "x-plus" | "x-horizontal";
}

interface CountTableEntry {
  kind: ShapePieceKind;
  label: string;
  value: number | null;
  solvedValue?: number;
}

interface DecomposeQuestion {
  id: string;
  title: string;
  caption: string;
  subCaption?: string;
  hint: string;
  wrongHints?: Partial<Record<"a" | "b" | "c", string>>;
  pythonToast: string;
  countTable?: CountTableEntry[];
  vehicleDecode?: {
    legend: { letter: string; vehicle: VehicleKind; label: string }[];
    sequence: { letter: string; vehicle: VehicleKind; label: string }[];
  };
  quadrantPuzzle?: {
    legend: { letter: string; hex: string; label: string }[];
    quadrants: [string, string, string, string]; // [TL, TR, BL, BR] hex colors
    letters: [string, string, string, string]; // [TL, TR, BL, BR] letters
  };
  lineMergePuzzle?: boolean;
  correctOptionId: "a" | "b" | "c";
  options: DecomposeOption[];
}

const QUESTIONS: DecomposeQuestion[] = [
  {
    id: "dec-1",
    title: "Gambar 1",
    caption:
      "Gambar 1 terdiri dari: persegi panjang kuning, persegi oranye, dan setengah oval merah.",
    hint: "Periksa warnanya: persegi oranye, setengah oval merah, dan persegi panjang kuning!",
    pythonToast: 'gambar_1 = ["kuning", "oranye", "merah"] ✓',
    correctOptionId: "a",
    options: [
      {
        id: "a",
        parts: [
          { kind: "square", fill: "#ff8a45", label: "Persegi oranye" },
          { kind: "half-oval", fill: "#ef5347", label: "Setengah oval merah" },
          { kind: "rect", fill: "#ffd95a", label: "Persegi panjang kuning" },
        ],
      },
      {
        id: "b",
        parts: [
          { kind: "square", fill: "#ef5347", label: "Persegi merah" },
          { kind: "half-oval", fill: "#ff8a45", label: "Setengah oval oranye" },
          { kind: "rect", fill: "#a855f7", label: "Persegi panjang ungu" },
        ],
      },
      {
        id: "c",
        parts: [
          { kind: "square", fill: "#ff8a45", label: "Persegi oranye" },
          { kind: "half-oval", fill: "#f472b6", label: "Setengah oval pink" },
          { kind: "rect", fill: "#3b82f6", label: "Persegi panjang biru" },
        ],
      },
    ],
  },
  {
    id: "dec-2",
    title: "Rumah Sederhana",
    caption:
      "Rumah Sederhana terdiri dari: segitiga atap merah, persegi dinding krem, dan persegi panjang pintu cokelat.",
    hint: "Cari atap segitiga merah, dinding persegi krem, dan pintu cokelat!",
    pythonToast: 'rumah = ["atap_merah", "dinding_krem", "pintu_cokelat"] ✓',
    correctOptionId: "b",
    options: [
      {
        id: "a",
        parts: [
          { kind: "triangle", fill: "#3b82f6", label: "Atap biru" },
          { kind: "square", fill: "#fef3c7", label: "Dinding krem" },
          { kind: "rect", fill: "#92400e", label: "Pintu cokelat" },
        ],
      },
      {
        id: "b",
        parts: [
          { kind: "triangle", fill: "#ef5347", label: "Atap merah" },
          { kind: "square", fill: "#fef3c7", label: "Dinding krem" },
          { kind: "rect", fill: "#92400e", label: "Pintu cokelat" },
        ],
      },
      {
        id: "c",
        parts: [
          { kind: "triangle", fill: "#ef5347", label: "Atap merah" },
          { kind: "circle", fill: "#fef3c7", label: "Lingkaran krem" },
          { kind: "rect", fill: "#22c55e", label: "Pintu hijau" },
        ],
      },
    ],
  },
  {
    id: "dec-3",
    title: "Gambar 3",
    caption:
      "Gambar 3 terdiri dari: bintang hijau, lingkaran merah muda, dan hati biru.",
    subCaption: "Kali ini pilihan jawaban ditampilkan dalam bentuk bayangan abu-abu!",
    hint: "Perhatikan bentuk di dalam hati — apakah ada segitiga atau belah ketupat?",
    pythonToast: 'bentuk_gambar_3 == ["hati", "lingkaran", "bintang"] ✓',
    correctOptionId: "a",
    options: [
      {
        id: "a",
        parts: [
          { kind: "heart", fill: "#737373", label: "Bayangan hati" },
          { kind: "circle", fill: "#737373", label: "Bayangan lingkaran" },
          { kind: "star", fill: "#737373", label: "Bayangan bintang" },
        ],
      },
      {
        id: "b",
        parts: [
          { kind: "heart", fill: "#737373", label: "Bayangan hati" },
          { kind: "triangle", fill: "#737373", label: "Bayangan segitiga" },
          { kind: "circle", fill: "#737373", label: "Bayangan lingkaran" },
        ],
      },
      {
        id: "c",
        parts: [
          { kind: "heart", fill: "#737373", label: "Bayangan hati" },
          { kind: "diamond", fill: "#737373", label: "Bayangan belah ketupat" },
          { kind: "star", fill: "#737373", label: "Bayangan bintang" },
        ],
      },
    ],
  },
  {
    id: "dec-4",
    title: "Gambar 4 • Hitung Bangun",
    caption: "Hitung jumlah bangun datar persegi dan lingkaran pada gambar di samping!",
    hint: "Ingat! Lingkaran ungu di atas ikut dihitung bersama 2 roda oranye.",
    pythonToast: 'hitung = {"persegi": 2, "lingkaran": 3} ✓',
    countTable: [
      { kind: "triangle", label: "Segitiga", value: 1 },
      { kind: "rect", label: "Persegi panjang", value: 1 },
      { kind: "square", label: "Persegi", value: null, solvedValue: 2 },
      { kind: "circle", label: "Lingkaran", value: null, solvedValue: 3 },
    ],
    correctOptionId: "a",
    options: [
      {
        id: "a",
        countPairs: [
          { kind: "square", label: "Persegi", count: 2 },
          { kind: "circle", label: "Lingkaran", count: 3 },
        ],
      },
      {
        id: "b",
        countPairs: [
          { kind: "square", label: "Persegi", count: 3 },
          { kind: "circle", label: "Lingkaran", count: 2 },
        ],
      },
      {
        id: "c",
        countPairs: [
          { kind: "square", label: "Persegi", count: 2 },
          { kind: "circle", label: "Lingkaran", count: 4 },
        ],
      },
    ],
  },
  {
    id: "dec-5",
    title: "Gambar 5 • Hitung Bangun Roket",
    caption:
      "Hitung jumlah bangun datar segitiga dan lingkaran pada gambar roket di samping!",
    hint: "Hitung semua segitiga: moncong biru di atas, 2 sirip abu-abu di samping, dan 2 kaki cokelat di bawah!",
    pythonToast: 'hitung = {"segitiga": 5, "lingkaran": 2} ✓',
    countTable: [
      { kind: "rect", label: "Persegi panjang", value: 1 },
      { kind: "triangle", label: "Segitiga", value: null, solvedValue: 5 },
      { kind: "circle", label: "Lingkaran", value: null, solvedValue: 2 },
    ],
    correctOptionId: "c",
    options: [
      {
        id: "a",
        countPairs: [
          { kind: "triangle", label: "Segitiga", count: 3 },
          { kind: "circle", label: "Lingkaran", count: 2 },
        ],
      },
      {
        id: "b",
        countPairs: [
          { kind: "triangle", label: "Segitiga", count: 4 },
          { kind: "circle", label: "Lingkaran", count: 2 },
        ],
      },
      {
        id: "c",
        countPairs: [
          { kind: "triangle", label: "Segitiga", count: 5 },
          { kind: "circle", label: "Lingkaran", count: 2 },
        ],
      },
    ],
  },
  {
    id: "dec-6",
    title: "Gambar 6 • Bayangan Robot",
    caption:
      "Pilih bayangan yang paling tepat untuk gambar robot di samping! Perhatikan bentuk antena dan posisi tangannya dengan teliti.",
    hint: "Perhatikan ujung antena bulat dan tangan di sisi kanan yang terangkat ke atas!",
    wrongHints: {
      a: "Perhatikan ujung antenanya — bulat atau kotak?",
      b: "Perhatikan sisi tangan yang melambai ke atas!",
    },
    pythonToast: 'bayangan_robot == "c"  # antena bulat & tangan kanan atas',
    correctOptionId: "c",
    options: [
      { id: "a", robotVariant: "square-antenna" },
      { id: "b", robotVariant: "flipped-arms" },
      { id: "c", robotVariant: "exact" },
    ],
  },
  {
    id: "dec-7",
    title: "Gambar 7 • Bayangan Lingkaran & Segitiga",
    caption:
      "Pilih bayangan yang paling tepat! Perhatikan posisi tangan dan apakah ada bunga yang dipegang.",
    hint: "Lingkaran mengangkat tangan kanan sambil memegang bunga bertangkai dengan 2 daun!",
    wrongHints: {
      a: "Ada sesuatu yang dipegang lingkaran — coba cek lagi!",
      c: "Perhatikan arah tangan lingkaran dan bunga yang dipegangnya.",
    },
    pythonToast: 'bayangan_7 == "b"  # ada bunga di tangan kanan',
    correctOptionId: "b",
    options: [
      { id: "a", duoVariant: "no-flower" },
      { id: "b", duoVariant: "with-flower" },
      { id: "c", duoVariant: "flipped-no-flower" },
    ],
  },
  {
    id: "dec-8",
    title: "Gambar 8 • Bayangan Monyet Bajak Laut",
    caption:
      "Pilih bayangan yang paling tepat untuk monyet bajak laut di samping! Perhatikan kail di tangannya dan ekornya.",
    hint: "Monyet bajak laut memegang kail di tangan kiri dan memiliki ekor melengkung ke kanan!",
    wrongHints: {
      a: "Perhatikan bagian belakangnya — ke mana ekornya?",
      c: "Perhatikan tangan kirinya — di mana kail bajak lautnya?",
    },
    pythonToast: 'bayangan_8 == "b"  # punya kail & ekor',
    correctOptionId: "b",
    options: [
      { id: "a", pirateVariant: "no-tail" },
      { id: "b", pirateVariant: "exact" },
      { id: "c", pirateVariant: "no-hook" },
    ],
  },
  {
    id: "dec-9",
    title: "Gambar 9 • Siluet Pohon Diputar",
    caption:
      "Perhatikan bentuk 3 siluet putih yang diputar! Kelompok pohon manakah yang paling tepat?",
    hint: "Perhatikan bentuk daun pohon berkelopak 5 dan batang yang melebar di bawah!",
    pythonToast: 'siluet_pohon == "a"  # oval, kelopak-5, cemara',
    correctOptionId: "a",
    options: [
      { id: "a", treesVariant: "exact" },
      { id: "b", treesVariant: "wrong-bushy" },
      { id: "c", treesVariant: "wrong-tall" },
    ],
  },
  {
    id: "dec-10",
    title: "Gambar 10 • Kode Simbol Kendaraan",
    caption:
      "Terjemahkan kode kendaraan menjadi huruf menggunakan tabel di atas, lalu pilih gambar yang sesuai!",
    hint: "Cocokkan tiap gambar kendaraan dengan huruf di tabel atas: B-O-L-A!",
    pythonToast: 'decode(simbol) == "BOLA" ✓',
    vehicleDecode: {
      legend: [
        { letter: "B", vehicle: "submarine", label: "Kapal selam kuning" },
        { letter: "O", vehicle: "helicopter", label: "Helikopter ungu muda" },
        { letter: "N", vehicle: "plane", label: "Pesawat oranye" },
        { letter: "A", vehicle: "dark-car", label: "Mobil biru tua" },
        { letter: "I", vehicle: "train", label: "Kereta api biru" },
        { letter: "L", vehicle: "pink-pickup", label: "Mobil pikap pink" },
      ],
      sequence: [
        { letter: "B", vehicle: "submarine", label: "Kapal selam kuning" },
        { letter: "O", vehicle: "helicopter", label: "Helikopter ungu muda" },
        { letter: "L", vehicle: "pink-pickup", label: "Mobil pikap pink" },
        { letter: "A", vehicle: "dark-car", label: "Mobil biru tua" },
      ],
    },
    correctOptionId: "b",
    options: [
      { id: "a", objectChoice: "blue-book" },
      { id: "b", objectChoice: "soccer-ball" },
      { id: "c", objectChoice: "yellow-car" },
    ],
  },
  {
    id: "dec-11",
    title: "Gambar 11 • Kode Warna 4 Kuadran",
    caption:
      "Ubah setiap warna pada lingkaran menjadi huruf sesuai kode di atas, lalu pilih jawaban yang tepat!",
    hint: "Cocokkan tiap warna dengan lingkaran legenda di atas: kuning = b, biru = a.",
    wrongHints: {
      a: "Hati-hati! Cek bagian bawah: kiri hijau = d, kanan pink = c.",
      c: "Cocokkan tiap warna dengan lingkaran legenda di atas: kuning = b, biru = a.",
    },
    pythonToast: 'encode = [["b", "a"], ["d", "c"]] ✓',
    quadrantPuzzle: {
      legend: [
        { letter: "a", hex: "#93c9ff", label: "Biru pastel" },
        { letter: "b", hex: "#ffe680", label: "Kuning pastel" },
        { letter: "c", hex: "#f1b3dc", label: "Pink pastel" },
        { letter: "d", hex: "#74be74", label: "Hijau" },
      ],
      quadrants: ["#ffe680", "#93c9ff", "#74be74", "#f1b3dc"],
      letters: ["b", "a", "d", "c"],
    },
    correctOptionId: "b",
    options: [
      { id: "a", quadrantLetters: ["b", "a", "c", "d"] },
      { id: "b", quadrantLetters: ["b", "a", "d", "c"] },
      { id: "c", quadrantLetters: ["c", "b", "a", "d"] },
    ],
  },
  {
    id: "dec-12",
    title: "Gambar 12 • Penggabungan Garis",
    caption: "Gabungkan kedua objek di atas! Gambar manakah hasil penggabungannya?",
    hint: "Gabungkan garis silang X dengan garis tegak dan mendatar dari tanda +!",
    wrongHints: {
      a: "Garis mendatar dari tanda + belum ikut tergabung!",
      c: "Garis tegak dari tanda + belum ikut tergabung!",
    },
    pythonToast: 'gabung(kotak_X, tanda_plus) == "b" ✓',
    lineMergePuzzle: true,
    correctOptionId: "b",
    options: [
      { id: "a", lineMergeVariant: "x-vertical" },
      { id: "b", lineMergeVariant: "x-plus" },
      { id: "c", lineMergeVariant: "x-horizontal" },
    ],
  },
];

function MainPictureSvg({ questionId }: { questionId: string }) {
  if (questionId === "dec-1") {
    return (
      <svg viewBox="0 0 180 120" className="h-28 w-44 drop-shadow-sm" aria-label="Gambar 1">
        {/* Kiri atas: setengah oval merah */}
        <path
          d="M28 54 A30 24 0 0 1 88 54 Z"
          fill="#ef5347"
          stroke="#1e293b"
          strokeWidth="2.5"
        />
        {/* Kanan atas: persegi oranye */}
        <rect
          x="100"
          y="16"
          width="44"
          height="44"
          rx="4"
          fill="#ff8a45"
          stroke="#1e293b"
          strokeWidth="2.5"
        />
        {/* Bawah: persegi panjang kuning */}
        <rect
          x="24"
          y="64"
          width="132"
          height="38"
          rx="5"
          fill="#ffd95a"
          stroke="#1e293b"
          strokeWidth="2.5"
        />
      </svg>
    );
  }

  if (questionId === "dec-2") {
    return (
      <svg viewBox="0 0 180 120" className="h-28 w-44 drop-shadow-sm" aria-label="Rumah Sederhana">
        <polygon
          points="90,12 36,56 144,56"
          fill="#ef5347"
          stroke="#1e293b"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="48"
          y="56"
          width="84"
          height="52"
          rx="3"
          fill="#fef3c7"
          stroke="#1e293b"
          strokeWidth="2.5"
        />
        <rect
          x="78"
          y="74"
          width="24"
          height="34"
          rx="2"
          fill="#92400e"
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      </svg>
    );
  }

  if (questionId === "dec-3") {
    return (
      <svg viewBox="0 0 180 120" className="h-28 w-44 drop-shadow-sm" aria-label="Gambar 3">
        {/* Lapisan luar: hati biru pastel */}
        <path
          d="M90 108 C90 108 32 76 32 41 C32 23 47 12 64 12 C76 12 85 19 90 27 C95 19 104 12 116 12 C133 12 148 23 148 41 C148 76 90 108 90 108 Z"
          fill="#b7daf9"
          stroke="#1e293b"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Lapisan tengah: lingkaran merah muda */}
        <circle cx="90" cy="54" r="24" fill="#f8cdc4" stroke="#1e293b" strokeWidth="2.2" />
        {/* Lapisan dalam: bintang hijau */}
        <polygon
          points="90,35 95,47 108,48 98,56 101,69 90,62 79,69 82,56 72,48 85,47"
          fill="#3db895"
          stroke="#1e293b"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (questionId === "dec-4") {
    return (
      <svg viewBox="0 0 180 124" className="h-28 w-44 drop-shadow-sm" aria-label="Gambar 4">
        {/* 2 persegi hijau berdampingan di tengah */}
        <rect
          x="56"
          y="36"
          width="32"
          height="32"
          rx="3"
          fill="#3f7d32"
          stroke="#1e293b"
          strokeWidth="2.3"
        />
        <rect
          x="92"
          y="36"
          width="32"
          height="32"
          rx="3"
          fill="#3f7d32"
          stroke="#1e293b"
          strokeWidth="2.3"
        />
        {/* 1 segitiga biru-toska di paling atas (di antara 2 persegi hijau) */}
        <polygon
          points="90,10 72,38 108,38"
          fill="#00a6c7"
          stroke="#1e293b"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* 1 persegi panjang merah muda sebagai badan bawah */}
        <rect
          x="32"
          y="70"
          width="116"
          height="26"
          rx="4"
          fill="#ec737f"
          stroke="#1e293b"
          strokeWidth="2.3"
        />
        {/* 1 lingkaran ungu pastel di kiri atas persegi panjang */}
        <circle cx="44" cy="58" r="11" fill="#9e738f" stroke="#1e293b" strokeWidth="2.2" />
        {/* 2 lingkaran oranye sebagai roda di bawah badan */}
        <circle cx="56" cy="106" r="11" fill="#e88446" stroke="#1e293b" strokeWidth="2.2" />
        <circle cx="124" cy="106" r="11" fill="#e88446" stroke="#1e293b" strokeWidth="2.2" />
      </svg>
    );
  }

  if (questionId === "dec-5") {
    return (
      <svg viewBox="0 0 180 128" className="h-28 w-44 drop-shadow-sm" aria-label="Gambar 5 Roket">
        {/* 2 segitiga abu-abu sebagai sirip kiri dan kanan */}
        <polygon
          points="70,68 44,96 70,96"
          fill="#b5b5b5"
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon
          points="110,68 136,96 110,96"
          fill="#b5b5b5"
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* 2 segitiga cokelat sebagai pendorong/kaki di bawah badan roket */}
        <polygon
          points="78,96 68,118 88,118"
          fill="#965a3c"
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon
          points="102,96 92,118 112,118"
          fill="#965a3c"
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* 1 persegi panjang merah-oranye sebagai badan roket */}
        <rect
          x="70"
          y="38"
          width="40"
          height="58"
          rx="4"
          fill="#c9491a"
          stroke="#1e293b"
          strokeWidth="2.4"
        />
        {/* 1 segitiga biru muda sebagai moncong atas */}
        <polygon
          points="90,8 68,38 112,38"
          fill="#60c3e8"
          stroke="#1e293b"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* 2 lingkaran kuning tersusun vertikal sebagai jendela */}
        <circle cx="90" cy="56" r="9" fill="#fce05c" stroke="#1e293b" strokeWidth="2" />
        <circle cx="90" cy="79" r="9" fill="#fce05c" stroke="#1e293b" strokeWidth="2" />
      </svg>
    );
  }

  if (questionId === "dec-6") {
    return (
      <svg viewBox="0 0 180 144" className="h-32 w-44 drop-shadow-sm" aria-label="Robot Kuning Ceria">
        {/* Antena bulat */}
        <line x1="90" y1="24" x2="90" y2="12" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
        <circle cx="90" cy="10" r="5.5" fill="#fb923c" stroke="#1e293b" strokeWidth="2" />
        {/* Telinga setengah lingkaran kiri & kanan */}
        <path d="M58 34 A7 9 0 0 0 58 50 Z" fill="#f59e0b" stroke="#1e293b" strokeWidth="2" />
        <path d="M122 34 A7 9 0 0 1 122 50 Z" fill="#f59e0b" stroke="#1e293b" strokeWidth="2" />
        {/* Kepala kotak kuning */}
        <rect x="58" y="24" width="64" height="36" rx="7" fill="#ffc107" stroke="#1e293b" strokeWidth="2.3" />
        {/* Mata, hidung segitiga, mulut putih */}
        <circle cx="76" cy="37" r="4.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.8" />
        <circle cx="76" cy="37" r="2" fill="#1e293b" />
        <circle cx="104" cy="37" r="4.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.8" />
        <circle cx="104" cy="37" r="2" fill="#1e293b" />
        <polygon points="90,39 86,45 94,45" fill="#fb923c" stroke="#1e293b" strokeWidth="1.4" />
        <rect x="76" y="49" width="28" height="6" rx="2" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
        {/* Tangan kiri turun ke bawah */}
        <path d="M58 72 L40 94" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
        <path d="M58 72 L40 94" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="4 3" />
        <circle cx="38" cy="96" r="6" fill="#ffc107" stroke="#1e293b" strokeWidth="2" />
        {/* Tangan kanan terangkat ke atas */}
        <path d="M122 72 L142 48" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
        <path d="M122 72 L142 48" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="4 3" />
        <circle cx="144" cy="46" r="6" fill="#ffc107" stroke="#1e293b" strokeWidth="2" />
        {/* Badan kotak kuning */}
        <rect x="60" y="64" width="60" height="44" rx="7" fill="#ffc107" stroke="#1e293b" strokeWidth="2.3" />
        {/* 4 tombol warna-warni */}
        <circle cx="72" cy="74" r="3.5" fill="#f472b6" stroke="#1e293b" strokeWidth="1.3" />
        <circle cx="84" cy="74" r="3.5" fill="#38bdf8" stroke="#1e293b" strokeWidth="1.3" />
        <circle cx="96" cy="74" r="3.5" fill="#4ade80" stroke="#1e293b" strokeWidth="1.3" />
        <circle cx="108" cy="74" r="3.5" fill="#ef4444" stroke="#1e293b" strokeWidth="1.3" />
        {/* Layar putih */}
        <rect x="70" y="83" width="40" height="17" rx="3" fill="#ffffff" stroke="#1e293b" strokeWidth="1.8" />
        {/* Dua kaki dengan alas kaki datar */}
        <rect x="71" y="108" width="12" height="18" rx="3" fill="#f59e0b" stroke="#1e293b" strokeWidth="2" />
        <rect x="66" y="124" width="20" height="8" rx="3" fill="#475569" stroke="#1e293b" strokeWidth="2" />
        <rect x="97" y="108" width="12" height="18" rx="3" fill="#f59e0b" stroke="#1e293b" strokeWidth="2" />
        <rect x="94" y="124" width="20" height="8" rx="3" fill="#475569" stroke="#1e293b" strokeWidth="2" />
      </svg>
    );
  }

  if (questionId === "dec-7") {
    return (
      <svg viewBox="0 0 210 132" className="h-32 w-52 drop-shadow-sm" aria-label="Karakter Lingkaran dan Segitiga">
        {/* KIRI: Lingkaran Kuning */}
        {/* Kaki & boot kuning */}
        <line x1="48" y1="88" x2="46" y2="112" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="37" y="110" width="14" height="8" rx="3" fill="#ffd600" stroke="#1e293b" strokeWidth="2" />
        <line x1="68" y1="88" x2="70" y2="112" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="65" y="110" width="14" height="8" rx="3" fill="#ffd600" stroke="#1e293b" strokeWidth="2" />
        {/* Tangan kiri turun ke bawah */}
        <path d="M30 62 Q18 76 22 88" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        {/* Tangan kanan terangkat memegang bunga */}
        <path d="M84 56 Q96 42 94 28" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        {/* Bunga pink bertangkai hijau + 2 daun */}
        <line x1="94" y1="32" x2="94" y2="16" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="89" cy="24" rx="4" ry="2.2" transform="rotate(-25 89 24)" fill="#22c55e" stroke="#1e293b" strokeWidth="1" />
        <ellipse cx="99" cy="23" rx="4" ry="2.2" transform="rotate(25 99 23)" fill="#22c55e" stroke="#1e293b" strokeWidth="1" />
        <circle cx="94" cy="12" r="7" fill="#f46c63" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="94" cy="12" r="2.6" fill="#fde047" />
        {/* Badan lingkaran */}
        <circle cx="58" cy="60" r="30" fill="#ffd600" stroke="#1e293b" strokeWidth="2.4" />
        {/* Mata, alis, mulut */}
        <path d="M44 43 Q48 39 53 43" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M63 43 Q68 39 72 43" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="48" cy="52" r="5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="49" cy="52" r="2.3" fill="#1e293b" />
        <circle cx="68" cy="52" r="5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="67" cy="52" r="2.3" fill="#1e293b" />
        <path d="M49 65 Q58 77 67 65 Z" fill="#991b1b" stroke="#1e293b" strokeWidth="1.6" />
        <ellipse cx="58" cy="71" rx="4.5" ry="2.4" fill="#ef4444" />

        {/* KANAN: Segitiga Hijau */}
        {/* Kaki & boot hijau */}
        <line x1="142" y1="90" x2="140" y2="112" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="131" y="110" width="14" height="8" rx="3" fill="#009900" stroke="#1e293b" strokeWidth="2" />
        <line x1="164" y1="90" x2="166" y2="112" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="161" y="110" width="14" height="8" rx="3" fill="#009900" stroke="#1e293b" strokeWidth="2" />
        {/* Kedua tangan terangkat ke atas */}
        <path d="M134 62 Q122 44 124 30" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        <path d="M172 62 Q184 44 182 30" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        {/* Badan segitiga */}
        <polygon points="153,24 120,90 186,90" fill="#009900" stroke="#1e293b" strokeWidth="2.4" strokeLinejoin="round" />
        {/* Mata, alis, mulut */}
        <path d="M141 51 Q145 47 149 51" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M157 51 Q161 47 165 51" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="145" cy="60" r="4.8" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="146" cy="60" r="2.2" fill="#1e293b" />
        <circle cx="161" cy="60" r="4.8" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="160" cy="60" r="2.2" fill="#1e293b" />
        <path d="M145 73 Q153 84 161 73 Z" fill="#991b1b" stroke="#1e293b" strokeWidth="1.6" />
        <ellipse cx="153" cy="78" rx="4.2" ry="2.2" fill="#ef4444" />
      </svg>
    );
  }

  if (questionId === "dec-8") {
    return (
      <svg viewBox="0 0 180 144" className="h-32 w-44 drop-shadow-sm" aria-label="Monyet Bajak Laut">
        {/* Ekor melengkung ke kanan */}
        <path
          d="M112 96 Q146 92 146 68 Q146 56 135 58"
          fill="none"
          stroke="#9a5b25"
          strokeWidth="7"
          strokeLinecap="round"
        />
        {/* Telinga bulat kiri & kanan */}
        <circle cx="60" cy="48" r="9" fill="#9a5b25" stroke="#1e293b" strokeWidth="2" />
        <circle cx="60" cy="48" r="4.5" fill="#f7cfb0" />
        <circle cx="116" cy="48" r="9" fill="#9a5b25" stroke="#1e293b" strokeWidth="2" />
        <circle cx="116" cy="48" r="4.5" fill="#f7cfb0" />
        {/* Kaki kiri lurus & kaki kanan menekuk ke kanan-bawah */}
        <path d="M78 106 L74 132" stroke="#9a5b25" strokeWidth="10" strokeLinecap="round" />
        <ellipse cx="72" cy="134" rx="8" ry="4.5" fill="#f7cfb0" stroke="#1e293b" strokeWidth="1.8" />
        <path d="M100 106 L116 118 L112 132" fill="none" stroke="#9a5b25" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="114" cy="134" rx="8" ry="4.5" fill="#f7cfb0" stroke="#1e293b" strokeWidth="1.8" />
        {/* Tangan kiri memegang kail bajak laut */}
        <path d="M68 78 L46 72" stroke="#9a5b25" strokeWidth="9" strokeLinecap="round" />
        <rect x="38" y="65" width="9" height="14" rx="3" fill="#f2c14e" stroke="#1e293b" strokeWidth="1.8" />
        <path d="M38 72 C24 72 22 54 34 52 C40 51 42 57 38 60" fill="none" stroke="#a0a4a8" strokeWidth="4" strokeLinecap="round" />
        {/* Tangan kanan terbuka melambai */}
        <path d="M108 78 L130 62" stroke="#9a5b25" strokeWidth="9" strokeLinecap="round" />
        <circle cx="132" cy="60" r="6" fill="#f7cfb0" stroke="#1e293b" strokeWidth="1.8" />
        {/* Badan dengan baju garis-garis biru tua & putih */}
        <rect x="68" y="70" width="40" height="40" rx="12" fill="#1e3a8a" stroke="#1e293b" strokeWidth="2.2" />
        <rect x="70" y="79" width="36" height="5" fill="#ffffff" />
        <rect x="70" y="90" width="36" height="5" fill="#ffffff" />
        <rect x="70" y="101" width="36" height="4" fill="#ffffff" />
        {/* Kepala monyet */}
        <circle cx="88" cy="48" r="24" fill="#9a5b25" stroke="#1e293b" strokeWidth="2.2" />
        {/* Wajah krem */}
        <ellipse cx="88" cy="54" rx="17" ry="13" fill="#f7cfb0" />
        <circle cx="79" cy="45" r="7" fill="#f7cfb0" />
        <circle cx="97" cy="45" r="7" fill="#f7cfb0" />
        {/* Mata kiri, penutup mata kanan, pipi pink, senyum */}
        <circle cx="79" cy="45" r="3" fill="#1e293b" />
        <line x1="70" y1="36" x2="108" y2="50" stroke="#111111" strokeWidth="2.4" />
        <circle cx="97" cy="45" r="5.5" fill="#111111" />
        <circle cx="74" cy="54" r="3.5" fill="#f472b6" opacity="0.7" />
        <circle cx="102" cy="54" r="3.5" fill="#f472b6" opacity="0.7" />
        <path d="M81 58 Q88 64 95 58" fill="none" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
        {/* Topi bajak laut hitam + lambang tengkorak */}
        <path d="M56 32 Q88 10 120 32 Q104 38 72 38 Z" fill="#111111" stroke="#1e293b" strokeWidth="2" />
        <circle cx="88" cy="24" r="4.5" fill="#ffffff" />
        <rect x="85.5" y="27" width="5" height="3" rx="1" fill="#ffffff" />
      </svg>
    );
  }

  // Gambar 9: 3 siluet putih pohon yang diputar di atas persegi panjang kuning pastel
  return (
    <svg viewBox="0 0 220 132" className="h-32 w-56 drop-shadow-sm" aria-label="Siluet Pohon Diputar">
      <rect x="4" y="4" width="212" height="124" rx="16" fill="#ffe58f" stroke="#f59e0b" strokeWidth="2" />

      {/* Kiri bawah (miring ke kanan): cemara runcing berundak */}
      <g transform="translate(46 78) rotate(22)">
        <rect x="-4" y="14" width="8" height="16" rx="2" fill="#ffffff" />
        <polygon points="0,-32 -18,-6 18,-6" fill="#ffffff" strokeLinejoin="round" />
        <polygon points="0,-16 -22,14 22,14" fill="#ffffff" strokeLinejoin="round" />
        <text x="0" y="6" textAnchor="middle" fill="#b45309" fontSize="11" fontWeight="bold">?</text>
      </g>

      {/* Tengah atas (terbalik): pohon oval dengan batang menghadap atas */}
      <g transform="translate(110 46) rotate(180)">
        <rect x="-3" y="12" width="6" height="22" rx="2" fill="#ffffff" />
        <ellipse cx="0" cy="-6" rx="16" ry="24" fill="#ffffff" />
        <text x="0" y="-2" textAnchor="middle" fill="#b45309" fontSize="11" fontWeight="bold" transform="rotate(180 0 -5)">?</text>
      </g>

      {/* Kanan bawah (rebah ke kanan): pohon berkelopak 5 bulat + batang melebar */}
      <g transform="translate(168 78) rotate(85)">
        <path d="M-4 10 L-8 30 L8 30 L4 10 Z" fill="#ffffff" />
        <circle cx="0" cy="-16" r="10" fill="#ffffff" />
        <circle cx="-12" cy="-7" r="9.5" fill="#ffffff" />
        <circle cx="12" cy="-7" r="9.5" fill="#ffffff" />
        <circle cx="-8" cy="6" r="9.5" fill="#ffffff" />
        <circle cx="8" cy="6" r="9.5" fill="#ffffff" />
        <text x="0" y="-1" textAnchor="middle" fill="#b45309" fontSize="11" fontWeight="bold">?</text>
      </g>
    </svg>
  );
}

function PartPieceSvg({ part }: { part: ShapePart }) {
  return (
    <svg viewBox="0 0 56 44" className="h-9 w-12 shrink-0" aria-label={part.label}>
      {part.kind === "rect" && (
        <rect
          x="4"
          y="10"
          width="48"
          height="24"
          rx="4"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {part.kind === "square" && (
        <rect
          x="13"
          y="7"
          width="30"
          height="30"
          rx="4"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {part.kind === "half-oval" && (
        <path
          d="M8 32 A20 18 0 0 1 48 32 Z"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {part.kind === "half-circle" && (
        <path
          d="M10 32 A18 18 0 0 1 46 32 Z"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
        />
      )}
      {part.kind === "triangle" && (
        <polygon
          points="28,6 48,36 8,36"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {part.kind === "circle" && (
        <circle cx="28" cy="22" r="15" fill={part.fill} stroke="#1e293b" strokeWidth="2.2" />
      )}
      {part.kind === "two-triangles" && (
        <>
          <polygon
            points="16,10 26,34 6,34"
            fill={part.fill}
            stroke="#1e293b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points="40,10 50,34 30,34"
            fill={part.fill}
            stroke="#1e293b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      )}
      {part.kind === "two-circles" && (
        <>
          <circle cx="17" cy="22" r="9" fill={part.fill} stroke="#1e293b" strokeWidth="2" />
          <circle cx="39" cy="22" r="9" fill={part.fill} stroke="#1e293b" strokeWidth="2" />
        </>
      )}
      {part.kind === "heart" && (
        <path
          d="M28 38 C28 38 10 27 10 15 C10 9 15 5 20 5 C24 5 27 8 28 11 C29 8 32 5 36 5 C41 5 46 9 46 15 C46 27 28 38 28 38 Z"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {part.kind === "star" && (
        <polygon
          points="28,5 33,16 45,17 36,25 38,37 28,31 18,37 20,25 11,17 23,16"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {part.kind === "diamond" && (
        <polygon
          points="28,5 46,22 28,39 10,22"
          fill={part.fill}
          stroke="#1e293b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function RobotSilhouetteSvg({
  variant,
}: {
  variant: "square-antenna" | "flipped-arms" | "exact";
}) {
  const fill = "#111111";
  const leftUp = variant === "flipped-arms";
  const rightUp = variant !== "flipped-arms";

  return (
    <svg viewBox="0 0 140 120" className="h-20 w-24 shrink-0 sm:h-24 sm:w-28" aria-label="Bayangan Robot">
      {/* Antena */}
      <line x1="70" y1="22" x2="70" y2="11" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      {variant === "square-antenna" ? (
        <rect x="64" y="4" width="12" height="10" rx="1.5" fill={fill} />
      ) : (
        <circle cx="70" cy="9" r="5.5" fill={fill} />
      )}
      {/* Telinga */}
      <path d="M44 30 A6 8 0 0 0 44 45 Z" fill={fill} />
      <path d="M96 30 A6 8 0 0 1 96 45 Z" fill={fill} />
      {/* Kepala */}
      <rect x="44" y="22" width="52" height="30" rx="6" fill={fill} />
      {/* Tangan kiri */}
      {leftUp ? (
        <>
          <line x1="44" y1="62" x2="26" y2="40" stroke={fill} strokeWidth="7" strokeLinecap="round" />
          <circle cx="24" cy="38" r="5.5" fill={fill} />
        </>
      ) : (
        <>
          <line x1="44" y1="62" x2="28" y2="82" stroke={fill} strokeWidth="7" strokeLinecap="round" />
          <circle cx="26" cy="84" r="5.5" fill={fill} />
        </>
      )}
      {/* Tangan kanan */}
      {rightUp ? (
        <>
          <line x1="96" y1="62" x2="114" y2="40" stroke={fill} strokeWidth="7" strokeLinecap="round" />
          <circle cx="116" cy="38" r="5.5" fill={fill} />
        </>
      ) : (
        <>
          <line x1="96" y1="62" x2="112" y2="82" stroke={fill} strokeWidth="7" strokeLinecap="round" />
          <circle cx="114" cy="84" r="5.5" fill={fill} />
        </>
      )}
      {/* Badan */}
      <rect x="46" y="55" width="48" height="36" rx="6" fill={fill} />
      {/* Kaki */}
      <rect x="55" y="91" width="10" height="15" rx="2" fill={fill} />
      <rect x="50" y="104" width="17" height="7" rx="2.5" fill={fill} />
      <rect x="75" y="91" width="10" height="15" rx="2" fill={fill} />
      <rect x="73" y="104" width="17" height="7" rx="2.5" fill={fill} />
    </svg>
  );
}

function DuoShadowSvg({
  variant,
}: {
  variant: "no-flower" | "with-flower" | "flipped-no-flower";
}) {
  const fill = "#111111";
  const flipped = variant === "flipped-no-flower";
  const hasFlower = variant === "with-flower";

  return (
    <svg viewBox="0 0 180 112" className="h-20 w-32 shrink-0 sm:h-22 sm:w-36" aria-label="Bayangan Lingkaran dan Segitiga">
      {/* KIRI: Lingkaran */}
      <line x1="42" y1="74" x2="40" y2="96" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="32" y="94" width="13" height="7" rx="2.5" fill={fill} />
      <line x1="60" y1="74" x2="62" y2="96" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="57" y="94" width="13" height="7" rx="2.5" fill={fill} />

      {flipped ? (
        <>
          {/* Tangan kiri terangkat, kanan turun */}
          <path d="M27 48 Q16 34 18 22" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
          <path d="M74 52 Q84 66 80 78" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Tangan kiri turun, kanan terangkat */}
          <path d="M27 52 Q16 66 20 78" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
          <path d="M74 48 Q84 36 82 24" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
        </>
      )}

      {hasFlower && (
        <>
          <line x1="82" y1="27" x2="82" y2="12" stroke={fill} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="77" cy="20" rx="3.8" ry="2" transform="rotate(-25 77 20)" fill={fill} />
          <ellipse cx="87" cy="19" rx="3.8" ry="2" transform="rotate(25 87 19)" fill={fill} />
          <circle cx="82" cy="9" r="6" fill={fill} />
        </>
      )}

      <circle cx="51" cy="52" r="25" fill={fill} />

      {/* KANAN: Segitiga (kedua tangan terangkat) */}
      <line x1="122" y1="76" x2="120" y2="96" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="112" y="94" width="13" height="7" rx="2.5" fill={fill} />
      <line x1="142" y1="76" x2="144" y2="96" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="139" y="94" width="13" height="7" rx="2.5" fill={fill} />
      <path d="M116 52 Q106 36 108 24" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
      <path d="M148 52 Q158 36 156 24" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
      <polygon points="132,20 104,76 160,76" fill={fill} strokeLinejoin="round" />
    </svg>
  );
}

function PirateMonkeyShadowSvg({
  variant,
}: {
  variant: "no-tail" | "exact" | "no-hook";
}) {
  const fill = "#111111";
  const hasTail = variant !== "no-tail";
  const hasHook = variant !== "no-hook";

  return (
    <svg viewBox="0 0 150 120" className="h-20 w-28 shrink-0 sm:h-24 sm:w-32" aria-label="Bayangan Monyet Bajak Laut">
      {hasTail && (
        <path
          d="M94 82 Q124 78 124 58 Q124 47 114 49"
          fill="none"
          stroke={fill}
          strokeWidth="6.5"
          strokeLinecap="round"
        />
      )}
      <circle cx="48" cy="40" r="8" fill={fill} />
      <circle cx="96" cy="40" r="8" fill={fill} />
      {/* Kaki */}
      <path d="M64 90 L60 112" stroke={fill} strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="58" cy="114" rx="7" ry="4" fill={fill} />
      <path d="M82 90 L96 100 L92 112" fill="none" stroke={fill} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="94" cy="114" rx="7" ry="4" fill={fill} />
      {/* Tangan kiri + opsional kail */}
      <path d="M55 66 L36 60" stroke={fill} strokeWidth="8" strokeLinecap="round" />
      {hasHook ? (
        <>
          <rect x="29" y="54" width="8" height="12" rx="2.5" fill={fill} />
          <path d="M29 60 C17 60 15 44 26 42 C31 41 33 47 29 50" fill="none" stroke={fill} strokeWidth="3.8" strokeLinecap="round" />
        </>
      ) : (
        <circle cx="34" cy="59" r="5" fill={fill} />
      )}
      {/* Tangan kanan melambai */}
      <path d="M90 66 L109 52" stroke={fill} strokeWidth="8" strokeLinecap="round" />
      <circle cx="111" cy="50" r="5.5" fill={fill} />
      {/* Badan & kepala & topi */}
      <rect x="55" y="59" width="34" height="34" rx="10" fill={fill} />
      <circle cx="72" cy="40" r="21" fill={fill} />
      <path d="M44 26 Q72 7 100 26 Q86 31 58 31 Z" fill={fill} />
    </svg>
  );
}

function TreesOptionSvg({
  variant,
}: {
  variant: "exact" | "wrong-bushy" | "wrong-tall";
}) {
  if (variant === "exact") {
    return (
      <svg viewBox="0 0 180 76" className="h-16 w-40 shrink-0 sm:h-20 sm:w-44" aria-label="Kelompok Pohon A">
        {/* Oval (kiri) */}
        <rect x="27" y="48" width="6" height="22" rx="2" fill="#92400e" />
        <ellipse cx="30" cy="30" rx="14" ry="22" fill="#16a34a" stroke="#14532d" strokeWidth="1.5" />
        {/* Berkelopak 5 hijau muda + batang melebar (tengah) */}
        <path d="M86 48 L82 70 L98 70 L94 48 Z" fill="#92400e" />
        <circle cx="90" cy="20" r="9.5" fill="#4ade80" />
        <circle cx="78" cy="29" r="9" fill="#4ade80" />
        <circle cx="102" cy="29" r="9" fill="#4ade80" />
        <circle cx="82" cy="41" r="9" fill="#4ade80" />
        <circle cx="98" cy="41" r="9" fill="#4ade80" />
        {/* Cemara runcing (kanan) */}
        <rect x="144" y="54" width="8" height="16" rx="2" fill="#78350f" />
        <polygon points="148,10 132,34 164,34" fill="#15803d" />
        <polygon points="148,26 128,54 168,54" fill="#166534" />
      </svg>
    );
  }

  if (variant === "wrong-bushy") {
    return (
      <svg viewBox="0 0 180 76" className="h-16 w-40 shrink-0 sm:h-20 sm:w-44" aria-label="Kelompok Pohon B">
        {/* Cemara */}
        <rect x="26" y="54" width="8" height="16" rx="2" fill="#78350f" />
        <polygon points="30,10 14,34 46,34" fill="#15803d" />
        <polygon points="30,26 10,54 50,54" fill="#166534" />
        {/* Oval */}
        <rect x="87" y="48" width="6" height="22" rx="2" fill="#92400e" />
        <ellipse cx="90" cy="30" rx="14" ry="22" fill="#16a34a" />
        {/* Pohon rimbun bercabang banyak/tak beraturan */}
        <path d="M148 70 L148 44 M148 54 L136 42 M148 50 L160 40" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        <polygon points="130,36 142,20 158,24 168,38 156,48 136,46" fill="#22c55e" />
      </svg>
    );
  }

  // wrong-tall
  return (
    <svg viewBox="0 0 180 76" className="h-16 w-40 shrink-0 sm:h-20 sm:w-44" aria-label="Kelompok Pohon C">
      {/* Pohon lonjong sangat tinggi */}
      <rect x="27" y="56" width="6" height="14" rx="2" fill="#78350f" />
      <rect x="22" y="8" width="16" height="50" rx="8" fill="#15803d" />
      {/* Cemara kecil */}
      <rect x="87" y="58" width="6" height="12" rx="2" fill="#78350f" />
      <polygon points="90,26 76,58 104,58" fill="#16a34a" />
      {/* Pohon besar berlapis */}
      <rect x="144" y="54" width="8" height="16" rx="2" fill="#78350f" />
      <rect x="128" y="34" width="40" height="20" rx="8" fill="#22c55e" />
      <rect x="134" y="16" width="28" height="20" rx="8" fill="#4ade80" />
    </svg>
  );
}

function VehicleSvg({ kind, label }: { kind: VehicleKind; label: string }) {
  if (kind === "submarine") {
    return (
      <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
        <rect x="23" y="6" width="8" height="9" rx="2" fill="#eab308" stroke="#1e293b" strokeWidth="1.8" />
        <line x1="27" y1="6" x2="27" y2="2" stroke="#1e293b" strokeWidth="2" />
        <ellipse cx="29" cy="24" rx="19" ry="10" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
        <polygon points="6,19 12,24 6,29" fill="#eab308" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="23" cy="24" r="3" fill="#bae6fd" stroke="#1e293b" strokeWidth="1.4" />
        <circle cx="34" cy="24" r="3" fill="#bae6fd" stroke="#1e293b" strokeWidth="1.4" />
      </svg>
    );
  }
  if (kind === "helicopter") {
    return (
      <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
        <line x1="12" y1="8" x2="46" y2="8" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="29" y1="8" x2="29" y2="14" stroke="#1e293b" strokeWidth="2" />
        <line x1="8" y1="22" x2="20" y2="22" stroke="#c084fc" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="32" cy="22" rx="14" ry="9" fill="#c084fc" stroke="#1e293b" strokeWidth="2" />
        <path d="M32 15 A8 6 0 0 1 43 21 L32 21 Z" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.4" />
        <line x1="22" y1="34" x2="42" y2="34" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "plane") {
    return (
      <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
        <polygon points="10,12 18,20 10,24" fill="#ea580c" stroke="#1e293b" strokeWidth="1.6" />
        <ellipse cx="29" cy="22" rx="19" ry="6.5" fill="#fb923c" stroke="#1e293b" strokeWidth="2" />
        <polygon points="24,18 33,18 28,7" fill="#fdba74" stroke="#1e293b" strokeWidth="1.6" />
        <polygon points="24,25 33,25 27,35" fill="#fdba74" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="38" cy="21" r="2.2" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === "dark-car") {
    return (
      <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
        <path d="M14 20 L19 11 L37 11 L42 20 Z" fill="#3b82f6" stroke="#1e293b" strokeWidth="1.8" />
        <rect x="8" y="19" width="40" height="12" rx="4" fill="#1e3a8a" stroke="#1e293b" strokeWidth="2" />
        <circle cx="17" cy="32" r="4.5" fill="#111827" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx="39" cy="32" r="4.5" fill="#111827" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
    );
  }
  if (kind === "train") {
    return (
      <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
        <rect x="10" y="9" width="8" height="7" rx="1" fill="#1e3a8a" stroke="#1e293b" strokeWidth="1.6" />
        <rect x="8" y="16" width="38" height="15" rx="3" fill="#3b82f6" stroke="#1e293b" strokeWidth="2" />
        <rect x="33" y="11" width="12" height="10" rx="2" fill="#60a5fa" stroke="#1e293b" strokeWidth="1.6" />
        <circle cx="17" cy="33" r="4" fill="#111827" stroke="#ffffff" strokeWidth="1.4" />
        <circle cx="28" cy="33" r="4" fill="#111827" stroke="#ffffff" strokeWidth="1.4" />
        <circle cx="39" cy="33" r="4" fill="#111827" stroke="#ffffff" strokeWidth="1.4" />
      </svg>
    );
  }
  // pink-pickup
  return (
    <svg viewBox="0 0 56 40" className="h-9 w-12 shrink-0" aria-label={label}>
      <rect x="8" y="20" width="20" height="11" rx="2" fill="#f472b6" stroke="#1e293b" strokeWidth="1.8" />
      <path d="M26 20 L28 11 L41 11 L46 20 Z" fill="#f472b6" stroke="#1e293b" strokeWidth="1.8" />
      <rect x="8" y="20" width="40" height="11" rx="3" fill="#f472b6" stroke="#1e293b" strokeWidth="2" />
      <rect x="30" y="13" width="9" height="6" rx="1" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="17" cy="32" r="4.5" fill="#111827" stroke="#ffffff" strokeWidth="1.5" />
      <circle cx="39" cy="32" r="4.5" fill="#111827" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}

function DecodeObjectChoiceSvg({
  choice,
}: {
  choice: "blue-book" | "soccer-ball" | "yellow-car";
}) {
  if (choice === "blue-book") {
    return (
      <svg viewBox="0 0 64 56" className="h-14 w-16 shrink-0" aria-label="Buku biru">
        <rect x="12" y="8" width="38" height="40" rx="4" fill="#2563eb" stroke="#1e293b" strokeWidth="2.2" />
        <rect x="16" y="8" width="6" height="40" fill="#1d4ed8" />
        <rect x="25" y="16" width="18" height="10" rx="2" fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
        <line x1="16" y1="42" x2="48" y2="42" stroke="#e2e8f0" strokeWidth="3" />
      </svg>
    );
  }
  if (choice === "soccer-ball") {
    return (
      <svg viewBox="0 0 64 56" className="h-14 w-16 shrink-0" aria-label="Bola">
        <circle cx="32" cy="28" r="21" fill="#ffffff" stroke="#1e293b" strokeWidth="2.4" />
        <polygon points="32,19 39,24 36,33 28,33 25,24" fill="#1e293b" />
        <line x1="32" y1="19" x2="32" y2="8" stroke="#1e293b" strokeWidth="2" />
        <line x1="39" y1="24" x2="50" y2="20" stroke="#1e293b" strokeWidth="2" />
        <line x1="36" y1="33" x2="44" y2="44" stroke="#1e293b" strokeWidth="2" />
        <line x1="28" y1="33" x2="20" y2="44" stroke="#1e293b" strokeWidth="2" />
        <line x1="25" y1="24" x2="14" y2="20" stroke="#1e293b" strokeWidth="2" />
      </svg>
    );
  }
  // yellow-car
  return (
    <svg viewBox="0 0 72 56" className="h-14 w-16 shrink-0" aria-label="Mobil kuning">
      <path d="M18 26 L24 14 L48 14 L54 26 Z" fill="#fde047" stroke="#1e293b" strokeWidth="2.2" />
      <rect x="10" y="25" width="52" height="16" rx="5" fill="#facc15" stroke="#1e293b" strokeWidth="2.4" />
      <rect x="26" y="17" width="20" height="7" rx="1.5" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="22" cy="42" r="6" fill="#111827" stroke="#ffffff" strokeWidth="2" />
      <circle cx="50" cy="42" r="6" fill="#111827" stroke="#ffffff" strokeWidth="2" />
    </svg>
  );
}

function QuadrantCircleSvg({
  colors,
  letters,
  sizeClass = "h-28 w-28",
}: {
  colors?: [string, string, string, string];
  letters?: [string, string, string, string];
  sizeClass?: string;
}) {
  const [tl, tr, bl, br] = colors ?? ["#ffffff", "#ffffff", "#ffffff", "#ffffff"];

  return (
    <svg viewBox="0 0 100 100" className={`${sizeClass} shrink-0 drop-shadow-xs`} aria-label="Lingkaran 4 kuadran">
      {/* Top-Left */}
      <path d="M50 50 L10 50 A40 40 0 0 1 50 10 Z" fill={tl} stroke="#1e293b" strokeWidth="2.4" />
      {/* Top-Right */}
      <path d="M50 50 L50 10 A40 40 0 0 1 90 50 Z" fill={tr} stroke="#1e293b" strokeWidth="2.4" />
      {/* Bottom-Left */}
      <path d="M50 50 L50 90 A40 40 0 0 1 10 50 Z" fill={bl} stroke="#1e293b" strokeWidth="2.4" />
      {/* Bottom-Right */}
      <path d="M50 50 L90 50 A40 40 0 0 1 50 90 Z" fill={br} stroke="#1e293b" strokeWidth="2.4" />

      {letters && (
        <>
          <text x="34" y="39" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="900">
            {letters[0]}
          </text>
          <text x="66" y="39" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="900">
            {letters[1]}
          </text>
          <text x="34" y="72" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="900">
            {letters[2]}
          </text>
          <text x="66" y="72" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="900">
            {letters[3]}
          </text>
        </>
      )}
    </svg>
  );
}

type LineShapeKind =
  | "empty-square"
  | "h-line"
  | "square-h"
  | "square-x"
  | "plus-sign"
  | "x-vertical"
  | "x-plus"
  | "x-horizontal";

function LineMergeSvg({
  kind,
  sizeClass = "size-14 sm:size-16",
}: {
  kind: LineShapeKind;
  sizeClass?: string;
}) {
  const stroke = "#ee6c4d";

  return (
    <svg viewBox="0 0 64 64" className={`${sizeClass} shrink-0`} aria-label={kind}>
      {kind !== "h-line" && kind !== "plus-sign" && (
        <rect
          x="10"
          y="10"
          width="44"
          height="44"
          rx="3"
          fill="#ffffff"
          stroke={stroke}
          strokeWidth="3.2"
        />
      )}

      {(kind === "h-line" || kind === "square-h" || kind === "plus-sign" || kind === "x-plus" || kind === "x-horizontal") && (
        <line x1="10" y1="32" x2="54" y2="32" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      )}

      {(kind === "plus-sign" || kind === "x-vertical" || kind === "x-plus") && (
        <line x1="32" y1="10" x2="32" y2="54" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      )}

      {(kind === "square-x" || kind === "x-vertical" || kind === "x-plus" || kind === "x-horizontal") && (
        <>
          <line x1="10" y1="10" x2="54" y2="54" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="54" y1="10" x2="10" y2="54" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

interface DecomposeStage2Question {
  id: string;
  tag: string;
  prompt: string;
  refBadge?: string;
  refPictureId?: string;
  refRobots?: boolean;
  choices: Array<{ id: string; label: string; part?: ShapePart }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

const DECOMPOSE_STAGE2_QUESTIONS: DecomposeStage2Question[] = [
  {
    id: "dec-s2-1",
    tag: "Soal 1 • Cek Fakta",
    prompt: "Cek Fakta: Gambar 1 terdiri dari persegi panjang kuning, persegi oranye, dan setengah oval merah.",
    refBadge: "Gambar 1",
    refPictureId: "dec-1",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Ketiga bangun penyusun tersebut tepat membentuk Gambar 1.",
    badFeedback: "✗ Periksa lagi bagian-bagian Gambar 1: kuning, oranye, dan merah.",
  },
  {
    id: "dec-s2-2",
    tag: "Soal 2 • Cek Fakta Ganda",
    prompt: "Cek Fakta Ganda: Bangun penyusun Gambar 1 berjumlah 3 buah DAN ada yang berwarna oranye.",
    refBadge: "Gambar 1",
    refPictureId: "dec-1",
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Jumlahnya 3 bangun datar DAN terdapat persegi oranye.",
    badFeedback: "✗ Hitung jumlahnya (3) dan cek warnanya (ada oranye).",
  },
  {
    id: "dec-s2-3",
    tag: "Soal 3 • Negasi Dasar (BUKAN)",
    prompt: "Pilih bangun yang BUKAN bagian dari Gambar 1!",
    refBadge: "Gambar 1",
    refPictureId: "dec-1",
    choices: [
      { id: "a", label: "a. Persegi Oranye", part: { kind: "square", fill: "#FB923C", label: "Persegi Oranye" } },
      { id: "b", label: "b. Segitiga Biru", part: { kind: "triangle", fill: "#38BDF8", label: "Segitiga Biru" } },
      { id: "c", label: "c. Persegi Panjang Kuning", part: { kind: "rect", fill: "#FACC15", label: "Persegi Panjang Kuning" } },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Segitiga biru tidak ada di Gambar 1, jadi BUKAN bagiannya.",
    badFeedback: "✗ Persegi oranye dan persegi panjang kuning ada di Gambar 1; cari yang BUKAN bagiannya.",
  },
  {
    id: "dec-s2-4",
    tag: "Soal 4 • Negasi & Cek Fakta",
    prompt: "Pernyataan: Bayangan robot berantena kotak BUKAN bayangan yang cocok jika robot aslinya berantena bulat.",
    refBadge: "Robot & Bayangan",
    refRobots: true,
    choices: [
      { id: "true", label: "BENAR" },
      { id: "false", label: "SALAH" },
    ],
    correctId: "true",
    okFeedback: "✓ Benar! Bayangan yang cocok harus sama persis bentuk antenanya.",
    badFeedback: "✗ Karena antena berbeda, bayangan tersebut memang BUKAN bayangan yang cocok.",
  },
  {
    id: "dec-s2-5",
    tag: "Soal 5 • Tantangan Negasi",
    prompt: "Pilih bangun dari Gambar 1 yang BUKAN berwarna kuning, TETAPI berbentuk persegi!",
    refBadge: "Gambar 1",
    refPictureId: "dec-1",
    choices: [
      { id: "a", label: "a. Persegi Panjang Kuning", part: { kind: "rect", fill: "#FACC15", label: "Persegi Panjang Kuning" } },
      { id: "b", label: "b. Persegi Oranye", part: { kind: "square", fill: "#FB923C", label: "Persegi Oranye" } },
      { id: "c", label: "c. Setengah Oval Merah", part: { kind: "half-oval", fill: "#EF4444", label: "Setengah Oval Merah" } },
    ],
    correctId: "b",
    okFeedback: "✓ Tepat! Persegi Oranye bukan kuning DAN berbentuk persegi.",
    badFeedback: "✗ Syaratnya dua: BUKAN kuning DAN berbentuk persegi.",
  },
];

function getDecomposeStage2Questions(gradeLevel: GradeLevel): DecomposeStage2Question[] {
  if (gradeLevel !== "1-2") return DECOMPOSE_STAGE2_QUESTIONS;
  return [
    {
      id: "dec-s2-1",
      tag: "Cek Fakta • Soal 1",
      prompt: "Benar atau Salah: Gambar ini punya persegi oranye?",
      refBadge: "LIHAT GAMBAR INI",
      refPictureId: "dec-1",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "Pintar! Ada persegi berwarna oranye di gambar ini!",
      badFeedback: "Hampir pas! Coba lihat bagian tengah gambar — ada kotak oranye ya.",
    },
    {
      id: "dec-s2-2",
      tag: "Cek Fakta • Soal 2",
      prompt: "Benar atau Salah: Gambar ini punya 3 bagian?",
      refBadge: "LIHAT GAMBAR INI",
      refPictureId: "dec-1",
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "Pintar! Ada 3 bagian: kuning, oranye, dan merah!",
      badFeedback: "Hampir pas! Coba hitung satu per satu bagian warnanya ya.",
    },
    {
      id: "dec-s2-3",
      tag: "Negasi (BUKAN) • Soal 3",
      prompt: "Mana yang BUKAN bagian dari gambar di atas?",
      refBadge: "LIHAT GAMBAR INI",
      refPictureId: "dec-1",
      choices: [
        {
          id: "a",
          label: "Persegi Oranye",
          part: { kind: "square", fill: "#FB923C", label: "Persegi Oranye" },
        },
        {
          id: "b",
          label: "Segitiga Biru",
          part: { kind: "triangle", fill: "#38BDF8", label: "Segitiga Biru" },
        },
        {
          id: "c",
          label: "Persegi Panjang Kuning",
          part: { kind: "rect", fill: "#FACC15", label: "Persegi Panjang Kuning" },
        },
      ],
      correctId: "b",
      okFeedback: "Pintar! Segitiga biru tidak ada di gambar di atas!",
      badFeedback: "Hampir pas! Coba cocokkan warna dan bentuknya satu per satu ya.",
    },
    {
      id: "dec-s2-4",
      tag: "Negasi (BUKAN) • Soal 4",
      prompt: "Benar atau Salah: Robot antena kotak BUKAN kembaran robot antena bulat?",
      refBadge: "LIHAT GAMBAR INI",
      refRobots: true,
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "Pintar! Bentuk antenanya beda, jadi bukan kembaran!",
      badFeedback: "Hampir pas! Coba lihat bentuk antena di atas kepala robot ya.",
    },
    {
      id: "dec-s2-5",
      tag: "Negasi (BUKAN) • Soal 5",
      prompt: "Mana yang BUKAN berwarna kuning di gambar atas?",
      refBadge: "LIHAT GAMBAR INI",
      refPictureId: "dec-1",
      choices: [
        {
          id: "a",
          label: "Persegi Panjang Kuning",
          part: { kind: "rect", fill: "#FACC15", label: "Persegi Panjang Kuning" },
        },
        {
          id: "b",
          label: "Persegi Oranye",
          part: { kind: "square", fill: "#FB923C", label: "Persegi Oranye" },
        },
        {
          id: "c",
          label: "Kotak Kuning",
          part: { kind: "square", fill: "#FACC15", label: "Kotak Kuning" },
        },
      ],
      correctId: "b",
      okFeedback: "Pintar! Persegi Oranye bukan warna kuning!",
      badFeedback: "Hampir pas! Coba cari warna yang bukan kuning ya.",
    },
  ];
}

export function DekomposisiBangunMission({
  gradeLevel = "3-4",
  soundMuted,
  onMarkCompleted,
  onWrongAttempt,
  onAllSolved,
}: DekomposisiBangunMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [view, setView] = useState<"quiz" | "stage2" | "summary" | "bonus">("quiz");
  const [s2Idx, setS2Idx] = useState(0);
  const [s2Selected, setS2Selected] = useState<string | null>(null);
  const [s2Status, setS2Status] = useState<"idle" | "correct" | "wrong">("idle");
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<"a" | "b" | "c" | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<"a" | "b" | "c" | null>(null);
  const [revealedVehicleIdx, setRevealedVehicleIdx] = useState<number | null>(null);
  const [showShapeHint, setShowShapeHint] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [streak, setStreak] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["dekomposisi-bangun"] ?? 0,
  );

  const stage2Questions = getDecomposeStage2Questions(gradeLevel);
  const baseQuestions = gradeLevel === "1-2" ? QUESTIONS.slice(0, 8) : QUESTIONS;
  const activeQuestions =
    gradeLevel === "5-6"
      ? baseQuestions.map((item, qIdx) => {
          const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
          const shuffled = shuffleDeterministic(item.options, qIdx + 91);
          let nextCorrect = item.correctOptionId;
          const relabeled = shuffled.map((o, i) => {
            const nextId = labels[i] ?? o.id;
            if (o.id === item.correctOptionId) nextCorrect = nextId;
            return { ...o, id: nextId };
          });
          return { ...item, options: relabeled, correctOptionId: nextCorrect };
        })
      : baseQuestions;

  const q = activeQuestions[idx];
  if (!q) return null;

  const isLast = idx === activeQuestions.length - 1;
  const solvedProgressCount = idx + (status === "correct" ? 1 : 0);
  const progressPct = Math.round((solvedProgressCount / activeQuestions.length) * 100);

  const handleChoose = (optId: "a" | "b" | "c") => {
    if (status === "correct") return;
    playNodeClickSound(soundMuted);
    setSelectedId(optId);
    if (optId === q.correctOptionId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLast) {
        setCelebrateKey((k) => k + 1);
        playWinSound(soundMuted, true);
        const saved = saveGameBestScore("dekomposisi-bangun", nextScore);
        setBestScore(saved.bestScore);
      } else {
        setBurstKey((k) => k + 1);
        playStreakChimeSound(soundMuted, nextStreak);
      }
    } else {
      playSoftBoopSound(soundMuted);
      setStatus("wrong");
      setCombo(1);
      setStreak(0);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 350);
    }
  };

  const handleNextOrFinish = () => {
    if (isLast) {
      const saved = saveGameBestScore("dekomposisi-bangun", score);
      setBestScore(saved.bestScore);
      setView("stage2");
      setS2Idx(0);
      setS2Selected(null);
      setS2Status("idle");
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  if (view === "bonus") {
    return (
      <div className="relative overflow-hidden rounded-3xl p-1">
        <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />
        <div className="relative z-10">
          <RakitBangunBonusGame
            soundMuted={soundMuted}
            onBurst={() => setBurstKey((k) => k + 1)}
            onCelebrate={() => setCelebrateKey((k) => k + 1)}
            onFinishToMap={onAllSolved}
          />
        </div>
      </div>
    );
  }

  if (view === "summary") {
    return (
      <div className="relative overflow-hidden rounded-3xl p-1">
        <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />
        <div className="animate-slide-fade-in relative z-10 space-y-4 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 text-center shadow-sm sm:p-6">
          <div className="flex items-center justify-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <Star key={s} className="size-8 fill-amber-400 text-amber-500 drop-shadow-xs" />
            ))}
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-extrabold text-slate-900">
              Hebat! Semua 12 Soal Selesai!
            </h3>
            <p className="text-xs font-semibold text-slate-600 sm:text-sm">
              Skor Misi: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
              <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                setView("bonus");
              }}
              className={`inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-[5px] border-orange-700 bg-gradient-to-b from-amber-400 to-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-1 active:border-b-2 ${
                prefersReducedMotion ? "" : "animate-pulse"
              }`}
            >
              <Gamepad2 className="size-5" />
              Main Game Bonus 🎮
            </button>

            <button
              type="button"
              onClick={onAllSolved}
              className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-[5px] border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-1 active:border-b-2"
            >
              Lanjut ➡️
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "stage2") {
    const q2 = stage2Questions[s2Idx];
    const isLastS2 = s2Idx === stage2Questions.length - 1;
    const isS2DoneCelebrate = s2Status === "correct" && isLastS2;
    return (
      <div className="relative overflow-hidden rounded-3xl p-1">
        <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setView("quiz")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-emerald-800"
            >
              <Check className="h-3.5 w-3.5" />
              Tahap 1: {gradeLevel === "1-2" ? "Cocokkan Bentuk" : "Dekomposisi Bangun"}
            </button>
            <span className="text-slate-400">→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400 bg-purple-100 px-3 py-1 text-purple-900 ring-2 ring-purple-200">
              Tahap 2: Cek Fakta &amp; Negasi
            </span>
          </div>

          <div
            key={q2.id}
            className="animate-slide-fade-in space-y-3 rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 text-center shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="rounded-full bg-purple-100 px-3 py-1 font-black text-purple-900">
                Tahap 2 • {q2.tag}
              </span>
              <div className="flex items-center gap-2">
                {streak >= 2 && (
                  <span className="animate-pop-in rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    🔥 Streak x{streak}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowShapeHint((v) => !v)}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 hover:bg-amber-100"
                >
                  <Lightbulb className="size-3.5 text-amber-600" />
                  Petunjuk 💡
                </button>
                <span className="text-slate-500">
                  {s2Idx + 1} / {stage2Questions.length}
                </span>
              </div>
            </div>

            {showShapeHint && (
              <p className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs font-bold text-amber-950">
                Lihat bagian atas, tengah, lalu bawah ya!
              </p>
            )}

            {q2.refPictureId && (
              <div
                className={`animate-target-pulse-glow relative mx-auto flex max-w-xs items-center justify-center rounded-2xl border-2 bg-white p-4 pt-8 shadow-xs ${
                  showShapeHint ? "border-amber-400 ring-4 ring-amber-200" : "border-purple-200"
                }`}
              >
                <span className="absolute top-2 left-2 rounded-full bg-sky-700 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-amber-200">
                  {q2.refBadge ?? "LIHAT GAMBAR INI"}
                </span>
                <MainPictureSvg questionId={q2.refPictureId} />
              </div>
            )}

            {q2.refRobots && (
              <div
                className={`animate-target-pulse-glow relative mx-auto flex max-w-xs flex-wrap items-center justify-center gap-4 rounded-2xl border-2 bg-white p-4 pt-8 shadow-xs ${
                  showShapeHint ? "border-amber-400 ring-4 ring-amber-200" : "border-purple-200"
                }`}
              >
                <span className="absolute top-2 left-2 rounded-full bg-sky-700 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-amber-200">
                  {q2.refBadge ?? "LIHAT GAMBAR INI"}
                </span>
                <div className="flex flex-col items-center gap-1">
                  <RobotSilhouetteSvg variant="exact" />
                  <span className="text-[10px] font-bold text-slate-500">Antena Bulat</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <RobotSilhouetteSvg variant="square-antenna" />
                  <span className="text-[10px] font-bold text-slate-500">Antena Kotak</span>
                </div>
              </div>
            )}

            <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
          </div>

          <div
            className={`grid gap-3 ${
              q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
            }`}
          >
            {q2.choices.map((ch) => {
              const isSelected = s2Selected === ch.id;
              const isCorrect = s2Status === "correct" && ch.id === q2.correctId;
              const isWrong = s2Status === "wrong" && isSelected;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={s2Status === "correct"}
                  onClick={() => {
                    playNodeClickSound(soundMuted);
                    setS2Selected(ch.id);
                    if (ch.id === q2.correctId) {
                      const nextStreak = streak + 1;
                      setStreak(nextStreak);
                      setS2Status("correct");
                      setBurstKey((k) => k + 1);
                      if (isLastS2) {
                        setCelebrateKey((k) => k + 1);
                        playWinSound(soundMuted, true);
                      } else {
                        playStreakChimeSound(soundMuted, nextStreak);
                      }
                    } else {
                      playSoftBoopSound(soundMuted);
                      setS2Status("wrong");
                      setStreak(0);
                      onWrongAttempt();
                    }
                  }}
                  className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 p-3 text-sm font-extrabold transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                      : isWrong
                        ? "animate-gentle-shake border-rose-400 border-b-rose-600 bg-rose-50 text-rose-900"
                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                  }`}
                >
                  {ch.part && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200/80">
                      <PartPieceSvg part={ch.part} />
                    </span>
                  )}
                  <div className="flex items-center gap-1.5">
                    {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                    {ch.id === "false" && <X className="size-4 text-rose-600" />}
                    <span>{ch.label}</span>
                  </div>
                  {isCorrect && (
                    <span
                      aria-hidden="true"
                      className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {s2Status === "correct" && (
            <div className="animate-pop-in relative overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
              {isS2DoneCelebrate && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {DECOMPOSE_CONFETTI_COLORS.map((color, idx) => (
                    <span
                      key={`s2-conf-${idx}`}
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
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span>{q2.okFeedback}</span>
                {isS2DoneCelebrate && (
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((sIdx) => (
                      <span
                        key={`s2-star-${sIdx}`}
                        style={{ animationDelay: `${sIdx * 0.16}s` }}
                        className="animate-star-reveal text-lg"
                      >
                        ⭐
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {gradeLevel === "1-2" && (
                <p className="relative z-10 mt-2 rounded-xl bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
                  💡 <strong>Tahukah Kamu?</strong> Memecah gambar besar menjadi bagian kecil di
                  koding disebut <em>Dekomposisi</em>!
                </p>
              )}
            </div>
          )}
          {s2Status === "wrong" && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm">
              {q2.badFeedback}
            </div>
          )}

          <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
            {s2Status === "correct" ? (
              <button
                type="button"
                onClick={() => {
                  if (isLastS2) {
                    const bonus = gradeLevel === "5-6" ? 150 : 0;
                    const finalScore = Math.max(score, 400) + bonus;
                    const saved = saveGameBestScore("dekomposisi-bangun", finalScore);
                    setBestScore(saved.bestScore);
                    try {
                      window.localStorage.setItem(
                        `nalarkode:dekomposisi-bangun:stage2:${gradeLevel}`,
                        JSON.stringify({ done: true, score: finalScore }),
                      );
                    } catch {
                      // Ignore storage errors
                    }
                    onMarkCompleted?.();
                    setView("summary");
                  } else {
                    setS2Idx((i) => i + 1);
                    setS2Selected(null);
                    setS2Status("idle");
                  }
                }}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md"
              >
                {isLastS2 ? "Lihat Ringkasan & Game Bonus!" : "Lanjut Soal Berikutnya"}
                <ChevronRight className="size-4" />
              </button>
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
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-3 py-1 text-amber-900 ring-2 ring-amber-200">
            Tahap 1: Dekomposisi Bangun
          </span>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => {
              setView("stage2");
              setS2Idx(0);
              setS2Selected(null);
              setS2Status("idle");
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-purple-700 hover:brightness-95"
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
        </div>
        {/* Progress & Score Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
              {idx + 1}
            </span>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
              {solvedProgressCount} / {activeQuestions.length} Soal
            </span>
            <button
              type="button"
              onClick={() => setShowShapeHint((v) => !v)}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                showShapeHint
                  ? "border-amber-400 bg-amber-100 text-amber-900"
                  : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <Lightbulb className="size-3.5 text-amber-600" />
              Petunjuk 💡
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {streak >= 2 && (
              <span
                key={`dec-streak-${streak}`}
                className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-1 text-white shadow-xs"
              >
                🔥 Streak x{streak}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ${
                combo > 1
                  ? "bg-orange-50 text-orange-700 ring-orange-200"
                  : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              <Flame className="size-3.5" />
              x{combo}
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

        {/* Smooth Gradient Progress Bar */}
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
          />
        </div>

        <div key={q.id} className="animate-slide-fade-in space-y-4">
          {/* Main Image Card */}
          {showShapeHint && (
            <div className="animate-slide-fade-in flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-2.5 text-xs font-bold text-amber-950 shadow-xs sm:text-sm">
              <Lightbulb className="size-4 shrink-0 text-amber-600" />
              <span>Lihat bagian atas, tengah, lalu bawah ya!</span>
            </div>
          )}

          <div
            className={`animate-target-pulse-glow flex flex-col items-center rounded-3xl border-2 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-4 text-center shadow-sm transition-all ${
              status === "correct"
                ? "border-emerald-400 ring-4 ring-emerald-200"
                : showShapeHint
                  ? "border-amber-400 ring-4 ring-amber-200"
                  : "border-amber-200/90"
            }`}
          >
            <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-sky-700 px-3.5 py-1 text-xs font-black tracking-wider text-amber-200 shadow-xs">
              <Sparkles className="size-3.5 text-amber-300" />
              {gradeLevel === "1-2" ? "LIHAT GAMBAR INI" : q.title}
            </span>

        {q.lineMergePuzzle ? (
          <div className="w-full space-y-2.5">
            {/* Baris contoh */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-white/90 px-3 py-2">
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                Contoh
              </span>
              <LineMergeSvg kind="empty-square" sizeClass="size-11 sm:size-12" />
              <span className="text-lg font-black text-slate-500">+</span>
              <LineMergeSvg kind="h-line" sizeClass="size-11 sm:size-12" />
              <span className="text-lg font-black text-slate-500">=</span>
              <LineMergeSvg kind="square-h" sizeClass="size-11 sm:size-12" />
            </div>

            {/* Baris teka-teki */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 border-indigo-200 bg-white px-3 py-3">
              <LineMergeSvg kind="square-x" sizeClass="size-13 sm:size-16" />
              <span className="text-xl font-black text-slate-600">+</span>
              <LineMergeSvg kind="plus-sign" sizeClass="size-13 sm:size-16" />
              <span className="text-xl font-black text-slate-600">=</span>
              {status === "correct" ? (
                <div className="rounded-xl bg-emerald-50 p-1 ring-2 ring-emerald-400">
                  <LineMergeSvg kind="x-plus" sizeClass="size-13 sm:size-16" />
                </div>
              ) : (
                <span className="inline-flex size-13 items-center justify-center rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 text-2xl font-black text-amber-700 sm:size-16">
                  ?
                </span>
              )}
            </div>
          </div>
        ) : q.quadrantPuzzle ? (
          <div className="flex w-full flex-col items-center gap-3">
            {/* Legenda warna -> huruf */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {q.quadrantPuzzle.legend.map((entry) => (
                <div
                  key={entry.letter}
                  className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-xs"
                >
                  <span
                    style={{ backgroundColor: entry.hex }}
                    aria-label={entry.label}
                    className="size-6 rounded-full border-2 border-slate-700"
                  />
                  <span className="text-xs font-bold text-slate-400">=</span>
                  <span className="text-sm font-black text-slate-900">{entry.letter}</span>
                </div>
              ))}
            </div>

            {/* Lingkaran 4 kuadran berwarna */}
            <div className="rounded-2xl bg-white p-3 shadow-xs ring-1 ring-amber-200">
              <QuadrantCircleSvg
                colors={q.quadrantPuzzle.quadrants}
                letters={status === "correct" ? q.quadrantPuzzle.letters : undefined}
                sizeClass="h-32 w-32"
              />
            </div>
          </div>
        ) : q.vehicleDecode ? (
          <div className="w-full space-y-3">
            {/* Tabel kode huruf -> simbol kendaraan */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {q.vehicleDecode.legend.map((entry) => (
                <div
                  key={entry.letter}
                  className="flex flex-col items-center rounded-xl border border-amber-200 bg-white p-2 shadow-xs"
                >
                  <span className="mb-1 inline-flex size-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                    {entry.letter}
                  </span>
                  <VehicleSvg kind={entry.vehicle} label={entry.label} />
                </div>
              ))}
            </div>

            {/* Kotak teka-teki 4 simbol kendaraan = ? */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-indigo-200 bg-white p-3">
              {q.vehicleDecode.sequence.map((item, sIdx) => {
                const showLetter = status === "correct" || revealedVehicleIdx === sIdx;
                return (
                  <button
                    key={`${item.letter}-${sIdx}`}
                    type="button"
                    onClick={() =>
                      setRevealedVehicleIdx((prev) => (prev === sIdx ? null : sIdx))
                    }
                    className="flex cursor-pointer flex-col items-center rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200 transition hover:bg-indigo-50"
                  >
                    <VehicleSvg kind={item.vehicle} label={item.label} />
                    <span
                      className={`mt-1 text-xs font-black ${
                        status === "correct"
                          ? "text-emerald-700"
                          : showLetter
                            ? "text-indigo-700"
                            : "text-slate-300"
                      }`}
                    >
                      {showLetter ? item.letter : "?"}
                    </span>
                  </button>
                );
              })}

              <span className="text-lg font-black text-slate-400">=</span>

              <span
                className={`inline-flex min-w-[44px] items-center justify-center rounded-xl px-3 py-2 text-sm font-black ${
                  status === "correct"
                    ? "bg-emerald-500 text-white"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {status === "correct" ? "B · O · L · A" : "?"}
              </span>
            </div>
          </div>
        ) : q.countTable ? (
          <div className="grid w-full items-center gap-4 sm:grid-cols-2">
            <div className="flex flex-col items-center">
              <MainPictureSvg questionId={q.id} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-left">
              {q.countTable.map((row) => {
                const isUnknown = row.value === null;
                const displayVal =
                  isUnknown && status === "correct" ? row.solvedValue : row.value;

                return (
                  <div
                    key={row.label}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                      isUnknown && status === "correct"
                        ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                        : isUnknown
                          ? "border-indigo-300 bg-white text-slate-900 ring-1 ring-indigo-100"
                          : "border-slate-200 bg-white/85 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <PartPieceSvg
                        part={{ kind: row.kind, fill: "#5f5f5f", label: row.label }}
                      />
                    </div>
                    <span
                      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-base font-black ${
                        isUnknown && status === "correct"
                          ? "bg-emerald-500 text-white"
                          : isUnknown
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {displayVal ?? "?"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={prefersReducedMotion ? "" : "animate-float"}>
            <MainPictureSvg questionId={q.id} />
          </div>
        )}

        <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
          {gradeLevel === "1-2" ? "Cocokkan bagian yang membentuk gambar di atas!" : q.caption}
        </p>
        {q.subCaption && (
          <p className="mt-1 inline-block rounded-full bg-slate-200/80 px-3 py-0.5 text-[11px] font-bold text-slate-700">
            {q.subCaption}
          </p>
        )}
      </div>

      {/* 3 Choice Cards (a, b, c) */}
      <div className="space-y-3">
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
              className={`relative flex min-h-[88px] w-full cursor-pointer flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border-2 border-b-[5px] px-4 py-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 active:scale-95 ${
                isCorrect
                  ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                  : isWrong
                    ? "border-rose-400 border-b-rose-600 bg-rose-50 ring-2 ring-rose-200"
                    : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:border-indigo-400 hover:shadow-md"
              } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
            >
              {isCorrect && (
                <span
                  aria-hidden="true"
                  className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                />
              )}
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold uppercase ${
                    isCorrect
                      ? "bg-emerald-500 text-white"
                      : isWrong
                        ? "bg-amber-500 text-white"
                        : "bg-indigo-100 text-indigo-800"
                  }`}
                >
                  {opt.id}
                </span>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
                  {opt.parts?.map((part, pIdx) => (
                    <span
                      key={`${opt.id}-${pIdx}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-50 px-2 py-1 ring-1 ring-slate-200/80"
                    >
                      <PartPieceSvg part={part} />
                    </span>
                  ))}

                  {opt.countPairs?.map((pair, pIdx) => (
                    <span
                      key={`${opt.id}-cp-${pIdx}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1 ring-1 ring-slate-200/80"
                    >
                      <PartPieceSvg
                        part={{ kind: pair.kind, fill: "#5f5f5f", label: pair.label }}
                      />
                      <span className="text-xs font-extrabold text-slate-700">
                        {pair.label}{" "}
                        <span className="ml-0.5 rounded-md bg-indigo-100 px-1.5 py-0.5 font-mono text-sm font-black text-indigo-900">
                          {pair.count}
                        </span>
                      </span>
                    </span>
                  ))}

                  {opt.robotVariant && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1 ring-1 ring-slate-200/80">
                      <RobotSilhouetteSvg variant={opt.robotVariant} />
                    </span>
                  )}

                  {opt.duoVariant && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1 ring-1 ring-slate-200/80">
                      <DuoShadowSvg variant={opt.duoVariant} />
                    </span>
                  )}

                  {opt.pirateVariant && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1 ring-1 ring-slate-200/80">
                      <PirateMonkeyShadowSvg variant={opt.pirateVariant} />
                    </span>
                  )}

                  {opt.treesVariant && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1 ring-1 ring-slate-200/80">
                      <TreesOptionSvg variant={opt.treesVariant} />
                    </span>
                  )}

                  {opt.objectChoice && (
                    <span className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200/80">
                      <DecodeObjectChoiceSvg choice={opt.objectChoice} />
                      <span className="text-xs font-extrabold text-slate-700 sm:text-sm">
                        {opt.objectChoice === "blue-book"
                          ? "Buku Biru"
                          : opt.objectChoice === "soccer-ball"
                            ? "Bola"
                            : "Mobil Kuning"}
                      </span>
                    </span>
                  )}

                  {opt.quadrantLetters && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200/80">
                      <QuadrantCircleSvg
                        letters={opt.quadrantLetters}
                        sizeClass="h-20 w-20 sm:h-22 sm:w-22"
                      />
                    </span>
                  )}

                  {opt.lineMergeVariant && (
                    <span className="inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200/80">
                      <LineMergeSvg kind={opt.lineMergeVariant} sizeClass="size-16 sm:size-18" />
                    </span>
                  )}
                </div>
              </div>

              {isCorrect && <CheckCircle2 className="size-6 shrink-0 text-emerald-600" />}
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {status === "correct" && (
        <div className="animate-slide-fade-in relative space-y-2 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
          {isLast && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {DECOMPOSE_CONFETTI_COLORS.map((color, cIdx) => (
                <span
                  key={`dec-conf-${cIdx}`}
                  style={{
                    left: `${10 + cIdx * 15}%`,
                    backgroundColor: color,
                    animationDelay: `${cIdx * 0.08}s`,
                  }}
                  className="animate-confetti-fall absolute top-0 h-2.5 w-2 rounded-xs"
                />
              ))}
            </div>
          )}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold sm:text-sm">
              Pintar! Potongannya pas membentuk gambar di atas!
            </p>
            {isLast && (
              <div className="flex items-center gap-1">
                {[0, 1, 2].map((sIdx) => (
                  <span
                    key={`dec-star-${sIdx}`}
                    style={{ animationDelay: `${sIdx * 0.16}s` }}
                    className="animate-star-reveal text-lg"
                  >
                    ⭐
                  </span>
                ))}
              </div>
            )}
          </div>
          {gradeLevel === "1-2" ? (
            <p className="relative z-10 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-100">
              💡 <strong>Tahukah Kamu?</strong> Di koding, memecah gambar besar menjadi bagian kecil
              seperti ini disebut <em>Dekomposisi</em>!
            </p>
          ) : (
            <p className="relative z-10 rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
              {q.pythonToast}
            </p>
          )}
        </div>
      )}

      {status === "wrong" && (
        <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900 sm:text-sm">
          <HelpCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <p>
            {gradeLevel === "1-2"
              ? "Hampir pas! Coba cocokkan warna dan bentuknya satu per satu ya."
              : ((selectedId && q.wrongHints?.[selectedId]) ?? q.hint)}
          </p>
        </div>
      )}
        </div>

      {/* Sticky Bottom CTA */}
      <div className="sticky bottom-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md">
        {status === "correct" ? (
          <button
            type="button"
            onClick={handleNextOrFinish}
            className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5 ${
              prefersReducedMotion ? "" : "animate-pulse"
            }`}
          >
            {isLast ? (
              <>
                <Sparkles className="size-4" />
                Selesai &amp; Ambil Bintang!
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
      </div>
    </div>
  );
}
