/* eslint-disable @typescript-eslint/no-unused-vars */

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Loader2,
  LogOut,
  PenSquare,
  Palette,
} from "lucide-react";

type SessionUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

export function UserMenu() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data } = await authClient.getSession();

        setUser(data?.user || null);
      } catch (_error) {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    getUser();
  }, []);

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      // Local drafts belong to the signed-in account; do not leave them behind on this browser.
      try {
        localStorage.removeItem("blog-draft");
      } catch {
        // Storage unavailable; nothing to clear.
      }
      router.push("/auth");
      router.refresh();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const getCallbackUrl = () =>
    typeof window !== "undefined"
      ? window.location.pathname + window.location.search
      : "/";

  const buildAuthUrl = (tab: "signin" | "signup") => {
    const callback = getCallbackUrl();
    const query = callback && callback !== "/" ? `&callbackUrl=${encodeURIComponent(callback)}` : "";
    return `/auth?tab=${tab}${query}`;
  };

  const redirectToSignUp = () => {
    // On the landing page there is no real destination, so let the auth page
    // use its default (the editor) after sign-up.
    const callback = getCallbackUrl();
    const query = callback && callback !== "/" ? `&callbackUrl=${encodeURIComponent(callback)}` : "";
    router.push(`/auth?tab=signup${query}`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => router.push(buildAuthUrl("signin"))}
        >
          Sign in
        </Button>
        <Button size="sm" onClick={redirectToSignUp} className="rounded-none p-2">
          Get started
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Account menu"
            className="relative rounded-full border border-transparent hover:border-border"
          >
            <Avatar className="h-8 w-8">
              <AvatarImage
                src={user.image ?? undefined}
                alt={user.name ?? user.email ?? "User"}
              />
              <AvatarFallback>
                {user.name?.charAt(0).toUpperCase() ||
                  user.email?.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{user.name}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => router.push("/canvases")}>
            <Palette className="mr-2 h-4 w-4" />
            <span>Canvas</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push("/editor")}>
            <PenSquare className="mr-2 h-4 w-4" />
            <span>New Post</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
