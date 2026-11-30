import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import type { Prisma } from "@prisma/client";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { CANVAS_MAX_BYTES, saveCanvasSchema } from "@/modules/canvas/validation";

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const limit = checkRateLimit({ key: `canvas-save:${user.id}`, limit: 120, windowMs: 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, saveCanvasSchema, { maxBytes: CANVAS_MAX_BYTES });
    if (!parsed.ok) return parsed.response;
    const { canvasId, data, title } = parsed.data;

    const result = await db.canvas.updateMany({
      where: { id: canvasId, userId: user.id },
      data: {
        data: data as Prisma.InputJsonValue,
        ...(title ? { title } : {}),
        updatedAt: new Date(),
      },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Canvas not found" }, { status: 404 });
    }

    const canvas = await db.canvas.findFirst({
      where: { id: canvasId, userId: user.id },
      select: { id: true, title: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, canvas });
  } catch (error) {
    console.error("Canvas save error:", error);
    return NextResponse.json({ error: "Failed to save canvas" }, { status: 500 });
  }
}
