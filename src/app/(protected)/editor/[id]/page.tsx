import { notFound } from "next/navigation";
import { requireAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import { getBlogRole } from "@/modules/blogs/access";
import { blogEditorFields } from "@/modules/blogs/blog-projections";
import { EditorWorkspace } from "@/modules/editor/components/editor-workspace";
import type { Blog } from "@/modules/blogs/types";

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireAuth(`/editor/${id}`);

  const role = await getBlogRole(id, user.id);
  if (!role) {
    notFound();
  }

  const blog = await db.blog.findUnique({ where: { id }, select: blogEditorFields });

  if (!blog) {
    notFound();
  }

  const typedBlog: Blog = {
    ...blog,
    status: blog.status as "draft" | "published",
  };

  return <EditorWorkspace blog={typedBlog} readOnly={role === "viewer"} isOwner={role === "owner"} />;
}
