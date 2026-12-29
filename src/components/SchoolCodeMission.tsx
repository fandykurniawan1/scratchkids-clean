import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ChevronRight, Flame, Sparkles } from "lucide-react";
import { schoolCodeTable, type CodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { shuffleDeterministic, type GradeLevel } from "@/lib/gradeLevel";
import {
  playNodeClickSound,
  playSoftBoopSound,
  playStreakChimeSound,
  playWinSound,
} from "@/lib/soundEffects";

type SchoolQuestionKind =
  | {
      mode: "two-op-fill";
      id: string;
      tierLabel: string;
      leftId: number;
      rightId: number;
      op: "+" | "-";
      resultVal: number;
      prefillLeft: boolean;
      prefillRight: boolean;
    }
  | {
      mode: "three-op-result";
      id: string;
      tierLabel: string;
      items: [number, number, number];
      ops: ["+" | "-", "+" | "-"];
      resultVal: number;
    }
  | {
      mode: "missing-item";
      id: string;
      tierLabel: string;
      leftId: number;
      missingId: number;
      totalId: number;
      optionIds: number[];
    }
  | {
      mode: "multiplier-result";
      id: string;
      tierLabel: string;
      mult: number;
      firstId: number;
      op: "+" | "-";
      secondId: number;
      resultVal: number;
    }
  | {
      mode: "compare-bool";
      id: string;
      tierLabel: string;
      leftA: number;
      op: "+" | "-";
      leftB: number;
      rightId: number;
      isEqual: boolean;
    };

function getItem(id: number): CodeItem | undefined {
  return schoolCodeTable.find((c) => c.id === id);
}

function seededPick<T>(arr: T[], seed: number): T {
  const idx = Math.abs(seed * 9301 + 49297) % arr.length;
  return arr[idx];
}

function build50SchoolQuestions(grade: GradeLevel): SchoolQuestionKind[] {
  const list: SchoolQuestionKind[] = [];
  const seen = new Set<string>();
  const allIds = schoolCodeTable.map((c) => c.id);
  const lowIds = [1, 2, 3, 4, 5];

  const pushUniqueTwoOp = (
    id: string,
    tierLabel: string,
    leftId: number,
    rightId: number,
    op: "+" | "-",
    prefillLeft: boolean,
    prefillRight: boolean,
  ): boolean => {
    const res = op === "+" ? leftId + rightId : leftId - rightId;
    const sig = `2op-${op}-${leftId}-${rightId}-${res}-${prefillLeft}-${prefillRight}`;
    if (seen.has(sig) || res < 1) return false;
    seen.add(sig);
    list.push({
      mode: "two-op-fill",
      id,
      tierLabel,
      leftId,
      rightId,
      op,
      resultVal: res,
      prefillLeft,
      prefillRight,
    });
    return true;
  };

  if (grade === "1-2") {
    // Soal 1-5 (Pemanasan): variasi benda langsung beragam, bukan Tas + Tas berulang
    const warmup12: Array<[number, "+" | "-", number]> = [
      [1, "+", 2], // Pensil + Buku = 3
      [2, "+", 3], // Buku + Tas = 5
      [4, "-", 1], // Bola - Pensil = 3
      [5, "-", 2], // Krayon - Buku = 3
      [3, "+", 1], // Tas + Pensil = 4
    ];
    warmup12.forEach(([a, op, b], idx) => {
      pushUniqueTwoOp(`sc-12-${idx + 1}`, "Mudah", a, b, op, true, true);
    });

    // Soal 6-15 (Mudah): kode 1-5, hasil 1-6, hindari a === b pada +
    let salt = 0;
    while (list.length < 15 && salt < 500) {
      salt += 1;
      const i = list.length;
      const op: "+" | "-" = (i + salt) % 3 === 2 ? "-" : "+";
      let a = seededPick(lowIds, 100 + i * 7 + salt * 3);
      let b = seededPick(lowIds, 200 + i * 11 + salt * 5);
      if (op === "+") {
        if (a === b) b = (b % 4) + 1;
        if (a + b > 6) {
          a = ((a + salt) % 4) + 1;
          b = ((b + salt) % (6 - a)) + 1;
          if (a === b) continue;
        }
      } else {
        if (a <= b) a = Math.min(5, b + 1);
        if (a <= b) continue;
      }
      pushUniqueTwoOp(`sc-12-${i + 1}`, "Mudah", a, b, op, true, true);
    }

    // Soal 16-35 (Sedang): kode 1-9, hasil 1-12
    salt = 0;
    while (list.length < 35 && salt < 800) {
      salt += 1;
      const i = list.length;
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      let a = seededPick(allIds, 300 + i * 13 + salt * 7);
      let b = seededPick(allIds, 400 + i * 17 + salt * 11);
      if (op === "+") {
        if (a + b > 12) {
          a = ((a + salt) % 6) + 1;
          b = ((b + salt) % 6) + 1;
        }
      } else if (a <= b) {
        a = Math.min(9, b + 1 + (salt % 3));
        if (a <= b) continue;
      }
      pushUniqueTwoOp(`sc-12-${i + 1}`, "Sedang", a, b, op, true, true);
    }

    // Soal 36-50 (Susah): 1 operan dikosongkan
    salt = 0;
    while (list.length < 50 && salt < 800) {
      salt += 1;
      const i = list.length;
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      let a = seededPick(allIds, 500 + i * 19 + salt * 13);
      let b = seededPick(allIds, 600 + i * 23 + salt * 17);
      if (op === "+") {
        if (a + b > 12) {
          a = ((a + salt) % 6) + 1;
          b = ((b + salt) % 6) + 1;
        }
      } else if (a <= b) {
        a = Math.min(9, b + 1 + (salt % 3));
        if (a <= b) continue;
      }
      pushUniqueTwoOp(`sc-12-${i + 1}`, "Susah", a, b, op, i % 2 === 1, i % 2 === 0);
    }
    return list;
  }

  if (grade === "3-4") {
    // 1-15 (Mudah): 2 operan diisi anak (unik)
    let salt = 0;
    while (list.length < 15 && salt < 600) {
      salt += 1;
      const i = list.length;
      const op: "+" | "-" = (i + salt) % 2 === 0 ? "+" : "-";
      let a = seededPick(allIds, 700 + i * 7 + salt * 5);
      let b = seededPick(allIds, 800 + i * 11 + salt * 9);
      if (op === "-" && a <= b) {
        a = Math.min(9, b + 1 + (salt % 3));
        if (a <= b) continue;
      }
      pushUniqueTwoOp(`sc-34-${i + 1}`, "Mudah", a, b, op, false, false);
    }
    // 16-35 (Sedang): 3 benda berurutan (unik)
    salt = 0;
    while (list.length < 35 && salt < 800) {
      salt += 1;
      const i = list.length;
      const a = (((i + salt) * 3) % 7) + 2;
      const b = (((i + salt * 2) * 5) % 6) + 2;
      const c = Math.min(a + b - 1, (((i + salt) * 2) % 5) + 1);
      const op2: "+" | "-" = (i + salt) % 3 === 0 ? "+" : "-";
      const res = op2 === "+" ? a + b + c : a + b - c;
      const sig = `3op-${a}+${b}${op2}${c}=${res}`;
      if (seen.has(sig) || res < 1) continue;
      seen.add(sig);
      list.push({
        mode: "three-op-result",
        id: `sc-34-${i + 1}`,
        tierLabel: "Sedang",
        items: [a, b, c],
        ops: ["+", op2],
        resultVal: res,
      });
    }
    // 36-50 (Susah): temukan benda yang hilang (a + ? = total, unik)
    salt = 0;
    while (list.length < 50 && salt < 800) {
      salt += 1;
      const i = list.length;
      const total = (((i + salt) * 3) % 5) + 5; // 5..9
      const left = (((i + salt * 2) * 2) % (total - 2)) + 1;
      const missing = total - left;
      const sig = `miss-${left}+${missing}=${total}`;
      if (seen.has(sig) || missing < 1 || missing > 9) continue;
      seen.add(sig);
      const distractors = shuffleDeterministic(
        allIds.filter((id) => id !== missing),
        900 + i * 13 + salt,
      ).slice(0, 2);
      list.push({
        mode: "missing-item",
        id: `sc-34-${i + 1}`,
        tierLabel: "Susah",
        leftId: left,
        missingId: missing,
        totalId: total,
        optionIds: shuffleDeterministic([missing, ...distractors], 950 + i * 17),
      });
    }
    return list;
  }

  // Kelas 5-6 (Tantangan)
  let salt = 0;
  while (list.length < 15 && salt < 600) {
    salt += 1;
    const i = list.length;
    const a = (((i + salt) * 3) % 7) + 3;
    const b = (((i + salt * 2) * 5) % 6) + 2;
    const c = Math.min(a + b - 1, (((i + salt) * 4) % 5) + 1);
    const op2: "+" | "-" = (i + salt) % 2 === 0 ? "-" : "+";
    const res = op2 === "+" ? a + b + c : a + b - c;
    const sig = `56-3op-${a}+${b}${op2}${c}=${res}`;
    if (seen.has(sig) || res < 1) continue;
    seen.add(sig);
    list.push({
      mode: "three-op-result",
      id: `sc-56-${i + 1}`,
      tierLabel: "Mudah",
      items: [a, b, c],
      ops: ["+", op2],
      resultVal: res,
    });
  }
  salt = 0;
  while (list.length < 35 && salt < 800) {
    salt += 1;
    const i = list.length;
    const mult = (i + salt) % 3 === 0 ? 3 : 2;
    const firstId = (((i + salt) * 2) % 6) + 1;
    const secondId = (((i + salt * 2) * 3) % 7) + 1;
    const op: "+" | "-" = (i + salt) % 2 === 0 && mult * firstId > secondId ? "-" : "+";
    const res = op === "+" ? mult * firstId + secondId : mult * firstId - secondId;
    const sig = `mult-${mult}*${firstId}${op}${secondId}=${res}`;
    if (seen.has(sig) || res < 1) continue;
    seen.add(sig);
    list.push({
      mode: "multiplier-result",
      id: `sc-56-${i + 1}`,
      tierLabel: "Sedang",
      mult,
      firstId,
      op,
      secondId,
      resultVal: res,
    });
  }
  salt = 0;
  while (list.length < 50 && salt < 800) {
    salt += 1;
    const i = list.length;
    const isEqual = (i + salt) % 2 === 0;
    const op: "+" | "-" = (i + salt) % 3 === 0 ? "+" : "-";
    let leftA = (((i + salt) * 3) % 5) + 4; // 4..8
    let leftB = (((i + salt * 2) * 2) % 3) + 1; // 1..3
    if (op === "+" && leftA + leftB > 9) {
      leftA = 4 + (salt % 2);
      leftB = 2 + (salt % 2);
    }
    const trueRight = op === "+" ? leftA + leftB : leftA - leftB;
    const rightId = isEqual ? trueRight : trueRight === 9 ? 7 : trueRight + 1;
    const sig = `cmp-${leftA}${op}${leftB}==${rightId}`;
    if (seen.has(sig) || rightId < 1 || rightId > 9) continue;
    seen.add(sig);
    list.push({
      mode: "compare-bool",
      id: `sc-56-${i + 1}`,
      tierLabel: "Susah",
      leftA,
      op,
      leftB,
      rightId,
      isEqual,
    });
  }
  return list;
}

interface SchoolCodeMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onActiveItemsChange?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const CARDS_PER_ROUND = 5;

export function SchoolCodeMission({
  gradeLevel = "3-4",
  soundMuted,
  onActiveItemsChange,
  onWrongAttempt,
  onAllSolved,
}: SchoolCodeMissionProps) {
  const questions = useMemo(() => build50SchoolQuestions(gradeLevel), [gradeLevel]);
  const totalRounds = Math.ceil(questions.length / CARDS_PER_ROUND);
  const storageKey = `nalarkode:school-code:solved:${gradeLevel}`;

  const [roundIdx, setRoundIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [inputs, setInputs] = useState<
    Record<string, { left?: string; right?: string; result?: string; choice?: string }>
  >({});
  const [wrongCardId, setWrongCardId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const countedCorrectRef = useRef<Set<string>>(new Set());
  const hasNotifiedRoundRef = useRef(false);

  useEffect(() => {
    setRoundIdx(0);
    setInputs({});
    setWrongCardId(null);
    setStreak(0);
    countedCorrectRef.current.clear();
    hasNotifiedRoundRef.current = false;
    try {
      const raw = window.localStorage.getItem(`nalarkode:school-code:solved:${gradeLevel}`);
      setSolvedIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setSolvedIds([]);
    }
  }, [gradeLevel]);

  const roundQuestions = questions.slice(
    roundIdx * CARDS_PER_ROUND,
    (roundIdx + 1) * CARDS_PER_ROUND,
  );
  const roundSolvedCount = roundQuestions.filter((q) => solvedIds.includes(q.id)).length;
  const isRoundComplete = roundSolvedCount === roundQuestions.length;

  useEffect(() => {
    if (solvedIds.length >= CARDS_PER_ROUND && !hasNotifiedRoundRef.current) {
      hasNotifiedRoundRef.current = true;
      onAllSolved();
    }
  }, [solvedIds.length, onAllSolved]);

  const markSolved = (qId: string) => {
    if (countedCorrectRef.current.has(qId)) return;
    countedCorrectRef.current.add(qId);
    setWrongCardId(null);
    setStreak((prev) => {
      const next = prev + 1;
      playStreakChimeSound(soundMuted, next);
      return next;
    });
    setSolvedIds((prev) => {
      if (prev.includes(qId)) return prev;
      const updated = [...prev, qId];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  };

  const triggerWrong = (qId: string) => {
    playSoftBoopSound(soundMuted);
    setStreak(0);
    setWrongCardId(qId);
    onWrongAttempt();
    window.setTimeout(() => {
      setWrongCardId((curr) => (curr === qId ? null : curr));
    }, 350);
  };

  const progressPct = Math.round((solvedIds.length / questions.length) * 100);

  return (
    <div className="space-y-4">
      {/* Round & 50-Question Progress Header */}
      <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">
            Ronde {roundIdx + 1}/{totalRounds} • Kartu {roundIdx * CARDS_PER_ROUND + 1}–
            {Math.min((roundIdx + 1) * CARDS_PER_ROUND, questions.length)}
          </span>
          <div className="flex items-center gap-2">
            {Math.max(0, Math.min(streak, solvedIds.length)) >= 2 && (
              <span className="animate-pop-in rounded-full bg-orange-500 px-2.5 py-0.5 text-white">
                <Flame className="mr-1 inline size-3" />
                Streak x{Math.max(0, Math.min(streak, solvedIds.length))}
              </span>
            )}
            <span className="rounded-full bg-white px-2.5 py-1 text-indigo-800 ring-1 ring-indigo-200">
              {solvedIds.length} / {questions.length} Soal
            </span>
          </div>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-indigo-500 transition-all duration-500 ease-out"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>

        {/* Free-jump 10 Round Pills */}
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: totalRounds }, (_, r) => {
            const rItems = questions.slice(r * CARDS_PER_ROUND, (r + 1) * CARDS_PER_ROUND);
            const rDone = rItems.every((it) => solvedIds.includes(it.id));
            return (
              <button
                key={`rnd-${r}`}
                type="button"
                onClick={() => {
                  playNodeClickSound(soundMuted);
                  setRoundIdx(r);
                  onActiveItemsChange?.([]);
                }}
                className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                  roundIdx === r
                    ? "bg-indigo-600 text-white shadow-xs"
                    : rDone
                      ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                R{r + 1} {rDone ? "✓" : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Round 5 Cards */}
      <div className="space-y-3">
        {roundQuestions.map((q, localIdx) => {
          const globalNum = roundIdx * CARDS_PER_ROUND + localIdx + 1;
          const isSolved = solvedIds.includes(q.id);
          const isShaking = wrongCardId === q.id;
          const st = inputs[q.id] ?? {};

          return (
            <div
              key={q.id}
              onMouseEnter={() => {
                if (q.mode === "two-op-fill") onActiveItemsChange?.([q.leftId, q.rightId]);
                else if (q.mode === "three-op-result") onActiveItemsChange?.(q.items);
                else if (q.mode === "missing-item") onActiveItemsChange?.([q.leftId, q.totalId]);
                else if (q.mode === "multiplier-result")
                  onActiveItemsChange?.([q.firstId, q.secondId]);
                else if (q.mode === "compare-bool")
                  onActiveItemsChange?.([q.leftA, q.leftB, q.rightId]);
              }}
              className={`animate-slide-fade-in relative overflow-hidden rounded-2xl border-2 p-3.5 transition-all ${
                isSolved
                  ? "border-emerald-400 bg-emerald-50/70 shadow-xs"
                  : isShaking
                    ? "animate-gentle-shake border-rose-400 bg-rose-50/70"
                    : "border-slate-200 bg-white shadow-xs"
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                  Soal #{globalNum} • {q.tierLabel}
                </span>
                {isSolved && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="size-4" />
                    Benar!
                  </span>
                )}
              </div>

              {q.mode === "two-op-fill" && (
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  {(() => {
                    const leftItem = getItem(q.leftId);
                    const rightItem = getItem(q.rightId);
                    const leftVal = q.prefillLeft ? String(q.leftId) : (st.left ?? "");
                    const rightVal = q.prefillRight ? String(q.rightId) : (st.right ?? "");
                    const resVal = st.result ?? "";
                    const checkTwoOp = (nl: string, nr: string, nres: string) => {
                      if (
                        Number(nl) === q.leftId &&
                        Number(nr) === q.rightId &&
                        Number(nres) === q.resultVal &&
                        nres !== ""
                      ) {
                        markSolved(q.id);
                      } else if (nres.length >= String(q.resultVal).length && nres !== "") {
                        if (
                          Number(nl) !== q.leftId ||
                          Number(nr) !== q.rightId ||
                          Number(nres) !== q.resultVal
                        ) {
                          triggerWrong(q.id);
                        }
                      }
                    };
                    return (
                      <>
                        <div className="flex flex-col items-center gap-1">
                          {leftItem && <CodeIcon item={leftItem} size="md" />}
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Angka ${leftItem?.name ?? "kiri"}`}
                            disabled={q.prefillLeft || isSolved}
                            value={isSolved ? String(q.leftId) : leftVal}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^0-9]/g, "").slice(-1);
                              setInputs((p) => ({ ...p, [q.id]: { ...st, left: v } }));
                              checkTwoOp(v, rightVal, resVal);
                            }}
                            className="size-10 rounded-xl border-2 border-indigo-200 bg-slate-50 text-center font-mono text-base font-black text-slate-900 focus:border-indigo-500 focus:outline-none disabled:bg-indigo-50"
                          />
                        </div>
                        <span className="text-xl font-black text-slate-500">{q.op}</span>
                        <div className="flex flex-col items-center gap-1">
                          {rightItem && <CodeIcon item={rightItem} size="md" />}
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Angka ${rightItem?.name ?? "kanan"}`}
                            disabled={q.prefillRight || isSolved}
                            value={isSolved ? String(q.rightId) : rightVal}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^0-9]/g, "").slice(-1);
                              setInputs((p) => ({ ...p, [q.id]: { ...st, right: v } }));
                              checkTwoOp(leftVal, v, resVal);
                            }}
                            className="size-10 rounded-xl border-2 border-indigo-200 bg-slate-50 text-center font-mono text-base font-black text-slate-900 focus:border-indigo-500 focus:outline-none disabled:bg-indigo-50"
                          />
                        </div>
                        <span className="text-xl font-black text-slate-500">=</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="?"
                          aria-label="Hasil"
                          disabled={isSolved}
                          value={isSolved ? String(q.resultVal) : resVal}
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                            setInputs((p) => ({ ...p, [q.id]: { ...st, result: v } }));
                            checkTwoOp(leftVal, rightVal, v);
                          }}
                          className={`h-11 w-14 rounded-xl border-2 text-center font-mono text-lg font-black focus:outline-none ${
                            isSolved
                              ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                              : "border-amber-400 bg-amber-50 text-slate-900 focus:border-indigo-500"
                          }`}
                        />
                      </>
                    );
                  })()}
                </div>
              )}

              {q.mode === "three-op-result" && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {q.items.map((id, i) => {
                    const it = getItem(id);
                    return (
                      <div key={`${q.id}-${i}`} className="flex items-center gap-2">
                        <div className="flex flex-col items-center gap-0.5 rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200">
                          {it && <CodeIcon item={it} size="sm" />}
                          <span className="text-[10px] font-bold text-slate-600">{it?.name}</span>
                        </div>
                        {i < 2 && (
                          <span className="text-lg font-black text-slate-600">{q.ops[i]}</span>
                        )}
                      </div>
                    );
                  })}
                  <span className="text-lg font-black text-slate-500">=</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="?"
                    disabled={isSolved}
                    value={isSolved ? String(q.resultVal) : (st.result ?? "")}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                      setInputs((p) => ({ ...p, [q.id]: { ...st, result: v } }));
                      if (Number(v) === q.resultVal && v !== "") {
                        markSolved(q.id);
                      } else if (v.length >= String(q.resultVal).length && v !== "") {
                        triggerWrong(q.id);
                      }
                    }}
                    className={`h-11 w-14 rounded-xl border-2 text-center font-mono text-lg font-black focus:outline-none ${
                      isSolved
                        ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                        : "border-amber-400 bg-amber-50 text-slate-900"
                    }`}
                  />
                </div>
              )}

              {q.mode === "missing-item" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                      {getItem(q.leftId) && <CodeIcon item={getItem(q.leftId)!} size="sm" />}
                      {getItem(q.leftId)?.name}
                    </span>
                    <span className="text-lg">+</span>
                    <span className="inline-flex size-10 items-center justify-center rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 font-black text-amber-800">
                      {isSolved ? getItem(q.missingId)?.id : "?"}
                    </span>
                    <span className="text-lg">=</span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                      {getItem(q.totalId) && <CodeIcon item={getItem(q.totalId)!} size="sm" />}
                      {getItem(q.totalId)?.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {q.optionIds.map((optId) => {
                      const it = getItem(optId);
                      if (!it) return null;
                      const picked = st.choice === String(optId);
                      const ok = isSolved && optId === q.missingId;
                      return (
                        <button
                          key={optId}
                          type="button"
                          disabled={isSolved}
                          onClick={() => {
                            setInputs((p) => ({
                              ...p,
                              [q.id]: { ...st, choice: String(optId) },
                            }));
                            if (optId === q.missingId) markSolved(q.id);
                            else triggerWrong(q.id);
                          }}
                          className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 p-2 text-xs font-extrabold transition hover:-translate-y-0.5 active:scale-95 ${
                            ok
                              ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                              : picked
                                ? "border-rose-400 bg-rose-50 text-rose-900"
                                : "border-slate-200 bg-slate-50 hover:border-indigo-400"
                          }`}
                        >
                          <CodeIcon item={it} size="sm" />
                          <span>
                            {it.name} ({it.id})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {q.mode === "multiplier-result" && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-lg bg-indigo-100 px-2.5 py-1 font-mono text-sm font-black text-indigo-900">
                    {q.mult} ×
                  </span>
                  <div className="flex flex-col items-center rounded-xl bg-slate-50 px-2.5 py-1 ring-1 ring-slate-200">
                    {getItem(q.firstId) && <CodeIcon item={getItem(q.firstId)!} size="sm" />}
                    <span className="text-[10px] font-bold">{getItem(q.firstId)?.name}</span>
                  </div>
                  <span className="text-lg font-black">{q.op}</span>
                  <div className="flex flex-col items-center rounded-xl bg-slate-50 px-2.5 py-1 ring-1 ring-slate-200">
                    {getItem(q.secondId) && <CodeIcon item={getItem(q.secondId)!} size="sm" />}
                    <span className="text-[10px] font-bold">{getItem(q.secondId)?.name}</span>
                  </div>
                  <span className="text-lg font-black">=</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="?"
                    disabled={isSolved}
                    value={isSolved ? String(q.resultVal) : (st.result ?? "")}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                      setInputs((p) => ({ ...p, [q.id]: { ...st, result: v } }));
                      if (Number(v) === q.resultVal && v !== "") {
                        markSolved(q.id);
                      } else if (v.length >= String(q.resultVal).length && v !== "") {
                        triggerWrong(q.id);
                      }
                    }}
                    className={`h-11 w-14 rounded-xl border-2 text-center font-mono text-lg font-black focus:outline-none ${
                      isSolved
                        ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                        : "border-amber-400 bg-amber-50 text-slate-900"
                    }`}
                  />
                </div>
              )}

              {q.mode === "compare-bool" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
                    <span>{getItem(q.leftA)?.name}</span>
                    <span className="text-base">{q.op}</span>
                    <span>{getItem(q.leftB)?.name}</span>
                    <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-indigo-900">
                      ==
                    </span>
                    <span>{getItem(q.rightId)?.name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "true", label: "BENAR" },
                      { id: "false", label: "SALAH" },
                    ].map((btn) => {
                      const expected = q.isEqual ? "true" : "false";
                      const ok = isSolved && btn.id === expected;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          disabled={isSolved}
                          onClick={() => {
                            setInputs((p) => ({ ...p, [q.id]: { ...st, choice: btn.id } }));
                            if (btn.id === expected) markSolved(q.id);
                            else triggerWrong(q.id);
                          }}
                          className={`min-h-[44px] cursor-pointer rounded-xl border-2 font-extrabold transition ${
                            ok
                              ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                              : "border-slate-200 bg-slate-50 hover:border-indigo-400"
                          }`}
                        >
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Round Navigation */}
      {isRoundComplete && roundIdx + 1 < totalRounds && (
        <button
          type="button"
          onClick={() => {
            playWinSound(soundMuted, false);
            setRoundIdx((r) => r + 1);
            onActiveItemsChange?.([]);
          }}
          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
        >
          <Sparkles className="size-4" />
          Lanjut Ronde {roundIdx + 2}/{totalRounds}
          <ChevronRight className="size-4" />
        </button>
      )}
    </div>
  );
}
