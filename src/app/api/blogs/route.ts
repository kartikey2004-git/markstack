import { withSlugRetry } from "@/modules/blogs/slug";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import { serializeMDX } from "@/modules/markdown/serialize-mdx";
import { calculateReadTime } from "@/modules/markdown/read-time";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { createBlogSchema } from "@/modules/blogs/validation";
import { revalidatePublicBlogCache } from "@/modules/blogs/revalidate-public-site";
import { Prisma } from "@prisma/client";
import { blogSaveFields } from "@/modules/blogs/blog-projections";
import { buildSearchDocument } from "@/modules/blogs/search-document";

export async function GET() {
  try {
    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    const rows = await db.blog.findMany({
      take: 500,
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

    const limit = checkRateLimit({ key: `blog-create:${user.id}`, limit: 60, windowMs: 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, createBlogSchema, { maxBytes: 4_500_000 });
    if (!parsed.ok) return parsed.response;

    const { title, content, slug, description, status = "draft" } = parsed.data;

    const normalizedContent = content.trim();
    const htmlContent = status === "published" ? await serializeMDX(normalizedContent) : null;
    const searchIndex = status === "published" ? buildSearchDocument(normalizedContent) : Prisma.DbNull;
    const readTime = calculateReadTime(normalizedContent);

    const blog = await withSlugRetry(slug, undefined, (uniqueSlug) =>
      db.blog.create({
        data: {
          title,
          content: normalizedContent,
          slug: uniqueSlug,
          description: description || null,
          htmlContent: htmlContent ? (htmlContent as Prisma.InputJsonValue) : Prisma.DbNull,
          searchIndex,
          readTime,
          status,
          authorId: user.id,
        },
        select: blogSaveFields,
      }),
    );

    if (blog.status === "published") {
      revalidatePublicBlogCache([blog.slug]);
    }

    return NextResponse.json(blog, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating blog:", error);
    return NextResponse.json({ error: "Failed to save post" }, { status: 500 });
  }
}
