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
   - Project URL (`https://<ref>.supabase.co`) -> `SUPABASE_URL_QA` o `SUPABASE_URL_PROD` (variable de repo) y `NEXT_PUBLIC_SUPABASE_URL` en Vercel
   - Publishable key (`sb_publishable_...`) -> `SUPABASE_PUBLISHABLE_KEY_QA` o `_PROD` (variable de repo) y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en Vercel
   - Project ref (Project Settings > General > Reference ID) -> `SUPABASE_PROJECT_REF`
8. Crea un access token personal en <https://supabase.com/dashboard/account/tokens> -> `SUPABASE_ACCESS_TOKEN` (el mismo sirve para ambos ambientes).

**Nunca** uses ni copies la llave secreta (`sb_secret_...` / `service_role`) en Vercel ni en GitHub.

## 2. Secrets de GitHub por environment

En el repo: Settings > Environments > New environment: **`qa`** y **`prod`**.

Secrets en **cada** environment (con los valores de su proyecto; `QA_DEMO_PASSWORD` y `SUPABASE_DB_URL` solo hacen falta en `qa`):

| Secret | Valor |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | token personal de Supabase |
| `SUPABASE_PROJECT_REF` | Reference ID del proyecto de ese ambiente |
| `SUPABASE_DB_PASSWORD` | contraseña de BD de ese proyecto |
| `SUPABASE_DB_URL` | cadena del **session pooler** del proyecto, SIN contraseña, p. ej. `postgresql://postgres.<ref>@aws-0-<region>.pooler.supabase.com:5432/postgres` (Dashboard > Connect > Session pooler; borra la parte `:[YOUR-PASSWORD]`). Solo la usa el seed de qa (puedes definirla también en prod; no se usa) |
| `VERCEL_DEPLOY_HOOK_URL` | URL del Deploy Hook de Vercel de ese ambiente (sección 3). Es secreta |
| `QA_DEMO_PASSWORD` | **solo en `qa`**: contraseña propia y fuerte para el usuario demo de qa (el seed del repo es público; el workflow la rota justo después del seed) |

En el environment **`prod`**: activa **Required reviewers** (tú mismo) para que `db-migrate` pida aprobación antes de tocar producción. Opcional: limita "Deployment branches" a `main` en prod y `qa` en qa.

### Variables de repo para keepalive

El keepalive **no usa environments** (los Required reviewers de `prod` lo bloquearían cada día y la restricción de ramas rechazaría las ejecuciones programadas, que corren en la rama por defecto). Settings > Secrets and variables > Actions > pestaña **Variables** > New repository variable (la publishable key no es secreta):

- `SUPABASE_URL_QA`, `SUPABASE_PUBLISHABLE_KEY_QA`
- `SUPABASE_URL_PROD`, `SUPABASE_PUBLISHABLE_KEY_PROD`

Nota: GitHub desactiva los workflows programados tras 60 días sin actividad en el repo; si pasa, reactívalo en la pestaña Actions (o haz cualquier commit).

Los workflows (`.github/workflows/`):
- `ci.yml`: `quality`, `integration`, `e2e`, `gitleaks` en PRs a `dev`/`qa`/`main` y push a `dev`.
- `db-migrate.yml`: push a `qa` -> migra `duckfi-qa`; push a `main` -> migra `duckfi-prod` (con aprobación). En qa corre el seed **solo si `auth.users` está vacío**; en prod nunca. Nunca se usa `db reset --linked`.
- `keepalive.yml` (usa variables de **repo**, ver abajo): diario 15:00 UTC (9:00 CDMX) consulta ambos proyectos para evitar la pausa de 7 días. Puedes lanzarlo a mano desde la pestaña Actions (`workflow_dispatch`).

## 3. Vercel

1. <https://vercel.com> > Add New > Project > importa el repo (plan Hobby). Framework: Next.js (autodetectado).
2. `vercel.json` desactiva **todos** los despliegues por git push (`deploymentEnabled: false`). Los despliegues los dispara `db-migrate.yml` con un Deploy Hook, solo después de migrar con éxito (así prod no se despliega antes de aprobar y aplicar su migración).
3. Settings > Environment Variables (nunca pongas la llave secreta):

| Variable | Production (`main`) | Preview, rama `qa` |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL de `duckfi-prod` | URL de `duckfi-qa` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable de prod | publishable de qa |
| `NEXT_PUBLIC_APP_ENV` | `prod` | `qa` |

   Para "Preview rama `qa`": al agregar la variable elige el entorno **Preview** y limítala a la rama `qa` (Branch: `qa`). No definas variables de Preview para otras ramas.
4. **Dominio fijo para qa**: Settings > Domains > Add > `duckfi-qa.vercel.app` (o el nombre libre que prefieras) y asígnalo a la rama Git `qa`. Producción usa el dominio de Production (`duckfi.vercel.app` o el disponible).
5. **Deploy Hooks** (Settings > Git > Deploy Hooks): crea dos. `qa-deploy` con rama `qa` (despliega como Preview, con las variables de Preview de qa) y `prod-deploy` con rama `main` (despliega como Production). Copia cada URL al secret `VERCEL_DEPLOY_HOOK_URL` del environment GitHub correspondiente (`qa` / `prod`). Trata la URL como secreta: cualquiera con ella puede disparar despliegues.
6. Primer despliegue: empuja `qa` y `main` cuando existan (el workflow `db-migrate` dispara el hook); verifica que qa muestre el badge "QA" y prod no.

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
