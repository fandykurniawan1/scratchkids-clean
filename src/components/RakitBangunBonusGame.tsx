import { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { playLockedSound, playNodeClickSound, playWinSound } from "@/lib/soundEffects";

interface RakitBangunBonusGameProps {
  soundMuted: boolean;
  onBurst: () => void;
  onCelebrate: () => void;
  onFinishToMap: () => void;
}

type RocketPieceId = "nose" | "body" | "windows" | "fins";

interface RocketPieceMeta {
  id: RocketPieceId;
  label: string;
  colorClass: string;
}

const ROCKET_PIECES: RocketPieceMeta[] = [
  { id: "nose", label: "Moncong Segitiga", colorClass: "bg-sky-50 border-sky-300 text-sky-900" },
  { id: "body", label: "Badan Kotak", colorClass: "bg-orange-50 border-orange-300 text-orange-900" },
  { id: "windows", label: "2 Jendela Bulat", colorClass: "bg-amber-50 border-amber-300 text-amber-900" },
  { id: "fins", label: "2 Sirip Samping", colorClass: "bg-slate-100 border-slate-300 text-slate-900" },
];

interface QuickShadowChallenge {
  id: string;
  prompt: string;
  correctId: "a" | "b";
  options: { id: "a" | "b"; label: string; kind: "robot-round" | "robot-square" | "flower-yes" | "flower-no" | "tree-5" | "tree-bush" }[];
}

const QUICK_SHADOWS: QuickShadowChallenge[] = [
  {
    id: "qs-1",
    prompt: "Mana bayangan Robot dengan antena BULAT?",
    correctId: "a",
    options: [
      { id: "a", label: "Antena Bulat", kind: "robot-round" },
      { id: "b", label: "Antena Kotak", kind: "robot-square" },
    ],
  },
  {
    id: "qs-2",
    prompt: "Mana bayangan Lingkaran yang MEMEGANG BUNGA?",
    correctId: "b",
    options: [
      { id: "a", label: "Tanpa Bunga", kind: "flower-no" },
      { id: "b", label: "Pegang Bunga", kind: "flower-yes" },
    ],
  },
  {
    id: "qs-3",
    prompt: "Mana bayangan Pohon BERKELOPAK 5 bulat?",
    correctId: "a",
    options: [
      { id: "a", label: "Kelopak 5", kind: "tree-5" },
      { id: "b", label: "Rimbun Acak", kind: "tree-bush" },
    ],
  },
];

function QuickShadowSvg({
  kind,
}: {
  kind: QuickShadowChallenge["options"][number]["kind"];
}) {
  const fill = "#111111";
  if (kind === "robot-round" || kind === "robot-square") {
    return (
      <svg viewBox="0 0 80 72" className="size-16 shrink-0" aria-label={kind}>
        <line x1="40" y1="16" x2="40" y2="8" stroke={fill} strokeWidth="3" />
        {kind === "robot-round" ? (
          <circle cx="40" cy="6" r="4" fill={fill} />
        ) : (
          <rect x="36" y="2" width="8" height="7" rx="1" fill={fill} />
        )}
        <rect x="24" y="16" width="32" height="20" rx="4" fill={fill} />
        <rect x="26" y="38" width="28" height="22" rx="4" fill={fill} />
        <rect x="30" y="60" width="7" height="9" fill={fill} />
        <rect x="43" y="60" width="7" height="9" fill={fill} />
      </svg>
    );
  }
  if (kind === "flower-yes" || kind === "flower-no") {
    return (
      <svg viewBox="0 0 80 72" className="size-16 shrink-0" aria-label={kind}>
        <circle cx="36" cy="40" r="18" fill={fill} />
        <path d="M52 36 Q62 24 60 16" fill="none" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
        {kind === "flower-yes" && (
          <>
            <line x1="60" y1="18" x2="60" y2="8" stroke={fill} strokeWidth="2.5" />
            <circle cx="60" cy="6" r="5" fill={fill} />
          </>
        )}
        <line x1="30" y1="58" x2="30" y2="68" stroke={fill} strokeWidth="3" />
        <line x1="42" y1="58" x2="42" y2="68" stroke={fill} strokeWidth="3" />
      </svg>
    );
  }
  if (kind === "tree-5") {
    return (
      <svg viewBox="0 0 80 72" className="size-16 shrink-0" aria-label="Pohon kelopak 5">
        <path d="M36 46 L33 66 L47 66 L44 46 Z" fill={fill} />
        <circle cx="40" cy="18" r="8" fill={fill} />
        <circle cx="30" cy="27" r="8" fill={fill} />
        <circle cx="50" cy="27" r="8" fill={fill} />
        <circle cx="33" cy="39" r="8" fill={fill} />
        <circle cx="47" cy="39" r="8" fill={fill} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 72" className="size-16 shrink-0" aria-label="Pohon rimbun">
      <line x1="40" y1="66" x2="40" y2="42" stroke={fill} strokeWidth="5" />
      <polygon points="18,36 34,12 52,18 64,34 50,48 24,46" fill={fill} />
    </svg>
  );
}

function MergeResultSvg({ variant }: { variant: "x-plus" | "x-v" | "x-h" }) {
  const stroke = "#ee6c4d";
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-label={variant}>
      <rect x="10" y="10" width="44" height="44" rx="3" fill="#fff" stroke={stroke} strokeWidth="3" />
      <line x1="10" y1="10" x2="54" y2="54" stroke={stroke} strokeWidth="3" />
      <line x1="54" y1="10" x2="10" y2="54" stroke={stroke} strokeWidth="3" />
      {(variant === "x-plus" || variant === "x-h") && (
        <line x1="10" y1="32" x2="54" y2="32" stroke={stroke} strokeWidth="3" />
      )}
      {(variant === "x-plus" || variant === "x-v") && (
        <line x1="32" y1="10" x2="32" y2="54" stroke={stroke} strokeWidth="3" />
      )}
    </svg>
  );
}

export function RakitBangunBonusGame({
  soundMuted,
  onBurst,
  onCelebrate,
  onFinishToMap,
}: RakitBangunBonusGameProps) {
  const { prefersReducedMotion } = useAnimation3D();

  const [round, setRound] = useState<1 | 2 | 3 | "done">(1);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [bestScore, setBestScore] = useState(
    () => loadGameBestScores()["rakit-bangun-ajaib"] ?? 0,
  );
  const [pythonToast, setPythonToast] = useState<string | null>(null);

  // Round 1 state: rocket pieces
  const [placedPieces, setPlacedPieces] = useState<Record<RocketPieceId, boolean>>({
    nose: false,
    body: false,
    windows: false,
    fins: false,
  });

  // Round 2 state: 3 quick shadows
  const [qsIdx, setQsIdx] = useState(0);
  const [qsStatus, setQsStatus] = useState<"idle" | "correct" | "wrong">("idle");

  // Round 3 state: merge 2 objects
  const [mergedAnim, setMergedAnim] = useState(false);
  const [r3Choice, setR3Choice] = useState<"a" | "b" | "c" | null>(null);
  const [r3Status, setR3Status] = useState<"idle" | "correct" | "wrong">("idle");

  const r1Done = Object.values(placedPieces).every(Boolean);
  const currentQs = QUICK_SHADOWS[qsIdx];

  const handlePlacePiece = (id: RocketPieceId) => {
    if (placedPieces[id]) return;
    playNodeClickSound(soundMuted);
    const next = { ...placedPieces, [id]: true };
    setPlacedPieces(next);
    setScore((s) => s + 50);
    onBurst();
    if (Object.values(next).every(Boolean)) {
      setPythonToast("rakit_roket() -> selesai! ✓");
    }
  };

  const handleQuickShadowPick = (optId: "a" | "b") => {
    if (!currentQs || qsStatus === "correct") return;
    if (optId === currentQs.correctId) {
      playNodeClickSound(soundMuted);
      setQsStatus("correct");
      const nextCombo = Math.min(5, combo + 1);
      setCombo(nextCombo);
      setScore((s) => s + 75 * combo);
      onBurst();
      if (qsIdx === QUICK_SHADOWS.length - 1) {
        setPythonToast(`combo = ${nextCombo}  # kilat! ✓`);
      }
    } else {
      playLockedSound(soundMuted);
      setQsStatus("wrong");
      setCombo(1);
    }
  };

  const handleRound3Pick = (optId: "a" | "b" | "c") => {
    if (!mergedAnim || r3Status === "correct") return;
    setR3Choice(optId);
    if (optId === "b") {
      playWinSound(soundMuted);
      setR3Status("correct");
      const finalScore = score + 150 * combo;
      setScore(finalScore);
      const saved = saveGameBestScore("rakit-bangun-ajaib", finalScore);
      setBestScore(saved.bestScore);
      setPythonToast("gabung(A, B) == utuh ✓");
      onCelebrate();
    } else {
      playLockedSound(soundMuted);
      setR3Status("wrong");
    }
  };

  const handleRestartBonus = () => {
    playNodeClickSound(soundMuted);
    setRound(1);
    setScore(0);
    setCombo(1);
    setPythonToast(null);
    setPlacedPieces({ nose: false, body: false, windows: false, fins: false });
    setQsIdx(0);
    setQsStatus("idle");
    setMergedAnim(false);
    setR3Choice(null);
    setR3Status("idle");
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-indigo-50 p-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-xl bg-amber-400 text-amber-950 shadow-xs">
            <Gamepad2 className="size-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
              Game Bonus: Rakit Bangun Ajaib
            </p>
            <p className="text-[11px] font-semibold text-slate-500">
              {round === "done" ? "Semua Ronde Selesai!" : `Ronde ${round} / 3`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-orange-700 ring-1 ring-orange-200">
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

      {pythonToast && (
        <div className="animate-slide-fade-in rounded-xl bg-slate-900 px-3.5 py-2 font-mono text-xs font-bold text-emerald-300 shadow-sm">
          {pythonToast}
        </div>
      )}

      {/* RONDE 1: RAKIT ROKET MINI */}
      {round === 1 && (
        <div className="animate-slide-fade-in space-y-3">
          <div className="flex flex-col items-center rounded-3xl border-2 border-sky-200 bg-sky-50/60 p-4 text-center">
            <p className="mb-2 text-xs font-extrabold text-sky-900 sm:text-sm">
              Ketuk semua potongan di bawah untuk merakit Roket Mini!
            </p>

            <svg viewBox="0 0 180 128" className="h-32 w-44" aria-label="Kerangka Roket Mini">
              {/* Fins */}
              <polygon
                points="70,68 44,96 70,96"
                fill={placedPieces.fins ? "#b5b5b5" : "none"}
                stroke={placedPieces.fins ? "#1e293b" : "#94a3b8"}
                strokeWidth="2.2"
                strokeDasharray={placedPieces.fins ? undefined : "4 3"}
              />
              <polygon
                points="110,68 136,96 110,96"
                fill={placedPieces.fins ? "#b5b5b5" : "none"}
                stroke={placedPieces.fins ? "#1e293b" : "#94a3b8"}
                strokeWidth="2.2"
                strokeDasharray={placedPieces.fins ? undefined : "4 3"}
              />
              {/* Body */}
              <rect
                x="70"
                y="38"
                width="40"
                height="58"
                rx="4"
                fill={placedPieces.body ? "#c9491a" : "none"}
                stroke={placedPieces.body ? "#1e293b" : "#94a3b8"}
                strokeWidth="2.4"
                strokeDasharray={placedPieces.body ? undefined : "4 3"}
              />
              {/* Nose */}
              <polygon
                points="90,8 68,38 112,38"
                fill={placedPieces.nose ? "#60c3e8" : "none"}
                stroke={placedPieces.nose ? "#1e293b" : "#94a3b8"}
                strokeWidth="2.4"
                strokeDasharray={placedPieces.nose ? undefined : "4 3"}
              />
              {/* Windows */}
              <circle
                cx="90"
                cy="56"
                r="9"
                fill={placedPieces.windows ? "#fce05c" : "none"}
                stroke={placedPieces.windows ? "#1e293b" : "#94a3b8"}
                strokeWidth="2"
                strokeDasharray={placedPieces.windows ? undefined : "3 3"}
              />
              <circle
                cx="90"
                cy="79"
                r="9"
                fill={placedPieces.windows ? "#fce05c" : "none"}
                stroke={placedPieces.windows ? "#1e293b" : "#94a3b8"}
                strokeWidth="2"
                strokeDasharray={placedPieces.windows ? undefined : "3 3"}
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {ROCKET_PIECES.map((piece) => {
              const placed = placedPieces[piece.id];
              return (
                <button
                  key={piece.id}
                  type="button"
                  disabled={placed}
                  onClick={() => handlePlacePiece(piece.id)}
                  className={`flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                    placed
                      ? "animate-pop-in border-emerald-400 border-b-emerald-600 bg-emerald-50 text-emerald-800"
                      : `${piece.colorClass} hover:-translate-y-0.5 active:translate-y-0.5`
                  }`}
                >
                  {placed && <CheckCircle2 className="size-4 text-emerald-600" />}
                  <span>{piece.label}</span>
                </button>
              );
            })}
          </div>

          {r1Done && (
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                setPythonToast(null);
                setRound(2);
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Lanjut Ronde 2
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* RONDE 2: TEBAK KILAT BAYANGAN */}
      {round === 2 && currentQs && (
        <div className="animate-slide-fade-in space-y-3">
          <div className="rounded-3xl border-2 border-indigo-200 bg-indigo-50/50 p-4 text-center">
            <span className="mb-1 inline-block rounded-full bg-white px-3 py-0.5 text-[11px] font-extrabold text-indigo-800 ring-1 ring-indigo-200">
              Tantangan Kilat {qsIdx + 1} / {QUICK_SHADOWS.length}
            </span>
            <p className="mt-1 text-sm font-extrabold text-slate-900 sm:text-base">
              {currentQs.prompt}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {currentQs.options.map((opt) => {
              const isCorrect = qsStatus === "correct" && opt.id === currentQs.correctId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={qsStatus === "correct"}
                  onClick={() => handleQuickShadowPick(opt.id)}
                  className={`flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-[5px] p-3 transition-all ${
                    isCorrect
                      ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                      : "border-slate-200 border-b-slate-300 bg-white hover:-translate-y-0.5 hover:border-indigo-400 active:translate-y-1 active:border-b-2"
                  }`}
                >
                  <QuickShadowSvg kind={opt.kind} />
                  <span className="text-xs font-extrabold text-slate-700">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {qsStatus === "wrong" && (
            <p className="rounded-xl bg-sky-50 px-3 py-2 text-center text-xs font-bold text-sky-900 ring-1 ring-sky-200">
              Hampir tepat! Perhatikan detail bentuknya lalu coba pilih lagi ya!
            </p>
          )}

          {qsStatus === "correct" && (
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                if (qsIdx < QUICK_SHADOWS.length - 1) {
                  setQsIdx((i) => i + 1);
                  setQsStatus("idle");
                } else {
                  setPythonToast(null);
                  setRound(3);
                }
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              {qsIdx < QUICK_SHADOWS.length - 1 ? "Tantangan Berikutnya" : "Lanjut Ronde 3"}
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* RONDE 3: GABUNG 2 OBJEK */}
      {round === 3 && (
        <div className="animate-slide-fade-in space-y-3">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-amber-200 bg-amber-50/60 p-4 text-center">
            <p className="text-xs font-extrabold text-slate-800 sm:text-sm">
              Ketuk <strong>Gabungkan!</strong> lalu pilih hasil penggabungannya!
            </p>

            <div className="flex items-center justify-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xs ring-1 ring-amber-200">
              <div className={`transition-transform duration-500 ${mergedAnim ? "translate-x-5 opacity-40" : ""}`}>
                <MergeResultSvg variant="x-v" />
              </div>
              <span className="text-xl font-black text-slate-500">+</span>
              <div className={`transition-transform duration-500 ${mergedAnim ? "-translate-x-5 opacity-40" : ""}`}>
                <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-label="Garis mendatar">
                  <line x1="10" y1="32" x2="54" y2="32" stroke="#ee6c4d" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
              </div>
            </div>

            {!mergedAnim ? (
              <button
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setMergedAnim(true);
                  onBurst();
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-orange-700 bg-gradient-to-b from-amber-400 to-orange-500 px-6 py-2 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                <Sparkles className="size-4" />
                Gabungkan!
              </button>
            ) : (
              <div className="grid w-full grid-cols-3 gap-2.5">
                {(
                  [
                    { id: "a", variant: "x-v" },
                    { id: "b", variant: "x-plus" },
                    { id: "c", variant: "x-h" },
                  ] as const
                ).map((opt) => {
                  const isCorrect = r3Status === "correct" && opt.id === "b";
                  const isWrong = r3Status === "wrong" && r3Choice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={r3Status === "correct"}
                      onClick={() => handleRound3Pick(opt.id)}
                      className={`flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-b-4 p-2 transition-all ${
                        isCorrect
                          ? "animate-pop-in border-emerald-500 border-b-emerald-700 bg-emerald-50 ring-4 ring-emerald-200"
                          : isWrong
                            ? "animate-gentle-shake border-amber-400 border-b-amber-600 bg-amber-50"
                            : "border-slate-200 border-b-slate-300 bg-white hover:border-indigo-400"
                      }`}
                    >
                      <MergeResultSvg variant={opt.variant} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {r3Status === "wrong" && (
            <p className="rounded-xl bg-sky-50 px-3 py-2 text-center text-xs font-bold text-sky-900 ring-1 ring-sky-200">
              Cek lagi: garis mendatar harus bergabung dengan kotak X + garis tegak!
            </p>
          )}

          {r3Status === "correct" && (
            <button
              type="button"
              onClick={() => {
                playNodeClickSound(soundMuted);
                setRound("done");
              }}
              className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition ${
                prefersReducedMotion ? "" : "animate-pulse"
              }`}
            >
              Lihat Hasil Game Bonus!
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* LAYAR SELESAI GAME BONUS */}
      {round === "done" && (
        <div className="animate-slide-fade-in space-y-4 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 text-center shadow-sm">
          <div className="flex items-center justify-center gap-1">
            {[1, 2, 3].map((idx) => (
              <Star key={idx} className="size-7 fill-amber-400 text-amber-500" />
            ))}
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 sm:text-xl">
            Hebat! Rakit Bangun Ajaib Selesai!
          </h3>
          <p className="text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
            Skor Bonus: <strong className="text-indigo-700">{score}</strong> • Rekor Terbaik:{" "}
            <strong className="text-amber-700">{Math.max(bestScore, score)}</strong>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleRestartBonus}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <RotateCcw className="size-4" />
              Main Lagi 🔄
            </button>

            <button
              type="button"
              onClick={onFinishToMap}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Lanjut ke Peta ➡️
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
