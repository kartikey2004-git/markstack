import { resolveUniqueSlug } from "@/lib/blog-slug";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-utils";
import db from "@/lib/database";
import { serializeMDX } from "@/lib/markdown/mdx-renderer";
import { calculateReadTime } from "@/lib/markdown/read-time";
import { getErrorCode } from "@/lib/server/error-utils";
import { revalidatePublicBlogCache } from "@/lib/revalidate-public-site";
import { canEditRole, getBlogRole } from "@/lib/blog-access";
import { recordBlogEvent } from "@/lib/blog-events";
import type { Prisma } from "@prisma/client";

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

    const blog = await db.blog.findUnique({ where: { id } });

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

    const body = await request.json();
    const { title, content, slug, description, status } = body;

    const updateData: Prisma.BlogUpdateManyMutationInput = {};
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) {
      const normalizedContent = String(content).trim();
      updateData.content = normalizedContent;
      updateData.htmlContent = (await serializeMDX(
        normalizedContent,
      )) as Prisma.InputJsonValue;
      updateData.readTime = calculateReadTime(normalizedContent);
    }
    if (typeof slug === "string" && slug) updateData.slug = await resolveUniqueSlug(slug, id);
    if (description !== undefined) updateData.description = description || null;
    if (status !== undefined) updateData.status = status;

    const previous = await db.blog.findUnique({
      where: { id },
      select: { status: true },
    });

    const updateResult = await db.blog.updateMany({
      where: { id },
      data: updateData,
    });

    if (updateResult.count === 0) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const blog = await db.blog.findUnique({ where: { id } });

    if (!blog) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    // Publish history: status changes first, then general edits.
    if (status !== undefined && previous && previous.status !== blog.status) {
      await recordBlogEvent(
        id,
        user.id,
        blog.status === "published" ? "published" : "unpublished",
      );
    }
    if (
      title !== undefined ||
      content !== undefined ||
      slug !== undefined ||
      description !== undefined
    ) {
      await recordBlogEvent(id, user.id, "updated");
    }

    // Only published posts appear on the public site, so skip the external
    // revalidate calls for draft-only edits.
    if (previous?.status === "published" || blog.status === "published") {
      await revalidatePublicBlogCache();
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

    // Only the owner can delete a blog; collaborators cannot.
    const deleteResult = await db.blog.deleteMany({
      where: {
        id,
        authorId: user.id,
      },
    });

    if (deleteResult.count === 0) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    await revalidatePublicBlogCache();

    return NextResponse.json(
      { message: "Blog deleted successfully" },
      { status: 200 },
    );
  } catch (error: unknown) {
    console.error("Error deleting blog:", error);

    return NextResponse.json(
      { error: "Failed to delete blog" },
      { status: 500 },
    );
  }
}
