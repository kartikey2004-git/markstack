import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-utils";
import db from "@/lib/database";
import { recordBlogEvent } from "@/lib/blog-events";
import {
  INVITE_TTL_DAYS,
  createInviteToken,
  isInviteRole,
  normalizeEmail,
} from "@/lib/blog-invites";

// Only the owner manages collaborators.
async function requireOwner(blogId: string, userId: string) {
  const blog = await db.blog.findUnique({
    where: { id: blogId },
    select: { authorId: true },
  });
  return blog?.authorId === userId;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    if (!(await requireOwner(id, user.id))) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const [members, invites] = await Promise.all([
      db.blogMember.findMany({
        where: { blogId: id },
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      db.blogInvite.findMany({
        where: { blogId: id, acceptedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
      }),
    ]);

    return NextResponse.json({ members, invites });
  } catch (error) {
    console.error("Error fetching members:", error);
    return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    if (!(await requireOwner(id, user.id))) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const body = await request.json();
    const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
    const role = body.role ?? "editor";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }
    if (!isInviteRole(role)) {
      return NextResponse.json({ error: "Role must be editor or viewer" }, { status: 400 });
    }
    if (email === normalizeEmail(user.email)) {
      return NextResponse.json({ error: "You already own this blog" }, { status: 400 });
    }

    // Prevent duplicate invites and inviting someone who is already a collaborator.
    const existingUser = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      const alreadyMember = await db.blogMember.findUnique({
        where: { blogId_userId: { blogId: id, userId: existingUser.id } },
        select: { blogId: true },
      });
      if (alreadyMember) {
        return NextResponse.json({ error: "This person is already a collaborator" }, { status: 409 });
      }
    }
    const pending = await db.blogInvite.findFirst({
      where: { blogId: id, email, acceptedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (pending) {
      return NextResponse.json({ error: "An invite is already pending for this email" }, { status: 409 });
    }

    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
    const token = createInviteToken();

    const invite = await db.blogInvite.create({
      data: {
        blogId: id,
        email,
        role,
        token,
        invitedById: user.id,
        expiresAt,
      },
      select: { id: true, email: true, role: true, expiresAt: true },
    });

    await recordBlogEvent(id, user.id, "invite_sent", `${email} as ${role}`);

    const origin = new URL(request.url).origin;
    return NextResponse.json(
      { invite, inviteUrl: `${origin}/invite/${token}` },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating invite:", error);
    return NextResponse.json({ error: "Failed to create invite" }, { status: 500 });
  }
}

// DELETE ?userId=... removes a collaborator; DELETE ?inviteId=... revokes an invite.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    if (!(await requireOwner(id, user.id))) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const inviteId = searchParams.get("inviteId");

    if (userId) {
      const removed = await db.blogMember.deleteMany({
        where: { blogId: id, userId },
      });
      if (removed.count === 0) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }
      await recordBlogEvent(id, user.id, "member_removed", userId);
      return NextResponse.json({ message: "Member removed" });
    }

    if (inviteId) {
      const revoked = await db.blogInvite.deleteMany({
        where: { id: inviteId, blogId: id, acceptedAt: null },
      });
      if (revoked.count === 0) {
        return NextResponse.json({ error: "Invite not found" }, { status: 404 });
      }
      return NextResponse.json({ message: "Invite revoked" });
    }

    return NextResponse.json({ error: "userId or inviteId is required" }, { status: 400 });
  } catch (error) {
    console.error("Error removing member:", error);
    return NextResponse.json({ error: "Failed to update members" }, { status: 500 });
  }
}
