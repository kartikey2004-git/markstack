"use client";

import { CanvasWorkspace } from "@/components/canvas/canvas-workspace";
import { useFreshKey } from "@/hooks/use-fresh-key";

// A blank canvas, like /editor is a blank post. It is created on the server once something
// is drawn and the URL becomes /canvas/<id>. Returning here from there starts a new one.
export default function CanvasesPage() {
  const key = useFreshKey("/canvases", "/canvas/");
  return <CanvasWorkspace key={key} />;
}
