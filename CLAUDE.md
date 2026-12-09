# CLAUDE.md — Duckfi

App web privada (PWA) de finanzas personales y hábitos, para el dueño y conocidos con código de invitación (ADR 0003), iPhone. Repo público y portafolio QA → dev. Spec: `docs/specs/2026-11-30-duckfi-design.md`. Planes: `docs/plans/`.

## Stack

Node 22, npm, Next.js 16 (App Router, TypeScript estricto), Tailwind CSS v4, Supabase (Postgres, Auth, Edge Functions; CLI vía npm, requiere Docker Desktop), Zod, Vitest + Testing Library, Playwright + `@axe-core/playwright`, GitHub Actions, Vercel, gitleaks.

Next.js 16 tiene cambios incompatibles: lee `AGENTS.md` y la documentación en `node_modules/next/dist/docs/` antes de escribir código de Next.

## Comandos

- `npm run dev` — Next.js local
- `npm run dev:lan` — `next dev -H 0.0.0.0` para probar en el iPhone por Wi-Fi
- `npm test` — unitarias (Vitest)
- `npm run test:int` — integración contra Supabase local
- `npm run test:e2e` — Playwright (viewport 402×874) + axe
- `npm run db:start` — `supabase start` (Docker)
- `npm run db:stop` — `supabase stop`
- `npm run db:reset` — recrea la BD local con migraciones y seed
- `npm run db:types` — regenera los tipos de TypeScript desde la BD
- `npm run env:local` — escribe `.env.local` con las URL/llaves del Supabase local (`supabase status`); lo usa el job e2e de CI
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint`
- `npm run format` — Prettier
- `npm run test:cov` — unitarias con cobertura

### Edge Functions en local

- `npm run db:start` sirve `supabase/functions/*` en `http://127.0.0.1:54321/functions/v1/<nombre>` (hot reload de código con `policy: per_worker`). `npm run test:int` las llama ahí.
- El runtime toma la lista de funciones y `config.jsonc` (`functions.<nombre>.verify_jwt`) **al arrancar**: tras crear una función nueva o cambiar su config, `npm run db:stop && npm run db:start` (si responde "Function not found"). No hace falta `supabase functions serve`.
- Despliegue: `db-migrate.yml` corre `supabase functions deploy capture` tras las migraciones (el access token necesita permiso de Edge Functions). CI revisa el código Deno con `deno check` y `deno lint`.
- Código Deno: `supabase/functions/<nombre>/index.ts` + `deno.json` (imports `npm:`); lo compartido va en `supabase/functions/_shared/` sin imports externos para que Vitest también lo pruebe. `index.ts` queda fuera de `tsc` y ESLint (se revisa con `deno check`).

### Tareas programadas

- Los pagos programados se generan con `pg_cron` (todos los días 12:00 UTC = 06:00 CDMX) llamando a `public.generate_scheduled_occurrences(p_today, p_user_id)`. Las pruebas llaman la función con `p_today` y `p_user_id`, sin esperar al cron. Ver ADR 0004.

## Estructura de carpetas

```
src/
  app/                 rutas (App Router); grupos (auth)/login·registro y (app)/ (Inicio, Movimientos, Ajustes, /ajustes/atajo, /ajustes/pagos); /nuevo, /bienvenida y /privacidad sin nav
  components/ui/       componentes base del sistema de diseño
  lib/domain/          lógica pura: dinero, periodos, rachas, pagos programados (scheduled.ts), bienvenida (welcome*.ts)… (sin React/Supabase)
  lib/supabase/        clientes server/browser
  lib/env.ts           variables de entorno validadas con Zod
  styles/tokens.css    tokens de color/tipografía
supabase/
  migrations/  seed.sql  functions/  config.jsonc
tests/
  integration/         Vitest contra Supabase local
  e2e/                 Playwright
docs/  specs/ plans/ adr/
```

## Convenciones

- Nombres en inglés en código; textos de UI y docs en español.
- TS estricto (`strict`, `noUncheckedIndexedAccess`). Server Actions + Zod.
- Montos en centavos (`bigint` en BD); zona horaria `America/Mexico_City`; moneda MXN.
- Toda tabla: `user_id uuid not null default auth.uid() references auth.users` + RLS `user_id = auth.uid()`. Única excepción: `invite_codes` (configuración; RLS sin políticas para la app, ADR 0003).
- Fuentes: DotGothic16 (solo números grandes), Space Grotesk (UI), Space Mono (barras de título/etiquetas).
- Tokens de color exactamente como la tabla de §6 del spec (claro/oscuro).
- Botones táctiles ≥ 44 px; `viewport-fit=cover` + `env(safe-area-inset-*)`.
- Lógica pura en `src/lib/domain` con cobertura ≥ 80%.
- TDD: cada tarea empieza por la prueba que falla.
- Commits convencionales (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `ci:`).
- Costo $0: nada que pida tarjeta.

## Seguridad

- Nunca commitear `.env*` (solo `.env.example` con valores falsos). `gitleaks` corre en CI.
- Siempre RLS en todas las tablas; la prueba de integración falla si falta.
- La llave secreta de Supabase (`service_role` / `sb_secret_…`) nunca llega al cliente ni a Next.js.
- Seed ficticio; el repo es público.

## Flujo de ramas

`main` (prod) · `qa` · `dev` (integración). `feat/*` desde `dev` → PR a `dev` → PR `dev` → `qa` → revisión en iPhone → PR `qa` → `main`. Hotfix desde `main` con back-merge. Ver `docs/environments.md`.

## Definición de terminado

typecheck + lint + unit + integración + e2e/axe en verde, y revisión en qa (iPhone). El PR incluye la sección "Asistencia de IA".

## Agentes

La sesión principal es el **orquestador**: habla con el dueño, decide a quién llamar, hace push, abre PRs y pide permiso para tocar Supabase local. Los subagentes viven en `.claude/agents/` y solo se llaman cuando hace falta:

| Caso                                       | Flujo                                                                                                                                                                                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cambio chico (≤ 2 archivos, sin migración) | El orquestador lo hace solo, sin subagentes.                                                                                                                                                                                                |
| Feature nueva                              | Orquestador diseña con el dueño (`superpowers:brainstorming`; `/grill-me` si el dueño quiere que lo cuestionen) → `planner` → orquestador implementa, o un `implementer` por tarea si hay 3+ independientes → `validator` una vez al final. |
| Revisar un PR                              | `validator`, o `/code-review <PR> --comment` para dejar comentarios en GitHub.                                                                                                                                                              |

- Los subagentes no hablan con el dueño, no hacen push y no tocan `db:reset`/`db:stop`/`db:start` ni corren e2e: Supabase local es compartido.
- Implementadores en paralelo: cada uno en su worktree (`isolation: worktree`).
- Skills globales que usan (se instalan una vez por máquina con `npx skills add <repo> --skill <nombre> -g -a claude-code`): `vercel-labs/agent-skills` (`vercel-react-best-practices`), `anthropics/skills` (`frontend-design`), `supabase/agent-skills` (`supabase-postgres-best-practices`), `mattpocock/skills` (`grill-me`, `grilling`, `improve-codebase-architecture`), `juliusbrussee/caveman` (`caveman`) y `vercel-labs/agent-browser` (`agent-browser`, además `npm i -g agent-browser && agent-browser install`). Superpowers viene como plugin.
