import { NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";

export async function GET() {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const canvases = await db.canvas.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        updatedAt: "desc",
      },
      take: 500,
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ canvases });
  } catch (error) {
    console.error("Canvases fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch canvases" },
      { status: 500 },
    );
  }
}
