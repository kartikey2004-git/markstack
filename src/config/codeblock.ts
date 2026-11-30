// Themes available in public/highlight/ (copied from highlight.js).
export const CODEBLOCK_THEMES = [
  "github-dark",
  "github",
  "atom-one-dark",
  "atom-one-light",
  "monokai",
] as const;

export type CodeblockTheme = (typeof CODEBLOCK_THEMES)[number];

export interface CodeblockConfig {
  // Syntax highlighting theme used for code blocks in posts and the editor preview.
  theme: CodeblockTheme;
}

export const CODEBLOCK_CONFIG: CodeblockConfig = {
  theme: "github-dark",
};
