import "server-only";

function sanitizeDownloadName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 120);
}

function sanitizeUnicodeName(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 120);
}

export function buildUnicodeExportFilename(slug: string, extension: "md") {
  const baseName = sanitizeUnicodeName(slug) || "blog-export";
  return `${baseName}.${extension}`;
}

export function buildExportFilename(slug: string, extension: "md") {
  const baseName = sanitizeDownloadName(slug) || "blog-export";
  return `${baseName}.${extension}`;
}
