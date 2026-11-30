const MAX_DERIVED_TITLE = 60;

/**
 * A working title taken from the first meaningful line of the post, so a draft can be
 * saved before the author has typed a title. Returns "" when there is no content.
 */
export function deriveTitle(content: string): string {
  const firstLine = content
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.)\s+/, "") // heading, quote, list markers
        .replace(/[*_`~[\]]/g, "") // inline emphasis and link brackets
        .trim(),
    )
    .find((line) => line.length > 0 && !/^[-=_*]{3,}$/.test(line) && !line.startsWith("```"));

  if (!firstLine) return content.trim() ? "Untitled" : "";
  return firstLine.length > MAX_DERIVED_TITLE
    ? `${firstLine.slice(0, MAX_DERIVED_TITLE - 3).trimEnd()}...`
    : firstLine;
}
