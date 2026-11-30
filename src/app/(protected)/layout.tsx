import type { ReactNode } from "react";
import { AppSidebar } from "@/app/(protected)/_components/app-sidebar";
import { requireAuth } from "@/modules/auth/session";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  await requireAuth();
  return <AppSidebar>{children}</AppSidebar>;
}
