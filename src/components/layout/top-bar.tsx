"use client";

import * as React from "react";
import Link from "next/link";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/shared/user-menu";
import { SearchDialog } from "@/components/layout/search-dialog";
import { NAVBAR_CONFIG } from "@/config/navbar";
import { BRANDING_CONFIG } from "@/config/branding";
import { cn } from "@/lib/utils";

interface TopBarProps {
  // Shows the mobile sidebar toggle. Only pages with a sidebar set this.
  showSidebarTrigger?: boolean;
  // Aligns the bar's content with the landing page container (same width as the footer).
  contained?: boolean;
}

// The one top bar used across the app and the landing page: logo, search (Ctrl+K),
// section tabs, CTA and the user menu. Same height, padding and styling everywhere.
export function TopBar({ showSidebarTrigger = false, contained = false }: TopBarProps) {
  const [searchOpen, setSearchOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-30 flex h-14 items-center border-b border-border/70 bg-background/90 backdrop-blur",
          contained ? "px-0" : "px-3 sm:px-4",
        )}
      >
        <div
          className={cn(
            "flex h-full w-full items-center gap-3",
            contained && "mx-auto max-w-5xl px-6",
          )}
        >
        {showSidebarTrigger && <SidebarTrigger />}
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          {BRANDING_CONFIG.logoText}
        </Link>

        <div className="flex-1" />

        <div className="flex shrink-0 items-center gap-2">
          {NAVBAR_CONFIG.cta && (
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href={NAVBAR_CONFIG.cta.href}>{NAVBAR_CONFIG.cta.label}</Link>
            </Button>
          )}
          <UserMenu />
        </div>
        </div>
      </header>

      {/* Mounted only when open, so the dialog's generated ids never differ between server and client. */}
      {searchOpen && <SearchDialog open onOpenChange={setSearchOpen} />}
    </>
  );
}
