// Replaces {{name}} placeholders with values from the variables config.
// Unknown names are left as they are, so typos stay visible in the post.
export function applyVariables(
  content: string,
  variables: Record<string, string>,
): string {
  return content.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(variables, name)
      ? variables[name]
      : match,
  );
}
