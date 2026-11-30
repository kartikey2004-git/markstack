import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const MODULES = ["ai", "auth", "blogs", "canvas", "editor", "landing", "markdown"];
const ALLOWED = {
  ai: [],
  auth: [],
  canvas: [],
  markdown: [],
  blogs: ["auth", "markdown"],
  editor: ["blogs", "markdown"],
  landing: ["auth"],
};
const deny = (group, message) => ({ group, message });
const boundaryConfigs = [
  {
    files: ["src/common/**/*.{ts,tsx}"],
    ignores: ["src/common/ui/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            deny(["@/modules/*", "@/modules/**", "@/app/**"], "common code must not depend on modules or app."),
          ],
        },
      ],
    },
  },
  ...MODULES.map((module) => ({
    files: [`src/modules/${module}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            deny(["@/app/**"], "modules must not depend on the app layer."),
            ...MODULES.filter((other) => other !== module && !ALLOWED[module].includes(other)).map((other) =>
              deny([`@/modules/${other}/**`], `${module} must not import from ${other}; compose them in the app layer.`),
            ),
          ],
        },
      ],
    },
  })),
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...boundaryConfigs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".next-*/**",
    "audit/**",
  ]),
]);

export default eslintConfig;
