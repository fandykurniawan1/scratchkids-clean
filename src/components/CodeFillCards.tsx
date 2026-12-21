import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { CodeFillCard, CodeItem } from "@/data/logicData";
import { CodeIcon } from "@/components/CodeIcon";
import { playNodeClickSound } from "@/lib/soundEffects";

interface CardInputState {
  left: string;
  right: string;
  result: string;
}

interface CodeFillCardsProps {
  cards: CodeFillCard[];
  getItem: (id: number) => CodeItem | undefined;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function CodeFillCards({
  cards,
  getItem,
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: CodeFillCardsProps) {
  const [inputs, setInputs] = useState<Record<string, CardInputState>>(() => {
    const initial: Record<string, CardInputState> = {};
    for (const card of cards) {
      initial[card.id] = { left: "", right: "", result: "" };
    }
    return initial;
  });

  const completedNotifiedRef = useRef(false);
  const solvedCardsRef = useRef<Set<string>>(new Set());

  const solvedCount = cards.filter((card) => {
    const st = inputs[card.id];
    if (!st) return false;
    return (
      Number(st.left) === card.leftItemId &&
      Number(st.right) === card.rightItemId &&
      Number(st.result) === card.resultItemId
    );
  }).length;

  const allSolved = solvedCount === cards.length;

  useEffect(() => {
    if (allSolved && !completedNotifiedRef.current) {
      completedNotifiedRef.current = true;
      onAllSolved();
    }
  }, [allSolved, onAllSolved]);

  const handleDigitChange = (
    cardId: string,
    field: keyof CardInputState,
    rawValue: string,
    expectedValue: number,
  ) => {
    const digit = rawValue.replace(/[^0-9]/g, "").slice(-1);
    const prevVal = inputs[cardId]?.[field] ?? "";

    if (digit !== "" && Number(digit) !== expectedValue && digit !== prevVal) {
      onWrongAttempt();
    }

    setInputs((prev) => {
      const nextCard = { ...prev[cardId], [field]: digit };
      const cardDef = cards.find((c) => c.id === cardId);
      if (
        cardDef &&
        Number(nextCard.left) === cardDef.leftItemId &&
        Number(nextCard.right) === cardDef.rightItemId &&
        Number(nextCard.result) === cardDef.resultItemId &&
        !solvedCardsRef.current.has(cardId)
      ) {
        solvedCardsRef.current.add(cardId);
        playNodeClickSound(soundMuted);
      }
      return { ...prev, [cardId]: nextCard };
    });
  };

  const getInputClass = (val: string, expected: number) => {
    if (val === "") {
      return "border-slate-300 bg-slate-50 text-slate-900 focus:border-indigo-500 focus:bg-white";
    }
    if (Number(val) === expected) {
      return "border-emerald-500 bg-emerald-50 text-emerald-800";
    }
    return "border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-slate-600">
        <span>Kartu terjawab:</span>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-indigo-200">
          {solvedCount} / {cards.length} Kartu
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const leftItem = getItem(card.leftItemId);
          const rightItem = getItem(card.rightItemId);
          const resultItem = getItem(card.resultItemId);
          const st = inputs[card.id] ?? { left: "", right: "", result: "" };

          if (!leftItem || !rightItem || !resultItem) return null;

          const leftOk = st.left !== "" && Number(st.left) === card.leftItemId;
          const rightOk = st.right !== "" && Number(st.right) === card.rightItemId;
          const resultOk = st.result !== "" && Number(st.result) === card.resultItemId;
          const cardSolved = leftOk && rightOk && resultOk;

          let hintText: string | null = null;
          if (st.left !== "" && !leftOk) {
            hintText = `Cek lagi kode angka untuk ${leftItem.name} di tabel atas ya!`;
          } else if (st.right !== "" && !rightOk) {
            hintText = `Cek lagi kode angka untuk ${rightItem.name} di tabel atas ya!`;
          } else if (st.result !== "" && !resultOk) {
            hintText = "Cek lagi hasil hitungannya ya!";
          }

          return (
            <div
              key={card.id}
              className={`overflow-hidden rounded-2xl border-2 transition ${
                cardSolved
                  ? "border-emerald-400 bg-white shadow-sm"
                  : "border-amber-300 bg-white shadow-xs"
              }`}
            >
              {/* Top cream section: two item icons + operator */}
              <div className="flex items-center justify-center gap-4 border-b border-amber-200 bg-amber-50/90 px-4 py-3">
                <div className="flex flex-col items-center">
                  <CodeIcon item={leftItem} size="lg" />
                  <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                    {leftItem.name}
                  </span>
                </div>
                <span className="text-2xl font-extrabold text-slate-700">
                  {card.operator === "-" ? "−" : "+"}
                </span>
                <div className="flex flex-col items-center">
                  <CodeIcon item={rightItem} size="lg" />
                  <span className="mt-0.5 text-[10px] font-bold text-slate-600">
                    {rightItem.name}
                  </span>
                </div>
              </div>

              {/* Bottom white section: 3 numeric input boxes */}
              <div className="flex flex-col items-center gap-2.5 p-4">
                <div className="flex items-center justify-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Angka untuk ${leftItem.name}`}
                    value={st.left}
                    disabled={cardSolved}
                    onChange={(e) =>
                      handleDigitChange(card.id, "left", e.target.value, card.leftItemId)
                    }
                    placeholder="_"
                    className={`size-11 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                      st.left,
                      card.leftItemId,
                    )}`}
                  />

                  <span className="text-lg font-extrabold text-slate-600">
                    {card.operator === "-" ? "−" : "+"}
                  </span>

                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Angka untuk ${rightItem.name}`}
                    value={st.right}
                    disabled={cardSolved}
                    onChange={(e) =>
                      handleDigitChange(card.id, "right", e.target.value, card.rightItemId)
                    }
                    placeholder="_"
                    className={`size-11 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                      st.right,
                      card.rightItemId,
                    )}`}
                  />

                  <span className="text-lg font-extrabold text-slate-600">=</span>

                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Hasil hitungan"
                    value={st.result}
                    disabled={cardSolved}
                    onChange={(e) =>
                      handleDigitChange(card.id, "result", e.target.value, card.resultItemId)
                    }
                    placeholder="_"
                    className={`size-11 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                      st.result,
                      card.resultItemId,
                    )}`}
                  />
                </div>

                {hintText && (
                  <p className="text-center text-xs font-semibold text-amber-700">{hintText}</p>
                )}

                {cardSolved && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    <span>= {card.resultItemId}</span>
                    <CodeIcon item={resultItem} size="sm" />
                    <span>{resultItem.name}!</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
