import { execSync } from "node:child_process";
import type { TestProject } from "vitest/node";

export type LocalSupabase = {
  apiUrl: string;
  dbUrl: string;
  publishableKey: string;
  secretKey: string;
};

declare module "vitest" {
  export interface ProvidedContext {
    supabase: LocalSupabase;
  }
}

function parseEnv(output: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const line of output.split(/\r?\n/)) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match?.[1] && match[2] !== undefined) vars[match[1]] = match[2];
  }
  return vars;
}

// Lee la URL y las llaves del stack LOCAL. La llave secreta solo vive en el
// proceso de pruebas; nunca llega a src/ ni a Next.js.
export default function setup(project: TestProject) {
  let output: string;
  try {
    output = execSync("npx supabase status -o env", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    throw new Error(
      "Supabase local no está corriendo. Ejecuta `npm run db:start` (requiere Docker).",
      { cause: error },
    );
  }
  const vars = parseEnv(output);
  const required = (key: string): string => {
    const value = vars[key];
    if (!value) throw new Error(`\`supabase status -o env\` no devolvió ${key}`);
    return value;
  };
  project.provide("supabase", {
    apiUrl: required("API_URL"),
    dbUrl: required("DB_URL"),
    publishableKey: required("PUBLISHABLE_KEY"),
    secretKey: required("SECRET_KEY"),
  });
}
