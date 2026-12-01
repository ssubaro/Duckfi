// Escribe .env.local con la URL y la llave publishable del Supabase LOCAL.
// Nunca escribe la llave secreta. Uso: npm run env:local
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const raw = execSync("npx supabase status -o json", {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
const status = JSON.parse(raw.slice(raw.indexOf("{")));
const url = status.API_URL;
const key = status.PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error("Supabase local no está corriendo o no devolvió API_URL / PUBLISHABLE_KEY.");
}

writeFileSync(
  ".env.local",
  [
    `NEXT_PUBLIC_SUPABASE_URL=${url}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}`,
    "NEXT_PUBLIC_APP_ENV=local",
    "",
  ].join("\n"),
);
console.log(".env.local escrito para Supabase local.");
