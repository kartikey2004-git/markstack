import type { ReactNode } from "react";
import { AnnouncementBanner } from "@/common/components/announcement-banner";
import { TopBar } from "@/modules/landing/components/top-bar";
import { Footer } from "@/modules/landing/components/footer";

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
