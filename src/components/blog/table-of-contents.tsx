import type { MarkdownHeading } from "@/lib/markdown/headings";

interface TableOfContentsProps {
  headings: MarkdownHeading[];
}

// "On this page" list for a blog post. Hidden when the post has no headings.
export function TableOfContents({ headings }: TableOfContentsProps) {
  if (headings.length === 0) return null;

  return (
    <nav aria-label="On this page" className="sticky top-24 space-y-2 text-sm">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">On this page</p>
      <ul className="space-y-1.5 border-l border-border/70">
        {headings.map((heading) => (
          <li key={heading.id} style={{ paddingLeft: `${(heading.level - 1) * 0.75}rem` }}>
            <a
              href={`#${heading.id}`}
              className="-ml-px block border-l border-transparent pl-3 leading-snug text-muted-foreground transition-colors hover:text-foreground"
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
