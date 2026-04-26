import { ipcMain } from "electron";
import { decisionRequestSchema, type ReviewItem } from "../../shared/contracts/review";
import {
  ipcChannels,
  loadReviewItemsRequestSchema,
  loadReviewItemsResponseSchema
} from "../../shared/contracts/ipc";
import { FileDiffService } from "../services/FileDiffService";
import { ReviewAuditService } from "../services/ReviewAuditService";

export function registerReviewHandlers(
  fileDiffService: FileDiffService,
  reviewAuditService: ReviewAuditService,
  getCurrentItems: () => ReviewItem[],
  setCurrentItems: (items: ReviewItem[]) => void
): void {
  ipcMain.handle(ipcChannels.loadReviewItems, async (_event, rawRequest: unknown) => {
    try {
      const request = loadReviewItemsRequestSchema.parse(rawRequest);
      const items = await fileDiffService.loadReviewItems(request.workspacePath);

      const validated = loadReviewItemsResponseSchema.parse(items);
      setCurrentItems(validated);
      return validated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to scan workspace files";
      throw new Error(message);
    }
  });

  ipcMain.handle(ipcChannels.recordDecision, async (_, rawRequest: unknown) => {
    const request = decisionRequestSchema.parse(rawRequest);
    await reviewAuditService.recordDecision(request, getCurrentItems(), null, "recorded");

    return {
      success: true
    };
  });
}
