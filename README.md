# Duckfi

App web privada (PWA) de **finanzas personales y hábitos**, pensada para un solo usuario y para usarse a diario desde el iPhone. Registra gastos en segundos, muestra "¿cómo voy?" de un vistazo y cruza finanzas con hábitos. Estilo "Ventanas retro".

Proyecto público que también sirve como portafolio (QA → dev): pruebas automatizadas y un flujo de trabajo con IA documentado.

> **English:** see the [English summary](#english-summary) at the end. The app and docs are in Spanish; the code is in English.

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

## English summary

**Duckfi** is a private personal finance and habits PWA built for daily use on an iPhone, with a retro "windows" look. The app is in Spanish for users in Mexico (MXN, `America/Mexico_City`); the code is in English. It is also my QA → developer portfolio.

**What it does**

- **Quick capture from the iPhone Action Button:** a shared iOS Shortcut posts expenses to a Supabase Edge Function. It loads the user's categories and accounts, and when offline it queues expenses on the phone and sends them later with their real date. Idempotency keys prevent duplicates.
- Budgets and savings goals, meal vouchers with a monthly allowance, and daily habits with streaks.

**Stack:** Next.js 16 (App Router, strict TypeScript), Tailwind CSS v4, Supabase (Postgres, Auth, Edge Functions on Deno), Zod, Vercel and GitHub Actions. Zero cost: nothing requires a credit card.

**How it is built**

- **Test-driven:** every change starts with a failing test. Vitest for unit and integration tests (against a local Supabase), and Playwright with axe accessibility checks at an iPhone viewport (402×874), in light and dark mode.
- **Security:** Row Level Security on every table, with an integration test that fails if a table is missing it. The Supabase secret key never reaches the client, gitleaks runs in CI, and the seed data is fictional.
- **Environments:** `feat/*` → `dev` → `qa` (reviewed on a real iPhone) → `main`. Migrations and the Edge Function deploy automatically before Vercel.
- **AI-assisted, human-reviewed:** spec → plan → small TDD tasks with Claude Code. Every PR has an "AI assistance" section saying what the AI generated, what was reviewed or changed by hand, and how it was verified.

**Run it locally:** see [Cómo correrlo local](#cómo-correrlo-local) above (Node 22, npm, Docker Desktop).
