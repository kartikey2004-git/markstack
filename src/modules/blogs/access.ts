import db from "@/common/server/database";

export type BlogRole = "owner" | "editor" | "viewer";

export async function getBlogRole(
  blogId: string,
  userId: string,
): Promise<BlogRole | null> {
  const blog = await db.blog.findUnique({
    where: { id: blogId },
    select: { authorId: true },
  });

  if (!blog) return null;
  if (blog.authorId === userId) return "owner";

  const member = await db.blogMember.findUnique({
    where: { blogId_userId: { blogId, userId } },
    select: { role: true },
  });

  if (!member) return null;
  return member.role === "editor" ? "editor" : "viewer";
}

export function canEditRole(role: BlogRole | null): boolean {
  return role === "owner" || role === "editor";
}
