import { SCHOOL_CODE_CARDS, getSchoolCodeItem } from "@/data/logicData";
import { CodeFillCards } from "@/components/CodeFillCards";

interface SchoolCodeMissionProps {
  soundMuted: boolean;
  onWrongAttempt: () => void;
  onAllSolved: () => void;
}

export function SchoolCodeMission({
  soundMuted,
  onWrongAttempt,
  onAllSolved,
}: SchoolCodeMissionProps) {
  return (
    <CodeFillCards
      cards={SCHOOL_CODE_CARDS}
      getItem={getSchoolCodeItem}
      soundMuted={soundMuted}
      onWrongAttempt={onWrongAttempt}
      onAllSolved={onAllSolved}
    />
  );
}
