import { NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import { normalizeEmail } from "@/modules/blogs/invites";

export async function GET() {
  const user = await requireApiAuth();
  if (user instanceof NextResponse) return user;

  const invites = await db.blogInvite.findMany({
    where: {
      email: normalizeEmail(user.email),
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      token: true,
      role: true,
      createdAt: true,
      invitedById: true,
      blog: { select: { title: true } },
    },
  });

  const inviterIds = [...new Set(invites.map((invite) => invite.invitedById))];
  const inviters = inviterIds.length
    ? await db.user.findMany({ where: { id: { in: inviterIds } }, select: { id: true, name: true, email: true } })
    : [];
  const inviterName = new Map(inviters.map((u) => [u.id, u.name || u.email]));

  return NextResponse.json({
    invites: invites.map((invite) => ({
      token: invite.token,
      role: invite.role,
      createdAt: invite.createdAt,
      blogTitle: invite.blog.title,
      invitedBy: inviterName.get(invite.invitedById) ?? "Someone",
    })),
  });
}
