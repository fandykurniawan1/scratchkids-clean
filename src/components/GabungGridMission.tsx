import { useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronRight, Flame, HelpCircle, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import { playLockedSound, playNodeClickSound } from "@/lib/soundEffects";

interface GabungGridMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

type PixelGrid = number[][];

interface GridOrQuestion {
  id: string;
  title: string;
  gridA: PixelGrid;
  gridB: PixelGrid;
  correctOptionId: "a" | "b" | "c";
  pythonToast: string;
  options: { id: "a" | "b" | "c"; grid: PixelGrid }[];
}

const QUESTIONS: GridOrQuestion[] = [
  {
    id: "go-1",
    title: "Tantangan Grid 2×2",
    gridA: [
      [0, 0],
      [1, 0],
    ],
    gridB: [
      [1, 1],
      [0, 0],
    ],
    correctOptionId: "b",
    pythonToast: 'grid_A | grid_B == "b" ✓',
    options: [
      {
        id: "a",
        grid: [
          [1, 1],
          [0, 1],
        ],
      },
      {
        id: "b",
        grid: [
          [1, 1],
          [1, 0],
        ],
      },
      {
        id: "c",
        grid: [
          [1, 0],
          [1, 0],
        ],
      },
    ],
  },
  {
    id: "go-2",
    title: "Tantangan Grid 2×2",
    gridA: [
      [1, 0],
      [0, 1],
    ],
    gridB: [
      [0, 1],
      [0, 0],
    ],
    correctOptionId: "a",
    pythonToast: 'grid_A | grid_B == "a" ✓',
    options: [
      {
        id: "a",
        grid: [
          [1, 1],
          [0, 1],
        ],
      },
      {
        id: "b",
        grid: [
          [1, 0],
          [1, 1],
        ],
      },
      {
        id: "c",
        grid: [
          [0, 1],
          [0, 1],
        ],
      },
    ],
  },
  {
    id: "go-3",
    title: "Tantangan Grid 2×2",
    gridA: [
      [0, 1],
      [0, 0],
    ],
    gridB: [
      [0, 0],
      [1, 1],
    ],
    correctOptionId: "c",
    pythonToast: 'grid_A | grid_B == "c" ✓',
    options: [
      {
        id: "a",
        grid: [
          [1, 1],
          [1, 0],
        ],
      },
      {
        id: "b",
        grid: [
          [0, 1],
          [1, 0],
        ],
      },
      {
        id: "c",
        grid: [
          [0, 1],
          [1, 1],
        ],
      },
    ],
  },
  {
    id: "go-4",
    title: "Tantangan Grid 2×2",
    gridA: [
      [1, 0],
      [1, 0],
    ],
    gridB: [
      [0, 1],
      [0, 1],
    ],
    correctOptionId: "a",
    pythonToast: 'grid_A | grid_B == "a"  # penuh hitam! ✓',
    options: [
      {
        id: "a",
        grid: [
          [1, 1],
          [1, 1],
        ],
      },
      {
        id: "b",
        grid: [
          [1, 0],
          [1, 1],
        ],
      },
      {
        id: "c",
        grid: [
          [0, 1],
          [1, 1],
        ],
      },
    ],
  },
  {
    id: "go-5",
    title: "Tantangan Grid 3×3",
    gridA: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    gridB: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 0, 1],
    ],
    correctOptionId: "c",
    pythonToast: 'grid_A | grid_B == "c"  # pola + & 2 sudut! ✓',
    options: [
      {
        id: "a",
        grid: [
          [1, 1, 0],
          [1, 1, 1],
          [0, 1, 0],
        ],
      },
      {
        id: "b",
        grid: [
          [1, 1, 1],
          [1, 1, 1],
          [0, 1, 1],
        ],
      },
      {
        id: "c",
        grid: [
          [1, 1, 0],
          [1, 1, 1],
          [0, 1, 1],
        ],
      },
    ],
  },
];

function PixelGridBox({
  grid,
  cellClass = "size-6 sm:size-7",
}: {
  grid: PixelGrid;
  cellClass?: string;
}) {
  const cols = grid[0]?.length ?? 2;

  return (
    <div
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      className="inline-grid gap-0.5 rounded-xl border-2 border-slate-700 bg-slate-700 p-0.5 shadow-xs"
    >
      {grid.flatMap((row, rIdx) =>
        row.map((val, cIdx) => (
          <span
            key={`${rIdx}-${cIdx}`}
            style={{ backgroundColor: val === 1 ? "#111111" : "#ffffff" }}
            className={`${cellClass} rounded-[4px] transition-colors`}
          />
        )),
      )}
    </div>
  );
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function gridSig(g: PixelGrid): string {
  return g.map((r) => r.join("")).join("/");
}

function build20GridQuestions(grade: GradeLevel): GridOrQuestion[] {
  const seed = grade === "1-2" ? 6101 : grade === "3-4" ? 7101 : 8101;
  const rng = createSeededRng(seed);
  const list: GridOrQuestion[] = [...QUESTIONS];
  const seen = new Set<string>();

  let guard = 0;
  while (list.length < 20 && guard < 1500) {
    guard += 1;
    const i = list.length;
    const size = i < 7 ? 2 : i < 14 && grade === "1-2" ? 2 : 3;
    const genGrid = (): PixelGrid =>
      Array.from({ length: size }, () =>
        Array.from({ length: size }, () => (rng() < 0.42 ? 1 : 0)),
      );
    const gridA = genGrid();
    const gridB = genGrid();
    const merged: PixelGrid = gridA.map((row, r) =>
      row.map((v, c) => (v === 1 || gridB[r][c] === 1 ? 1 : 0)),
    );
    const sig = `${gridSig(gridA)}+${gridSig(gridB)}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const flipCell = (g: PixelGrid, r: number, c: number): PixelGrid =>
      g.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? (v === 1 ? 0 : 1) : v)));

    const d1 = flipCell(merged, Math.floor(rng() * size), Math.floor(rng() * size));
    const d2 = flipCell(merged, Math.floor(rng() * size), Math.floor(rng() * size));
    if (gridSig(d1) === gridSig(merged) || gridSig(d2) === gridSig(merged) || gridSig(d1) === gridSig(d2)) {
      continue;
    }

    const raw = shuffleDeterministic(
      [
        { grid: merged, ok: true },
        { grid: d1, ok: false },
        { grid: d2, ok: false },
      ],
      seed + i * 29,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    const correctOptionId = labels[raw.findIndex((o) => o.ok)];
    list.push({
      id: `go-gen-${grade}-${i + 1}`,
      title: `Tantangan Grid ${size}×${size}`,
      gridA,
      gridB,
      correctOptionId,
      pythonToast: `grid_A | grid_B == "${correctOptionId}" ✓`,
      options: raw.map((o, oIdx) => ({ id: labels[oIdx], grid: o.grid })),
    });
  }

  return grade === "5-6"
    ? list.map((item, qIdx) => {
        const labels: ("a" | "b" | "c")[] = ["a", "b", "c"];
        const shuffled = shuffleDeterministic(item.options, qIdx + 11);
        let nextCorrect = item.correctOptionId;
        const relabeled = shuffled.map((o, i) => {
          const nextId = labels[i] ?? o.id;
          if (o.id === item.correctOptionId) nextCorrect = nextId;
          return { ...o, id: nextId };
        });
        return { ...item, options: relabeled, correctOptionId: nextCorrect };
      })
    : list;
}

interface GridStage2Question {
  id: string;
  tag: string;
  prompt: string;
  previewGrids: Array<{ label: string; grid: PixelGrid }>;
  choices: Array<{ id: string; label: string; grid?: PixelGrid }>;
  correctId: string;
  okFeedback: string;
  badFeedback: string;
}

function buildGridStage2Questions(): GridStage2Question[] {
  return [
    {
      id: "go-s2-1",
      tag: "Soal 1 • Cek Fakta",
      prompt: "Cek Fakta: Pada Grid A, kotak kiri atas berwarna hitam (1).",
      previewGrids: [
        {
          label: "Grid A",
          grid: [
            [1, 0],
            [0, 0],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Kotak kiri atas pada Grid A memang berwarna hitam.",
      badFeedback: "✗ Lihat pojok kiri atas Grid A: warnanya hitam (1).",
    },
    {
      id: "go-s2-2",
      tag: "Soal 2 • Cek Fakta Ganda",
      prompt: "Cek Fakta Ganda: Hasil gabung OR memiliki 2 kotak hitam DAN keduanya berada di baris atas.",
      previewGrids: [
        {
          label: "Grid A",
          grid: [
            [1, 0],
            [0, 0],
          ],
        },
        {
          label: "Grid B",
          grid: [
            [0, 1],
            [0, 0],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Baris atas menjadi [1, 1] (2 kotak hitam di baris atas).",
      badFeedback: "✗ Gabungkan baris atas: [1, 0] | [0, 1] = [1, 1] (2 kotak hitam di atas).",
    },
    {
      id: "go-s2-3",
      tag: "Soal 3 • Negasi Dasar (BUKAN)",
      prompt: "Pilih grid yang BUKAN memiliki 2 kotak hitam!",
      previewGrids: [],
      choices: [
        {
          id: "a",
          label: "a",
          grid: [
            [1, 1],
            [0, 0],
          ],
        },
        {
          id: "b",
          label: "b",
          grid: [
            [1, 0],
            [1, 1],
          ],
        },
        {
          id: "c",
          label: "c",
          grid: [
            [1, 0],
            [0, 1],
          ],
        },
      ],
      correctId: "b",
      okFeedback: "✓ Tepat! Grid b memiliki 3 kotak hitam, jadi BUKAN 2 kotak hitam.",
      badFeedback: "✗ Grid a dan c memiliki 2 kotak hitam; cari yang jumlahnya BUKAN 2.",
    },
    {
      id: "go-s2-4",
      tag: "Soal 4 • Negasi & Cek Fakta",
      prompt: "Pernyataan: Grid [[1, 1], [1, 1]] TIDAK memiliki kotak putih sama sekali.",
      previewGrids: [
        {
          label: "Grid",
          grid: [
            [1, 1],
            [1, 1],
          ],
        },
      ],
      choices: [
        { id: "true", label: "BENAR" },
        { id: "false", label: "SALAH" },
      ],
      correctId: "true",
      okFeedback: "✓ Benar! Keempat kotak berwarna hitam, jadi tidak ada kotak putih.",
      badFeedback: "✗ Semua 4 kotak berwarna hitam, sehingga pernyataan bernilai BENAR.",
    },
    {
      id: "go-s2-5",
      tag: "Soal 5 • Tantangan Negasi",
      prompt: "Pilih grid yang BUKAN penuh hitam, TETAPI kotak kanan bawahnya berwarna hitam!",
      previewGrids: [],
      choices: [
        {
          id: "a",
          label: "a",
          grid: [
            [1, 1],
            [1, 1],
          ],
        },
        {
          id: "b",
          label: "b",
          grid: [
            [1, 1],
            [1, 0],
          ],
        },
        {
          id: "c",
          label: "c",
          grid: [
            [0, 1],
            [0, 1],
          ],
        },
      ],
      correctId: "c",
      okFeedback: "✓ Tepat! Grid c tidak penuh hitam DAN kotak kanan bawahnya hitam.",
      badFeedback: "✗ Grid a penuh hitam, sedangkan Grid b kanan bawahnya putih.",
    },
  ];
}

export function GabungGridMission({
  gradeLevel = "3-4",
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: GabungGridMissionProps) {
  const { prefersReducedMotion } = useAnimation3D();
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakingOpt, setShakingOpt] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [burstKey, setBurstKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadGameBestScores()["gabung-grid"] ?? 0);

  const activeQuestions = build20GridQuestions(gradeLevel);
  const stage2Questions = buildGridStage2Questions();
  const stage1Count = activeQuestions.length;
  const totalSteps = stage1Count + stage2Questions.length;
  const isStage2 = idx >= stage1Count;

  useEffect(() => {
    setIdx(0);
    setSelectedId(null);
    setStatus("idle");
    setScore(0);
    setCombo(1);
  }, [gradeLevel]);

  const q = !isStage2 ? activeQuestions[idx] : null;
  const q2 = isStage2 ? stage2Questions[idx - stage1Count] : null;
  if (!q && !q2) return null;

  const isLast = idx === totalSteps - 1;
  const solvedCount = idx + (status === "correct" ? 1 : 0);
  const progressPct = Math.round((solvedCount / totalSteps) * 100);

  const mergedGrid = q
    ? q.options.find((o) => o.id === q.correctOptionId)?.grid ?? q.gridA
    : null;

  const handleChoose = (optId: string) => {
    if (status === "correct") return;
    const targetId = isStage2 ? q2!.correctId : q!.correctOptionId;
    setSelectedId(optId);
    if (optId === targetId) {
      playNodeClickSound(soundMuted);
      setStatus("correct");
      const nextScore = score + 100 * combo;
      setScore(nextScore);
      setCombo((c) => Math.min(5, c + 1));
      if (isLast) {
        setCelebrateKey((k) => k + 1);
      } else {
        setBurstKey((k) => k + 1);
      }
    } else {
      playLockedSound(soundMuted);
      setStatus("wrong");
      setCombo(1);
      setShakingOpt(optId);
      onWrongAttempt();
      window.setTimeout(() => {
        setShakingOpt((prev) => (prev === optId ? null : prev));
      }, 450);
    }
  };

  const handleNextOrFinish = () => {
    if (isLast) {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const finalScore = Math.max(score, 400) + bonus;
      const saved = saveGameBestScore("gabung-grid", finalScore);
      setBestScore(saved.bestScore);
      try {
        window.localStorage.setItem(
          `nalarkode:gabung-grid:stage2:${gradeLevel}`,
          JSON.stringify({ done: true, score: finalScore }),
        );
      } catch {
        // Ignore storage errors
      }
      onAllSolved();
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
      setStatus("idle");
    }
  };

  const jumpToStage = (targetIdx: number) => {
    setIdx(targetIdx);
    setSelectedId(null);
    setStatus("idle");
  };

  return (
    <div className="relative overflow-hidden rounded-3xl p-1">
      <DecomposeSparkle3D burstTrigger={burstKey} celebrateTrigger={celebrateKey} />

      <div className="relative z-10 space-y-4">
        {/* Stage Stepper (Unlocked / Bebas Pilih) */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => jumpToStage(0)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              !isStage2
                ? "border-amber-400 bg-amber-100 text-amber-900 shadow-xs ring-2 ring-amber-200"
                : "border-emerald-300 bg-emerald-100 text-emerald-800"
            }`}
          >
            {isStage2 && <Check className="h-3.5 w-3.5" />}
            Tahap 1: 20 Soal Gabung Grid
          </button>
          <span className="text-slate-400">→</span>
          <button
            type="button"
            onClick={() => jumpToStage(stage1Count)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all hover:brightness-95 ${
              isStage2
                ? "border-purple-400 bg-purple-100 text-purple-900 shadow-xs ring-2 ring-purple-200"
                : "border-purple-200 bg-purple-50 text-purple-700"
            }`}
          >
            Tahap 2: Cek Fakta &amp; Negasi
          </button>
        </div>

        {/* Progress & Score Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-full border-b-2 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-xs">
              {idx + 1}
            </span>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
              {isStage2
                ? `Tahap 2 • ${idx - stage1Count + 1} / ${stage2Questions.length}`
                : `${solvedCount} / ${stage1Count} Soal`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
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

        {/* Gradient Progress Bar */}
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 ring-1 ring-slate-200">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500 transition-all duration-500 ease-out"
          />
        </div>

        {!isStage2 && q ? (
          <div key={q.id} className="animate-slide-fade-in space-y-4">
            {/* Equation Card: Grid A + Grid B = [ ? ] */}
            <div className="flex flex-col items-center rounded-3xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-white to-orange-50/40 p-4 text-center shadow-sm">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-amber-900 shadow-xs ring-1 ring-amber-200">
                <Sparkles className="size-3.5 text-amber-500" />
                {q.title}
              </span>

              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
                <div
                  className={`flex flex-col items-center gap-1 transition-transform duration-500 ${
                    status === "correct" && !prefersReducedMotion ? "translate-x-2" : ""
                  }`}
                >
                  <PixelGridBox grid={q.gridA} cellClass="size-6 sm:size-7" />
                  <span className="text-[10px] font-extrabold text-slate-500">Grid A</span>
                </div>

                <span className="text-2xl font-black text-slate-600">+</span>

                <div
                  className={`flex flex-col items-center gap-1 transition-transform duration-500 ${
                    status === "correct" && !prefersReducedMotion ? "-translate-x-2" : ""
                  }`}
                >
                  <PixelGridBox grid={q.gridB} cellClass="size-6 sm:size-7" />
                  <span className="text-[10px] font-extrabold text-slate-500">Grid B</span>
                </div>

                <span className="text-2xl font-black text-slate-600">=</span>

                <div className="flex flex-col items-center gap-1">
                  {status === "correct" && mergedGrid ? (
                    <div className="animate-pop-in rounded-2xl bg-emerald-100 p-1.5 ring-2 ring-emerald-400">
                      <PixelGridBox grid={mergedGrid} cellClass="size-6 sm:size-7" />
                    </div>
                  ) : (
                    <span className="inline-flex size-16 items-center justify-center rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 text-2xl font-black text-amber-700 sm:size-18">
                      ?
                    </span>
                  )}
                  <span className="text-[10px] font-extrabold text-slate-500">Hasil</span>
                </div>
              </div>
            </div>

            {/* 3 Squishy Choice Cards */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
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
                    className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-b-[5px] p-2.5 shadow-sm transition-all duration-150 ${
                      isCorrect
                        ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-50 to-emerald-100/70 ring-4 ring-emerald-200"
                        : isWrong
                          ? "border-amber-400 border-b-amber-600 bg-amber-50 ring-2 ring-amber-200"
                          : "border-slate-200 border-b-slate-300 bg-gradient-to-b from-white to-slate-50/80 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md active:translate-y-1 active:border-b-2"
                    } ${isShaking && !prefersReducedMotion ? "animate-gentle-shake" : ""}`}
                  >
                    <div className="flex w-full items-center justify-between px-1">
                      <span
                        className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-extrabold uppercase ${
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : isWrong
                              ? "bg-amber-500 text-white"
                              : "bg-indigo-100 text-indigo-800"
                        }`}
                      >
                        {opt.id}
                      </span>
                      {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                    </div>

                    <PixelGridBox
                      grid={opt.grid}
                      cellClass={q.gridA.length === 3 ? "size-4 sm:size-5" : "size-5 sm:size-6"}
                    />
                  </button>
                );
              })}
            </div>

            {status === "correct" && (
              <div className="animate-slide-fade-in space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-3.5 text-emerald-900 shadow-xs">
                <p className="text-xs font-extrabold sm:text-sm">
                  Benar! Setiap kotak hitam dari Grid A atau Grid B tetap hitam!
                </p>
                <p className="rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300">
                  {q.pythonToast}
                </p>
              </div>
            )}

            {status === "wrong" && (
              <div className="animate-slide-fade-in flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 sm:text-sm">
                <HelpCircle className="mt-0.5 size-4 shrink-0 text-sky-600" />
                <p>Ingat! Jika salah satu kotak hitam, maka hasil gabungannya juga hitam.</p>
              </div>
            )}
          </div>
        ) : q2 ? (
          <div key={q2.id} className="animate-slide-fade-in space-y-4">
            <div className="rounded-3xl border-2 border-purple-200 bg-gradient-to-b from-purple-50/70 via-white to-amber-50/40 p-4 text-center shadow-sm">
              <span className="mb-2 inline-block rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-900">
                {q2.tag}
              </span>
              {q2.previewGrids.length > 0 && (
                <div className="my-3 flex flex-wrap items-center justify-center gap-4">
                  {q2.previewGrids.map((pg, pIdx) => (
                    <div key={`pg-${pIdx}`} className="flex flex-col items-center gap-1">
                      <PixelGridBox grid={pg.grid} cellClass="size-6 sm:size-7" />
                      <span className="text-[10px] font-extrabold text-slate-600">
                        {pg.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-sm font-extrabold text-slate-900 sm:text-base">{q2.prompt}</p>
            </div>

            <div
              className={`grid gap-3 ${
                q2.choices.length === 2 ? "grid-cols-2" : "grid-cols-3"
              }`}
            >
              {q2.choices.map((ch) => {
                const isSelected = selectedId === ch.id;
                const isCorrect = status === "correct" && ch.id === q2.correctId;
                const isWrong = status === "wrong" && isSelected;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={status === "correct"}
                    onClick={() => handleChoose(ch.id)}
                    className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-b-4 p-3 font-extrabold transition-all ${
                      isCorrect
                        ? "border-emerald-500 border-b-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300"
                        : isWrong
                          ? "animate-gentle-shake border-amber-500 border-b-amber-700 bg-amber-50 text-amber-900"
                          : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-purple-400"
                    }`}
                  >
                    {ch.grid && <PixelGridBox grid={ch.grid} cellClass="size-5 sm:size-6" />}
                    <div className="flex items-center gap-1.5 text-sm">
                      {ch.id === "true" && <Check className="size-4 text-emerald-600" />}
                      {ch.id === "false" && <X className="size-4 text-rose-600" />}
                      <span>{ch.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {status === "correct" && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
                {q2.okFeedback}
              </div>
            )}
            {status === "wrong" && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-900 sm:text-sm">
                {q2.badFeedback}
              </div>
            )}
          </div>
        ) : null}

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
              ) : idx + 1 === stage1Count ? (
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
              Ketuk salah satu pilihan di atas ya!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
