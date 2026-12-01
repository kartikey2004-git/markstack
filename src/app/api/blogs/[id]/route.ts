import { withSlugRetry } from "@/modules/blogs/slug";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import { serializeMDX } from "@/modules/markdown/serialize-mdx";
import { calculateReadTime } from "@/modules/markdown/read-time";
import { getErrorCode } from "@/common/server/error-code";
import { revalidatePublicBlogCache } from "@/modules/blogs/revalidate-public-site";
import { canEditRole, getBlogRole } from "@/modules/blogs/access";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { updateBlogSchema } from "@/modules/blogs/validation";
import { Prisma } from "@prisma/client";
import { blogEditorFields, blogSaveFields } from "@/modules/blogs/blog-projections";
import { buildSearchDocument } from "@/modules/blogs/search-document";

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

    const blog = await db.blog.findUnique({ where: { id }, select: blogEditorFields });

    if (!blog) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    return NextResponse.json(blog);
  } catch (error) {
    console.error("Error fetching blog:", error);
    return NextResponse.json(
      { error: "Failed to fetch blog" },
      { status: 500 },
    );
  }
}

export async function PATCH(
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
    if (!canEditRole(role)) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const limit = checkRateLimit({ key: `blog-update:${user.id}`, limit: 120, windowMs: 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, updateBlogSchema, { maxBytes: 4_500_000 });
    if (!parsed.ok) return parsed.response;

    const { title, content, slug, description, status, expectedUpdatedAt } = parsed.data;

    const previous = await db.blog.findUnique({
      where: { id },
      select: { status: true, slug: true, updatedAt: true },
    });
    if (!previous) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    if (expectedUpdatedAt && new Date(expectedUpdatedAt).getTime() !== previous.updatedAt.getTime()) {
      return conflict(previous.updatedAt);
    }

    const updateData: Prisma.BlogUpdateManyMutationInput = {};
    const nextStatus = status ?? previous.status;

    if (title !== undefined) updateData.title = title;

    if (content !== undefined) {
      const normalizedContent = content.trim();
      updateData.content = normalizedContent;

      const compiled = nextStatus === "published" ? await serializeMDX(normalizedContent) : null;
      updateData.htmlContent = compiled ? (compiled as Prisma.InputJsonValue) : Prisma.DbNull;

      if (nextStatus === "published") updateData.searchIndex = buildSearchDocument(normalizedContent);
      updateData.readTime = calculateReadTime(normalizedContent);
    } else if (nextStatus === "published" && previous.status !== "published") {
      const saved = await db.blog.findUnique({ where: { id }, select: { content: true } });
      if (!saved) return NextResponse.json({ error: "Blog not found" }, { status: 404 });

      const compiled = await serializeMDX(saved.content);
      updateData.htmlContent = compiled ? (compiled as Prisma.InputJsonValue) : Prisma.DbNull;
      updateData.searchIndex = buildSearchDocument(saved.content);
    }

    if (previous.status === "published" && nextStatus === "draft") updateData.searchIndex = Prisma.DbNull;
    if (description !== undefined) updateData.description = description || null;
    if (status !== undefined) updateData.status = status;

    const keepSlug = previous.status === "published" && status !== "draft";
    const slugBase = slug && !keepSlug ? slug : null;

    const applyUpdate = (nextSlug: string | null) =>
      db.blog.updateManyAndReturn({
        where: { id, updatedAt: previous.updatedAt },
        data: nextSlug ? { ...updateData, slug: nextSlug } : updateData,
        select: blogSaveFields,
      });

    const [blog] = slugBase
      ? await withSlugRetry(slugBase, id, applyUpdate)
      : await applyUpdate(null);

    if (!blog) {
      const stillThere = await db.blog.findUnique({ where: { id }, select: { updatedAt: true } });
      if (!stillThere) {
        return NextResponse.json({ error: "Blog not found" }, { status: 404 });
      }
      return conflict(stillThere.updatedAt);
    }

    if (previous.status === "published" || blog.status === "published") {
      revalidatePublicBlogCache([previous.slug, blog.slug]);
    }

    return NextResponse.json(blog);
  } catch (error: unknown) {
    console.error("Error updating blog:", error);

    const errorCode = getErrorCode(error);

    if (errorCode === "P2002") {
      return NextResponse.json(
        { error: "A blog with this slug already exists" },
        { status: 409 },
      );
    }

    if (errorCode === "P2025") {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to update blog" },
      { status: 500 },
    );
  }
}

function conflict(currentUpdatedAt: Date) {
  return NextResponse.json(
    {
      error: "This post was changed by someone else since you opened it.",
      code: "conflict",
      currentUpdatedAt,
    },
    { status: 409 },
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const user = await requireApiAuth();
    if (user instanceof NextResponse) {
      return user;
    }

    const deleted = await db.blog.delete({
      where: { id, authorId: user.id },
      select: { slug: true, status: true },
    });

    if (deleted.status === "published") {
      revalidatePublicBlogCache([deleted.slug]);
    }

    return NextResponse.json(
      { message: "Blog deleted successfully" },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (getErrorCode(error) === "P2025") {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }
    console.error("Error deleting blog:", error);

    return NextResponse.json(
      { error: "Failed to delete blog" },
      { status: 500 },
    );
  }
}
