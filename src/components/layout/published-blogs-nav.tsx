"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText } from "lucide-react";
import { onBlogsChanged } from "@/lib/blog-sync";
import { Button } from "@/components/ui/button";

interface PublishedBlog {
  id: string;
  title: string;
  slug: string;
  status: string;
  isOwner?: boolean;
  updatedAt: string;
}

// Second sidebar: the signed-in user's own published blogs, for moving between them.
export function PublishedBlogsNav() {
  const pathname = usePathname();
  const [blogs, setBlogs] = useState<PublishedBlog[] | null>(null);

  // Reload on every route change and whenever any blog changes, so this list never goes stale.
  useEffect(() => {
    const load = () => {
      fetch("/api/blogs")
        .then((response) => (response.ok ? response.json() : { blogs: [] }))
        .then((data: { blogs?: PublishedBlog[] }) => setBlogs(data.blogs ?? []))
        .catch(() => setBlogs([]));
    };
    load();
    return onBlogsChanged(load);
  }, [pathname]);

  return (
    <aside className="sticky top-0 hidden h-svh w-52 shrink-0 overflow-y-auto border-r border-border/70 px-3 py-4 xl:block">
      <p className="px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Navigation</p>

      {blogs === null ? (
        <p className="px-2 pt-3 text-sm text-muted-foreground">Loading...</p>
      ) : blogs.length === 0 ? (
        <div className="space-y-2 px-2 pt-3">
          <p className="text-sm text-muted-foreground">Write your thoughts on canvas. It will show up here.</p>
        </div>
      ) : (
        <ul className="mt-2 space-y-0.5">
          {blogs.map((blog) => {
            const href = `/editor/${blog.id}`;
            const isActive = pathname === href;
            return (
              <li key={blog.id}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-sm font-medium text-foreground"
                      : "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  }
                >
                  <FileText className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{blog.title}</span>
                  {blog.status !== "published" && (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Draft</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
