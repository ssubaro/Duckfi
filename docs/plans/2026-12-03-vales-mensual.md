# Vales mensuales — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el saldo de vales sea un monto mensual que se renueva en el día que elija el usuario, en vez de acumular saldo inicial + depósitos.

**Architecture:** Dos columnas nuevas en `accounts` (`monthly_amount_cents`, `renewal_day`) y `save_account` con nueva firma. El mes de vales se calcula en TypeScript (función pura en `src/lib/domain/vales.ts`), y `vales.dat` lee los gastos de las cuentas Vales en ese rango.

**Tech Stack:** Next.js 16.4.6, Supabase (Postgres + RLS), Zod 4, Vitest, Playwright.

**Spec:** `docs/specs/2026-12-02-vales-design.md`, sección «Cambio 2026-12-03: monto mensual que se renueva».

## Global Constraints

- Migración nueva: `supabase/migrations/20261206090000_vales_mensual.sql` (la de vales ya está en qa; no se edita). Segura de correr una vez sobre qa/prod.
- `renewal_day` entre 1 y 28; `monthly_amount_cents` > 0 para cuentas `voucher` nuevas o editadas; ambos `null` en cuentas no `voucher`. Constraint: `type <> 'voucher' or (monthly_amount_cents is not null and renewal_day is not null)`.
- Mes de vales en fecha local de Ciudad de México (`todayLocal()`/`localDateOf` de `src/lib/domain/period.ts`).
- Copy exacto: ventana `vales.dat`; fila `Te quedan` con `{restante} de {mensual}`; `Se renuevan el {d} {mes abreviado}` (p. ej. `Se renuevan el 28 dic`, meses `ene feb mar abr may jun jul ago sep oct nov dic`); campos `Monto mensual` y `Día de renovación`; fila de Ajustes `Vales · {rubros} · {monto} al mes · renueva el día {d}`. Errores: `Escribe el monto mensual de los vales`, `El día de renovación va del 1 al 28`.
- Privado: montos con `formatMXN(…, { hidden })`; el cliente recibe solo texto.
- El resto de las reglas de vales (fuera del dinero libre, rubros permitidos, VALES) no cambia.
- Commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; nunca commitear `.env*`, `.mcp.json`, `.superpowers/`, `.claude/`.

## Review Focus

1. **Día de renovación mayor que hoy** (p. ej. hoy 3, renueva el 28): el mes de vales empezó el 28 del mes anterior. Test en Task 2.
2. **Fin de año** (hoy 5 ene, renueva el 28): mes de vales 28 dic – 27 ene; próxima renovación `28 ene`. Test en Task 2.
3. **Gasto con vales a las 23:30 hora CDMX del día anterior a la renovación** cuenta en el mes que termina, no en el nuevo. Test en Task 2.
4. **Cuenta Vales existente sin monto** tras la migración (backfill 0): la ventana muestra `$0` sin romperse. Test en Task 1.
5. **Gastar más que el monto**: `Te quedan` negativo con signo y tono `warn`. Test en Task 2.

---

### Task 1: Base de datos

**Files:**
- Create: `supabase/migrations/20261206090000_vales_mensual.sql`
- Modify: `supabase/seeds/e2e.sql` (cuenta Vales de `vales@`: `monthly_amount_cents = 200000`, `renewal_day = 1`)
- Modify: `src/lib/supabase/database.types.ts` (`npm run db:types`)
- Test: `tests/integration/vales.test.ts`

**Interfaces:**
- Produces: columnas `accounts.monthly_amount_cents bigint`, `accounts.renewal_day smallint check (renewal_day between 1 and 28)`; constraint de arriba.
- Produces: `public.save_account(p_id uuid, p_name text, p_type text, p_initial_balance_cents bigint, p_category_ids uuid[], p_monthly_amount_cents bigint, p_renewal_day smallint) returns uuid` (se elimina la firma de 5 args). Para `voucher`: exige `p_monthly_amount_cents > 0` y `p_renewal_day` 1–28 (si no, `22023`), guarda `initial_balance_cents = 0`. Para otros tipos: guarda ambos en `null`. Mismas reglas de rubros, seguridad y grants que la versión anterior.
- Se elimina `public.voucher_balance_cents()`.
- Backfill de cuentas `voucher` existentes según la spec; luego se agrega el constraint.

- [ ] **Step 1: Failing integration tests:** `save_account` voucher con monto y día guarda ambos e `initial_balance_cents = 0`; sin monto, monto 0 o día 29 → `22023`; convertir a `debit` deja ambos en `null`; backfill: cuenta voucher creada antes con saldo inicial 150000 → monto 150000, día 1, saldo inicial 0; otra sin saldo inicial y con un ingreso de 80000 → monto 80000; sin nada → 0 (Review Focus 4); el constraint rechaza `voucher` con `renewal_day null`. Los tests existentes de `save_account` pasan a la firma nueva. Para el backfill, aplica el SQL del backfill sobre filas preparadas en el test o prueba la función de backfill si la extraes; decide y explica en el reporte.
- [ ] **Step 2:** `npx supabase db reset`; `npm run test:int -- vales` → FAIL.
- [ ] **Step 3:** Migración + seed; `npx supabase db reset`; `npm run db:types`.
- [ ] **Step 4:** `npm run test:int` → PASS. Ajuste mínimo en `src/app/(app)/ajustes/actions.ts` para compilar con la firma nueva: pasar `p_monthly_amount_cents: null` y `p_renewal_day: null` (Task 2 los llena desde el formulario; mientras tanto, guardar una cuenta Vales falla con `22023`, y es esperado). `npm test`, `npm run typecheck`, `npm run lint` → limpios (ajusta tests unitarios de acciones que dependan del RPC si hace falta).
- [ ] **Step 5: Commit** `feat(db): vales con monto mensual y día de renovación`.

### Task 2: Mes de vales en la app

**Files:**
- Create: `src/lib/domain/vales.ts` (+ `vales.test.ts`)
- Modify: `src/lib/data/vales-queries.ts`, `src/lib/data/vales.ts`, `src/lib/data/vales-view.ts` (+ test), `src/components/vales/ValesWindow.tsx` (+ test), `src/app/(app)/page.tsx`
- Modify: `src/lib/validation/catalog.ts`, `src/app/(app)/ajustes/actions.ts`, `src/app/(app)/ajustes/AccountsEditor.tsx` (+ test), `src/app/(app)/ajustes/cuentas/page.tsx`
- Modify: `tests/e2e/vales.spec.ts`, `tests/integration/vales-read.test.ts`

**Interfaces:**
- Consumes: columnas y `save_account` de Task 1.
- Produces:
  - `valesMonth(today: LocalDate, renewalDay: number): { start: LocalDate; nextRenewal: LocalDate }` — `start` = último día de renovación ≤ hoy; `nextRenewal` = el siguiente (exclusivo).
  - `renewalLabel(d: LocalDate): string` → `"Se renuevan el 28 dic"`.
  - `getValesMonth(today: LocalDate): Promise<{ monthlyCents: number; spentCents: number; nextRenewal: LocalDate; spentByCategory: Map<string, number> } | null>` — `null` sin cuentas Vales activas; suma por cuenta con su propio rango (gastos `expense` de esa cuenta con fecha local en `[start, nextRenewal)`); `nextRenewal` = la más próxima entre cuentas.
  - `accountInputSchema`: para `voucher`, `monthlyAmount` (string → centavos > 0) y `renewalDay` (entero 1–28) con los mensajes exactos; sin `initialBalance` para `voucher`.

- [ ] **Step 1: Failing tests:**
  - `valesMonth("2026-12-03", 28)` → `{ start: "2026-11-28", nextRenewal: "2026-12-28" }`; `valesMonth("2026-12-28", 28)` → `{ "2026-12-28", "2027-01-28" }`; `valesMonth("2027-01-05", 28)` → `{ "2026-12-28", "2027-01-28" }` (Review Focus 1, 2); `valesMonth("2026-12-01", 1)` → `{ "2026-12-01", "2027-01-01" }`.
  - `renewalLabel("2027-01-28")` → `"Se renuevan el 28 ene"`.
  - `vales-view`: monto 150000, gastado 30000 → `Te quedan` `$1,200 de $1,500`, tono `ink`; gastado 170000 → `−$200 de $1,500`, tono `warn` (Review Focus 5); privado → `$■■■■`; filas por rubro con gastado del mes de vales y límite `mes`.
  - `ValesWindow` muestra `Te quedan`, el texto de renovación y ya no `Saldo de vales`.
  - Integración (`vales-read.test.ts`): `getValesMonth`/consulta pura para `vales@` → monthly 200000, spent 30000; un gasto con `occurred_at` = 23:30 CDMX del día anterior a la renovación queda fuera del mes nuevo (Review Focus 3).
  - `AccountsEditor`: al elegir `Vales` aparecen `Monto mensual` y `Día de renovación` y desaparece `Saldo inicial`; errores exactos; fila `Vales · Comida, Súper · $1,500 al mes · renueva el día 28`.
  - E2E `vales.spec.ts`: `vales.dat` muestra `Te quedan` `$1,700 de $2,000` (el ingreso de 2,000 se ignora).
- [ ] **Step 2:** `npm test -- vales AccountsEditor` → FAIL.
- [ ] **Step 3: Implementar.** `vales.dat` usa `getValesMonth(today)` siempre (no el periodo de Inicio). Elimina `getVoucherBalance`/`fetchVoucherBalance` y sus usos.
- [ ] **Step 4:** `npm test`, `npm run test:int`, `npm run typecheck`, `npm run lint`, `npm run test:e2e -- vales` → PASS.
- [ ] **Step 5: Commit** `feat: vales con monto mensual que se renueva`.
