export interface MarkdownHeading {
  id: string;
  text: string;
  level: number;
}

// Mirrors the slug rules of rehype-slug (github-slugger): lowercase, drop
// punctuation, spaces to hyphens, and suffix duplicates with -1, -2, ...
function slugify(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

// Extracts h1-h3 headings from markdown, skipping fenced code blocks.
export function extractHeadings(content: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  const seen = new Map<string, number>();
  let inFence = false;

  for (const line of content.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;

    const text = match[2].replace(/[*_`]/g, "").trim();
    const base = slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);

    headings.push({
      id: count === 0 ? base : `${base}-${count}`,
      text,
      level: match[1].length,
    });
  }

  return headings;
}
