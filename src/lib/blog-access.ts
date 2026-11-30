import db from "@/lib/database";

export type BlogRole = "owner" | "editor" | "viewer";

// Returns the caller's role on a blog, or null if they have no access.
// The author is the owner; collaborators are stored in BlogMember.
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

// Owners and editors can change a blog. Viewers can only read it.
export function canEditRole(role: BlogRole | null): boolean {
  return role === "owner" || role === "editor";
}
