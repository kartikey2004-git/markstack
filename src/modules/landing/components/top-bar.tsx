"use client";

import * as React from "react";
import Link from "next/link";
import { SidebarTrigger } from "@/common/ui/sidebar";
import { Button } from "@/common/ui/button";
import { UserMenu } from "@/modules/auth/components/user-menu";
import { SearchDialog } from "@/modules/landing/components/search-dialog";
import { NAVBAR_CONFIG } from "@/modules/landing/navbar-links";
import { BRANDING_CONFIG } from "@/common/config/branding";
import { cn } from "@/common/utils/class-names";

interface TopBarProps {
  showSidebarTrigger?: boolean;
  contained?: boolean;
}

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

      {searchOpen && <SearchDialog open onOpenChange={setSearchOpen} />}
    </>
  );
}
