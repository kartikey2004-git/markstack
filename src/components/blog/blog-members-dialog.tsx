"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trash2 } from "lucide-react";

interface Member {
  role: string;
  user: { id: string; name: string | null; email: string };
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

interface BlogMembersDialogProps {
  blogId: string | null;
  blogTitle: string;
  onOpenChange: (open: boolean) => void;
}

export function BlogMembersDialog({ blogId, blogTitle, onOpenChange }: BlogMembersDialogProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [lastInviteUrl, setLastInviteUrl] = useState("");
  const [emailError, setEmailError] = useState("");

  const load = async (id: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/blogs/${id}/members`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to load members");
      setMembers(data.members);
      setInvites(data.invites);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load members");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (blogId) {
      setLastInviteUrl("");
      load(blogId);
    }
  }, [blogId]);

  const sendInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!blogId) return;
    // Inline message instead of the browser's email bubble.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError("Enter a valid email address, for example name@example.com.");
      return;
    }
    setEmailError("");
    try {
      const response = await fetch(`/api/blogs/${blogId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error || "Could not send invite");
        return;
      }
      setLastInviteUrl(data.inviteUrl);
      setEmail("");
      toast.success("Invite created. Copy the link and send it to them.");
      load(blogId);
    } catch {
      toast.error("Could not send invite. Check your connection and try again.");
    }
  };

  const removeMember = async (userId: string) => {
    if (!blogId) return;
    const response = await fetch(`/api/blogs/${blogId}/members?userId=${userId}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not remove collaborator");
      return;
    }
    load(blogId);
  };

  const revokeInvite = async (inviteId: string) => {
    if (!blogId) return;
    const response = await fetch(`/api/blogs/${blogId}/members?inviteId=${inviteId}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not revoke invite");
      return;
    }
    load(blogId);
  };

  return (
    <Dialog open={!!blogId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Members</DialogTitle>
          <DialogDescription>{blogTitle}</DialogDescription>
        </DialogHeader>

        <form onSubmit={sendInvite} noValidate className="flex gap-2">
          <div className="flex-1 space-y-1">
            <Input
              type="email"
              aria-label="Collaborator email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? "invite-email-error" : undefined}
            />
            {emailError && (
              <p id="invite-email-error" className="text-xs text-destructive">{emailError}</p>
            )}
          </div>
          <Select value={role} onValueChange={(value) => setRole(value as "editor" | "viewer")}>
            <SelectTrigger aria-label="Role" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit">Invite</Button>
        </form>

        {lastInviteUrl && (
          <div className="rounded-md border bg-muted/40 p-3 text-xs break-all">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="font-medium">Invite link (expires in 7 days)</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(lastInviteUrl);
                    toast.success("Invite link copied");
                  } catch {
                    toast.error("Could not copy. Select the link and copy it manually.");
                  }
                }}
              >
                Copy link
              </Button>
            </div>
            {lastInviteUrl}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            <section>
              <h4 className="mb-2 text-sm font-medium">Collaborators</h4>
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground">No collaborators yet.</p>
              ) : (
                <ul className="divide-y">
                  {members.map((member) => (
                    <li key={member.user.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="min-w-0 truncate">{member.user.name || member.user.email}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{member.role}</Badge>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${member.user.name || member.user.email}`}
                          onClick={() => removeMember(member.user.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-sm font-medium">Pending invites</h4>
              {invites.length === 0 ? (
                <p className="text-sm text-muted-foreground">No pending invites.</p>
              ) : (
                <ul className="divide-y">
                  {invites.map((invite) => (
                    <li key={invite.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="min-w-0 truncate">{invite.email}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{invite.role}</Badge>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Revoke invite for ${invite.email}`}
                          onClick={() => revokeInvite(invite.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
