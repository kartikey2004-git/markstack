export const CODEBLOCK_THEMES = [
  "github-dark",
  "github",
  "atom-one-dark",
  "atom-one-light",
  "monokai",
] as const;

export type CodeblockTheme = (typeof CODEBLOCK_THEMES)[number];

export interface CodeblockConfig {
  theme: CodeblockTheme;
}

export const CODEBLOCK_CONFIG: CodeblockConfig = {
  theme: "github-dark",
};
