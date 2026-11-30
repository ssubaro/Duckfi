# ADR-0001: Stack todo TypeScript con Next.js y Supabase

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto

Duckfi es una app privada de un solo usuario (finanzas y hábitos) que se usa a diario desde un iPhone como PWA, con captura de gastos en 3 segundos. También es un portafolio público (QA → dev). Restricciones: costo $0 y nada que pida tarjeta (ver `docs/specs/2026-11-30-duckfi-design.md`, §3 y §4).

## Decisión

Next.js desplegado en Vercel + Supabase (Postgres, Auth, Edge Functions), todo en TypeScript. Un solo lenguaje, un solo despliegue, $0, y el mismo Supabase puede alojarse después en la NAS. Además diferencia al portafolio, porque el dueño ya usa .NET en su trabajo.

## Consecuencias

- Una sola base de código y una sola cadena de herramientas (typecheck, lint, pruebas).
- Dependencia de los planes gratuitos de Vercel y Supabase (límite de 2 proyectos, pausa por inactividad).
- La lógica de negocio crítica vive en `src/lib/domain` (pura, probada) y las reglas de datos en Postgres con RLS.

## Alternativas

| Opción | Descripción | Veredicto |
|---|---|---|
| A. Todo TypeScript | Next.js en Vercel + Supabase (Postgres, Auth, Edge Functions) | **Elegida** |
| B. Next.js + ASP.NET Core en Cloud Run | API .NET en contenedor | Descartada: requiere tarjeta, dos despliegues, arranques en frío. |
| C. Blazor WASM + Supabase directo | .NET solo en frontend | Descartada: poco backend que mostrar; la lógica quedaría en SQL. |
| Render / Koyeb / Azure F1 / Oracle VM | Hosting .NET gratis | Descartados: spin-down de ~1 min (rompe la captura de 3 s), CPU mínima o límites recortados en 2026. |
