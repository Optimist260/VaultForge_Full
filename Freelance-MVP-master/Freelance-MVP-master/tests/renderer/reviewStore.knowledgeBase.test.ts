import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReviewStore } from "../../src/renderer/features/diff-review/state/reviewStore";

describe("reviewStore knowledge base extraction", () => {
  beforeEach(() => {
    (globalThis as typeof globalThis & { window?: unknown }).window = {
      reviewApi: {
        extractRules: vi.fn().mockResolvedValue([
          "Rule 1: No dynamic allocation in ISRs",
          "Rule 2: Always check HAL status"
        ])
      }
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads extracted rules through preload API", async () => {
    useReviewStore.setState({
      extractedRules: [],
      isExtracting: false,
      documents: [
        { id: "a", name: "stm.c", path: "C:/sdk/stm.c" },
        { id: "b", name: "esp.c", path: "C:/sdk/esp.c" }
      ]
    });

    const promise = useReviewStore.getState().runRuleExtraction();
    expect(useReviewStore.getState().isExtracting).toBe(true);

    await promise;

    const state = useReviewStore.getState();
    expect(state.isExtracting).toBe(false);
    expect(state.extractedRules).toEqual([
      "Rule 1: No dynamic allocation in ISRs",
      "Rule 2: Always check HAL status"
    ]);
    expect(window.reviewApi?.extractRules).toHaveBeenCalledWith(
      ["C:/sdk/stm.c", "C:/sdk/esp.c"],
      []
    );
  });

  it("dispatches agent command and streams mock logs", async () => {
    vi.useFakeTimers();

    useReviewStore.setState({
      agentLogs: [],
      isAgentGenerating: false
    });

    const promise = useReviewStore.getState().dispatchAgentCommand("Refactor UART handling");
    expect(useReviewStore.getState().isAgentGenerating).toBe(true);

    await vi.runAllTimersAsync();
    await promise;

    const state = useReviewStore.getState();
    expect(state.isAgentGenerating).toBe(false);
    expect(state.agentLogs).toEqual([
      "Received instruction: Refactor UART handling",
      "Analyzing baseline...",
      "Planning edits...",
      "Writing file...",
      "Running quick validation...",
      "Agent command complete."
    ]);
  });
});
