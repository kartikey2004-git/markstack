"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { notifyBlogsChanged, onBlogsChanged } from "@/lib/blog-sync";

interface InviteNotification {
  token: string;
  role: string;
  createdAt: string;
  blogTitle: string;
  invitedBy: string;
}

// Notification bell: pending invites addressed to the signed-in user, with Accept.
export function NotificationsBell() {
  const [invites, setInvites] = useState<InviteNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [acceptingToken, setAcceptingToken] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/notifications/invites")
      .then((response) => (response.ok ? response.json() : { invites: [] }))
      .then((data: { invites?: InviteNotification[] }) => setInvites(data.invites ?? []))
      .catch(() => setInvites([]));
  }, []);

  useEffect(() => {
    load();
    return onBlogsChanged(load);
  }, [load]);

  const accept = async (token: string) => {
    setAcceptingToken(token);
    try {
      const response = await fetch(`/api/invites/${token}/accept`, { method: "POST" });
      if (!response.ok) {
        toast.error("This invite can no longer be accepted.");
        return;
      }
      toast.success("Invite accepted. The post is now in My blogs.");
      notifyBlogsChanged();
      load();
    } catch {
      toast.error("Could not accept the invite. Please try again.");
    } finally {
      setAcceptingToken(null);
    }
  };

  const count = invites.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={count ? `Notifications, ${count} new` : "Notifications"}
              className="relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <Bell className="size-5" />
              {count > 0 && (
                <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium leading-4 text-white">
                  {count}
                </span>
              )}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          Notifications
        </TooltipContent>
      </Tooltip>

      <PopoverContent side="right" align="end" className="w-80 p-0">
        <div className="border-b border-border/70 px-4 py-3">
          <p className="text-sm font-medium">Notifications</p>
        </div>

        {count === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No new notifications.</p>
        ) : (
          <ul className="max-h-80 divide-y divide-border/70 overflow-y-auto">
            {invites.map((invite) => (
              <li key={invite.token} className="space-y-2 px-4 py-3">
                <p className="text-sm">
                  <span className="font-medium">{invite.invitedBy}</span> invited you to{" "}
                  {invite.role === "editor" ? "edit" : "view"}{" "}
                  <span className="font-medium">&ldquo;{invite.blogTitle}&rdquo;</span>.
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {new Date(invite.createdAt).toLocaleDateString()}
                  </span>
                  <Button size="sm" onClick={() => accept(invite.token)} disabled={acceptingToken !== null}>
                    {acceptingToken === invite.token && <Loader2 className="mr-2 size-3.5 animate-spin" />}
                    Accept
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
