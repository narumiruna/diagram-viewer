import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    name: "diagram-viewer",
    alias: {
      "@narumitw/diagram-viewer": fileURLToPath(new URL("./src/index.tsx", import.meta.url)),
    },
    environment: "jsdom",
    setupFiles: "./test/setup.ts",
    css: true,
    clearMocks: true,
    include: ["src/**/*.test.{ts,tsx}", "test/**/*.test.{ts,tsx,mjs}"],
  },
})
