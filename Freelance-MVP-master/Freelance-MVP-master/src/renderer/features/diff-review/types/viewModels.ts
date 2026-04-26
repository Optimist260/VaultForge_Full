import type { ReviewDecision, ReviewItem } from "../../../../shared/contracts/review";
import type { CompileStatus } from "../../../../shared/contracts/compile";

export type ItemDecisionState = ReviewDecision | "pending";

export type ReviewViewModel = {
  workspacePath: string;
  diffPairs: ReviewItem[];
  selectedFileId: string | null;
  decisions: Record<string, ItemDecisionState>;
  compileJobId: string | null;
  compileStatus: CompileStatus | null;
  compileLogs: string[];
};
