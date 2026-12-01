"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarProvider,
} from "@/common/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/common/ui/tooltip";
import { AnnouncementBanner } from "@/common/components/announcement-banner";
import { PublishedBlogsNav } from "@/modules/blogs/components/published-blogs-nav";
import { CanvasesNav } from "@/modules/canvas/components/canvases-nav";
import { useCanvasNavGroup } from "./use-canvas-nav-group";
import { UserMenu } from "@/modules/auth/components/user-menu";
import { InviteNotifications } from "@/modules/blogs/components/invite-notifications";
import { NAVIGATION_CONFIG } from "@/common/config/app-navigation";
import { BRANDING_CONFIG } from "@/common/config/branding";
import { cn } from "@/common/utils/class-names";

interface AppSidebarProps {
  children: React.ReactNode;
}

function RailTooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function AppSidebar({ children }: AppSidebarProps) {
  const pathname = usePathname();
  const canvasGroups = useCanvasNavGroup();

  return (
    <SidebarProvider style={{ "--sidebar-width": "3.5rem" } as React.CSSProperties}>
      <div className="flex min-h-svh w-full flex-col bg-background">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-md bg-foreground px-3 py-2 text-sm text-background focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to main content
        </a>
        <AnnouncementBanner />

        <div className="flex min-h-0 flex-1">
          <Sidebar collapsible="none" className="sticky top-0 h-svh border-r border-border/70 bg-background">
            <SidebarHeader className="items-center py-3">
              <RailTooltip label={BRANDING_CONFIG.logoText}>
                <Link
                  href="/"
                  aria-label={BRANDING_CONFIG.logoText}
                  className="flex size-9 items-center justify-center rounded-md text-sm font-semibold text-foreground"
                >
                  {BRANDING_CONFIG.logoText.charAt(0).toUpperCase()}
                </Link>
              </RailTooltip>
            </SidebarHeader>

            <SidebarContent className="items-center gap-1 py-2">
              {NAVIGATION_CONFIG.map((group, groupIndex) => (
                <React.Fragment key={group.title}>
                  {groupIndex > 0 && <div className="my-1 h-px w-6 bg-border" />}
                  {group.items.map((item) => {
                    const isActive = pathname === item.url || pathname.startsWith(`${item.url}/`);
                    const Icon = item.icon;
                    return (
                      <RailTooltip key={item.url} label={item.title}>
                        <Link
                          href={item.url}
                          aria-label={item.title}
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "flex size-9 items-center justify-center rounded-md transition-colors",
                            isActive
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          )}
                        >
                          <Icon className="size-5" />
                        </Link>
                      </RailTooltip>
                    );
                  })}
                </React.Fragment>
              ))}
            </SidebarContent>

            <SidebarFooter className="items-center py-3">
              <InviteNotifications />
              <UserMenu />
            </SidebarFooter>
          </Sidebar>

          {pathname === "/canvases" || pathname.startsWith("/canvas/") ? <CanvasesNav /> : <PublishedBlogsNav extraGroups={canvasGroups} />}

          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-x-hidden outline-none">{children}</main>
        </div>
      </div>

    </SidebarProvider>
  );
}
