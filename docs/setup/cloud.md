# Configuración de la nube (manual, la ejecuta el dueño)

Esta guía crea los proyectos de Supabase, el despliegue en Vercel y los secretos de GitHub. **Ningún agente la ejecuta.** Todo es plan gratuito (costo $0, nada pide tarjeta). Instalar GitHub CLI (`gh`) es opcional: todo se puede hacer desde la web.

Ramas y ambientes: ver `docs/environments.md`.

## 1. Proyectos de Supabase

Repite para **`duckfi-qa`** y **`duckfi-prod`** (Supabase Free permite 2 proyectos).

1. Entra a <https://supabase.com/dashboard> > New project.
2. Nombre: `duckfi-qa` / `duckfi-prod`. Región: la más cercana (p. ej. `us-east-1` o `us-west-1`; para CDMX suele ser la de EE. UU. más cercana disponible).
3. Genera una contraseña de base de datos fuerte y guárdala en tu gestor de contraseñas (la usarás como `SUPABASE_DB_PASSWORD`).
4. **Deshabilitar signup**: Authentication > Sign In / Providers > desactiva "Allow new users to sign up" (y deja solo Email).
5. **prod**: crea el único usuario desde el Dashboard (Authentication > Users > Add user > Create new user, marca "Auto Confirm User").
6. **qa**: el usuario demo lo crea el seed (lo corre el workflow `db-migrate` solo si la BD está vacía).
7. Anota por proyecto (Project Settings > API / General):
   - Project URL (`https://<ref>.supabase.co`) -> `SUPABASE_URL`
   - Publishable key (`sb_publishable_...`) -> `SUPABASE_PUBLISHABLE_KEY`
   - Project ref (Project Settings > General > Reference ID) -> `SUPABASE_PROJECT_REF`
8. Crea un access token personal en <https://supabase.com/dashboard/account/tokens> -> `SUPABASE_ACCESS_TOKEN` (el mismo sirve para ambos ambientes).

**Nunca** uses ni copies la llave secreta (`sb_secret_...` / `service_role`) en Vercel ni en GitHub.

## 2. Secrets de GitHub por environment

En el repo: Settings > Environments > New environment: **`qa`** y **`prod`**.

Secrets en **cada** environment (con los valores de su proyecto):

| Secret | Valor |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | token personal de Supabase |
| `SUPABASE_PROJECT_REF` | Reference ID del proyecto de ese ambiente |
| `SUPABASE_DB_PASSWORD` | contraseña de BD de ese proyecto |
| `SUPABASE_URL` | Project URL de ese proyecto |
| `SUPABASE_PUBLISHABLE_KEY` | llave publishable de ese proyecto |

En el environment **`prod`**: activa **Required reviewers** (tú mismo) para que `db-migrate` pida aprobación antes de tocar producción. Opcional: limita "Deployment branches" a `main` en prod y `qa` en qa.

Los workflows (`.github/workflows/`):
- `ci.yml`: `quality`, `integration`, `e2e`, `gitleaks` en PRs a `dev`/`qa`/`main` y push a `dev`.
- `db-migrate.yml`: push a `qa` -> migra `duckfi-qa`; push a `main` -> migra `duckfi-prod` (con aprobación). En qa corre el seed **solo si `auth.users` está vacío**; en prod nunca. Nunca se usa `db reset --linked`.
- `keepalive.yml`: diario 15:00 UTC (9:00 CDMX) consulta ambos proyectos para evitar la pausa de 7 días. Puedes lanzarlo a mano desde la pestaña Actions (`workflow_dispatch`).

## 3. Vercel

1. <https://vercel.com> > Add New > Project > importa el repo (plan Hobby). Framework: Next.js (autodetectado).
2. `vercel.json` ya limita los despliegues automáticos a las ramas `main` y `qa`; `dev` y `feat/*` no despliegan.
3. Settings > Environment Variables (nunca pongas la llave secreta):

| Variable | Production (`main`) | Preview, rama `qa` |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL de `duckfi-prod` | URL de `duckfi-qa` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable de prod | publishable de qa |
| `NEXT_PUBLIC_APP_ENV` | `prod` | `qa` |

   Para "Preview rama `qa`": al agregar la variable elige el entorno **Preview** y limítala a la rama `qa` (Branch: `qa`). No definas variables de Preview para otras ramas.
4. **Dominio fijo para qa**: Settings > Domains > Add > `duckfi-qa.vercel.app` (o el nombre libre que prefieras) y asígnalo a la rama Git `qa`. Producción usa el dominio de Production (`duckfi.vercel.app` o el disponible).
5. Primer despliegue: empuja `qa` y `main` cuando existan; verifica que qa muestre el badge "QA" y prod no.

## 4. Protección de ramas

Settings > Branches > Add branch ruleset (o classic rule) para **`main`**, **`qa`** y **`dev`**:

- Require a pull request before merging.
- Require status checks to pass: `quality`, `integration`, `e2e`, `gitleaks` (aparecen en la lista después de la primera ejecución del CI).
- Require branches to be up to date before merging (recomendado).
- Block force pushes; Restrict deletions.

Nota: `integration` falla hasta que existan `supabase/` y los scripts `db:*` / `test:int` (tarea 3 de F0); no actives la regla hasta que el CI esté verde.

## 5. GitHub CLI (opcional)

Si instalas `gh` (<https://cli.github.com>) y haces `gh auth login`, puedes crear secrets con `gh secret set NOMBRE --env qa` (te pide el valor sin escribirlo en el historial). No es necesario: la web basta.

## 6. Verificación

1. PR `feat/f0-base` -> `dev`: los 4 checks en verde.
2. Prueba negativa de gitleaks: en una rama desechable commitea una llave falsa con formato realista; el job `gitleaks` debe fallar. Borra la rama.
3. Actions > Keepalive Supabase > Run workflow: ambos jobs en verde.
4. PR `dev` -> `qa`: migración aplicada en `duckfi-qa`; Vercel qa muestra la vitrina con badge "QA".
5. PR `qa` -> `main`: aprueba el environment `prod`; despliegue de producción sin badge.
