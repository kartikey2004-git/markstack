import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { structureMarkdown } from "@/modules/ai/structure-markdown";
import { requireApiAuth } from "@/modules/auth/session";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { AIOutputIncompleteError } from "@/modules/ai/gemini-service";

const STRUCTURE_MAX_CHARS = 60_000;
const STRUCTURE_LIMIT_PER_HOUR = 30;

const bodySchema = z.object({
  markdown: z
    .string()
    .refine((value) => value.trim().length > 0, "Markdown content is required")
    .refine(
      (value) => value.length <= STRUCTURE_MAX_CHARS,
      `Markdown is too long to restructure (max ${STRUCTURE_MAX_CHARS.toLocaleString("en-US")} characters)`,
    ),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    const limit = checkRateLimit({
      key: `structure:${user.id}`,
      limit: STRUCTURE_LIMIT_PER_HOUR,
      windowMs: 60 * 60_000,
    });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, bodySchema, { maxBytes: 500_000 });
    if (!parsed.ok) return parsed.response;

    const structuredMarkdown = await structureMarkdown(parsed.data.markdown);

    return NextResponse.json({
      markdown: structuredMarkdown,
    });
  } catch (error) {
    console.error("Error structuring markdown:", error);

    if (error instanceof AIOutputIncompleteError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    return NextResponse.json(
      { error: "Failed to structure markdown. Please try again." },
      { status: 500 },
    );
  }
}
