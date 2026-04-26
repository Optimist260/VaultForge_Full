import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type { AuditEvent, DecisionRequest, ReviewItem } from "../../shared/contracts/review";

export class ReviewAuditService {
  constructor(private readonly auditFilePath: string) {}

  public async recordDecision(
    request: DecisionRequest,
    reviewItems: ReviewItem[],
    compileJobId: string | null,
    outcome: AuditEvent["outcome"]
  ): Promise<AuditEvent> {
    const itemMap = new Map(reviewItems.map((item) => [item.id, item]));
    const fileHashes: Record<string, string> = {};

    for (const id of request.targetIds) {
      const item = itemMap.get(id);
      if (item) {
        fileHashes[id] = this.hashContent(item.generatedContent);
      }
    }

    const event: AuditEvent = {
      eventId: nanoid(),
      timestamp: new Date().toISOString(),
      operator: request.operator,
      scope: request.scope,
      decision: request.decision,
      targetIds: request.targetIds,
      fileHashes,
      compileJobId,
      outcome
    };

    await fs.mkdir(path.dirname(this.auditFilePath), { recursive: true });
    await fs.appendFile(this.auditFilePath, JSON.stringify(event) + "\n", "utf-8");

    return event;
  }

  private hashContent(content: string): string {
    return crypto.createHash("sha256").update(content).digest("hex");
  }
}
