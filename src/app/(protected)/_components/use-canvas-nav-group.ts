"use client";

import { useEffect, useState } from "react";
import { LayoutGrid } from "lucide-react";
import type { NavGroup } from "@/modules/blogs/components/published-blogs-nav";
import { onCanvasesChanged } from "@/modules/canvas/change-events";

interface CanvasItem {
  id: string;
  title: string | null;
}

/** The signed-in user's canvases as a sidebar folder; empty until the first load finishes. */
export function useCanvasNavGroup(): NavGroup[] {
  const [canvases, setCanvases] = useState<CanvasItem[] | null>(null);

  useEffect(() => {
    let pending: AbortController | undefined;

    const load = () => {
      pending?.abort();

      const request = new AbortController();
      pending = request;

      fetch("/api/canvases", { signal: request.signal })
        .then((response) => (response.ok ? response.json() : { canvases: [] }))
        .then((data: { canvases?: CanvasItem[] }) => {
          if (!request.signal.aborted) setCanvases(data.canvases ?? []);
        })
        .catch(() => {
          if (!request.signal.aborted) setCanvases([]);
        });
    };

    load();

    const unsubscribe = onCanvasesChanged(load);

    return () => {
      pending?.abort();
      unsubscribe();
    };
  }, []);

  if (canvases === null) return [];

  return [
    {
      key: "canvas",
      label: "Canvases",
      items: canvases.map((canvas) => ({
        id: canvas.id,
        title: canvas.title || "Untitled Canvas",
        href: `/canvas/${canvas.id}`,
        icon: LayoutGrid,
      })),
    },
  ];
}
