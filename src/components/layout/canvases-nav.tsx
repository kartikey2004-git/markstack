"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { onCanvasesChanged } from "@/lib/canvas-sync";

interface CanvasItem {
  id: string;
  title: string | null;
  updatedAt: string;
}

// Second sidebar for the canvas section: the user's canvases, for moving between them.
export function CanvasesNav() {
  const pathname = usePathname();
  const [canvases, setCanvases] = useState<CanvasItem[] | null>(null);

  // Reload on every route change and whenever a canvas changes, so the list never goes stale.
  useEffect(() => {
    const load = () => {
      fetch("/api/canvases")
        .then((response) => (response.ok ? response.json() : { canvases: [] }))
        .then((data: { canvases?: CanvasItem[] }) => setCanvases(data.canvases ?? []))
        .catch(() => setCanvases([]));
    };
    load();
    return onCanvasesChanged(load);
  }, [pathname]);

  return (
    <aside className="sticky top-0 hidden h-svh w-52 shrink-0 overflow-y-auto border-r border-border/70 px-3 py-4 xl:block">
      <p className="px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Canvases</p>

      {canvases === null ? (
        <p className="px-2 pt-3 text-sm text-muted-foreground">Loading...</p>
      ) : canvases.length === 0 ? (
        <p className="px-2 pt-3 text-sm text-muted-foreground">No canvases yet. Draw something and it appears here.</p>
      ) : (
        <ul className="mt-2 space-y-0.5">
          {canvases.map((canvas) => {
            const href = `/canvas/${canvas.id}`;
            const isActive = pathname === href;
            return (
              <li key={canvas.id}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-sm font-medium text-foreground"
                      : "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  }
                >
                  <LayoutGrid className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{canvas.title || "Untitled Canvas"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
