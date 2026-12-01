import type { Prisma } from "@prisma/client";

export const blogSaveFields = {
  id: true,
  slug: true,
  status: true,
  updatedAt: true,
} satisfies Prisma.BlogSelect;

export const blogEditorFields = {
  ...blogSaveFields,
  title: true,
  description: true,
  content: true,
  readTime: true,
  createdAt: true,
} satisfies Prisma.BlogSelect;
