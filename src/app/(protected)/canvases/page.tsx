"use client";

import { CanvasWorkspace } from "@/modules/canvas/components/canvas-workspace";
import { useFreshKey } from "@/common/hooks/use-fresh-key";

export default function CanvasesPage() {
  const key = useFreshKey("/canvases", "/canvas/");
  return <CanvasWorkspace key={key} />;
}
