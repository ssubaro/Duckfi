# Duckfi

App web privada (PWA) de **finanzas personales y hábitos**, pensada para un solo usuario y para usarse a diario desde el iPhone. Registra gastos en segundos, muestra "¿cómo voy?" de un vistazo y cruza finanzas con hábitos. Estilo "Ventanas retro".

Proyecto público que también sirve como portafolio (QA → dev): pruebas automatizadas y un flujo de trabajo con IA documentado.

## Estado por fase

| Fase | Contenido                                                                          | Estado    |
| ---- | ---------------------------------------------------------------------------------- | --------- |
| F0   | Base: repo, ambientes, Next.js + Supabase, RLS, sistema de diseño, pruebas y CI/CD | En curso  |
| F1+  | Funcionalidad (ver `docs/specs/2026-11-30-duckfi-design.md`, §14)                  | Pendiente |

## Cómo correrlo local

Requisitos: Node 22, npm y Docker Desktop.

```bash
npm install
npm run db:start                 # Supabase local con seed (Docker Desktop abierto)
npx supabase status              # copia la publishable key
cp .env.example .env.local       # pega la key en NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                      # http://localhost:3000
```

Para probar en el iPhone en la misma red Wi-Fi: `npm run dev:lan`.

## Documentación

Todo está en [`docs/`](docs/): [spec](docs/specs/2026-11-30-duckfi-design.md), [planes](docs/plans/), [ADRs](docs/adr/) y [ambientes](docs/environments.md). Para contribuir: [CONTRIBUTING.md](CONTRIBUTING.md).

## Cómo se construyó con IA

Flujo spec-driven con Claude Code: spec → plan → tareas pequeñas con TDD, revisión humana del diff y sección "Asistencia de IA" en cada PR.

| Métrica                   | Valor           |
| ------------------------- | --------------- |
| PRs                       | _por completar_ |
| Cobertura de `lib/domain` | _por completar_ |
| Tiempos                   | _por completar_ |
