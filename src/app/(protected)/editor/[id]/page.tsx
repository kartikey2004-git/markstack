import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth-utils";
import db from "@/lib/database";
import { getBlogRole } from "@/lib/blog-access";
import { EditorWrapper } from "@/components/editor/editor-wrapper";
import type { Blog } from "@/types/blog";

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireAuth(`/editor/${id}`);

  // Owners edit their posts; collaborators can open shared posts (editors edit, viewers read).
  const role = await getBlogRole(id, user.id);
  if (!role) {
    notFound();
  }

  const blog = await db.blog.findUnique({ where: { id } });

  if (!blog) {
    notFound();
  }

  const typedBlog: Blog = {
    ...blog,
    status: blog.status as "draft" | "published",
  };

  return <EditorWrapper blog={typedBlog} readOnly={role === "viewer"} isOwner={role === "owner"} />;
}
