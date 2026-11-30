import { randomBytes } from "crypto";
import db from "@/common/server/database";

export const INVITE_TTL_DAYS = 7;
export const INVITE_ROLES = ["editor", "viewer"] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

export function isInviteRole(value: unknown): value is InviteRole {
  return typeof value === "string" && (INVITE_ROLES as readonly string[]).includes(value);
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function createInviteToken() {
  return randomBytes(24).toString("base64url");
}

export type InviteReason =
  | "not_found"
  | "expired"
  | "already_accepted"
  | "email_mismatch";

export type InviteUser = { id: string; email: string };

export type InviteSummary =
  | { ok: true; blogId: string; blogTitle: string; role: InviteRole; alreadyMember: boolean }
  | { ok: false; reason: InviteReason };

export async function inspectInvite(
  token: string,
  user: InviteUser,
): Promise<InviteSummary> {
  const invite = await db.blogInvite.findUnique({
    where: { token },
    include: { blog: { select: { id: true, title: true, authorId: true } } },
  });

  if (!invite) return { ok: false, reason: "not_found" };
  if (normalizeEmail(invite.email) !== normalizeEmail(user.email)) {
    return { ok: false, reason: "email_mismatch" };
  }

  const role = isInviteRole(invite.role) ? invite.role : "viewer";
  const member = await db.blogMember.findUnique({
    where: { blogId_userId: { blogId: invite.blogId, userId: user.id } },
    select: { blogId: true },
  });

  if (member || invite.blog.authorId === user.id) {
    return { ok: true, blogId: invite.blogId, blogTitle: invite.blog.title, role, alreadyMember: true };
  }
  if (invite.acceptedAt) return { ok: false, reason: "already_accepted" };
  if (invite.expiresAt.getTime() < Date.now()) return { ok: false, reason: "expired" };

  return { ok: true, blogId: invite.blogId, blogTitle: invite.blog.title, role, alreadyMember: false };
}

export type AcceptInviteResult =
  | { ok: true; blogId: string; blogTitle: string; role: InviteRole }
  | { ok: false; reason: InviteReason };

export async function acceptInvite(
  token: string,
  user: InviteUser,
): Promise<AcceptInviteResult> {
  const summary = await inspectInvite(token, user);
  if (!summary.ok) return summary;
  if (summary.alreadyMember) {
    return { ok: true, blogId: summary.blogId, blogTitle: summary.blogTitle, role: summary.role };
  }

  const invite = await db.blogInvite.findUnique({ where: { token }, select: { id: true, blogId: true } });
  if (!invite) return { ok: false, reason: "not_found" };

  const claimed = await db.$transaction(async (tx) => {
    const claim = await tx.blogInvite.updateMany({
      where: { id: invite.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claim.count === 0) return false;
    await tx.blogMember.upsert({
      where: { blogId_userId: { blogId: invite.blogId, userId: user.id } },
      update: { role: summary.role },
      create: { blogId: invite.blogId, userId: user.id, role: summary.role },
    });
    return true;
  });
  if (!claimed) return acceptInvite(token, user);

  return { ok: true, blogId: summary.blogId, blogTitle: summary.blogTitle, role: summary.role };
}
