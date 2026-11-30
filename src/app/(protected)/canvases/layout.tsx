import type { ReactNode } from "react";
import { requireAuth } from "@/modules/auth/session";

export default async function CanvasesLayout({ children }: { children: ReactNode }) {
  await requireAuth("/canvases");
  return children;
}
