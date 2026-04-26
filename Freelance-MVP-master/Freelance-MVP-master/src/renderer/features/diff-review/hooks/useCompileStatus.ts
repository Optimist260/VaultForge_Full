import { useEffect } from "react";
import { useReviewStore } from "../state/reviewStore";

export function useCompileStatus(): void {
  const setCompileStatus = useReviewStore((state) => state.setCompileStatus);
  const appendCompileLog = useReviewStore((state) => state.appendCompileLog);
  const setCompileJobId = useReviewStore((state) => state.setCompileJobId);

  useEffect(() => {
    if (!window.reviewApi) {
      return;
    }

    const disposeStatus = window.reviewApi.onCompileStatus((event) => {
      setCompileStatus(event.status);
      setCompileJobId(event.jobId);
    });

    const disposeLog = window.reviewApi.onCompileLog((event) => {
      appendCompileLog(event.chunk);
    });

    return () => {
      disposeStatus();
      disposeLog();
    };
  }, [appendCompileLog, setCompileJobId, setCompileStatus]);
}
