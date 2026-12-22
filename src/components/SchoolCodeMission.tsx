import { SCHOOL_CODE_CARDS, getSchoolCodeItem } from "@/data/logicData";
import { CodeFillCards } from "@/components/CodeFillCards";

interface SchoolCodeMissionProps {
  soundMuted: boolean;
  onActiveItemsChange?: (ids: number[]) => void;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SchoolCodeMission({
  soundMuted,
  onActiveItemsChange,
  onWrongAttempt,
  onAllSolved,
}: SchoolCodeMissionProps) {
  return (
    <CodeFillCards
      cards={SCHOOL_CODE_CARDS}
      getItem={getSchoolCodeItem}
      prefillOperands
      onActiveItemsChange={onActiveItemsChange}
      soundMuted={soundMuted}
      onWrongAttempt={onWrongAttempt}
      onAllSolved={onAllSolved}
    />
  );
}
