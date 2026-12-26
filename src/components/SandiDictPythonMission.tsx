import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Code2, Eye, Layers, RotateCcw, Sparkles, Star, Trophy } from "lucide-react";
import { DecomposeSparkle3D } from "@/components/three/DecomposeSparkle3D";
import { loadGameBestScores, saveGameBestScore } from "@/lib/gameScores";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";

type CipherKey = "☀️" | "🌧️" | "⛅" | "⚡" | "🌬️" | "🔺" | "🟨" | "🟦" | "🟩";

const WEATHER_KEYS: CipherKey[] = ["☀️", "🌧️", "⛅", "⚡", "🌬️"];
const SHAPE_KEYS: CipherKey[] = ["🔺", "🟨", "🟦", "🟩"];

const KEY_LABEL: Record<CipherKey, string> = {
  "☀️": "cerah",
  "🌧️": "hujan",
  "⛅": "berawan",
  "⚡": "petir",
  "🌬️": "angin",
  "🔺": "segitiga",
  "🟨": "kuning",
  "🟦": "biru",
  "🟩": "hijau",
};

type ViewMode = "dual" | "visual" | "python";

interface DictOption {
  label: "a" | "b" | "c";
  display: string;
  isCode?: boolean;
}

interface DictEntry {
  key: string;
  value: string;
}

interface DictPythonQuestion {
  id: string;
  stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan";
  tier: "Mudah" | "Sedang" | "Susah";
  dictName: string;
  entries: DictEntry[];
  secondaryDictName?: string;
  secondaryEntries?: DictEntry[];
  messageTokens?: string[];
  codeLines: string[];
  promptText: string;
  usedKeys: string[];
  translationSteps: string[];
  options: DictOption[];
  correctLabel: "a" | "b" | "c";
  explanationText: string;
  wrongHint: string;
}

function createSeededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateDictPythonQuestions(
  grade: GradeLevel,
): DictPythonQuestion[] {
  const list: DictPythonQuestion[] = [];
  const seed = grade === "1-2" ? 74031 : grade === "3-4" ? 84031 : 94031;
  const rng = createSeededRng(seed);
  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  const makeOptions = (
    correct: string,
    d1: string,
    d2: string,
    qIdx: number,
    isCode = false,
  ): { options: DictOption[]; correctLabel: "a" | "b" | "c" } => {
    const raw = shuffleDeterministic(
      [
        { display: correct, ok: true },
        { display: d1, ok: false },
        { display: d2, ok: false },
      ],
      seed + qIdx * 43,
    );
    const labels: Array<"a" | "b" | "c"> = ["a", "b", "c"];
    return {
      options: raw.map((item, i) => ({
        label: labels[i],
        display: item.display,
        isCode,
      })),
      correctLabel: labels[raw.findIndex((item) => item.ok)],
    };
  };

  for (let i = 0; i < 20; i += 1) {
    const stageLabel: "Tahap Awal" | "Tahap Menengah" | "Tahap Lanjutan" =
      i < 7 ? "Tahap Awal" : i < 14 ? "Tahap Menengah" : "Tahap Lanjutan";
    const tier: "Mudah" | "Sedang" | "Susah" =
      i < 7 ? "Mudah" : i < 14 ? "Sedang" : "Susah";

    const wPool = shuffleDeterministic(WEATHER_KEYS, seed + i * 61);
    const sPool = shuffleDeterministic(SHAPE_KEYS, seed + i * 67);
    const letters = shuffleDeterministic(["A", "B", "C", "D", "E"], seed + i * 71);
    const colors = shuffleDeterministic(["merah", "biru", "hijau", "kuning"], seed + i * 73);

    if (grade === "1-2") {
      if (i < 7) {
        if (i % 2 === 0) {
          // Read sandi["☀️"]
          const entries: DictEntry[] = wPool.slice(0, 4).map((k, idx) => ({
            key: k,
            value: letters[idx],
          }));
          const pickIdx = randInt(0, 3);
          const target = entries[pickIdx];
          const others = entries.filter((_, idx) => idx !== pickIdx);
          const { options, correctLabel } = makeOptions(
            `"${target.value}"`,
            `"${others[0].value}"`,
            `"${others[1].value}"`,
            i,
            true,
          );
          list.push({
            id: `sd-12-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: [target.key],
            codeLines: [`print(sandi["${target.key}"])  # Apa output-nya?`],
            promptText: `Apa nilai dari sandi["${target.key}"]?`,
            usedKeys: [target.key],
            translationSteps: [`sandi["${target.key}"] → "${target.value}"`],
            options,
            correctLabel,
            explanationText: `Pada kamus sandi, kunci ${target.key} (${KEY_LABEL[target.key as CipherKey]}) berpasangan dengan nilai "${target.value}".`,
            wrongHint: `Cari simbol ${target.key} di Kartu Kamus Sandi sebelah kiri.`,
          });
        } else {
          // Reverse: given value, pick key
          const entries: DictEntry[] = sPool.map((k, idx) => ({
            key: k,
            value: colors[idx],
          }));
          const pickIdx = randInt(0, 3);
          const target = entries[pickIdx];
          const others = entries.filter((_, idx) => idx !== pickIdx);
          const { options, correctLabel } = makeOptions(
            target.key,
            others[0].key,
            others[1].key,
            i,
          );
          list.push({
            id: `sd-12-${i + 1}`,
            stageLabel,
            tier,
            dictName: "warna",
            entries,
            codeLines: [`# Nilai yang dicari: "${target.value}"`],
            promptText: `Kunci mana yang memiliki nilai "${target.value}" di kamus?`,
            usedKeys: [target.key],
            translationSteps: [`"${target.value}" ← kunci ${target.key}`],
            options,
            correctLabel,
            explanationText: `Nilai "${target.value}" dimiliki oleh kunci ${target.key}!`,
            wrongHint: `Lihat kolom Nilai di Kartu Kamus untuk mencari "${target.value}".`,
          });
        }
      } else if (i < 14) {
        const entries: DictEntry[] = wPool.slice(0, 4).map((k, idx) => ({
          key: k,
          value: letters[idx],
        }));
        if (i % 2 === 0) {
          // 3-symbol message translation
          const msg = [entries[0].key, entries[2].key, entries[1].key];
          const ansWord = `${entries[0].value}${entries[2].value}${entries[1].value}`;
          const d1 = `${entries[1].value}${entries[2].value}${entries[0].value}`;
          const d2 = `${entries[0].value}${entries[3].value}${entries[1].value}`;
          const { options, correctLabel } = makeOptions(
            `"${ansWord}"`,
            `"${d1}"`,
            `"${d2}"`,
            i,
            true,
          );
          list.push({
            id: `sd-12-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: msg,
            codeLines: [
              `pesan = [${msg.map((m) => `"${m}"`).join(", ")}]`,
              `print("".join(sandi[k] for k in pesan))`,
            ],
            promptText: "Terjemahkan 3 simbol pesan di atas secara berurutan!",
            usedKeys: msg,
            translationSteps: msg.map(
              (m) => `${m} → ${entries.find((e) => e.key === m)?.value}`,
            ),
            options,
            correctLabel,
            explanationText: `Urutan terjemahannya: ${msg[0]}→${entries[0].value}, ${msg[1]}→${entries[2].value}, ${msg[2]}→${entries[1].value} = "${ansWord}"!`,
            wrongHint: "Terjemahkan satu per satu dari simbol kiri ke kanan.",
          });
        } else {
          // Boolean == and ==
          const isTrue = i % 3 !== 0;
          const v2 = isTrue ? entries[1].value : entries[3].value;
          const { options, correctLabel } = makeOptions(
            isTrue ? "True" : "False",
            isTrue ? "False" : "True",
            "Error",
            i,
            true,
          );
          list.push({
            id: `sd-12-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: [entries[0].key, entries[1].key],
            codeLines: [
              `hasil = (sandi["${entries[0].key}"] == "${entries[0].value}") and (sandi["${entries[1].key}"] == "${v2}")`,
              `print(hasil)`,
            ],
            promptText: "Apakah ekspresi and di atas bernilai True atau False?",
            usedKeys: [entries[0].key, entries[1].key],
            translationSteps: [
              `sandi["${entries[0].key}"] == "${entries[0].value}" → True`,
              `sandi["${entries[1].key}"] == "${v2}" → ${isTrue ? "True" : "False"}`,
            ],
            options,
            correctLabel,
            explanationText: `Sisi kiri True dan sisi kanan ${isTrue ? "True" : "False"}, sehingga and menghasilkan ${isTrue ? "True" : "False"}!`,
            wrongHint: "Pada and, kedua perbandingan harus benar agar hasilnya True.",
          });
        }
      } else {
        // Tahap Lanjutan: action mapping {"☀️": "maju (+1)", "🌧️": "diam (0)", "⚡": "mundur (-1)"}
        const entries: DictEntry[] = [
          { key: "☀️", value: "+1 (maju)" },
          { key: "🌧️", value: "0 (diam)" },
          { key: "⚡", value: "-1 (mundur)" },
        ];
        const deltas: Record<string, number> = { "☀️": 1, "🌧️": 0, "⚡": -1 };
        const msgPool = ["☀️", "🌧️", "⚡"];
        const msg = [
          msgPool[randInt(0, 2)],
          msgPool[0],
          msgPool[randInt(0, 2)],
        ];
        const startPos = randInt(2, 4);
        const endPos =
          startPos + deltas[msg[0]] + deltas[msg[1]] + deltas[msg[2]];
        const { options, correctLabel } = makeOptions(
          String(endPos),
          String(endPos + 1),
          String(endPos - 1),
          i,
          true,
        );
        list.push({
          id: `sd-12-${i + 1}`,
          stageLabel,
          tier,
          dictName: "aksi",
          entries,
          messageTokens: msg,
          codeLines: [
            `posisi = ${startPos}`,
            `sinyal = [${msg.map((m) => `"${m}"`).join(", ")}]`,
            `# Tambah langkah sesuai kamus aksi`,
          ],
          promptText: `Mulai di posisi ${startPos}, berapa posisi akhir setelah mengikuti 3 sinyal?`,
          usedKeys: msg,
          translationSteps: msg.map(
            (m) => `${m} (${deltas[m] >= 0 ? `+${deltas[m]}` : deltas[m]})`,
          ),
          options,
          correctLabel,
          explanationText: `Dari ${startPos}: ${msg.map((m) => `${m}(${deltas[m] >= 0 ? `+${deltas[m]}` : deltas[m]})`).join(" → ")} = ${endPos}!`,
          wrongHint: "Cocokkan tiap simbol dengan kamus: ☀️ +1, 🌧️ 0, ⚡ -1.",
        });
      }
    } else if (grade === "3-4") {
      const entries: DictEntry[] = wPool.slice(0, 4).map((k, idx) => ({
        key: k,
        value: letters[idx],
      }));

      if (i < 7) {
        if (i % 2 === 1) {
          // sandi.get(missingKey, "?")
          const missingKey = wPool[4];
          const isMissing = i % 3 === 1;
          const queryKey = isMissing ? missingKey : entries[1].key;
          const ans = isMissing ? '"?"' : `"${entries[1].value}"`;
          const { options, correctLabel } = makeOptions(
            ans,
            isMissing ? `"${entries[0].value}"` : '"?"',
            '"Error"',
            i,
            true,
          );
          list.push({
            id: `sd-34-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: [queryKey],
            codeLines: [`print(sandi.get("${queryKey}", "?"))`],
            promptText: `Apa output dari sandi.get("${queryKey}", "?")?`,
            usedKeys: isMissing ? [] : [queryKey],
            translationSteps: [
              isMissing
                ? `"${queryKey}" tidak ada di sandi → pakai default "?"`
                : `sandi["${queryKey}"] ditemukan → "${entries[1].value}"`,
            ],
            options,
            correctLabel,
            explanationText: isMissing
              ? `Karena ${queryKey} tidak ada di dalam dictionary, .get() mengembalikan nilai cadangan "?"!`
              : `Karena ${queryKey} ada di dictionary, .get() mengembalikan "${entries[1].value}"!`,
            wrongHint:
              'Method .get(kunci, "?") mengembalikan "?" jika kunci tidak ada di dictionary.',
          });
        } else {
          const target = entries[randInt(0, 3)];
          const others = entries.filter((e) => e.key !== target.key);
          const { options, correctLabel } = makeOptions(
            `"${target.value}"`,
            `"${others[0].value}"`,
            `"${others[1].value}"`,
            i,
            true,
          );
          list.push({
            id: `sd-34-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: [target.key],
            codeLines: [`k = "${target.key}"`, `print(sandi[k])`],
            promptText: `Jika k = "${target.key}", apa output print(sandi[k])?`,
            usedKeys: [target.key],
            translationSteps: [`sandi["${target.key}"] → "${target.value}"`],
            options,
            correctLabel,
            explanationText: `Variabel k berisi "${target.key}", dan sandi["${target.key}"] bernilai "${target.value}"!`,
            wrongHint: `Gantikan k dengan "${target.key}" lalu cek kamus.`,
          });
        }
      } else if (i < 14) {
        if (i % 2 === 0) {
          const msg = [entries[1].key, entries[0].key, entries[3].key];
          const ansList = `["${entries[1].value}", "${entries[0].value}", "${entries[3].value}"]`;
          const d1 = `["${entries[0].value}", "${entries[1].value}", "${entries[3].value}"]`;
          const d2 = `["${entries[1].value}", "${entries[2].value}", "${entries[3].value}"]`;
          const { options, correctLabel } = makeOptions(ansList, d1, d2, i, true);
          list.push({
            id: `sd-34-${i + 1}`,
            stageLabel,
            tier,
            dictName: "sandi",
            entries,
            messageTokens: msg,
            codeLines: [
              `pesan = [${msg.map((m) => `"${m}"`).join(", ")}]`,
              `hasil = []`,
              `for s in pesan:`,
              `    hasil.append(sandi[s])`,
              `print(hasil)`,
            ],
            promptText: "Apa isi list hasil setelah loop for selesai?",
            usedKeys: msg,
            translationSteps: msg.map(
              (m) => `${m} → "${entries.find((e) => e.key === m)?.value}"`,
            ),
            options,
            correctLabel,
            explanationText: `Loop menambahkan terjemahan satu per satu sehingga hasil = ${ansList}!`,
            wrongHint: "Ikuti urutan simbol di pesan dari indeks 0 sampai 2.",
          });
        } else {
          const today = entries[randInt(0, 3)].key;
          const isRain = today === "🌧️";
          const ans = isRain ? '"Bawa Payung"' : '"Main di Taman"';
          const d1 = isRain ? '"Main di Taman"' : '"Bawa Payung"';
          const { options, correctLabel } = makeOptions(
            ans,
            d1,
            '"Tidur"',
            i,
            true,
          );
          list.push({
            id: `sd-34-${i + 1}`,
            stageLabel,
            tier,
            dictName: "cuaca",
            entries: [{ key: "hari_ini", value: today }],
            messageTokens: [today],
            codeLines: [
              `if cuaca["hari_ini"] == "🌧️":`,
              `    print("Bawa Payung")`,
              `else:`,
              `    print("Main di Taman")`,
            ],
            promptText: `Apa yang dicetak program untuk cuaca["hari_ini"] == "${today}"?`,
            usedKeys: ["hari_ini"],
            translationSteps: [
              `cuaca["hari_ini"] = "${today}" → ${isRain ? '== "🌧️" (True)' : '!= "🌧️" (False)'}`,
            ],
            options,
            correctLabel,
            explanationText: `Karena cuaca["hari_ini"] adalah ${today}, program mencetak ${ans}!`,
            wrongHint: `Periksa apakah cuaca["hari_ini"] sama dengan "🌧️".`,
          });
        }
      } else {
        // Tahap Lanjutan: gerak dict delta loop
        const entries: DictEntry[] = [
          { key: "☀️", value: "+2" },
          { key: "🌧️", value: "0" },
          { key: "⚡", value: "-1" },
          { key: "🌬️", value: "+1" },
        ];
        const deltas: Record<string, number> = {
          "☀️": 2,
          "🌧️": 0,
          "⚡": -1,
          "🌬️": 1,
        };
        const keys = Object.keys(deltas);
        const msg = [keys[randInt(0, 3)], keys[0], keys[2], keys[3]];
        const startPos = randInt(1, 4);
        const finalPos =
          startPos + msg.reduce((acc, k) => acc + deltas[k], 0);
        const { options, correctLabel } = makeOptions(
          String(finalPos),
          String(finalPos + 2),
          String(finalPos - 1),
          i,
          true,
        );
        list.push({
          id: `sd-34-${i + 1}`,
          stageLabel,
          tier,
          dictName: "gerak",
          entries,
          messageTokens: msg,
          codeLines: [
            `posisi = ${startPos}`,
            `pesan = [${msg.map((m) => `"${m}"`).join(", ")}]`,
            `for s in pesan:`,
            `    posisi += gerak[s]`,
            `print(posisi)`,
          ],
          promptText: `Berapa nilai akhir posisi setelah loop for selesai?`,
          usedKeys: msg,
          translationSteps: msg.map(
            (m) => `${m} (${deltas[m] >= 0 ? `+${deltas[m]}` : deltas[m]})`,
          ),
          options,
          correctLabel,
          explanationText: `Mulai dari ${startPos} lalu ditambah nilai gerak tiap simbol: hasilnya ${finalPos}!`,
          wrongHint: "Jumlahkan semua nilai gerak[s] dari awal hingga akhir pesan.",
        });
      }
    } else {
      // Kelas 5-6 (Tantangan)
      if (i < 7) {
        // Two-step dict mapping: simbol -> kode -> angka
        const entries1: DictEntry[] = wPool.slice(0, 3).map((k, idx) => ({
          key: k,
          value: letters[idx],
        }));
        const entries2: DictEntry[] = letters.slice(0, 3).map((l, idx) => ({
          key: l,
          value: String((idx + 1) * 10),
        }));
        const pick = randInt(0, 2);
        const sym = entries1[pick].key;
        const mid = entries1[pick].value;
        const finalVal = entries2.find((e) => e.key === mid)!.value;
        const others = entries2.filter((e) => e.key !== mid);
        const { options, correctLabel } = makeOptions(
          finalVal,
          others[0].value,
          others[1].value,
          i,
          true,
        );
        list.push({
          id: `sd-56-${i + 1}`,
          stageLabel,
          tier,
          dictName: "kode_simbol",
          entries: entries1,
          secondaryDictName: "nilai_kode",
          secondaryEntries: entries2,
          messageTokens: [sym],
          codeLines: [
            `kode = kode_simbol["${sym}"]`,
            `print(nilai_kode[kode])`,
          ],
          promptText: `Pemetaan 2 tahap! Apa output print(nilai_kode[kode])?`,
          usedKeys: [sym, mid],
          translationSteps: [`${sym} → "${mid}" → ${finalVal}`],
          options,
          correctLabel,
          explanationText: `Tahap 1: ${sym} dipetakan ke "${mid}". Tahap 2: nilai_kode["${mid}"] = ${finalVal}!`,
          wrongHint: "Cari dulu kode hurufnya di kamus pertama, lalu lihat angkanya di kamus kedua.",
        });
      } else if (i < 14) {
        // Update dict + filter in dict and != "X"
        const entries: DictEntry[] = [
          { key: "☀️", value: "A" },
          { key: "🌧️", value: "X" },
          { key: "⛅", value: "B" },
          { key: "⚡", value: "C" },
        ];
        const msg = ["☀️", "🌧️", "🌬️", "⛅"];
        const valid = msg.filter(
          (k) => entries.some((e) => e.key === k && e.value !== "X"),
        );
        const ans = String(valid.length);
        const { options, correctLabel } = makeOptions(
          ans,
          String(valid.length + 1),
          String(Math.max(0, valid.length - 1)),
          i,
          true,
        );
        list.push({
          id: `sd-56-${i + 1}`,
          stageLabel,
          tier,
          dictName: "sandi",
          entries,
          messageTokens: msg,
          codeLines: [
            `pesan = [${msg.map((m) => `"${m}"`).join(", ")}]`,
            `lolos = 0`,
            `for k in pesan:`,
            `    if k in sandi and sandi[k] != "X":`,
            `        lolos += 1`,
            `print(lolos)`,
          ],
          promptText: `Berapa nilai lolos yang dicetak setelah loop & filter?`,
          usedKeys: valid,
          translationSteps: msg.map((k) => {
            const found = entries.find((e) => e.key === k);
            if (!found) return `${k} (tidak di sandi ✗)`;
            return found.value === "X"
              ? `${k} → "X" (ditolak ✗)`
              : `${k} → "${found.value}" (lolos ✓)`;
          }),
          options,
          correctLabel,
          explanationText: `Hanya ${valid.join(" dan ")} yang ada di sandi DAN nilainya bukan "X" → lolos = ${ans}!`,
          wrongHint: 'Pastikan kunci ada di sandi (k in sandi) DAN nilainya tidak sama dengan "X".',
        });
      } else {
        // Tahap Lanjutan: Robot cuaca pada grid (x, y)
        const entries: DictEntry[] = [
          { key: "☀️", value: "(+1, 0)" },
          { key: "🌧️", value: "(0, +1)" },
          { key: "⚡", value: "(-1, 0)" },
          { key: "🌬️", value: "(0, -1)" },
        ];
        const vecs: Record<string, [number, number]> = {
          "☀️": [1, 0],
          "🌧️": [0, 1],
          "⚡": [-1, 0],
          "🌬️": [0, -1],
        };
        const keys = Object.keys(vecs);
        const msg = [
          keys[0],
          keys[1],
          keys[randInt(0, 3)],
          keys[randInt(0, 2)],
        ];
        let x = 0;
        let y = 0;
        for (const s of msg) {
          x += vecs[s][0];
          y += vecs[s][1];
        }
        const ans = `(${x}, ${y})`;
        const d1 = `(${y}, ${x === y ? x + 1 : x})`;
        const d2 = `(${x + 1}, ${y})`;
        const { options, correctLabel } = makeOptions(ans, d1, d2, i, true);
        list.push({
          id: `sd-56-${i + 1}`,
          stageLabel,
          tier,
          dictName: "arah",
          entries,
          messageTokens: msg,
          codeLines: [
            `x, y = 0, 0`,
            `sinyal = [${msg.map((m) => `"${m}"`).join(", ")}]`,
            `for s in sinyal:`,
            `    dx, dy = arah[s]`,
            `    x += dx; y += dy`,
            `print((x, y))`,
          ],
          promptText: `Lacak koordinat robot (x, y) mulai dari (0, 0) sesuai sinyal!`,
          usedKeys: msg,
          translationSteps: msg.map(
            (m) => `${m} → (${vecs[m][0]}, ${vecs[m][1]})`,
          ),
          options,
          correctLabel,
          explanationText: `Menjumlahkan seluruh (dx, dy) dari sinyal menghasilkan koordinat akhir ${ans}!`,
          wrongHint: "Pisahkan penjumlahan untuk x (dx) dan y (dy) secara berurutan.",
        });
      }
    }
  }

  return list;
}

const GENERATED_BY_GRADE: Record<GradeLevel, DictPythonQuestion[]> = {
  "1-2": generateDictPythonQuestions("1-2"),
  "3-4": generateDictPythonQuestions("3-4"),
  "5-6": generateDictPythonQuestions("5-6"),
};

interface SandiDictPythonMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted?: boolean;
  onWrongAttempt?: () => void;
  onAllSolved?: () => void;
}

export const SandiDictPythonMission: React.FC<SandiDictPythonMissionProps> = ({
  gradeLevel = "3-4",
  soundMuted = false,
  onWrongAttempt,
  onAllSolved,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("dual");
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<"a" | "b" | "c" | null>(
    null,
  );
  const [wrongLabel, setWrongLabel] = useState<"a" | "b" | "c" | null>(null);
  const [isSolvedStep, setIsSolvedStep] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const scores = loadGameBestScores();
    return scores["sandi-dict-python"] ?? 0;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeQuestions = GENERATED_BY_GRADE[gradeLevel];
  const totalSteps = activeQuestions.length;
  const currentQ = activeQuestions[stepIdx];

  const playTone = useCallback(
    (type: "good" | "bad" | "win") => {
      if (soundMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playNote = (
          freq: number,
          start: number,
          duration: number,
          wave: OscillatorType = "triangle",
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + duration + 0.02);
        };

        if (type === "good") {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.18);
          playNote(783.99, now + 0.2, 0.22);
        } else if (type === "bad") {
          playNote(240, now, 0.15, "sawtooth");
          playNote(195, now + 0.12, 0.18, "sawtooth");
        } else {
          playNote(523.25, now, 0.14);
          playNote(659.25, now + 0.1, 0.14);
          playNote(783.99, now + 0.2, 0.16);
          playNote(1046.5, now + 0.32, 0.32);
        }
      } catch {
        // Ignore WebAudio failures
      }
    },
    [soundMuted],
  );

  useEffect(() => {
    setStepIdx(0);
    setInspectedKey(null);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  }, [gradeLevel]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  if (!currentQ) return null;

  const handleSelectOption = (opt: DictOption) => {
    if (isSolvedStep || completedAll) return;
    setSelectedLabel(opt.label);

    if (opt.label === currentQ.correctLabel) {
      setWrongLabel(null);
      setFeedbackMsg(currentQ.explanationText);
      setIsSolvedStep(true);
      setBurstTrigger((c) => c + 1);
      playTone("good");
    } else {
      setWrongLabel(opt.label);
      setMistakes((m) => m + 1);
      setFeedbackMsg(currentQ.wrongHint);
      playTone("bad");
      onWrongAttempt?.();
      window.setTimeout(() => {
        setWrongLabel((prev) => (prev === opt.label ? null : prev));
      }, 650);
    }
  };

  const handleNextStep = () => {
    if (stepIdx + 1 < totalSteps) {
      setStepIdx((i) => i + 1);
      setInspectedKey(null);
      setSelectedLabel(null);
      setWrongLabel(null);
      setIsSolvedStep(false);
      setFeedbackMsg(null);
    } else {
      const bonus = gradeLevel === "5-6" ? 150 : 0;
      const score = Math.max(400, 1000 - mistakes * 70 + bonus);
      saveGameBestScore("sandi-dict-python", score);
      try {
        window.localStorage.setItem(
          `nalarkode:sandi-dict-python:${gradeLevel}`,
          JSON.stringify({ done: true, score }),
        );
      } catch {
        // Ignore storage errors
      }
      setBestScore((prev) => Math.max(prev, score));
      setCompletedAll(true);
      setCelebrateTrigger((c) => c + 1);
      playTone("win");
    }
  };

  const handleReplay = () => {
    setStepIdx(0);
    setInspectedKey(null);
    setSelectedLabel(null);
    setWrongLabel(null);
    setIsSolvedStep(false);
    setFeedbackMsg(null);
    setMistakes(0);
    setCompletedAll(false);
  };

  const progressPct = completedAll
    ? 100
    : Math.round(((stepIdx + (isSolvedStep ? 1 : 0)) / totalSteps) * 100);

  return (
    <div className="relative space-y-4">
      <DecomposeSparkle3D
        burstTrigger={burstTrigger}
        celebrateTrigger={celebrateTrigger}
      />

      {/* Progress & Best Score */}
      <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-r from-indigo-50 via-sky-50/70 to-amber-50 p-3 shadow-sm">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            {completedAll
              ? `${totalSteps} / ${totalSteps} Soal Tuntas`
              : `${stepIdx + (isSolvedStep ? 1 : 0)} / ${totalSteps} Soal`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-indigo-700 shadow-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Best: {bestScore > 0 ? bestScore : "Baru"}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-indigo-100 bg-white/90 p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1 sm:grid-cols-10">
          {Array.from({ length: totalSteps }, (_, qIdx) => {
            const done =
              completedAll ||
              qIdx < stepIdx ||
              (qIdx === stepIdx && isSolvedStep);
            const current = !completedAll && qIdx === stepIdx;
            return (
              <span
                key={`sd-dot-${qIdx + 1}`}
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-black transition-all ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : "bg-white/80 text-slate-400 ring-1 ring-indigo-200/70"
                }`}
              >
                {qIdx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {completedAll ? (
        <div className="animate-pop-in rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-indigo-50 via-white to-emerald-50 p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-100 text-3xl shadow-inner">
            ⛅
          </div>
          <h3 className="text-xl font-black text-emerald-800">
            Hebat! Kamu Jago Dictionary Python (dict)!
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-slate-600">
            Kamu menyelesaikan seluruh misi sandi dictionary dengan{" "}
            <span className="font-black text-indigo-700">
              {mistakes === 0
                ? "sempurna tanpa salah!"
                : `${mistakes} kali coba ulang`}
            </span>
            .
          </p>
          {gradeLevel === "5-6" && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-4 py-1.5 text-xs font-black text-amber-900 shadow-xs">
              <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
              Bonus Bintang Tantangan (+150 Skor)!
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50 active:translate-y-1"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={() => onAllSolved?.()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-105 active:translate-y-1"
            >
              <Check className="h-5 w-5" />
              Selesai &amp; Ambil Bintang!
            </button>
          </div>
        </div>
      ) : (
        <div key={currentQ.id} className="animate-slide-fade-in space-y-4">
          {/* Header & View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900">
                Soal {stepIdx + 1} • {currentQ.stageLabel}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                  currentQ.tier === "Mudah"
                    ? "bg-emerald-100 text-emerald-800"
                    : currentQ.tier === "Sedang"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-purple-100 text-purple-800"
                }`}
              >
                {currentQ.tier}
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-indigo-200 bg-white p-0.5 text-xs font-extrabold shadow-xs">
              {(
                [
                  { id: "visual", label: "Mode Visual", icon: Eye },
                  { id: "dual", label: "Mode Dual-View", icon: Layers },
                  { id: "python", label: "Fokus Python", icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                    viewMode === id
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-indigo-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">
                    {id === "dual" ? "Dual" : id === "visual" ? "Visual" : "Python"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 text-center text-sm font-extrabold text-slate-800 shadow-xs sm:text-base">
            {currentQ.promptText}
          </div>

          {/* Dual-View Panels */}
          <div
            className={`grid gap-4 ${
              viewMode === "dual" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {/* Panel Kiri: Kamus Visual */}
            {viewMode !== "python" && (
              <div className="flex flex-col justify-between gap-3 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-4 shadow-sm">
                {currentQ.messageTokens && currentQ.messageTokens.length > 0 && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-2.5 text-center">
                    <div className="mb-1.5 text-[11px] font-black text-sky-900">
                      Pesan / Simbol (ketuk untuk sorot kamus)
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {currentQ.messageTokens.map((tok, tIdx) => (
                        <button
                          key={`msg-${tIdx}`}
                          type="button"
                          onMouseEnter={() => setInspectedKey(tok)}
                          onClick={() =>
                            setInspectedKey((prev) =>
                              prev === tok ? null : tok,
                            )
                          }
                          className={`flex h-11 min-w-[44px] items-center justify-center rounded-xl border-2 px-2.5 text-2xl transition-all ${
                            inspectedKey === tok
                              ? "border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300"
                              : "border-sky-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 text-center text-[11px] font-black uppercase tracking-wide text-slate-500">
                    Kamus: {currentQ.dictName}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {currentQ.entries.map((entry) => {
                      const isLit =
                        inspectedKey === entry.key ||
                        (isSolvedStep && currentQ.usedKeys.includes(entry.key));
                      return (
                        <button
                          key={`dict-${entry.key}`}
                          type="button"
                          onMouseEnter={() => setInspectedKey(entry.key)}
                          onClick={() =>
                            setInspectedKey((prev) =>
                              prev === entry.key ? null : entry.key,
                            )
                          }
                          className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-all ${
                            isSolvedStep && currentQ.usedKeys.includes(entry.key)
                              ? "border-emerald-500 bg-emerald-100 ring-2 ring-emerald-300"
                              : isLit
                                ? "border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300"
                                : "border-slate-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          <span className="text-xl leading-none">
                            {entry.key}
                          </span>
                          <span className="text-xs font-black text-slate-400">
                            →
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-black text-slate-800">
                            {entry.value}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {currentQ.secondaryEntries && (
                  <div>
                    <div className="mb-1.5 text-center text-[11px] font-black uppercase tracking-wide text-slate-500">
                      Kamus 2: {currentQ.secondaryDictName}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {currentQ.secondaryEntries.map((entry) => {
                        const isLit =
                          isSolvedStep && currentQ.usedKeys.includes(entry.key);
                        return (
                          <div
                            key={`dict2-${entry.key}`}
                            className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1.5 ${
                              isLit
                                ? "border-emerald-500 bg-emerald-100 ring-2 ring-emerald-300"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <span className="font-mono text-xs font-black text-indigo-800">
                              {entry.key}
                            </span>
                            <span className="text-xs text-slate-400">→</span>
                            <span className="font-mono text-xs font-black text-slate-800">
                              {entry.value}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Panel Kanan: Dictionary Python */}
            {viewMode !== "visual" && (
              <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-100 shadow-md sm:text-sm">
                <div className="space-y-1.5 overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-700/80 pb-2 text-[11px] font-sans font-bold text-slate-400">
                    <span>kamus_sandi.py</span>
                    {inspectedKey && (
                      <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-indigo-300">
                        {currentQ.dictName}[&quot;{inspectedKey}&quot;]
                      </span>
                    )}
                  </div>

                  <div className="text-sky-300">
                    {currentQ.dictName} = {"{"}
                  </div>
                  {currentQ.entries.map((entry) => {
                    const isLit =
                      inspectedKey === entry.key ||
                      (isSolvedStep && currentQ.usedKeys.includes(entry.key));
                    return (
                      <div
                        key={`py-d-${entry.key}`}
                        className={`rounded px-3 py-0.5 transition-colors ${
                          isLit
                            ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/70"
                            : ""
                        }`}
                      >
                        &quot;{entry.key}&quot;: &quot;{entry.value}&quot;,
                      </div>
                    );
                  })}
                  <div className="text-sky-300">{"}"}</div>

                  {currentQ.secondaryEntries && (
                    <div className="mt-1 text-violet-300">
                      {currentQ.secondaryDictName} = {"{"}
                      {currentQ.secondaryEntries
                        .map((e) => `"${e.key}": ${e.value}`)
                        .join(", ")}
                      {"}"}
                    </div>
                  )}

                  <div className="mt-2 border-t border-slate-800 pt-2 text-amber-300">
                    {currentQ.codeLines.map((line, lIdx) => (
                      <div key={`scl-${lIdx}`} className="whitespace-pre">
                        {line}
                      </div>
                    ))}
                  </div>

                  {isSolvedStep && currentQ.translationSteps.length > 0 && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-emerald-300">
                      <div className="font-sans font-bold text-emerald-400">
                        Alur Terjemahan:
                      </div>
                      {currentQ.translationSteps.map((st, sIdx) => (
                        <div key={`ts-${sIdx}`}># {st}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {isSolvedStep && feedbackMsg && (
            <div className="animate-pop-in rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-900 shadow-sm sm:text-sm">
              ✓ {feedbackMsg}
            </div>
          )}

          {feedbackMsg && !isSolvedStep && (
            <div className="animate-gentle-shake rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              💡 {feedbackMsg}
            </div>
          )}

          {/* 3 Choice Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {currentQ.options.map((opt) => {
              const isCorrectChosen =
                isSolvedStep && opt.label === currentQ.correctLabel;
              const isWrongChosen = wrongLabel === opt.label;
              const isSelected = selectedLabel === opt.label;

              let cardClasses =
                "border-slate-200 border-b-4 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isCorrectChosen) {
                cardClasses =
                  "border-emerald-500 border-b-4 bg-emerald-50 ring-2 ring-emerald-300";
              } else if (isWrongChosen) {
                cardClasses =
                  "animate-gentle-shake border-rose-400 border-b-4 bg-rose-50";
              } else if (isSelected) {
                cardClasses = "border-indigo-400 border-b-4 bg-indigo-50";
              }

              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isSolvedStep}
                  onClick={() => handleSelectOption(opt)}
                  className={`group flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3.5 shadow-sm transition-all active:translate-y-1 disabled:cursor-default ${cardClasses}`}
                  style={{ touchAction: "manipulation" }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black uppercase ${
                        isCorrectChosen
                          ? "bg-emerald-500 text-white"
                          : isWrongChosen
                            ? "bg-rose-500 text-white"
                            : "bg-indigo-100 text-indigo-800 group-hover:bg-indigo-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isCorrectChosen && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div
                    className={`py-1 text-center font-black ${
                      opt.isCode
                        ? "rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs text-emerald-300 sm:text-sm"
                        : "text-3xl leading-none"
                    }`}
                  >
                    {opt.display}
                  </div>
                </button>
              );
            })}
          </div>

          {isSolvedStep && (
            <div className="sticky bottom-0 z-10 pt-1">
              <button
                type="button"
                onClick={handleNextStep}
                className="animate-pop-in flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:translate-y-1"
                style={{ touchAction: "manipulation" }}
              >
                {stepIdx + 1 < totalSteps
                  ? "Lanjut Soal Berikutnya ➡️"
                  : "Lihat Hasil & Ambil Bintang! 🌟"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
