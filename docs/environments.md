# Ambientes

| Rama | Ambiente | Next.js | Supabase | Quién lo usa |
|---|---|---|---|---|
| `feat/*`, `fix/*` | trabajo | `next dev` local | `supabase start` (Docker) + seed | desarrollo |
| `dev` | **dev** (integración) | local + CI | Supabase efímero en CI (`supabase start`) | CI: todo debe estar verde |
| `qa` | **qa** | Vercel (Deploy Hook tras migrar), dominio fijo `duckfi-qa…vercel.app` | Proyecto Supabase **duckfi-qa** + seed | revisión en el iPhone |
| `main` | **prod** | Vercel Production (Deploy Hook tras migrar y aprobar) | Proyecto Supabase **duckfi-prod** (datos reales) | uso diario |

## Flujo

`feat/x` (desde `dev`) → PR a `dev` → PR `dev` → `qa` (aplica migraciones a qa, despliega qa) → revisión en iPhone → PR `qa` → `main` (aplica migraciones a prod, despliega prod).

**Hotfix:** `hotfix/x` desde `main` → PR a `main` → back-merge `main` → `qa` → `dev`.

## Despliegues

Vercel no despliega por git push (`vercel.json`). El workflow `db-migrate` aplica las migraciones y solo si salen bien dispara el Deploy Hook del ambiente; en prod espera la aprobación del environment, así el código nuevo nunca se despliega antes que su migración.

## Por qué `dev` no tiene nube

Supabase Free da 2 proyectos; un deploy de `dev` contra la BD de qa rompería cuando `dev` trae migraciones que qa aún no tiene. Para probar `dev` en el iPhone: `npm run dev:lan` en la misma red Wi-Fi.

Ver `docs/adr/0002-ambientes-dev-qa-main.md`.
