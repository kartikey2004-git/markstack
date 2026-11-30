import "server-only";

import { checkRateLimit } from "@/common/server/rate-limit";
import type { ExportKind } from "./types";

type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

const WINDOW_MS = 10 * 60 * 1000;
const LIMITS: Record<ExportKind, number> = {
  markdown: 20,
};

export function checkBlogExportRateLimit(
  userId: string,
  kind: ExportKind,
): RateLimitResult {
  const result = checkRateLimit({
    key: `export:${userId}:${kind}`,
    limit: LIMITS[kind],
    windowMs: WINDOW_MS,
  });
  return result.allowed ? { allowed: true } : result;
}
