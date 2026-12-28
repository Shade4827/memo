import { fileURLToPath } from "node:url";

import { vize } from "@vizejs/vite-plugin/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [vize({ vue: {} })],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    root: fileURLToPath(new URL("./", import.meta.url)),
    include: ["src/**/*.test.ts", "src/**/*.spec.ts", "worker/**/*.test.ts"],
  },
});
