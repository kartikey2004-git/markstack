import { after } from "next/server";

const DEFAULT_REVALIDATE_URLS =
  "https://kartikeycodes.tech/api/revalidate,https://kartikcodes.vercel.app/api/revalidate";

function getRevalidateUrls(): string[] {
  return (process.env.REVALIDATE_URLS ?? DEFAULT_REVALIDATE_URLS)
    .split(",")
    .map((url) => url.trim())
    .filter((url) => /^https:\/\//.test(url));
}

const REQUEST_TIMEOUT_MS = 3000;

async function postRevalidate(urls: string[], secret: string) {
  await Promise.all(
    urls.map(async (url) => {
      try {
        await fetch(url, {
          method: "POST",
          headers: { "x-revalidate-secret": secret },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        console.error(`Failed to revalidate public blog cache at ${url}:`, error);
      }
    }),
  );
}

export function revalidatePublicBlogCache() {
  const secret = process.env.REVALIDATE_SECRET;
  const urls = getRevalidateUrls();
  if (!secret || urls.length === 0) return;

  const task = () => postRevalidate(urls, secret);
  try {
    after(task);
  } catch {
    void task();
  }
}
