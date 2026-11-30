"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

export function AcceptInviteButton({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/invites/${token}/accept`, { method: "POST" });
      if (!response.ok) {
        toast.error("This invite can no longer be accepted.");
        return;
      }
      const data = (await response.json().catch(() => ({}))) as { blogId?: string };
      toast.success("Invite accepted");
      router.push(data.blogId ? `/editor/${data.blogId}` : "/editor");
      router.refresh();
    } catch {
      toast.error("Could not accept the invite. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button className="w-full" onClick={accept} disabled={busy}>
      {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
      Accept invite
    </Button>
  );
}
