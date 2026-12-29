import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Code2,
  Gamepad2,
  GraduationCap,
  HardDrive,
  Sparkles,
  Terminal,
  Unlock,
  Zap,
} from "lucide-react";
import { getQuestionsByLevel, LEVELS, type LevelId } from "@/data/logicData";
import { GRADE_MISSION_IDS, GRADE_Z2_MISSION_IDS } from "@/lib/gradeLevel";
import { AVAILABLE_GAMES_COUNT } from "@/components/GameHub";
import { FloatingLogicBlocks3D } from "@/components/three/FloatingLogicBlocks3D";
import { LogicLamp3D } from "@/components/three/LogicLamp3D";

type SimOperator = "DAN" | "ATAU" | "JIKA_MAKA";

interface LandingPageProps {
  onStartPlay: (level?: LevelId) => void;
}

const BENEFITS = [
  {
    icon: Unlock,
    title: "Bebas Pilih Misi (Tanpa Gembok)",
    desc: "Seluruh misi di Level 1, Level 2, dan Level 3 terbuka langsung tanpa gembok atau urutan paksa.",
    color: "bg-indigo-100 text-indigo-600",
  },
  {
    icon: GraduationCap,
    title: "Pilihan Kelas Bertingkat",
    desc: "Tersedia mode Kelas 1–2 (Dasar), Kelas 3–4 (Standar), dan Kelas 5–6 (Tantangan) sesuai kesiapan anak.",
    color: "bg-emerald-100 text-emerald-600",
  },
  {
    icon: HardDrive,
    title: "Simpan Progres di Perangkat",
    desc: "Progres misi dan skor tersimpan di perangkat (localStorage) serta terhubung ke /game dan /laporan-orang-tua.",
    color: "bg-amber-100 text-amber-600",
  },
  {
    icon: Code2,
    title: "Widget & Dual-View Python",
    desc: "Uji logika secara langsung lewat Saklar Logika ↔ Python dan misi interaktif Dual-View di Level 3.",
    color: "bg-slate-100 text-slate-700",
  },
];

export function LandingPage({ onStartPlay }: LandingPageProps) {
  const [switchA, setSwitchA] = useState(true);
  const [switchB, setSwitchB] = useState(false);
  const [operator, setOperator] = useState<SimOperator>("DAN");

  const missionStats = useMemo(() => {
    const l1Unique = new Set([
      ...GRADE_MISSION_IDS["1-2"],
      ...GRADE_MISSION_IDS["3-4"],
      ...GRADE_MISSION_IDS["5-6"],
    ]).size;
    const l1Min = Math.min(
      GRADE_MISSION_IDS["1-2"].length,
      GRADE_MISSION_IDS["3-4"].length,
      GRADE_MISSION_IDS["5-6"].length,
    );
    const l1Max = Math.max(
      GRADE_MISSION_IDS["1-2"].length,
      GRADE_MISSION_IDS["3-4"].length,
      GRADE_MISSION_IDS["5-6"].length,
    );

    const l2Unique = new Set([
      ...GRADE_Z2_MISSION_IDS["1-2"],
      ...GRADE_Z2_MISSION_IDS["3-4"],
      ...GRADE_Z2_MISSION_IDS["5-6"],
    ]).size;
    const l2Min = Math.min(
      GRADE_Z2_MISSION_IDS["1-2"].length,
      GRADE_Z2_MISSION_IDS["3-4"].length,
      GRADE_Z2_MISSION_IDS["5-6"].length,
    );
    const l2Max = Math.max(
      GRADE_Z2_MISSION_IDS["1-2"].length,
      GRADE_Z2_MISSION_IDS["3-4"].length,
      GRADE_Z2_MISSION_IDS["5-6"].length,
    );

    const l3Count = getQuestionsByLevel(3).length;
    const totalUnique = l1Unique + l2Unique + l3Count;

    return { l1Unique, l1Min, l1Max, l2Unique, l2Min, l2Max, l3Count, totalUnique };
  }, []);

  const isLampOn =
    operator === "DAN"
      ? switchA && switchB
      : operator === "ATAU"
        ? switchA || switchB
        : !switchA || switchB;

  const pythonExpr =
    operator === "DAN"
      ? "saklar_a and saklar_b"
      : operator === "ATAU"
        ? "saklar_a or saklar_b"
        : "(not saklar_a) or saklar_b";

  const operatorMeaning =
    operator === "DAN"
      ? "Lampu menyala hanya jika Saklar A DAN Saklar B sama-sama NYALA."
      : operator === "ATAU"
        ? "Lampu menyala jika minimal salah satu saklar NYALA."
        : "Janji 'Jika A maka B': lampu hanya mati jika A NYALA tetapi B MATI!";

  return (
    <div className="w-full space-y-10 pb-12 sm:space-y-14">
      {/* HERO SECTION (Full-Bleed Edge-to-Edge) */}
      <section className="relative w-full overflow-hidden border-b border-slate-200 bg-white py-8 shadow-sm sm:py-12 lg:py-16">
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-indigo-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-emerald-100/70 blur-3xl" />
        <FloatingLogicBlocks3D />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="w-full min-w-0 space-y-5 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                <Sparkles className="size-3.5 shrink-0" />
                {missionStats.totalUnique} Misi Aktif • {AVAILABLE_GAMES_COUNT} Mini-Game • Kelas 1–6
              </span>

              <h1 className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl lg:text-5xl">
                Latih Anak Berpikir Runtut, Kritis, dan Siap Berkarya di Era AI
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base lg:text-lg">
                Belajar logika matematika lewat visual interaktif yang terstruktur. Anak berlatih
                mulai dari cek fakta &amp; negasi, aturan DAN/ATAU/Jika–Maka, hingga Dual-View
                logika dan kode Python secara langsung di browser.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => onStartPlay(1)}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-base font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] sm:w-auto"
                >
                  Mulai Misi Pertama
                  <ArrowRight className="size-5" />
                </button>

                <button
                  type="button"
                  onClick={() => onStartPlay(3)}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40 sm:w-auto"
                >
                  <Terminal className="size-4 text-indigo-600" />
                  Intip Level Python
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-slate-600">
                <Link
                  to="/game"
                  className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  <Gamepad2 className="size-4" />
                  Buka {AVAILABLE_GAMES_COUNT} Mini-Game Logika
                </Link>
                <Link
                  to="/laporan-orang-tua"
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 hover:underline"
                >
                  <BarChart3 className="size-4" />
                  Lihat Laporan Orang Tua
                </Link>
              </div>
            </div>

          {/* MINI SIMULATOR SAKLAR LOGIKA <-> PYTHON */}
          <div className="w-full min-w-0 lg:col-span-6">
            <div className="w-full max-w-full overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/90 p-4 shadow-inner sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                    <Zap className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900">Saklar Logika ↔ Python</h2>
                    <p className="text-xs text-slate-500">
                      Coba ubah saklar &amp; aturan untuk melihat efeknya
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold transition ${
                    isLampOn
                      ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {isLampOn ? "LAMPU NYALA" : "LAMPU MATI"}
                </span>
              </div>

              {/* Controls: Saklar A, Operator, Saklar B + Lampu */}
              <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setSwitchA((v) => !v)}
                  className={`flex w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition ${
                    switchA
                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wide">Saklar A</span>
                  <span
                    className={`my-2 inline-flex h-7 w-14 items-center rounded-full p-1 transition ${
                      switchA ? "justify-end bg-emerald-500" : "justify-start bg-slate-300"
                    }`}
                  >
                    <span className="size-5 rounded-full bg-white shadow" />
                  </span>
                  <span className="font-mono text-xs font-bold">
                    {switchA ? "True (NYALA)" : "False (MATI)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSwitchB((v) => !v)}
                  className={`flex w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition ${
                    switchB
                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wide">Saklar B</span>
                  <span
                    className={`my-2 inline-flex h-7 w-14 items-center rounded-full p-1 transition ${
                      switchB ? "justify-end bg-emerald-500" : "justify-start bg-slate-300"
                    }`}
                  >
                    <span className="size-5 rounded-full bg-white shadow" />
                  </span>
                  <span className="font-mono text-xs font-bold">
                    {switchB ? "True (NYALA)" : "False (MATI)"}
                  </span>
                </button>

                {/* Lamp Visual 3D */}
                <div
                  className={`flex w-full min-w-0 flex-col items-center justify-center rounded-2xl border-2 p-4 text-center transition-all duration-300 ${
                    isLampOn
                      ? "border-amber-300 bg-amber-50/90 shadow-md shadow-amber-200/60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <LogicLamp3D isOn={isLampOn} />
                  <p className="mt-1 text-xs font-extrabold text-slate-800">
                    {isLampOn ? "NYALA ✨" : "MATI"}
                  </p>
                </div>
              </div>

              {/* Operator Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "DAN", label: "DAN (and)" },
                    { id: "ATAU", label: "ATAU (or)" },
                    { id: "JIKA_MAKA", label: "JIKA → MAKA" },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setOperator(op.id)}
                    className={`min-w-fit flex-1 cursor-pointer rounded-xl px-3.5 py-2 text-center text-xs font-bold transition ${
                      operator === op.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>

              <p className="mt-3 text-xs font-medium text-slate-600">{operatorMeaning}</p>

              {/* Real-time Python Block */}
              <div className="mt-3 w-full max-w-full overflow-hidden rounded-2xl bg-slate-900 p-4 text-xs text-slate-100 shadow-sm">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-[11px] text-slate-400">
                  <span className="font-mono font-semibold text-indigo-300">
                    simulasi_saklar.py
                  </span>
                  <span>Output real-time</span>
                </div>
                <pre className="w-full max-w-full overflow-x-auto leading-relaxed">
                  <code>
                    <span className="text-sky-300">saklar_a</span> ={" "}
                    <span className={switchA ? "text-emerald-400" : "text-amber-400"}>
                      {switchA ? "True" : "False"}
                    </span>
                    {"\n"}
                    <span className="text-sky-300">saklar_b</span> ={" "}
                    <span className={switchB ? "text-emerald-400" : "text-amber-400"}>
                      {switchB ? "True" : "False"}
                    </span>
                    {"\n"}
                    <span className="text-sky-300">lampu</span> = {pythonExpr}
                    {"\n"}
                    <span className="text-slate-400"># Output:</span>{" "}
                    <span
                      className={`font-bold ${isLampOn ? "text-emerald-400" : "text-rose-400"}`}
                    >
                      {isLampOn ? "True (NYALA)" : "False (MATI)"}
                    </span>
                  </code>
                </pre>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* 4 MANFAAT UTAMA */}
      <section className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Mengapa Belajar Logika di NalarKode?
            </h2>
            <p className="text-sm text-slate-600">
              Empat fondasi penting untuk kecakapan matematika dan pemrograman anak.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.title}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200"
              >
                <div
                  className={`mb-3 inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${benefit.color}`}
                >
                  <Icon className="size-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{benefit.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{benefit.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 KARTU TAHAP BELAJAR BERTINGKAT */}
      <section className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            3 Tahap Belajar Bertingkat
          </h2>
          <p className="text-sm text-slate-600">
            Pilih level yang sesuai dengan kesiapan kelas anak, atau ikuti secara berurutan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {LEVELS.map((lvl) => {
            const pillStyle =
              lvl.accentColor === "emerald"
                ? "bg-emerald-100 text-emerald-700"
                : lvl.accentColor === "indigo"
                  ? "bg-indigo-100 text-indigo-700"
                  : "bg-amber-100 text-amber-800";

            const borderHover =
              lvl.accentColor === "emerald"
                ? "hover:border-emerald-300"
                : lvl.accentColor === "indigo"
                  ? "hover:border-indigo-300"
                  : "hover:border-amber-300";

            const levelSummary =
              lvl.id === 1
                ? {
                    badge: `Zona Taman Hijau • ${missionStats.l1Unique} Misi Unik`,
                    title: "Level 1 • Zona Taman Hijau",
                    subtitle: "Cek Fakta & Negasi",
                    description: `Latihan logika visual, pencocokan pola, kode & tabel, serta Cek Fakta (BENAR/SALAH) dan Negasi (BUKAN). Seluruh ${missionStats.l1Unique} misi tersedia di semua kelas dengan tingkat kesulitan berbeda.`,
                    examples:
                      "Contoh misi: Dekomposisi Bangun, Alat Sekolah, Radar Koordinat, Hitung Objek, Sandi Cuaca, dan Timbangan Buah.",
                  }
                : lvl.id === 2
                  ? {
                      badge: `Zona Lembah Biru • ${missionStats.l2Unique} Misi Unik`,
                      title: "Level 2 • Zona Lembah Biru",
                      subtitle: "Aturan DAN, ATAU & Janji",
                      description: `Penalaran terstruktur lewat aljabar visual, timbangan, pola bilangan/tabel, rotasi, jejak arah, serta Tahap 2: Aturan DAN, ATAU & Janji (JIKA... MAKA...). Tersedia ${missionStats.l2Min}–${missionStats.l2Max} misi per kelas.`,
                      examples:
                        "Contoh misi: Ukur Panjang, Pola Segi & Titik, Timbangan Buah, Putar Benda, Aljabar Taman, Tabel Pola Angka, Matriks Panah, Jejak Panah, Gerak Grid, dan Putar Bianglala.",
                    }
                  : {
                      badge: `Zona Kota Galaksi • ${missionStats.l3Count} Misi Aktif`,
                      title: "Level 3 • Dual-View Logika & Python",
                      subtitle: "Tahap Awal, Menengah & Lanjutan",
                      description:
                        "Jembatan langsung dari visual ke kode Python (grid[r][c], count(), dict, for loop & range(), variabel, operator, serta ekspresi boolean and, or, not).",
                      examples:
                        "Contoh misi: Radar Koordinat (grid[r][c]), Hitung Objek & Detektif Blok, Sandi Segitiga & Cuaca (dict), Pola Bilangan & Tabel (for loop), Tebak Operator & Rantai Angka, dan Gelombang & Sinyal.",
                    };

            return (
              <div
                key={lvl.id}
                className={`flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition sm:p-6 ${borderHover}`}
              >
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${pillStyle}`}>
                      {levelSummary.badge}
                    </span>
                    <span className="text-2xl" aria-hidden="true">
                      {lvl.badgeEmoji}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{levelSummary.title}</h3>
                  <p className="mt-1 text-xs font-semibold text-indigo-600">
                    {levelSummary.subtitle}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {levelSummary.description}
                  </p>
                  <p className="mt-2.5 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200/70">
                    {levelSummary.examples}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onStartPlay(lvl.id)}
                  className="mt-5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-600"
                >
                  Buka Level {lvl.id}
                  <ArrowRight className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
