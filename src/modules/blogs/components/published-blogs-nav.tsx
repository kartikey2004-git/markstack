"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, FileText, Folder, FolderOpen, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import { onBlogsChanged } from "@/modules/blogs/change-events";
import { useResizablePanel } from "@/common/hooks/use-resizable-panel";

interface PublishedBlog {
  id: string;
  title: string;
  slug: string;
  status: string;
  isOwner?: boolean;
  updatedAt: string;
}

const RAIL_WIDTH = 40;

export interface NavEntry {
  id: string;
  title: string;
  href: string;
  icon?: LucideIcon;
}

/** An extra folder supplied by the app layer, so this module never imports other feature modules. */
export interface NavGroup {
  key: string;
  label: string;
  items: NavEntry[];
}

const BLOG_GROUPS = [
  { key: "published", label: "Published" },
  { key: "draft", label: "Drafts" },
] as const;

export function PublishedBlogsNav({ extraGroups = [] }: { extraGroups?: NavGroup[] }) {
  const pathname = usePathname();
  const [blogs, setBlogs] = useState<PublishedBlog[] | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const panel = useResizablePanel({
    storageKey: "markstack:sidebar",
    defaultWidth: 208,
    minWidth: 176,
    maxWidth: 480,
    side: "left",
    toggleKey: "ArrowLeft",
    minViewportWidth: 1280,
  });

  useEffect(() => {
    let pending: AbortController | undefined;

    const load = () => {
      pending?.abort();

      const request = new AbortController();
      pending = request;

      fetch("/api/blogs", { signal: request.signal })
        .then((response) => (response.ok ? response.json() : { blogs: [] }))
        .then((data: { blogs?: PublishedBlog[] }) => {
          if (!request.signal.aborted) setBlogs(data.blogs ?? []);
        })
        .catch(() => {
          if (!request.signal.aborted) setBlogs([]);
        });
    };

    load();

    const unsubscribe = onBlogsChanged(load);

    return () => {
      pending?.abort();
      unsubscribe();
    };
  }, []);

  const groups: NavGroup[] = [
    ...BLOG_GROUPS.map(({ key, label }) => ({
      key,
      label,
      items: (blogs ?? [])
        .filter((blog) => (blog.status === "published" ? "published" : "draft") === key)
        .map((blog) => ({ id: blog.id, title: blog.title, href: `/editor/${blog.id}` })),
    })),
    ...extraGroups,
  ];
  const hasAnything = groups.some((group) => group.items.length > 0);

  const toggle = (key: string) => setCollapsed((current) => ({ ...current, [key]: !current[key] }));

  return (
    <div
      className={`sticky top-0 hidden h-svh shrink-0 overflow-hidden border-r border-border/70 xl:block motion-reduce:transition-none ${
        panel.animate ? "transition-[width] duration-200 ease-out" : ""
      }`}
      style={{ width: panel.collapsed ? RAIL_WIDTH : panel.width }}
    >
      <div
        className={`absolute inset-y-0 left-0 flex justify-center pt-3 transition-opacity duration-150 motion-reduce:transition-none ${
          panel.collapsed ? "opacity-100 delay-100" : "pointer-events-none opacity-0"
        }`}
        style={{ width: RAIL_WIDTH }}
        aria-hidden={!panel.collapsed}
      >
        <button
          type="button"
          onClick={() => panel.setCollapsed(false)}
          aria-label="Show sidebar"
          title="Show sidebar (Ctrl+←)"
          tabIndex={panel.collapsed ? 0 : -1}
          className="h-fit rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <PanelLeftOpen className="size-4" />
        </button>
      </div>

      <aside
        className={`h-full overflow-y-auto px-3 py-4 transition-[opacity,visibility] duration-150 motion-reduce:transition-none ${
          panel.collapsed ? "invisible opacity-0" : "visible opacity-100 delay-75"
        }`}
        style={{ width: panel.width }}
      >
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Navigation</p>
          <button
            type="button"
            onClick={() => panel.setCollapsed(true)}
            aria-label="Hide sidebar"
            title="Hide sidebar (Ctrl+←)"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <PanelLeftClose className="size-4" />
          </button>
        </div>

        {blogs === null ? (
          <p className="px-2 pt-3 text-sm text-muted-foreground">Loading...</p>
        ) : !hasAnything ? (
          <div className="space-y-2 px-2 pt-3">
            <p className="text-sm text-muted-foreground">Write a post. It will show up here.</p>
          </div>
        ) : (
          <div className="mt-2 space-y-1">
            {groups.map(({ key, label, items }) => {
              const hasActive = items.some((entry) => pathname === entry.href);
              const isOpen = !collapsed[key] || hasActive;
              const FolderIcon = isOpen ? FolderOpen : Folder;

              return (
                <div key={key}>
                  <button
                    type="button"
                    onClick={() => toggle(key)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
                  >
                    <ChevronRight className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1 truncate text-left">{label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{items.length}</span>
                  </button>

                  {isOpen && (
                    <ul className="ml-3 space-y-0.5 border-l border-border/70 pl-2 pt-0.5">
                      {items.length === 0 ? (
                        <li className="px-2 py-1 text-xs text-muted-foreground">Empty</li>
                      ) : (
                        items.map(({ id, title, href, icon: Icon = FileText }) => {
                          const isActive = pathname === href;

                          return (
                            <li key={id}>
                              <Link
                                href={href}
                                aria-current={isActive ? "page" : undefined}
                                className={
                                  isActive
                                    ? "flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-sm font-medium text-foreground"
                                    : "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                                }
                              >
                                <Icon className="size-4 shrink-0" />
                                <span className="flex-1 truncate">{title}</span>
                              </Link>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </aside>

      {!panel.collapsed && (
        <div
          {...panel.handleProps}
          aria-label="Resize sidebar"
          className={`absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none transition-colors hover:bg-border focus-visible:bg-border focus-visible:outline-none ${panel.isResizing ? "bg-border" : ""}`}
        />
      )}
    </div>
  );
}
