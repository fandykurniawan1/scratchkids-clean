const GAME_SCORES_KEY = "nalarkode_game_scores_v1";

export type GameId =
  | "pipa-gelembung"
  | "sandi-mobil-kata"
  | "sandi-cupcake"
  | "cari-kembaran"
  | "jalur-profesi"
  | "bentuk-loop"
  | "pola-garis"
  | "wave-signal"
  | "wave-jump"
  | "dekomposisi-bangun"
  | "rakit-bangun-ajaib"
  | "gabung-grid"
  | "koordinat-tabel"
  | "radar-koordinat"
  | "hitung-objek"
  | "detektif-blok"
  | "sandi-segitiga"
  | "pola-bertumbuh"
  | "pola-berulang"
  | "pola-bintang-kilau"
  | "pola-blok"
  | "algoritma-arah"
  | "sandi-cuaca"
  | "detektif-beda"
  | "detektif-beda-2"
  | "detektif-beda-3"
  | "detektif-beda-4"
  | "detektif-beda-5"
  | "detektif-beda-6"
  | "koding-mewarnai"
  | "jalur-pola-kucing"
  | "kamus-warna-angka"
  | "sandi-warna-kata"
  | "packing-tas"
  | "gerbang-detektif";

export type GameBestScores = Partial<Record<GameId, number>>;

export function loadGameBestScores(): GameBestScores {
  try {
    if (typeof window === "undefined" || !window.localStorage) return {};
    const raw = window.localStorage.getItem(GAME_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: GameBestScores = {};
    for (const key of [
      "pipa-gelembung",
      "sandi-mobil-kata",
      "sandi-cupcake",
      "cari-kembaran",
      "jalur-profesi",
      "bentuk-loop",
      "pola-garis",
      "wave-signal",
      "wave-jump",
      "dekomposisi-bangun",
      "rakit-bangun-ajaib",
      "gabung-grid",
      "koordinat-tabel",
      "radar-koordinat",
      "hitung-objek",
      "detektif-blok",
      "sandi-segitiga",
      "pola-bertumbuh",
      "pola-berulang",
      "pola-bintang-kilau",
      "pola-blok",
      "algoritma-arah",
      "sandi-cuaca",
      "detektif-beda",
      "detektif-beda-2",
      "detektif-beda-3",
      "detektif-beda-4",
      "detektif-beda-5",
      "detektif-beda-6",
      "koding-mewarnai",
      "jalur-pola-kucing",
      "kamus-warna-angka",
      "sandi-warna-kata",
      "packing-tas",
      "gerbang-detektif",
    ] as GameId[]) {
      if (typeof parsed[key] === "number" && parsed[key] >= 0) {
        clean[key] = parsed[key] as number;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveGameBestScore(gameId: GameId, score: number): {
  bestScore: number;
  isNewBest: boolean;
} {
  const current = loadGameBestScores();
  const prevBest = current[gameId] ?? 0;
  const isNewBest = score > prevBest;
  const nextBest = Math.max(prevBest, score);

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(
        GAME_SCORES_KEY,
        JSON.stringify({ ...current, [gameId]: nextBest }),
      );
    }
  } catch {
    // Ignore storage errors
  }

  return { bestScore: nextBest, isNewBest };
}
