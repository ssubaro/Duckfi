import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "coverage/**",
    "build/**",
    "next-env.d.ts",
    // Worktrees de otras sesiones y archivos de trabajo de los agentes.
    ".claude/**",
    ".superpowers/**",
    // Edge Functions (Deno, imports npm:): se revisan con `deno check`.
    "supabase/functions/*/index.ts",
  ]),
]);

export default eslintConfig;
