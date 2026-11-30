import db from "@/common/server/database";
import { SLUG_MAX } from "@/modules/blogs/validation";

const MAX_SUFFIX_ATTEMPTS = 50;

export async function resolveUniqueSlug(
  base: string,
  excludeId?: string,
  offset = 0,
): Promise<string> {
  if (excludeId) {
    const current = await db.blog.findUnique({ where: { id: excludeId }, select: { slug: true } });
    if (current) {
      const suffix = current.slug.startsWith(`${base}-`) ? current.slug.slice(base.length + 1) : null;
      if (current.slug === base || (suffix !== null && /^\d+$/.test(suffix))) return current.slug;
    }
  }

  const trimmedBase = base.slice(0, SLUG_MAX - 6).replace(/-+$/, "") || base;
  const candidates = [
    base,
    ...Array.from({ length: MAX_SUFFIX_ATTEMPTS }, (_, i) => `${trimmedBase}-${i + 2}`),
  ].slice(offset);

  const taken = await db.blog.findMany({
    where: { slug: { in: candidates }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { slug: true },
  });
  const used = new Set(taken.map((blog) => blog.slug));
  const free = candidates.find((candidate) => !used.has(candidate));
  return free ?? `${trimmedBase}-${Date.now().toString(36)}`;
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function withSlugRetry<T>(
  base: string,
  excludeId: string | undefined,
  attempt: (slug: string) => Promise<T>,
): Promise<T> {
  let lastError: unknown;
  for (let round = 0; round < 3; round++) {
    const slug = await resolveUniqueSlug(base, excludeId, round);
    try {
      return await attempt(slug);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}
