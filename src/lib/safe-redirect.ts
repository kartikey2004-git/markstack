// Only same-site, absolute paths are allowed as post-login destinations.
// Rejects "//evil.com", "/\evil.com", "https://evil.com" and anything with control characters,
// which browsers would treat as a different origin.
export function getSafeCallbackUrl(
  value: string | null | undefined,
  fallback = "/editor",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
