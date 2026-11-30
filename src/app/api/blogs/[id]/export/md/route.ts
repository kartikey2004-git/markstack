import { NextRequest, NextResponse } from "next/server";
import { requireBlogExportAccess } from "@/modules/blogs/export/authorize";
import { createMarkdownExportResponse } from "@/modules/blogs/export/markdown-response";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const accessResult = await requireBlogExportAccess(id, "markdown");

    if (accessResult instanceof NextResponse) {
      return accessResult;
    }

    return createMarkdownExportResponse(accessResult.blog);
  } catch (error) {
    console.error("Markdown export error:", error);
    return NextResponse.json(
      { error: "Failed to export markdown" },
      { status: 500 },
    );
  }
}
