import { resolveUniqueSlug } from "@/lib/blog-slug";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-utils";
import db from "@/lib/database";
import { serializeMDX } from "@/lib/markdown/mdx-renderer";
import { calculateReadTime } from "@/lib/markdown/read-time";
import { getErrorCode } from "@/lib/server/error-utils";
import { revalidatePublicBlogCache } from "@/lib/revalidate-public-site";
import { recordBlogEvent } from "@/lib/blog-events";
import type { Prisma } from "@prisma/client";

export async function GET() {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    // Own blogs plus blogs shared with the user as a collaborator.
    const rows = await db.blog.findMany({
      where: {
        OR: [{ authorId: user.id }, { members: { some: { userId: user.id } } }],
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        createdAt: true,
        updatedAt: true,
        status: true,
        authorId: true,
      },
    });

    const blogs = rows.map(({ authorId, ...blog }) => ({
      ...blog,
      isOwner: authorId === user.id,
    }));

    return NextResponse.json({ blogs });
  } catch (error) {
    console.error("Error fetching blogs:", error);
    return NextResponse.json(
      { error: "Failed to fetch blogs" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { title, content, slug, description, status = "draft" } = body as {
      title?: string;
      content?: string;
      slug?: string;
      description?: string;
      status?: "draft" | "published";
    };

    if (typeof title === "string" && title.length > 200) {
      return NextResponse.json({ error: "Title must be 200 characters or fewer" }, { status: 400 });
    }

    if (!title || !content || !slug) {
      return NextResponse.json(
        { error: "Title, content, and slug are required" },
        { status: 400 },
      );
    }

    const normalizedContent = String(content).trim();
    const htmlContent = (await serializeMDX(
      normalizedContent,
    )) as Prisma.InputJsonValue;
    const readTime = calculateReadTime(normalizedContent);

    const blog = await db.blog.create({
      data: {
        title,
        content: normalizedContent,
        slug: await resolveUniqueSlug(slug),
        description: description || null,
        htmlContent,
        readTime,
        status,
        authorId: user.id,
      },
    });

    await recordBlogEvent(blog.id, user.id, "created");
    if (blog.status === "published") {
      await recordBlogEvent(blog.id, user.id, "published");
      await revalidatePublicBlogCache();
    }

    return NextResponse.json(blog, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating blog:", error);
    // Duplicate slug (same title as another post): tell the user what to change.
    if (getErrorCode(error) === "P2002") {
      return NextResponse.json(
        { error: "A post with this title already exists. Try a different title." },
        { status: 409 },
      );
    }
    // Never send database internals to the browser.
    return NextResponse.json({ error: "Failed to save post" }, { status: 500 });
  }
}
