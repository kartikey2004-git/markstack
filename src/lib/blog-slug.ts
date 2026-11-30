import db from "@/lib/database";

/**
 * Returns a slug that is free to use. Slugs are unique across all users, so two
 * posts with the same title would otherwise block the second author. A taken slug
 * gets a numeric suffix ("my-post-2"), the way most publishing tools do.
 *
 * When editing an existing post, pass its id: the post keeps a slug it already
 * has (including a suffixed one) so autosaves don't make the URL jump around.
 */
export async function resolveUniqueSlug(base: string, excludeId?: string): Promise<string> {
  if (excludeId) {
    const current = await db.blog.findUnique({ where: { id: excludeId }, select: { slug: true } });
    if (current) {
      const suffix = current.slug.startsWith(`${base}-`) ? current.slug.slice(base.length + 1) : null;
      if (current.slug === base || (suffix !== null && /^\d+$/.test(suffix))) return current.slug;
    }
  }

  const taken = await db.blog.findMany({
    where: { slug: { startsWith: base }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { slug: true },
  });
  const used = new Set(taken.map((blog) => blog.slug));
  if (!used.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
  }
  return `${base}-${Date.now()}`;
}
