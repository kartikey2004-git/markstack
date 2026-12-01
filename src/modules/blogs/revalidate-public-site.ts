import { after } from "next/server";
import { invalidatePublishedBlogs } from "./public-blogs";

const DEFAULT_REVALIDATE_URL = "https://kartikeycodes.tech/api/revalidate";

function getRevalidateUrls(): string[] {
  const urls = (process.env.REVALIDATE_URLS ?? DEFAULT_REVALIDATE_URL)
    .split(",")
    .map((url) => url.trim())
    .filter((url) => /^https:\/\//.test(url) ||
      (!process.env.VERCEL && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//.test(url)));

  return [...new Set(urls)];
}

const REQUEST_TIMEOUT_MS = 3000;

async function postRevalidate(urls: string[], secret: string, slugs: string[]) {
  const body = JSON.stringify({ slugs });
  await Promise.all(
    urls.map(async (url) => {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-revalidate-secret": secret },
            body,
            redirect: "error",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });

          if (response.ok) return;

          if (attempt === 2 || (response.status < 500 && response.status !== 429)) {
            console.error("Portfolio cache revalidation returned HTTP", response.status, url);
            return;
          }
        } catch (error) {
          if (attempt === 2) console.error("Portfolio cache revalidation failed", url, error);
        }
      }
    }),
  );
}

export function revalidatePublicBlogCache(affectedSlugs: string[]) {
  const slugs = [...new Set(affectedSlugs)];
  invalidatePublishedBlogs(slugs);

  if (process.env.VERCEL_ENV === "preview") return;

  const secret = process.env.REVALIDATE_SECRET;
  const urls = getRevalidateUrls();
  if (!secret || urls.length === 0) return;

  after(() => postRevalidate(urls, secret, slugs));
}
