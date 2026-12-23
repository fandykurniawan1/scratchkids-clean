import { SCHOOL_CODE_CARDS, getSchoolCodeItem, type CodeFillCard } from "@/data/logicData";
import { CodeFillCards } from "@/components/CodeFillCards";
import type { GradeLevel } from "@/lib/gradeLevel";

const SCHOOL_CODE_CARDS_BASIC: CodeFillCard[] = [
  { id: "sc-b1", leftItemId: 1, rightItemId: 2, operator: "+", resultItemId: 3 },
  { id: "sc-b2", leftItemId: 2, rightItemId: 3, operator: "+", resultItemId: 5 },
  { id: "sc-b3", leftItemId: 4, rightItemId: 1, operator: "-", resultItemId: 3 },
  { id: "sc-b4", leftItemId: 5, rightItemId: 2, operator: "-", resultItemId: 3 },
];

interface SchoolCodeMissionProps {
  gradeLevel?: GradeLevel;
  soundMuted: boolean;
  onActiveItemsChange?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SchoolCodeMission({
  gradeLevel = "3-4",
  soundMuted,
  onActiveItemsChange,
  onWrongAttempt,
  onAllSolved,
}: SchoolCodeMissionProps) {
  const cards = gradeLevel === "1-2" ? SCHOOL_CODE_CARDS_BASIC : SCHOOL_CODE_CARDS;
  return (
    <CodeFillCards
      cards={cards}
      getItem={getSchoolCodeItem}
      prefillOperands
      onActiveItemsChange={onActiveItemsChange}
      soundMuted={soundMuted}
      onWrongAttempt={onWrongAttempt}
      onAllSolved={onAllSolved}
    />
  );
}
