# Configuración de la nube (manual, la ejecuta el dueño)

Esta guía crea los proyectos de Supabase, el despliegue en Vercel y los secretos de GitHub. **Ningún agente la ejecuta.** Todo es plan gratuito (costo $0, nada pide tarjeta). Instalar GitHub CLI (`gh`) es opcional: todo se puede hacer desde la web.

Ramas y ambientes: ver `docs/environments.md`.

## 1. Proyectos de Supabase

Repite para **`duckfi-qa`** y **`duckfi-prod`** (Supabase Free permite 2 proyectos).

1. Entra a <https://supabase.com/dashboard> > New project.
2. Nombre: `duckfi-qa` / `duckfi-prod`. Región: la más cercana (p. ej. `us-east-1` o `us-west-1`; para CDMX suele ser la de EE. UU. más cercana disponible).
3. Genera una contraseña de base de datos fuerte y guárdala en tu gestor de contraseñas (la usarás como `SUPABASE_DB_PASSWORD`).
4. **prod**: crea tu usuario desde el Dashboard (Authentication > Users > Add user > Create new user, marca "Auto Confirm User") **antes** de activar el hook del paso 5: el Dashboard no envía código de invitación.
5. **Registro por invitación** (ADR 0003). Hazlo en este orden, **después** de que `db-migrate` aplique `20261209090000_registro_invitacion`. Hasta el último paso, deja apagado "Allow new users to sign up": sin el hook, cualquiera con la URL podría crear una cuenta sin código.
   1. Crea un código (10+ caracteres al azar) en SQL Editor:
      `insert into public.invite_codes (code_hash, note) values (encode(extensions.digest(upper('<CÓDIGO>'), 'sha256'), 'hex'), 'conocidos');`
      Para desactivarlo: `update public.invite_codes set active = false where note = 'conocidos';`
   2. Authentication > Hooks > Before User Created: Postgres function `public.hook_before_user_created` (la crea esa migración). Comprueba que quede activado.
   3. Authentication > Sign In / Providers: deja solo Email, desactiva "Confirm email" y pon 8 como mínimo de contraseña.
   4. Al final, en esa misma pantalla, activa "Allow new users to sign up".
   5. Prueba `/registro` con un código equivocado (debe rechazarlo) y luego con el correcto.

   Recuperar contraseña aún no existe en la app: restablécela en Authentication > Users > (usuario) > Reset password o define una nueva.
6. **Pagos programados** (ADR 0004): en Database > Extensions activa `pg_cron` antes del primer deploy que traiga la migración `20261210090000_pagos_programados`. Después comprueba el trabajo con `select jobname, schedule, active from cron.job;` (debe salir `duckfi-generate-scheduled`, `0 12 * * *`) y sus corridas en `cron.job_run_details`. Para correrlo a mano desde el SQL Editor: `select public.generate_scheduled_occurrences((now() at time zone 'America/Mexico_City')::date);`
7. **qa**: el usuario demo lo crea el seed (lo corre el workflow `db-migrate` solo si la BD está vacía).
8. Anota por proyecto (Project Settings > API / General):
   - Project URL (`https://<ref>.supabase.co`) -> `SUPABASE_URL_QA` o `SUPABASE_URL_PROD` (variable de repo) y `NEXT_PUBLIC_SUPABASE_URL` en Vercel
   - Publishable key (`sb_publishable_...`) -> `SUPABASE_PUBLISHABLE_KEY_QA` o `_PROD` (variable de repo) y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en Vercel
   - Project ref (Project Settings > General > Reference ID) -> `SUPABASE_PROJECT_REF`
9. Crea un access token personal en <https://supabase.com/dashboard/account/tokens> -> `SUPABASE_ACCESS_TOKEN` (el mismo sirve para ambos ambientes). Debe tener permiso sobre **Edge Functions** además de migraciones: `db-migrate` despliega la función `capture` del Atajo solo (`supabase functions deploy capture`) después de aplicar las migraciones, así que no hay que desplegarla a mano.

**Nunca** uses ni copies la llave secreta (`sb_secret_...` / `service_role`) en Vercel ni en GitHub.

### Bloqueo de login: solo protección de UX

El bloqueo de 3 intentos en 15 minutos (`login_attempts`) vive en la Server Action de `/login`. **No es una defensa contra fuerza bruta**: la publishable key es pública y permite llamar a Supabase Auth directamente (`POST /auth/v1/token?grant_type=password`) sin pasar por Duckfi. Por eso, en **cada** proyecto:

- Usa una contraseña **larga y aleatoria** (gestor de contraseñas, 20+ caracteres) para el único usuario de prod y para el demo de qa (`QA_DEMO_PASSWORD`).
- Baja los rate limits de Auth: Authentication > Rate Limits (p. ej. el de inicios de sesión/verificaciones por IP al mínimo razonable para un solo usuario).
- Activa CAPTCHA si lo necesitas: Authentication > Attack Protection > Enable CAPTCHA protection (hCaptcha o Turnstile). Ojo: con CAPTCHA activo, `/login` tendría que enviar el `captchaToken`; F1 no lo hace, así que activarlo requiere ese cambio primero.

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
- `ci.yml` (el job `gitleaks` pide `pull-requests: read`; verifícalo en el primer PR): `quality`, `integration`, `e2e`, `gitleaks` en PRs a `dev`/`qa`/`main` y push a `dev`.
- `db-migrate.yml`: push a `qa` -> migra `duckfi-qa`; push a `main` -> migra `duckfi-prod` (con aprobación). En qa corre el seed **solo si `auth.users` está vacío**; en prod nunca. Nunca se usa `db reset --linked`.
- `keepalive.yml` (usa variables de **repo**, ver arriba): diario 15:00 UTC (9:00 CDMX) hace `GET /rest/v1/categories?select=id&limit=1` (toca Postgres de verdad; `200 []` es éxito) en ambos proyectos para evitar la pausa de 7 días. Puedes lanzarlo a mano desde la pestaña Actions (`workflow_dispatch`).

## 3. Vercel

1. <https://vercel.com> > Add New > Project > importa el repo (plan Hobby). Framework: Next.js (autodetectado).
2. `vercel.json` desactiva **todos** los despliegues por git push (`deploymentEnabled: false`). Los despliegues los dispara `db-migrate.yml` con un Deploy Hook, solo después de migrar con éxito (así prod no se despliega antes de aprobar y aplicar su migración).
3. Settings > Environment Variables (nunca pongas la llave secreta):

| Variable | Production (`main`) | Preview, rama `qa` |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL de `duckfi-prod` | URL de `duckfi-qa` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable de prod | publishable de qa |
| `NEXT_PUBLIC_APP_ENV` | `prod` | `qa` |
| `NEXT_PUBLIC_SHORTCUT_URL` (opcional) | enlace de iCloud del Atajo ([`atajo-compartido.md`](../atajo-compartido.md)) | el mismo enlace |

   Para "Preview rama `qa`": al agregar la variable elige el entorno **Preview** y limítala a la rama `qa` (Branch: `qa`). No definas variables de Preview para otras ramas.
4. **Dominio fijo para qa**: Settings > Domains > Add > `duckfi-qa.vercel.app` (o el nombre libre que prefieras) y asígnalo a la rama Git `qa`. Producción usa el dominio de Production (`duckfi.vercel.app` o el disponible).
5. **Production Branch** (Settings > Git > Production Branch = `main`). Vercel toma por defecto la rama por defecto de GitHub (`dev`) al importar; sin este paso el hook de `main` construiría un Preview sin las variables de Production. Hazlo **antes** de crear los hooks.
6. **Deploy Hooks** (Settings > Git > Deploy Hooks): crea dos. `qa-deploy` con rama `qa` (despliega como Preview, con las variables de Preview de qa) y `prod-deploy` con rama `main` (despliega como Production). Copia cada URL al secret `VERCEL_DEPLOY_HOOK_URL` del environment GitHub correspondiente (`qa` / `prod`). Trata la URL como secreta: cualquiera con ella puede disparar despliegues.
7. Primer despliegue: ver "Primer arranque" abajo; verifica que qa muestre el badge "QA" y prod no.

   Nota: si Vercel ignorara los Deploy Hooks por `deploymentEnabled: false`, la alternativa es quitar esa clave de `vercel.json` y usar un `ignoreCommand` (p. ej. `exit 1` salvo que se defina una variable de despliegue) para bloquear los builds por git push, dejando que solo el hook construya.

## Primer arranque (orden obligatorio)

1. Empuja `dev` y `qa` desde el `main` actual (`ca5caed`, sin workflows: nada se dispara): `git push origin main:dev main:qa`.
2. En GitHub, pon `dev` como rama por defecto.
3. Completa las secciones 1 a 3 **por completo** (proyectos, environments, Required reviewers en `prod`, todos los secrets y variables, Production Branch de Vercel) **antes** de cualquier push a `qa` o `main`.
4. Abre el PR `feat/f0-base` -> `dev`; activa la protección de ramas (sección 4) cuando los checks estén en verde; luego PR `dev` -> `qa` -> `main`.

## 4. Protección de ramas

Settings > Branches > Add branch ruleset (o classic rule) para **`main`**, **`qa`** y **`dev`**:

- Require a pull request before merging.
- Require status checks to pass: `quality`, `integration`, `e2e`, `gitleaks` (aparecen en la lista después de la primera ejecución del CI).
- Require branches to be up to date before merging (recomendado).
- Block force pushes; Restrict deletions.

Activa la regla cuando el CI esté verde (los 4 checks existen desde el inicio, incluido `integration`).

## 5. GitHub CLI (opcional)

Si instalas `gh` (<https://cli.github.com>) y haces `gh auth login`, puedes crear secrets con `gh secret set NOMBRE --env qa` (te pide el valor sin escribirlo en el historial). No es necesario: la web basta.

## 6. Verificación

1. PR `feat/f0-base` -> `dev`: los 4 checks en verde.
2. Prueba negativa de gitleaks: en una rama desechable commitea una llave falsa con formato realista; el job `gitleaks` debe fallar. Borra la rama.
3. Actions > Keepalive Supabase > Run workflow: ambos jobs en verde.
4. PR `dev` -> `qa`: migración aplicada en `duckfi-qa`; Vercel qa muestra la vitrina con badge "QA".
5. **Prueba de humo de la Edge Function `capture` en qa (antes de promover a `main`).** Tras el primer despliegue de qa, inicia sesión en Vercel qa, genera un token en Ajustes › Atajo de iOS y haz una captura real (sustituye los marcadores; no pegues el token en ningún archivo ni chat):

   ```bash
   curl -i -X POST "https://<qa-project-ref>.supabase.co/functions/v1/capture" \
     -H "Authorization: Bearer <token-dfk-de-qa>" \
     -H "Content-Type: application/json" \
     -d '{"amount": 1.5, "category": "Comida", "idempotency_key": "smoke-<fecha-y-hora>-<aleatorio>"}'
   ```

   Esperado: `HTTP 200` y el cuerpo `✓ Comida −$1.50`; el movimiento aparece en MOVS › filtro iPhone. Repetir el mismo comando debe responder `✓ Ya registrado: Comida −$1.50` sin crear otro. Un `500` «No se guardó…» suele indicar que falta `SUPABASE_SERVICE_ROLE_KEY`: la función la lee de `Deno.env` y depende de que el runtime hospedado de Edge Functions la inyecte automáticamente (no se configura como secret; revisa Edge Functions > capture > Logs). Borra el movimiento de prueba y, si quieres, regenera el token.
6. PR `qa` -> `main`: aprueba el environment `prod`; despliegue de producción sin badge.
