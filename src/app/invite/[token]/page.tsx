import Link from "next/link";
import { requireAuth } from "@/modules/auth/session";
import { inspectInvite } from "@/modules/blogs/invites";
import { AcceptInviteButton } from "@/modules/blogs/components/accept-invite-button";
import { Button } from "@/common/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/common/ui/card";

const REASON_TEXT: Record<string, { title: string; body: string }> = {
  not_found: {
    title: "Invite not found",
    body: "This link is not valid. Ask the owner to send you a new invite.",
  },
  expired: {
    title: "Invite expired",
    body: "Invites last 7 days. Ask the owner to send a new one.",
  },
  already_accepted: {
    title: "Invite already used",
    body: "Someone has already accepted this invite. Ask the owner for a new one if you need access.",
  },
  email_mismatch: {
    title: "Wrong account",
    body: "This invite was sent to a different email address. Sign in with that account to accept it.",
  },
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await requireAuth(`/invite/${token}`);
  const summary = await inspectInvite(token, { id: user.id, email: user.email });

  if (!summary.ok) {
    const info = REASON_TEXT[summary.reason];
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>{info.title}</CardTitle>
            <CardDescription>{info.body}</CardDescription>
          </CardHeader>
          {summary.reason === "email_mismatch" && (
            <CardContent className="text-sm text-muted-foreground">
              You are signed in as <span className="font-medium text-foreground">{user.email}</span>.
              Use the account menu to sign out, then open the invite link again.
            </CardContent>
          )}
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/editor">Go to the editor</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const roleLabel = summary.role === "editor" ? "edit" : "view";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>
            {summary.alreadyMember ? "You already have access" : "You are invited"}
          </CardTitle>
          <CardDescription>
            {summary.alreadyMember
              ? `You can ${roleLabel} "${summary.blogTitle}".`
              : `Join "${summary.blogTitle}" as ${summary.role === "editor" ? "an editor" : "a viewer"}. You will be able to ${roleLabel} this post.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {summary.alreadyMember
            ? "Open it to start working on it."
            : "Accepting adds this post to the list in the editor sidebar."}
        </CardContent>
        <CardFooter>
          {summary.alreadyMember ? (
            <Button asChild className="w-full">
              <Link href={`/editor/${summary.blogId}`}>Open this post</Link>
            </Button>
          ) : (
            <AcceptInviteButton token={token} />
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
