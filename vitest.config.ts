import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "path";

// Tests run against TEST_DATABASE_URL (a separate Neon branch) so they can never touch the main database.
const env = loadEnv("test", process.cwd(), "");
const testDatabase = env.TEST_DATABASE_URL ? { DATABASE_URL: env.TEST_DATABASE_URL } : {};

export default defineConfig({
  // Layout tests render server components that contain JSX.
  esbuild: { jsx: "automatic" },
  test: {
    env: testDatabase,
    globals: true,
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

