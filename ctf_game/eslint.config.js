import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**", "playwright-report/**", "test-results/**"] },
  js.configs.recommended,
  {
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      eqeqeq: ["error", "smart"],
      "no-console": "warn",
    },
  },
  {
    files: ["backend/**/*.js", "shared/**/*.js", "e2e/**/*.{js,mjs}", "*.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    // These run before the logger exists (env validation) or as a CLI.
    files: ["backend/config/env.js", "backend/migrate.js", "e2e/**"],
    rules: { "no-console": "off" },
  },
  {
    files: ["backend/test/**/*.js", "backend/vitest.config.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } },
  },
  {
    files: ["frontend/**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ["frontend/**/*.test.{js,jsx}", "frontend/src/test/**"],
    languageOptions: { globals: { ...globals.browser, ...globals.vitest } },
  },
  { files: ["frontend/vite.config.js"], languageOptions: { globals: globals.node } },
  prettier,
];
