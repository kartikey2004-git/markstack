"use client";

import { memo, useDeferredValue } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import { mdxComponents } from "@/modules/markdown/mdx-components";
import { preprocessMarkdown } from "@/modules/markdown/preprocess-markdown";
import { isSafeUrl } from "@/modules/markdown/rehype-safe-urls";

const components: Components = {
  code: ({ className, children }) => <mdxComponents.code className={className}>{children}</mdxComponents.code>,
  pre: ({ children }) => <mdxComponents.pre>{children}</mdxComponents.pre>,
};

const PreviewMarkup = memo(function PreviewMarkup({ content }: { content: string }) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSlug, rehypeHighlight]}
      urlTransform={(url, key) => isSafeUrl(url, key === "src" ? "img" : "a") ? url : undefined}
      components={components}
    >
      {preprocessMarkdown(content)}
    </Markdown>
  );
});

export function MarkdownPreview({ content }: { content: string }) {
  const previewContent = useDeferredValue(content);

  if (!previewContent.trim()) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="text-center max-w-md">
          <h3 className="text-lg font-medium mb-2">Start writing</h3>
          <p className="text-sm text-muted-foreground">
            Type or paste markdown content to see a live preview
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-6 sm:p-8">
      <div
        className="prose prose-gray max-w-none
          prose-headings:font-semibold
          prose-h1:text-3xl prose-h2:text-2xl prose-h3:text-xl
          prose-p:leading-relaxed
          prose-code:font-mono
          prose-pre:overflow-x-auto
          prose-pre:rounded-lg prose-pre:bg-muted prose-pre:p-4
          text-[15px] leading-[1.7]"
      >
        <PreviewMarkup content={previewContent} />
      </div>
    </div>
  );
}
