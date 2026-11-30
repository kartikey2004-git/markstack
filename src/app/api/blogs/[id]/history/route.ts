import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-utils";
import db from "@/lib/database";
import { getBlogRole } from "@/lib/blog-access";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    const role = await getBlogRole(id, user.id);
    if (!role) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const events = await db.blogEvent.findMany({
      where: { blogId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        action: true,
        detail: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    });

    return NextResponse.json({ events });
  } catch (error) {
    console.error("Error fetching blog history:", error);
    return NextResponse.json(
      { error: "Failed to fetch blog history" },
      { status: 500 },
    );
  }
}
