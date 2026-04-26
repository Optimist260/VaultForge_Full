import { z } from "zod";

export const compileStatusSchema = z.enum([
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled"
]);
export type CompileStatus = z.infer<typeof compileStatusSchema>;

export const compileJobRequestSchema = z.object({
  approvedIds: z.array(z.string().min(1)).min(1),
  operator: z.string().min(1)
});
export type CompileJobRequest = z.infer<typeof compileJobRequestSchema>;

export const compileStatusEventSchema = z.object({
  jobId: z.string().min(1),
  status: compileStatusSchema,
  message: z.string().min(1),
  timestamp: z.string().min(1)
});
export type CompileStatusEvent = z.infer<typeof compileStatusEventSchema>;

export const compileLogEventSchema = z.object({
  jobId: z.string().min(1),
  stream: z.enum(["stdout", "stderr"]),
  chunk: z.string(),
  timestamp: z.string().min(1)
});
export type CompileLogEvent = z.infer<typeof compileLogEventSchema>;
