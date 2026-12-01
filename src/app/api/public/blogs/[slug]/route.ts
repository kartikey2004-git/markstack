import { readPublishedBlog } from "@/modules/blogs/public-blogs";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return readPublishedBlog(slug);
}
