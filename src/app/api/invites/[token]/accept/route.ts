import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-utils";
import { acceptInvite } from "@/lib/blog-invites";

// Explicit accept action (POST), so loading an invite page never changes data.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const user = await requireApiAuth();
  if (user instanceof NextResponse) return user;

  const { token } = await params;
  const result = await acceptInvite(token, { id: user.id, email: user.email });

  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 409;
    return NextResponse.json({ error: result.reason }, { status });
  }
  return NextResponse.json({ blogId: result.blogId, blogTitle: result.blogTitle, role: result.role });
}
