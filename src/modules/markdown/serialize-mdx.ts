import { serialize } from "next-mdx-remote/serialize";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import { rehypeMermaid } from "./rehype-mermaid";
import { rehypeSafeUrls } from "./rehype-safe-urls";

export type SerializedMdx = {
  compiledSource: string;
  scope: Record<string, unknown>;
  frontmatter: Record<string, unknown>;
};

function preprocessMarkdown(content: string): string {
  let processed = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  processed = processed.replace(/\n{3,}/g, "\n\n");

  if ((processed.match(/```/g) ?? []).length % 2 !== 0) {
    processed += "\n```";
  }

  return processed;
}

const SERIALIZE_OPTIONS = {
  mdxOptions: {
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeSlug, rehypeHighlight, rehypeMermaid, rehypeSafeUrls],
    development: process.env.NODE_ENV === "development",
    format: "md" as const,
  },
  parseFrontmatter: false,
};

export async function serializeMDX(
  content: string,
): Promise<SerializedMdx | null> {
  try {
    return await serialize(preprocessMarkdown(content), SERIALIZE_OPTIONS);
  } catch {
    return null;
  }
}
