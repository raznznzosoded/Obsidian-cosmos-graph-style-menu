import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  globalIgnores([
    "node_modules",
    "dist",
    "preview",
    "downloads",
    "docs",
    "demo",
    "scripts",
    "tests",
    "src/**/*.test.ts",
    "main.js",
    "esbuild.config.mjs",
    "eslint.config.mjs",
  ]),
  ...obsidianmd.configs.recommended,
  {
    files: ["src/**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]);
