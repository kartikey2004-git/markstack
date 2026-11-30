import { serializeMDX } from "@/modules/markdown/serialize-mdx";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/modules/auth/session";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { CONTENT_MAX } from "@/modules/blogs/validation";

const bodySchema = z.object({ markdown: z.string().max(CONTENT_MAX, "Markdown is too large") });

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const limit = checkRateLimit({ key: `serialize:${user.id}`, limit: 240, windowMs: 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(req, bodySchema, { maxBytes: 4_500_000 });
    if (!parsed.ok) return parsed.response;

    const serialized = await serializeMDX(parsed.data.markdown);
    return NextResponse.json({ serialized });
  } catch (error) {
    console.error("Serialize MDX API error:", error);
    return NextResponse.json({ error: "Failed to serialize" }, { status: 500 });
  }
}
