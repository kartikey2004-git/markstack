import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody, rateLimited } from "@/common/server/request-guards";
import { checkRateLimit } from "@/common/server/rate-limit";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";
import {
  INVITE_TTL_DAYS,
  createInviteToken,
  isInviteRole,
  normalizeEmail,
} from "@/modules/blogs/invites";

const MAX_PENDING_INVITES = 50;

const inviteBodySchema = z.object({
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "A valid email is required"),
  role: z.string().optional(),
});

function getPublicOrigin(request: NextRequest) {
  const configured = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_BETTER_AUTH_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
    }
  }
  return new URL(request.url).origin;
}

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
        where: { blogId: id, acceptedAt: null, expiresAt: { gt: new Date() } },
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

    const limit = checkRateLimit({ key: `invite:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

    const parsed = await parseJsonBody(request, inviteBodySchema, { maxBytes: 10_000 });
    if (!parsed.ok) return parsed.response;
    const email = normalizeEmail(parsed.data.email);
    const role = parsed.data.role ?? "editor";

    if (!isInviteRole(role)) {
      return NextResponse.json({ error: "Role must be editor or viewer" }, { status: 400 });
    }
    if (email === normalizeEmail(user.email)) {
      return NextResponse.json({ error: "You already own this blog" }, { status: 400 });
    }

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

    const pendingCount = await db.blogInvite.count({
      where: { blogId: id, acceptedAt: null, expiresAt: { gt: new Date() } },
    });
    if (pendingCount >= MAX_PENDING_INVITES) {
      return NextResponse.json(
        { error: `A post can have at most ${MAX_PENDING_INVITES} pending invites. Revoke some first.` },
        { status: 409 },
      );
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

    const origin = getPublicOrigin(request);
    return NextResponse.json(
      { invite, inviteUrl: `${origin}/invite/${token}` },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating invite:", error);
    return NextResponse.json({ error: "Failed to create invite" }, { status: 500 });
  }
}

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
