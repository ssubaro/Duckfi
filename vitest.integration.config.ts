import path from "node:path";
import { defineConfig } from "vitest/config";

// Pruebas de integración contra Supabase local (`npm run db:start`).
// No usa .env.local: la URL y las llaves locales salen de `supabase status`.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/integration/global-setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Los archivos comparten la misma BD local: uno a la vez.
    fileParallelism: false,
  },
});
