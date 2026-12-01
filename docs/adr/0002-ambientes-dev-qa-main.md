# ADR-0002: Ambientes dev, qa y main

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto

Se quiere un flujo de integración real (`dev` → `qa` → `main`) con costo $0. Supabase Free permite solo 2 proyectos y Vercel Hobby despliega por rama. Un deploy de `dev` contra la base de qa se rompería cuando `dev` traiga migraciones que qa aún no tiene.

## Decisión

Tres ramas de larga vida mapeadas a ambientes (detalle en `docs/environments.md`):

| Rama | Ambiente | Next.js | Supabase | Quién lo usa |
|---|---|---|---|---|
| `feat/*`, `fix/*` | trabajo | `next dev` local | `supabase start` (Docker) + seed | desarrollo |
| `dev` | **dev** (integración) | local + CI | Supabase efímero en CI (`supabase start`) | CI: todo debe estar verde |
| `qa` | **qa** | Vercel (Deploy Hook tras migrar), dominio fijo `duckfi-qa…vercel.app` | Proyecto Supabase **duckfi-qa** + seed | revisión en el iPhone |
| `main` | **prod** | Vercel Production (Deploy Hook tras migrar y aprobar) | Proyecto Supabase **duckfi-prod** (datos reales) | uso diario |

`dev` no tiene nube. Para probar `dev` en el iPhone: `npm run dev:lan` en la misma red Wi-Fi. Vercel no despliega por git push: `db-migrate` dispara un Deploy Hook (qa y main) solo después de migrar con éxito, para que el código no se despliegue antes que su migración.

## Consecuencias

- Se usan exactamente los 2 proyectos gratuitos de Supabase (qa y prod).
- Las migraciones se aplican a qa al hacer PR `dev` → `qa` y a prod al hacer PR `qa` → `main`.
- Los hotfixes salen de `main` y requieren back-merge a `qa` y `dev`.
- Hay que mantener tres ramas sincronizadas; CI y protección de ramas lo hacen manejable.

## Alternativas

- Un deploy de `dev` contra la BD de qa: descartada, se rompe cuando `dev` trae migraciones nuevas.
- Un tercer proyecto Supabase para dev: descartada, excede el plan gratuito.
- Flujo con solo `main` + previews por PR (spec §11 original): reemplazado por un ambiente qa fijo para revisar en el iPhone.
