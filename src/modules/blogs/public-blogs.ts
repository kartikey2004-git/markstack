import "server-only";

import { Prisma } from "@prisma/client";
import { revalidateTag, unstable_cache } from "next/cache";
import db from "@/common/server/database";
import { buildSearchDocument } from "./search-document";

const LIST_TAG = "public-blog-list";
const CORPUS_TAG = "public-blog-corpus";
const SEARCH_TAG = "public-blog-search-index";
const CACHE_SECONDS = 600;
const published = { status: "published" } as const;
const orderBy = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.BlogOrderByWithRelationInput[];

const metadata = {
  title: true,
  description: true,
  slug: true,
  readTime: true,
  createdAt: true,
  updatedAt: true,
  coverImage: true,
} satisfies Prisma.BlogSelect;

const withContent = { ...metadata, content: true } satisfies Prisma.BlogSelect;

const list = unstable_cache(
  () => db.blog.findMany({ where: published, orderBy, select: metadata }),
  ["public-blog-list-v1"],
  { revalidate: CACHE_SECONDS, tags: [LIST_TAG] },
);

const corpus = unstable_cache(
  () => db.blog.findMany({ where: published, orderBy, select: withContent }),
  ["public-blog-corpus-v1"],
  { revalidate: CACHE_SECONDS, tags: [CORPUS_TAG] },
);

const search = unstable_cache(
  async () => {
    const readIndex = () => db.blog.findMany({
      where: published,
      orderBy,
      select: { id: true, slug: true, searchIndex: true },
    });

    let rows = await readIndex();
    const missing = rows.filter(({ searchIndex }) => searchIndex === null).map(({ id }) => id);

    if (missing.length) {
      // Backfill only posts that predate the index. Preserve their editor versions.
      const unindexed = await db.blog.findMany({
        where: { ...published, id: { in: missing }, searchIndex: { equals: Prisma.DbNull } },
        select: { id: true, content: true, updatedAt: true },
      });

      if (unindexed.length) {
        const documents = JSON.stringify(unindexed.map(({ id, content, updatedAt }) => ({
          id,
          updatedAt,
          searchIndex: buildSearchDocument(content),
        })));

        await db.$executeRaw`
          UPDATE "Blog" AS blog
          SET "searchIndex" = pending."searchIndex"
          FROM jsonb_to_recordset(${documents}::jsonb)
            AS pending(id text, "updatedAt" timestamp(3), "searchIndex" jsonb)
          WHERE blog.id = pending.id
            AND blog."updatedAt" = pending."updatedAt"
            AND blog.status = 'published'
            AND blog."searchIndex" IS NULL
        `;
      }

      rows = await readIndex();
    }

    return rows.map(({ slug, searchIndex }) => {
      if (searchIndex === null) throw new Error("Published post changed while its search index was being backfilled");

      const { headings, plainContent } = searchIndex as ReturnType<typeof buildSearchDocument>;
      return { slug, headings, plainContent };
    });
  },
  ["public-blog-search-index-v1"],
  { revalidate: CACHE_SECONDS, tags: [SEARCH_TAG] },
);

function postTag(slug: string) {
  return "public-blog-post:" + slug;
}

function getPost(slug: string) {
  return unstable_cache(
    () => db.blog.findUnique({ where: { slug, ...published }, select: withContent }),
    ["public-blog-post-v1", slug],
    { revalidate: CACHE_SECONDS, tags: [postTag(slug)] },
  )();
}

export function invalidatePublishedBlogs(slugs: string[]) {
  for (const tag of [LIST_TAG, CORPUS_TAG, SEARCH_TAG, ...slugs.map(postTag)]) {
    revalidateTag(tag, { expire: 0 });
  }
}

const responseInit = { headers: { "Cache-Control": "no-store" } };

async function publicResponse(load: () => Promise<unknown>, resource: string) {
  try {
    const data = await load();
    if (data === null) {
      return Response.json({ error: "Not found" }, { ...responseInit, status: 404 });
    }
    return Response.json(data, responseInit);
  } catch (error) {
    console.error("Could not load public blog " + resource, error);
    return Response.json({ error: "Unavailable" }, { ...responseInit, status: 503 });
  }
}

export function listPublishedBlogs() {
  return publicResponse(list, "list");
}

export function listPublishedBlogBodies() {
  return publicResponse(corpus, "corpus");
}

export function listPublishedBlogSearchIndex() {
  return publicResponse(search, "search index");
}

export function readPublishedBlog(slug: string) {
  return publicResponse(() => getPost(slug), "post");
}
