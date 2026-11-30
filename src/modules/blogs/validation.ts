import { z } from "zod";

export const BLOG_STATUSES = ["draft", "published"] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 500;
export const CONTENT_MAX = 4_000_000;
export const SLUG_MAX = 80;
export const SLUG_PATTERN = /^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u;

export function slugify(input: string): string {
  const slug = input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
  return slug || `post-${Math.random().toString(36).slice(2, 8)}`;
}

const status = z.enum(BLOG_STATUSES);
const title = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(TITLE_MAX, `Title must be ${TITLE_MAX} characters or fewer`);
const description = z
  .string()
  .max(DESCRIPTION_MAX, `Description must be ${DESCRIPTION_MAX} characters or fewer`)
  .nullable();
const content = z.string().max(CONTENT_MAX, "Content is too large");
const slug = z.string().max(300).transform(slugify);

export const createBlogSchema = z.object({
  title,
  content: content.refine((value) => value.trim().length > 0, "Content is required"),
  slug,
  description: description.optional(),
  status: status.optional(),
});

export const updateBlogSchema = z.object({
  title: title.optional(),
  content: content.optional(),
  slug: slug.optional(),
  description: description.optional(),
  status: status.optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
});
