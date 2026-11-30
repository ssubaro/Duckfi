# Contribuir a Duckfi

Proyecto personal y público. Estas reglas aplican a cualquier cambio (humano o asistido por IA).

## Ramas

- `main` (prod), `qa` (revisión en iPhone), `dev` (integración). Ver `docs/environments.md`.
- Trabajo en `feat/<algo>` o `fix/<algo>` creadas desde `dev`; PR hacia `dev`.
- Hotfix: `hotfix/<algo>` desde `main`, PR a `main` y back-merge a `qa` y `dev`.

## Commits

Commits convencionales: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `ci:`.

## Pull requests

- Usar la plantilla (incluye la sección "Asistencia de IA").
- Para ser aprobado: typecheck, lint, unit, integración y e2e/axe en verde.
- Nunca commitear `.env*` (solo `.env.example` con valores falsos).
- Toda tabla nueva lleva RLS.

## Código

- TypeScript estricto; nombres en inglés en código, textos de UI en español.
- Montos en centavos; zona horaria `America/Mexico_City`; moneda MXN.
- Empezar por la prueba que falla (TDD).

Más contexto en `CLAUDE.md` y `docs/`.
