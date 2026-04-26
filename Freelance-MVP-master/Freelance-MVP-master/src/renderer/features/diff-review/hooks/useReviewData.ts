import { useCallback, useEffect, useRef } from "react";
import { useReviewStore } from "../state/reviewStore";

export function useReviewData(): { refresh: () => Promise<void> } {
  const workspacePath = useReviewStore((state) => state.workspacePath);
  const setDiffPairs = useReviewStore((state) => state.setDiffPairs);
  const setScanStatus = useReviewStore((state) => state.setScanStatus);
  const requestCounterRef = useRef(0);

  const refresh = useCallback(async (): Promise<void> => {
    if (!workspacePath) {
      setDiffPairs([]);
      setScanStatus("idle");
      return;
    }

    if (!window.reviewApi) {
      setScanStatus("error", "IPC API not available");
      return;
    }

    const requestId = ++requestCounterRef.current;
    setScanStatus("loading");

    try {
      const items = await window.reviewApi.loadReviewItems({ workspacePath });
      if (requestId !== requestCounterRef.current) {
        return;
      }

      setDiffPairs(items);
      setScanStatus("ready");
    } catch (error) {
      if (requestId !== requestCounterRef.current) {
        return;
      }

      const message = error instanceof Error ? error.message : "Failed to load review files";
      setDiffPairs([]);
      setScanStatus("error", message);
    }
  }, [workspacePath, setDiffPairs, setScanStatus]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { refresh };
}
