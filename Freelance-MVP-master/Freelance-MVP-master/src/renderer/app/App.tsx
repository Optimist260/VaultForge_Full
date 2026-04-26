import { DiffReviewStudio } from "../features/diff-review/DiffReviewStudio";
import { WorkspaceSetup } from "../features/diff-review/WorkspaceSetup";
import { useReviewStore } from "../features/diff-review/state/reviewStore";
import { selectIsSetupComplete } from "../features/diff-review/state/reviewSelectors";

export function App(): JSX.Element {
  const isSetupComplete = useReviewStore(selectIsSetupComplete);

  if (!isSetupComplete) {
    return <WorkspaceSetup />;
  }

  return <DiffReviewStudio />;
}
