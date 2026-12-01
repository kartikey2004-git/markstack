export function preprocessMarkdown(content: string) {
  const normalized = content.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n");
  const fences = normalized.match(/```/g)?.length ?? 0;
  return fences % 2 === 0 ? normalized : normalized + "\n```";
}
