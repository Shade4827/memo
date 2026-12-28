import { fileURLToPath, URL } from "node:url";

import { cloudflare } from "@cloudflare/vite-plugin";
import { vize } from "@vizejs/vite-plugin/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    vize({
      vue: {
        compiler: { sourceMap: true },
        linter: { preset: "happy-path" },
        formatter: { printWidth: 100 },
      },
      lint: { locale: "ja", helpLevel: "short" },
    }),
    cloudflare(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  lint: {
    ignorePatterns: ["dist/**", "worker-configuration.d.ts", ".wrangler/**", ".cloudflare/**"],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  },
  fmt: {
    ignorePatterns: ["dist/**", "pnpm-lock.yaml", "worker-configuration.d.ts"],
  },
  run: {
    tasks: {
      "editor:setup": { command: "vize-vp-task editor:setup", cache: false },
      check: { command: "vize-vp-task check", cache: false },
      typecheck: { command: "vize-vp-task typecheck", cache: false },
      lint: { command: "vize-vp-task lint", cache: false },
      "lint:fix": { command: "vize-vp-task lint:fix", cache: false },
      fmt: { command: "vize-vp-task fmt", cache: false },
      "fmt:check": { command: "vize-vp-task fmt:check", cache: false },
      build: { command: "vize-vp-task build", cache: false },
      dev: { command: "vize-vp-task dev", cache: false },
      preview: { command: "vize-vp-task preview", cache: false },
      test: { command: "vize-vp-task test", cache: false },
    },
  },
});
