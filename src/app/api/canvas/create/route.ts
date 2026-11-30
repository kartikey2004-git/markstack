import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import { nanoid } from "nanoid";
import type { Prisma } from "@prisma/client";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { CANVAS_MAX_BYTES, createCanvasSchema } from "@/modules/canvas/validation";

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const limit = checkRateLimit({ key: `canvas-create:${user.id}`, limit: 60, windowMs: 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, createCanvasSchema, { maxBytes: CANVAS_MAX_BYTES });
    if (!parsed.ok) return parsed.response;
    const { title, data } = parsed.data;

    const canvas = await db.canvas.create({
      data: {
        id: nanoid(),
        title: title || "Untitled Canvas",
        data: (data ?? { elements: [], appState: {}, files: {} }) as Prisma.InputJsonValue,
        userId: user.id,
      },
    });

    return NextResponse.json({ canvas });
  } catch (error) {
    console.error("Canvas creation error:", error);
    return NextResponse.json({ error: "Failed to create canvas" }, { status: 500 });
  }
}
