import type { ReactNode } from "react";
import { AnnouncementBanner } from "@/components/layout/announcement-banner";
import { TopBar } from "@/components/layout/top-bar";
import { Footer } from "@/components/layout/footer";

// Landing page: the same top bar as the app, plus the footer. No sidebar.
export default function LandingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AnnouncementBanner />
      <TopBar contained />
      <div className="flex-1">{children}</div>
      <Footer narrow />
    </div>
  );
}
