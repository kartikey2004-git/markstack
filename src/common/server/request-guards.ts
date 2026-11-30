import { NextResponse } from "next/server";
import type { ZodType } from "zod";

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

function fail(error: string, status: number): { ok: false; response: NextResponse } {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

export function rejectCrossSiteRequest(request: Request): { ok: false; response: NextResponse } | null {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return fail("Cross-site requests are not allowed", 403);
  }
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  if (origin) {
    try {
      if (new URL(origin).host !== host) return fail("Cross-site requests are not allowed", 403);
    } catch {
      return fail("Cross-site requests are not allowed", 403);
    }
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return fail("Content-Type must be application/json", 415);
  }
  return null;
}

export function containsNul(text: string): boolean {
  return text.includes("\u0000") || /(?<!\\)(?:\\\\)*\\u0000/.test(text);
}

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>,
  options: { maxBytes?: number } = {},
): Promise<Parsed<T>> {
  const maxBytes = options.maxBytes ?? 1_000_000;

  const blocked = rejectCrossSiteRequest(request);
  if (blocked) return blocked;

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    return fail("Request body is too large", 413);
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return fail("Invalid request body", 400);
  }
  if (text.length > maxBytes) return fail("Request body is too large", 413);

  if (containsNul(text)) return fail("Text contains an unsupported character (NUL)", 400);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail("Invalid request body", 400);
  }

  const result = schema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.join(".");
    return fail(field ? `${field}: ${issue.message}` : (issue?.message ?? "Invalid request"), 400);
  }
  return { ok: true, data: result.data };
}

export function rateLimited(retryAfterSeconds: number) {
  return NextResponse.json(
    { error: "Too many requests. Please try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
