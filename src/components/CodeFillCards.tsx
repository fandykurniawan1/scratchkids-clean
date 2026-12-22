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

interface ActiveField {
  cardId: string;
  field: keyof CardInputState;
}

interface CodeFillCardsProps {
  cards: CodeFillCard[];
  getItem: (id: number) => CodeItem | undefined;
  prefillOperands?: boolean;
  onActiveItemsChange?: (ids: number[]) => void;
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

const FIELDS_ORDER: (keyof CardInputState)[] = ["left", "right", "result"];

export function CodeFillCards({
  cards,
  getItem,
  prefillOperands = false,
  onActiveItemsChange,
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: CodeFillCardsProps) {
  const [inputs, setInputs] = useState<Record<string, CardInputState>>(() => {
    const initial: Record<string, CardInputState> = {};
    for (const card of cards) {
      initial[card.id] = prefillOperands
        ? { left: String(card.leftItemId), right: String(card.rightItemId), result: "" }
        : { left: "", right: "", result: "" };
    }
    return initial;
  });

  const [activeField, setActiveField] = useState<ActiveField | null>(() =>
    cards[0] ? { cardId: cards[0].id, field: prefillOperands ? "result" : "left" } : null,
  );

  const completedNotifiedRef = useRef(false);
  const solvedCardsRef = useRef<Set<string>>(new Set());
  const resultInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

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
      setActiveField(null);
      onAllSolved();
    }
  }, [allSolved, onAllSolved]);

  const findNextActiveField = (
    nextInputs: Record<string, CardInputState>,
    currCardId: string,
    currField: keyof CardInputState,
  ): ActiveField | null => {
    const currCard = cards.find((c) => c.id === currCardId);
    if (currCard) {
      const st = nextInputs[currCardId];
      const expectedMap = {
        left: currCard.leftItemId,
        right: currCard.rightItemId,
        result: currCard.resultItemId,
      };
      const currIdx = FIELDS_ORDER.indexOf(currField);
      for (let i = currIdx + 1; i < FIELDS_ORDER.length; i++) {
        const f = FIELDS_ORDER[i];
        if (Number(st[f]) !== expectedMap[f]) {
          return { cardId: currCardId, field: f };
        }
      }
      for (const f of FIELDS_ORDER) {
        if (Number(st[f]) !== expectedMap[f]) {
          return { cardId: currCardId, field: f };
        }
      }
    }

    for (const c of cards) {
      const st = nextInputs[c.id];
      if (Number(st.left) !== c.leftItemId) return { cardId: c.id, field: "left" };
      if (Number(st.right) !== c.rightItemId) return { cardId: c.id, field: "right" };
      if (Number(st.result) !== c.resultItemId) return { cardId: c.id, field: "result" };
    }
    return null;
  };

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
      const nextState = { ...prev, [cardId]: nextCard };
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

      if (digit !== "" && Number(digit) === expectedValue) {
        const nextActive = findNextActiveField(nextState, cardId, field);
        setActiveField(nextActive);
        if (prefillOperands && nextActive && nextActive.field === "result") {
          const nextCard = cards.find((c) => c.id === nextActive.cardId);
          if (nextCard) {
            onActiveItemsChange?.([nextCard.leftItemId, nextCard.rightItemId]);
          }
          window.setTimeout(() => {
            resultInputRefs.current[nextActive.cardId]?.focus();
          }, 40);
        }
      }

      return nextState;
    });
  };

  const handleQuickCoinTap = (num: number) => {
    if (!activeField || allSolved) return;
    const card = cards.find((c) => c.id === activeField.cardId);
    if (!card) return;
    const expected =
      activeField.field === "left"
        ? card.leftItemId
        : activeField.field === "right"
          ? card.rightItemId
          : card.resultItemId;

    handleDigitChange(card.id, activeField.field, String(num), expected);
  };

  const getInputClass = (val: string, expected: number, isActive: boolean) => {
    if (val !== "" && Number(val) === expected) {
      return "border-emerald-500 bg-emerald-50 text-emerald-800";
    }
    if (val !== "" && Number(val) !== expected) {
      return "border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-200";
    }
    if (isActive) {
      return "border-indigo-500 bg-indigo-50/70 text-indigo-900 ring-2 ring-indigo-300";
    }
    return "border-slate-300 bg-slate-50 text-slate-900 focus:border-indigo-500 focus:bg-white";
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
          const isCardActive = activeField?.cardId === card.id && !cardSolved;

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
              onMouseEnter={() => onActiveItemsChange?.([card.leftItemId, card.rightItemId])}
              onMouseLeave={() => onActiveItemsChange?.([])}
              onFocus={() => onActiveItemsChange?.([card.leftItemId, card.rightItemId])}
              className={`overflow-hidden rounded-2xl border-2 transition ${
                cardSolved
                  ? "border-emerald-400 bg-white shadow-sm"
                  : isCardActive
                    ? "border-indigo-400 bg-white shadow-md ring-2 ring-indigo-100"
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

              {/* Bottom white section: 3 numeric boxes */}
              <div className="flex flex-col items-center gap-2.5 p-4">
                <div className="flex items-center justify-center gap-2">
                  {prefillOperands ? (
                    <span
                      aria-label={`Angka untuk ${leftItem.name}: ${card.leftItemId}`}
                      className="inline-flex size-12 items-center justify-center rounded-xl border-2 border-indigo-200 bg-indigo-50/80 font-mono text-lg font-extrabold text-indigo-900 select-none"
                    >
                      {card.leftItemId}
                    </span>
                  ) : (
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Angka untuk ${leftItem.name}`}
                      value={st.left}
                      disabled={cardSolved}
                      onFocus={() => setActiveField({ cardId: card.id, field: "left" })}
                      onClick={() => setActiveField({ cardId: card.id, field: "left" })}
                      onChange={(e) =>
                        handleDigitChange(card.id, "left", e.target.value, card.leftItemId)
                      }
                      placeholder="_"
                      className={`size-12 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                        st.left,
                        card.leftItemId,
                        activeField?.cardId === card.id && activeField.field === "left",
                      )}`}
                    />
                  )}

                  <span className="text-lg font-extrabold text-slate-600">
                    {card.operator === "-" ? "−" : "+"}
                  </span>

                  {prefillOperands ? (
                    <span
                      aria-label={`Angka untuk ${rightItem.name}: ${card.rightItemId}`}
                      className="inline-flex size-12 items-center justify-center rounded-xl border-2 border-indigo-200 bg-indigo-50/80 font-mono text-lg font-extrabold text-indigo-900 select-none"
                    >
                      {card.rightItemId}
                    </span>
                  ) : (
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Angka untuk ${rightItem.name}`}
                      value={st.right}
                      disabled={cardSolved}
                      onFocus={() => setActiveField({ cardId: card.id, field: "right" })}
                      onClick={() => setActiveField({ cardId: card.id, field: "right" })}
                      onChange={(e) =>
                        handleDigitChange(card.id, "right", e.target.value, card.rightItemId)
                      }
                      placeholder="_"
                      className={`size-12 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                        st.right,
                        card.rightItemId,
                        activeField?.cardId === card.id && activeField.field === "right",
                      )}`}
                    />
                  )}

                  <span className="text-lg font-extrabold text-slate-600">=</span>

                  <input
                    ref={(el) => {
                      resultInputRefs.current[card.id] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    aria-label="Hasil hitungan"
                    value={st.result}
                    disabled={cardSolved}
                    onFocus={() => {
                      setActiveField({ cardId: card.id, field: "result" });
                      onActiveItemsChange?.([card.leftItemId, card.rightItemId]);
                    }}
                    onClick={() => {
                      setActiveField({ cardId: card.id, field: "result" });
                      onActiveItemsChange?.([card.leftItemId, card.rightItemId]);
                    }}
                    onChange={(e) =>
                      handleDigitChange(card.id, "result", e.target.value, card.resultItemId)
                    }
                    placeholder="_"
                    className={`size-12 rounded-xl border-2 text-center font-mono text-lg font-extrabold outline-none transition ${getInputClass(
                      st.result,
                      card.resultItemId,
                      activeField?.cardId === card.id && activeField.field === "result",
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

      {/* Mobile Quick Number Coin Tray (1-9) */}
      {!allSolved && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 shadow-xs">
          <p className="mb-2 text-center text-[11px] font-bold text-indigo-800">
            Ketuk koin angka untuk mengisi kotak yang disorot:
          </p>
          <div className="grid grid-cols-9 gap-1.5 sm:gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleQuickCoinTap(num)}
                className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-b-[3px] border-indigo-800 bg-gradient-to-b from-indigo-500 to-indigo-700 font-mono text-base font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95"
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
