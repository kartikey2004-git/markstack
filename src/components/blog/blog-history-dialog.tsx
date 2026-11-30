"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Loader2 } from "lucide-react";

interface HistoryEvent {
  id: string;
  action: string;
  detail: string | null;
  createdAt: string;
  actor: { name: string | null; email: string } | null;
}

const ACTION_LABEL: Record<string, string> = {
  created: "Created the blog",
  published: "Published",
  unpublished: "Unpublished",
  updated: "Edited",
  member_added: "Added a collaborator",
  member_removed: "Removed a collaborator",
  invite_sent: "Sent an invite",
};

interface BlogHistoryDialogProps {
  blogId: string | null;
  blogTitle: string;
  onOpenChange: (open: boolean) => void;
}

export function BlogHistoryDialog({ blogId, blogTitle, onOpenChange }: BlogHistoryDialogProps) {
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Loading is derived: the dialog is loading until the events for the open blog arrive.
  const loading = !!blogId && loadedFor !== blogId && !error;

  useEffect(() => {
    if (!blogId) return;
    let cancelled = false;
    fetch(`/api/blogs/${blogId}/history`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Failed to load history");
        if (!cancelled) {
          setEvents(data.events);
          setError("");
          setLoadedFor(blogId);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [blogId]);

  return (
    <Sheet open={!!blogId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border/70">
          <SheetTitle>Publish history</SheetTitle>
          <SheetDescription>{blogTitle}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 pb-4">
        {loading && (
          <div className="flex justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!loading && !error && events.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">No activity yet.</p>
        )}
        {!loading && !error && events.length > 0 && (
          <ul className="divide-y">
            {events.map((event) => (
              <li key={event.id} className="py-3 text-sm">
                <p className="font-medium">
                  {ACTION_LABEL[event.action] ?? event.action}
                  {event.detail ? `: ${event.detail}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {event.actor?.name || event.actor?.email || "Unknown"} ·{" "}
                  {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })}
                </p>
              </li>
            ))}
          </ul>
        )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
