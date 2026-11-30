import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Slugs keep letters and digits from every script (so Hindi and other titles work),
// and fall back to a random slug when a title has nothing usable (e.g. emoji only).
export function generateSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug) return slug;
  return "post-" + Math.random().toString(36).slice(2, 8);
}
