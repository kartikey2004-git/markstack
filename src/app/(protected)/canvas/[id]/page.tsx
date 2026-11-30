"use client";

import { useParams } from "next/navigation";
import { CanvasWorkspace } from "@/modules/canvas/components/canvas-workspace";

export default function CanvasPage() {
  const params = useParams();
  const canvasId = params.id as string;
  return <CanvasWorkspace key={canvasId} canvasId={canvasId} />;
}
