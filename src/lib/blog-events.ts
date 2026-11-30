import db from "@/lib/database";

export type BlogEventAction =
  | "created"
  | "published"
  | "unpublished"
  | "updated"
  | "member_added"
  | "member_removed"
  | "invite_sent";

// Records a publish-history entry. Failures are logged but never break the
// request that triggered them.
export async function recordBlogEvent(
  blogId: string,
  actorId: string | null,
  action: BlogEventAction,
  detail?: string,
) {
  try {
    await db.blogEvent.create({
      data: {
        blogId,
        actorId,
        action,
        detail: detail ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to record blog event", error);
  }
}
