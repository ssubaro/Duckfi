# Pagos programados — plan de implementación (PR 2 de 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que sueldo, suscripciones y compras a meses sin intereses (MSI) se anoten solos cada fecha (o queden por confirmar), se vean en Inicio y en `/ajustes/pagos`, y que lo pendiente del periodo se reste de "Disponible hoy".

**Architecture:** dos tablas (`scheduled_payments`, `scheduled_occurrences`) con RLS solo de lectura para la app. Toda escritura pasa por RPC `security definer` que valida `auth.uid()`. `pg_cron` llama cada día a `generate_scheduled_occurrences(p_today)`, función idempotente que avanza un cursor `generated_through` por pago. La lógica de fechas, cuotas MSI y compromisos vive en `src/lib/domain/scheduled.ts` (pura) y se prueba contra la versión SQL con una prueba de paridad.

**Tech Stack:** Next.js 16 (Server Actions + Zod 4), Supabase (Postgres 17, `pg_cron` 1.6.4 ya precargado en local), Vitest, Playwright + axe.

**Spec:** `docs/specs/2026-12-08-registro-y-bienvenida-design.md` (sección "### 3. Pagos programados", Metas/Anti-metas, Pruebas, Entrega y Decisiones). Base: `docs/specs/2026-11-30-duckfi-design.md`. Formato tomado de `docs/plans/2026-12-08-registro-invitacion.md`.

## Global Constraints

- Rama `feat/pagos-programados` (ya existe, desde `dev`). PR a `dev` con la plantilla y la sección "Asistencia de IA". No cambiar de rama.
- TDD: cada tarea empieza por la prueba que falla. Commits convencionales. Código en inglés, textos de UI y docs en español. Botones táctiles ≥ 44 px.
- Montos en centavos (`bigint` en BD, `number` en TS); zona `America/Mexico_City`; moneda MXN. Quincena = días 1–15 y 16–fin de mes.
- La llave secreta nunca en `src/`. Toda tabla con `user_id uuid not null default auth.uid() references auth.users (id) on delete cascade` y RLS.
- Dominio puro (`src/lib/domain/scheduled.ts`) con cobertura ≥ 80% (`npm run test:cov`).
- **Entorno compartido:** otro agente usa el mismo Supabase local. Ninguna tarea corre `db:reset`, `db:stop` ni `db:start`. Las migraciones se aplican con `npx supabase migration up`; si falla, el implementador se detiene y avisa al orquestador, que la aplica. No regenerar `database.types.ts`: se edita a mano.
- Migraciones nuevas (después de `20261209090000_registro_invitacion.sql`): `supabase/migrations/20261210090000_pagos_programados.sql` (Task 3) y `supabase/migrations/20261210090100_pagos_programados_rpc.sql` (Task 4).
- Cron: nombre `duckfi-generate-scheduled`, expresión `0 12 * * *` (06:00 CDMX = 12:00 UTC; México ya no usa horario de verano).
- Los e2e no los corre un subagente: los corre el orquestador (Task 10).
- Mensajes de error de RPC (campo `message`, códigos estables que las Server Actions traducen): `occurrence_not_found`, `occurrence_not_pending`, `payment_not_found`, `payment_has_paid`, `start_in_past`.
- Texto del aviso MSI, exacto: `Ojo: tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.`

## Interfaces y dependencias entre tareas

| Tarea | Depende de | Toca migraciones | Se puede repartir |
| --- | --- | --- | --- |
| 1 Dominio: fechas y MSI | — | no | Ola 1 |
| 2 Dominio: compromisos y próximos | 1 | no | Ola 2 |
| 3 Migración A: tablas, generación, cron | — | **sí** (`…090000`) | Ola 1 |
| 4 Migración B: RPC y trigger de borrado | 3 | **sí** (`…090100`) | Ola 2 |
| 5 Validación y Server Actions | 4 (tipos y nombres de RPC) | no | Ola 3 |
| 6 Capa de datos y paridad SQL/TS | 1, 2, 4 | no | Ola 3 |
| 7 Inicio: "Por pagar" y "Disponible hoy" | 2, 5, 6 | no | Ola 4 |
| 8 `/ajustes/pagos` | 5, 6 | no | Ola 4 |
| 9 Etiqueta AUTO en Movimientos | — | no | Ola 1 |
| 10 Seed, e2e + axe, docs y PR | 7, 8, 9 | no | Ola 5 (orquestador) |

Ola 1 (en paralelo): 1, 3, 9. Ola 2: 2 y 4. Ola 3: 5 y 6. Ola 4: 7 y 8. Ola 5: 10. Solo 3 y 4 tocan `supabase/migrations/`; 3 y 4 son secuenciales entre sí y ambas editan `src/lib/supabase/database.types.ts` (3 las tablas; 4 las funciones): no ejecutarlas a la vez.

Contratos compartidos (los que cruzan tareas):

- **Dominio (Task 1, `src/lib/domain/scheduled.ts`):**
  - `type PaymentKind = "income" | "expense"`, `type PaymentType = "salary" | "subscription" | "installment" | "other"`, `type PaymentMode = "auto" | "manual"`, `type PaymentStatus = "active" | "paused" | "cancelled" | "finished"`, `type OccurrenceStatus = "pending" | "paid" | "skipped"`.
  - `occurrenceDates(days: readonly number[], from: LocalDate, to: LocalDate): LocalDate[]` (ambos extremos incluidos, ordenadas, sin repetir).
  - `installmentAmounts(totalCents: number, count: number): number[]` (longitud `count`, suman `totalCents`; el residuo va al último).
  - `installmentProgress(input: { total: number; paidBefore: number; paidCount: number }): { done: number; current: number; remaining: number; finished: boolean }` (`done = paidBefore + paidCount`, `current = min(total, done + 1)`).
- **Dominio (Task 2, mismo archivo):**
  - `interface SchedulablePayment { id: string; name: string; kind: PaymentKind; type: PaymentType; amountCents: number; days: readonly number[]; mode: PaymentMode; status: PaymentStatus; generatedThrough: LocalDate; isVoucherAccount: boolean; installment: { total: number; paidBefore: number; totalCents: number } | null }`
  - `interface ScheduledOccurrence { id: string; paymentId: string; dueDate: LocalDate; amountCents: number; status: OccurrenceStatus }`
  - `committedCents(input: { payments: readonly SchedulablePayment[]; occurrences: readonly ScheduledOccurrence[]; period: Period; today: LocalDate }): number`
  - `upcomingItems(input: { payments; occurrences; today: LocalDate; days?: number /* 7 */ }): UpcomingItem[]` con `interface UpcomingItem { key: string; paymentId: string; occurrenceId: string | null; name: string; kind: PaymentKind; amountCents: number; dueDate: LocalDate; mode: PaymentMode; actionable: boolean; overdue: boolean }`
- **SQL (Task 3):** `public.scheduled_due_dates(p_days smallint[], p_from date, p_to date) returns setof date` (immutable); `public.generate_scheduled_occurrences(p_today date, p_user_id uuid default null) returns integer` (ocurrencias creadas).
- **SQL (Task 4, todas `security definer`, `search_path = ''`, `grant execute … to authenticated`, `revoke … from public, anon`):**
  - `save_scheduled_payment(p_id uuid, p_name text, p_kind text, p_type text, p_amount_cents bigint, p_days smallint[], p_account_id uuid, p_category_id uuid, p_mode text, p_starts_on date, p_installments_total int, p_installments_paid_before int, p_total_cents bigint) returns uuid`
  - `pay_scheduled_occurrence(p_occurrence_id uuid, p_amount_cents bigint default null) returns jsonb` → `{"status":"paid"|"already_paid","transaction_id":"…"}`
  - `skip_scheduled_occurrence(p_occurrence_id uuid) returns void`
  - `pause_scheduled_payment(p_id uuid)`, `resume_scheduled_payment(p_id uuid)`, `cancel_scheduled_payment(p_id uuid)`, `delete_scheduled_payment(p_id uuid)` → `void`
- **Server Actions (Task 5, `src/app/(app)/ajustes/pagos/actions.ts`):** `savePayment`, `payOccurrence(occurrenceId: string, amountCents?: number)`, `skipOccurrence`, `pausePayment`, `resumePayment`, `cancelPayment`, `deletePayment`, todas devuelven `ActionResult` (`src/lib/action-result.ts`).
- **Datos (Task 6, `src/lib/data/scheduled.ts`):** `listScheduled(): Promise<{ payments: SchedulablePayment[]; occurrences: ScheduledOccurrence[]; rows: ScheduledPaymentRow[] }>`; `ScheduledPaymentRow` suma a `SchedulablePayment` los campos de pantalla (`accountId`, `categoryId`, `startsOn`, `paidCount`, `pendingCount`).

## Review Focus

1. **Cobro automático que falla** (cuenta de vales con rubro no permitido, o rubro archivado): la ocurrencia queda `pending` y el cron sigue con los demás pagos y usuarios; no aborta la corrida. Prueba en Task 3.
2. **Cron atrasado o repetido:** `p_today` anterior a `generated_through` no crea nada; correr dos veces el mismo día tampoco; tres días perdidos se recuperan en orden. Prueba en Task 3.
3. **Doble toque en "Ya lo pagué"** (dos llamadas en paralelo): un solo movimiento y la segunda responde `already_paid`. Prueba en Task 4.
4. **Borrar el movimiento de la última cuota de un MSI `finished`:** la cuota pasa a `skipped` y el MSI vuelve a `active` (la deuda sigue). Prueba en Task 4.
5. **Modo privado:** los montos de "Por pagar" y de `/ajustes/pagos` no viajan al cliente (solo `$■■■■`), y el campo de "otro monto" nunca se precarga. Pruebas en Tasks 7 y 8.

Otros bordes cubiertos dentro de las tareas: día 31 y febrero bisiesto (Task 1), un pago en cuenta de vales no resta de "Disponible hoy" (Task 2), un cobro automático futuro no cuenta dos veces cuando se anota (Task 2).

---

### Task 1: Dominio — fechas de ocurrencias y cuotas MSI

**Files:**
- Create: `src/lib/domain/scheduled.ts`, `src/lib/domain/scheduled.test.ts`

**Interfaces:**
- Produces: los tipos y las funciones `occurrenceDates`, `installmentAmounts`, `installmentProgress` de la sección de contratos. Reusa `LocalDate` de `src/lib/domain/period.ts`.

- [ ] **Step 1: Pruebas que fallan** en `scheduled.test.ts`:
  - `occurrenceDates([15], "2026-12-01", "2026-12-31")` → `["2026-12-15"]`.
  - Quincena: `occurrenceDates([15, 31], "2026-12-01", "2027-01-31")` → `["2026-12-15","2026-12-31","2027-01-15","2027-01-31"]`.
  - Día 31 en mes corto: `occurrenceDates([31], "2027-02-01", "2027-04-30")` → `["2027-02-28","2027-03-31","2027-04-30"]`.
  - Bisiesto: `occurrenceDates([29, 31], "2028-02-01", "2028-02-29")` → `["2028-02-29"]` (sin repetir).
  - `{30, 31}` en febrero 2027 → una sola fecha `2027-02-28`.
  - Rango parcial: `occurrenceDates([15, 31], "2026-12-16", "2026-12-31")` → `["2026-12-31"]`; `from > to` → `[]`.
  - Cruza año: `occurrenceDates([20], "2026-12-25", "2027-01-25")` → `["2027-01-20"]`.
  - `installmentAmounts(1000, 3)` → `[333, 333, 334]`; `installmentAmounts(120000, 12)` → doce veces `10000`; `installmentAmounts(1, 3)` → `[0, 0, 1]` (la validación impide este caso, la función no lo oculta); la suma siempre es el total (`it.each` con 5 casos).
  - `installmentProgress({ total: 12, paidBefore: 3, paidCount: 0 })` → `{ done: 3, current: 4, remaining: 9, finished: false }`; `{ total: 12, paidBefore: 3, paidCount: 9 }` → `{ done: 12, current: 12, remaining: 0, finished: true }`.
- [ ] **Step 2:** `npx vitest run src/lib/domain/scheduled.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar en `scheduled.ts`. `occurrenceDates` recorre mes a mes de `from` a `to`, cada día se recorta con `Math.min(day, díasDelMes)`, ordena y deduplica. `installmentAmounts`: base `Math.floor(total / count)`, el último recibe `total - base * (count - 1)`.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git add src/lib/domain/scheduled.ts src/lib/domain/scheduled.test.ts && git commit -m "feat: fechas de pagos programados y cuotas MSI"` (con la línea Co-Authored-By del sistema).

### Task 2: Dominio — compromisos del periodo y próximos pagos

**Files:**
- Modify: `src/lib/domain/scheduled.ts`, `src/lib/domain/scheduled.test.ts`

**Interfaces:**
- Consumes: `occurrenceDates`, `installmentAmounts`, `installmentProgress` (Task 1); `Period`, `LocalDate` de `period.ts`.
- Produces: `SchedulablePayment`, `ScheduledOccurrence`, `UpcomingItem`, `committedCents`, `upcomingItems` (ver contratos).

Reglas de `committedCents` (solo **gastos**, fuera cuentas de vales porque `freeRows` ya las saca de lo gastado):
1. Ocurrencias `pending` de gasto con `dueDate` dentro del periodo (de pagos en cualquier estado menos `cancelled`).
2. Más las fechas aún no generadas de pagos `active`: `occurrenceDates(days, generatedThrough + 1 día, period.end)`, limitadas a fechas `> generatedThrough`.
3. MSI: se proyectan como máximo `total - paidBefore - pagadas - pendientes` cuotas; la cuota que cierra el plazo vale el residuo de `installmentAmounts`.
4. Periodo cerrado (`period.end < today`) → 0.

- [ ] **Step 1: Pruebas que fallan:**
  - Pendiente en el periodo suma: una ocurrencia `pending` de $500 el 2026-12-10 en periodo 2026-12-01…15 → `50000`.
  - `skipped` y `paid` no suman; ingreso pendiente no suma; fuera del periodo no suma.
  - Proyección: pago `active` auto de $199 día 14, `generatedThrough = "2026-12-09"`, hoy 12-09, periodo 12-01…15 → `19900`; mismo pago con una ocurrencia ya `paid` del 12-14 → `0` (sin doble conteo).
  - Cron todavía no corrió hoy: `generatedThrough = "2026-12-08"`, pago día 9 → cuenta el cobro de hoy.
  - Pago `paused` y `cancelled` no proyectan; `paused` con ocurrencia `pending` sí suma; `cancelled` con `pending` no.
  - Sueldo `{15, 31}` (ingreso) → 0. Pago en cuenta de vales (`isVoucherAccount: true`) → 0.
  - MSI con residuo: `total 1000, n 3, paidBefore 0`, `amountCents 333`, una `paid`, una `pending` (333) en periodo, `generatedThrough` antes de la tercera fecha dentro del periodo → proyecta `334` (la última), no `333`.
  - MSI terminado de generar (`paidBefore + paid + pending == total`) → no proyecta más.
  - Periodo cerrado → 0.
  - `upcomingItems` (hoy 2026-12-09, 7 días): pendiente manual de gasto vencido el 12-07 → `{ actionable: true, overdue: true }`; pendiente manual que vence 12-09 → `actionable: true, overdue: false`; automático futuro 12-12 → `actionable: false, occurrenceId: null`; manual futuro 12-13 (aún sin generar) → `actionable: false`; a 8 días no aparece; ingreso automático no aparece; ingreso manual pendiente sí (`kind: "income"`); `skipped`/`paid` no aparecen; orden por `dueDate` y luego `name`.
- [ ] **Step 2:** `npx vitest run src/lib/domain/scheduled.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Para las cuotas ya pendientes cuenta ocurrencias del mismo `paymentId`; `paidCount` sale de las ocurrencias `paid`. Funciones auxiliares privadas en el mismo archivo.
- [ ] **Step 4:** Mismo comando → PASS; `npm run test:cov` (el archivo ≥ 80%); `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: compromisos del periodo y próximos pagos en el dominio"`.

### Task 3: Migración A — tablas, generación y cron

**Files:**
- Create: `supabase/migrations/20261210090000_pagos_programados.sql`
- Create: `tests/integration/scheduled-helpers.ts`, `tests/integration/scheduled-schema.test.ts`, `tests/integration/scheduled-generate.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (agregar a mano `scheduled_payments`, `scheduled_occurrences`, y las dos funciones SQL)

**Interfaces:**
- Produces (SQL): tabla `scheduled_payments` con las columnas del spec más `generated_through date not null` (cursor: última fecha ya generada) y `unique (id, user_id)`; tabla `scheduled_occurrences`; `scheduled_due_dates`; `generate_scheduled_occurrences`; trabajo de cron `duckfi-generate-scheduled`.
- Produces (TS, `scheduled-helpers.ts`): `seedPaymentBase(client): Promise<{ accountId; expenseCategoryId; incomeCategoryId }>`; `insertPayment(userId: string, overrides: Partial<PaymentRow>): Promise<string>` (INSERT directo con `postgres(inject("supabase").dbUrl)`, como el usuario dueño de la BD, con defaults: gasto manual `subscription`, $100, `days {10}`, `generated_through = starts_on - 1`); `generate(today: string, userId?: string): Promise<number>` (llama la función con la misma conexión).

- [ ] **Step 1: Pruebas que fallan.**
  - `scheduled-schema.test.ts` (usuarios con `createTestUser`):
    - `"A no ve pagos ni ocurrencias de B"` (select vacío) y `"la app no inserta ni actualiza directo"`: `insert` y `update` como `authenticated` → `error` no nulo (la política es solo `select`).
    - `"checks de scheduled_payments"` con `it.each` (INSERT directo; todos fallan con código `23514`): `days` vacío; tres días; día 0; día 32; días desordenados `{20,10}`; monto 0; `salary` con `kind expense`; `installment` sin `installments_total`; `installment` con dos días; `installment` con `installments_paid_before >= installments_total`; `subscription` con `installments_total` no nulo.
    - `"FK compuesta: no liga cuenta de otro usuario"` (`23503`).
    - `"el rubro debe ser del mismo tipo"` (`23514`) y `"cuenta Vales solo con sus rubros permitidos"` (mensaje empieza con `Vales solo para:`), reusando los triggers existentes.
    - `"transactions.source acepta scheduled y rechaza otros"`.
    - `"hay un trabajo de cron diario a las 12:00 UTC"`: `select schedule from cron.job where jobname = 'duckfi-generate-scheduled'` → `'0 12 * * *'`.
    - `"generate_scheduled_occurrences no se ejecuta desde la app"`: `client.rpc("generate_scheduled_occurrences", { p_today: "2026-12-09" })` como `authenticated` y como `anon` → `error` (permiso denegado).
    - `"RLS: toda tabla de public sigue con RLS"` ya lo cubre `rls.test.ts`; confirmar que sigue en verde.
  - `scheduled-generate.test.ts` (`today` = fechas fijas de 2027, usuario propio por prueba, `generate(today, userId)` siempre con `userId`):
    - `"auto: crea movimiento scheduled a las 09:00 locales y marca paid"`: `source = 'scheduled'`, `(occurred_at at time zone 'America/Mexico_City')::time = '09:00'`, `note = name`, `kind` del pago, ocurrencia `paid` con `transaction_id`.
    - `"manual: deja pending y no crea movimiento"`.
    - `"ingreso automático crea movimiento de ingreso"`.
    - `"idempotente: dos corridas el mismo día no duplican"` (1 ocurrencia, 1 movimiento, segunda llamada devuelve 0).
    - `"recupera días perdidos"`: `days {15,31}`, `generated_through = 2027-01-01`, `generate("2027-03-02")` → ocurrencias `2027-01-15, 2027-01-31, 2027-02-15, 2027-02-28`; `generated_through = 2027-03-02`.
    - `"p_today anterior al cursor no hace nada"` → devuelve 0.
    - `"pausado, cancelado y terminado no generan"`.
    - `"respeta starts_on futuro"`: `starts_on = 2027-03-10`, `generate("2027-03-05")` → 0; `generate("2027-03-10")` con `days {10}` → 1.
    - `"MSI termina"`: `total_cents 1000, installments_total 3, paid_before 1, mode auto, days {5}`; tras generar dos meses: montos `[333, 334]`, estado `finished`, y un tercer mes no crea nada.
    - `"MSI manual no pasa del plazo"`: `installments_total 3, paid_before 0`; tres meses → 3 `pending`; el cuarto mes → 0 nuevas; al marcar una `skipped` (UPDATE directo) y correr de nuevo → crea 1 (el plazo se alarga).
    - `"cobro automático que falla queda pending y la corrida sigue"` (Review Focus 1): cuenta Vales con un rubro permitido; el pago apunta al rubro permitido, luego se quita de `account_categories` por INSERT directo del cambio; el pago automático del usuario queda `pending` sin movimiento y un segundo pago (otro usuario) se genera normal en la misma corrida sin `p_user_id`.
    - `"p_user_id limita la corrida"`.
- [ ] **Step 2:** `npm run test:int -- scheduled` → FAIL.
- [ ] **Step 3: Migración** `20261210090000_pagos_programados.sql`, en este orden (aplicar `supabase-postgres-best-practices`: FKs indexadas, `(select auth.uid())` en políticas, `search_path = ''`, funciones `security definer` con revoke explícito):
  1. `alter table public.transactions drop constraint transactions_source_check, add constraint transactions_source_check check (source in ('web','api','scheduled')), add constraint transactions_id_user_id_key unique (id, user_id);` (verificar el nombre real del check con `\d transactions`; si es otro, ajustar).
  2. `create table public.scheduled_payments`: columnas del spec; `kind`/`type`/`mode`/`status` con `check … in (…)`; `amount_cents bigint not null check (amount_cents between 1 and 100000000)`; `days smallint[] not null check (cardinality(days) between 1 and 2 and days <@ array[1,2,…,31]::smallint[] and (cardinality(days) = 1 or days[1] < days[2]))`; `starts_on date not null default (now() at time zone 'America/Mexico_City')::date`; `generated_through date not null`; checks cruzados: `salary ⇒ kind = 'income'`, `subscription` e `installment ⇒ kind = 'expense'`; si `type = 'installment'`: `installments_total between 2 and 60`, `total_cents between 1 and 1000000000`, `installments_paid_before between 0 and installments_total - 1`, `cardinality(days) = 1`; si no: los tres campos MSI son null. FKs compuestas `(account_id, user_id)` → `accounts (id, user_id)` y `(category_id, user_id)` → `categories (id, user_id)` ambas `on delete restrict`. `unique (id, user_id)`. Índices: `(user_id, status)`, `account_id`, `category_id`.
  3. `create table public.scheduled_occurrences`: `scheduled_payment_id uuid not null`, FK compuesta `(scheduled_payment_id, user_id)` → `scheduled_payments (id, user_id)` `on delete cascade`; `due_date date not null`; `amount_cents bigint not null check (amount_cents >= 0)`; `status text not null default 'pending' check (status in ('pending','paid','skipped'))`; `transaction_id uuid`, FK `(transaction_id, user_id)` → `transactions (id, user_id)` `on delete set null (transaction_id)`; `check (status <> 'paid' or transaction_id is not null)` **no** (el `set null` lo rompería; el estado lo gobiernan el trigger de Task 4 y las RPC); `unique (scheduled_payment_id, due_date)`. Índices: `(user_id, status, due_date)` y parcial `(transaction_id) where transaction_id is not null`.
  4. RLS en ambas tablas con **una sola política `for select to authenticated using (user_id = (select auth.uid()))`**; `revoke insert, update, delete on … from authenticated, anon`. Las escrituras serán por RPC (Task 4).
  5. Triggers reutilizados en `scheduled_payments`: `before insert or update of account_id, category_id, kind` → `public.check_voucher_category()` y `public.check_transaction_kind()` (ambos solo leen `new.account_id/category_id/kind/user_id`, columnas que la tabla tiene).
  6. `scheduled_due_dates(p_days smallint[], p_from date, p_to date)`: `language sql immutable`, `search_path = ''`; por cada mes entre `p_from` y `p_to`, por cada día, `least(día, último día del mes)`; `distinct`, filtrado a `[p_from, p_to]`.
  7. `generate_scheduled_occurrences(p_today date, p_user_id uuid default null) returns integer`, `plpgsql security definer set search_path = ''`:
     - Recorre los pagos `status = 'active'` con `generated_through < p_today` (y `user_id = p_user_id` si viene) en orden estable, con `for update skip locked`.
     - Fechas: `scheduled_due_dates(days, greatest(generated_through + 1, starts_on), p_today)`.
     - Por fecha: `insert … on conflict (scheduled_payment_id, due_date) do nothing returning id`; si no devolvió fila, sigue. MSI: antes de insertar, si `paid_before + paid + pending >= installments_total` deja de generar; la cuota que cierra el plazo (`paid_before + paid + pending + 1 = total`) vale `total_cents - amount_cents * (total - 1)`, las demás `amount_cents`.
     - Modo `auto`: dentro de un sub-bloque `begin … exception when others then null; end` inserta el movimiento (`source 'scheduled'`, `occurred_at = (due_date + time '09:00') at time zone 'America/Mexico_City'`, `note = name`, `idempotency_key = 'sched:' || occurrence_id`, `user_id` explícito) y marca la ocurrencia `paid` con `transaction_id`; si falla, la ocurrencia queda `pending`.
     - Tras cada ocurrencia de un MSI, si `paid_before + paid >= total` → `status = 'finished'` y deja de generar.
     - Al terminar el pago: `generated_through = p_today`. Devuelve el total de ocurrencias creadas.
     - `revoke execute … from public, anon, authenticated`; `grant execute … to service_role`.
  8. `create extension if not exists pg_cron with schema pg_catalog;` y `select cron.schedule('duckfi-generate-scheduled', '0 12 * * *', $$select public.generate_scheduled_occurrences((now() at time zone 'America/Mexico_City')::date)$$);` (si el nombre ya existe, `cron.schedule` lo actualiza).
- [ ] **Step 4: Aplicar en local:** `npx supabase migration up`. Si falla o pide reinicio, parar y avisar al orquestador. En local ya está disponible y precargado `pg_cron` (verificado: `pg_available_extensions` lo lista y `shared_preload_libraries` lo incluye), así que no hace falta tocar `config.jsonc`. Las pruebas llaman la función directo con `p_today`: el cron real no hace falta para probarla.
- [ ] **Step 5:** `database.types.ts` a mano. `npm run test:int -- scheduled` → PASS; `npm run test:int` completo (anotar si persiste la falla conocida de `habits.test.ts`); `npm run typecheck`.
- [ ] **Step 6:** `git commit -m "feat(db): pagos programados, generación idempotente y cron diario"`.

### Task 4: Migración B — RPC de acciones y trigger de borrado

**Files:**
- Create: `supabase/migrations/20261210090100_pagos_programados_rpc.sql`
- Create: `tests/integration/scheduled-actions.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (agregar `Functions` de las 7 RPC)

**Interfaces:**
- Consumes: tablas y helpers de Task 3 (`scheduled-helpers.ts`: `seedPaymentBase`, `generate`).
- Produces: las 7 RPC de la sección de contratos y el trigger `scheduled_occurrences_on_transaction_delete`.

- [ ] **Step 1: Pruebas que fallan** (`client.rpc(...)` como usuario `authenticated`; `today = todayLocal()` de `src/lib/domain/period.ts`):
  - **save:** crear una suscripción devuelve `id`; `generated_through = max(starts_on - 1, hoy)` (hoy no se genera retroactivo); `starts_on` ayer → error `start_in_past`; MSI `total_cents 1000, installments_total 3` → `amount_cents = 333`; editar cambia monto/días/modo/cuenta/rubro y sube `generated_through` a `≥ hoy` sin tocar ocurrencias existentes; editar **no** cambia `kind`, `type` ni campos MSI (se ignoran); usuario B editando un pago de A → `payment_not_found`; cuenta de otro usuario → error de FK.
  - **pay:** crea el movimiento con `source 'web'`, fecha `due_date` 09:00 local y el monto pedido (o el guardado si `p_amount_cents` es null) y marca `paid`; `{"status":"paid"}`; llamarla otra vez → `{"status":"already_paid"}` con el mismo `transaction_id`; **dos llamadas en paralelo** (`Promise.all`) → un solo movimiento (Review Focus 3); sobre `skipped` → `occurrence_not_pending`; ocurrencia de otro usuario → `occurrence_not_found`; pagar la última cuota de un MSI lo marca `finished`; pagar con monto 0 → error.
  - **skip:** `pending → skipped`; repetirlo no falla; sobre `paid` → `occurrence_not_pending`.
  - **borrar movimiento:** borrar (como usuario, `from("transactions").delete()`) el movimiento de una ocurrencia `paid` → ocurrencia `skipped` con `transaction_id null`; borrar la última cuota de un MSI `finished` → ocurrencia `skipped` y pago `active` (Review Focus 4); editar el monto del movimiento deja la ocurrencia intacta.
  - **pause/resume:** pausado no genera (usa `generate`); `resume` pone `status active` y `generated_through = hoy`, de modo que `generate(hoy + 40 días)` no crea cobros de los días en pausa.
  - **cancel:** `cancelled`; sus ocurrencias `pending` pasan a `skipped`; los movimientos anotados siguen; no se puede reanudar (`resume` sobre `cancelled` → `payment_not_found`).
  - **delete:** sin ocurrencias `paid` se borra (y se van sus ocurrencias); con alguna `paid` → `payment_has_paid`, el pago y los movimientos siguen; ocurrencias solo `skipped` o `pending` permiten borrar.
  - **anon:** `rpc("pay_scheduled_occurrence")` sin sesión → error.
- [ ] **Step 2:** `npm run test:int -- scheduled-actions` → FAIL.
- [ ] **Step 3: Migración** (todas las funciones: `security definer`, `set search_path = ''`, primera línea `if (select auth.uid()) is null then raise exception …`, filtro `user_id = (select auth.uid())`, `revoke execute … from public, anon`, `grant execute … to authenticated`):
  1. `save_scheduled_payment`: alta (`p_id is null`) o edición. Alta: valida `starts_on >= hoy local` (`start_in_past`), calcula `amount_cents` de un MSI como `p_total_cents / p_installments_total` (división entera), `generated_through = greatest(starts_on - 1, hoy)`. Edición: solo `name, amount_cents (no MSI), days, account_id, category_id, mode`; `generated_through = greatest(generated_through, hoy)`; ignora el resto.
  2. `pay_scheduled_occurrence`: `select … for update` de la ocurrencia; `paid` → devuelve `already_paid`; `skipped` → `occurrence_not_pending`; crea el movimiento (fecha `due_date` 09:00 local, `source 'web'`, `idempotency_key = 'sched:' || id`), marca `paid`, y si es MSI y `paid_before + paid >= total` → `finished`. Monto: `coalesce(p_amount_cents, occurrence.amount_cents)`; debe ser `> 0`.
  3. `skip_scheduled_occurrence`, `pause_`, `resume_` (solo desde `paused`; fija `generated_through = hoy`), `cancel_` (a `cancelled` y sus `pending` a `skipped`), `delete_` (`payment_has_paid` si existe alguna `paid`).
  4. Trigger `before delete on public.transactions for each row` → `scheduled_occurrences_on_transaction_delete()` (`security definer`): marca `skipped` y `transaction_id = null` las ocurrencias con ese `transaction_id`; si el pago era MSI `finished`, lo pasa a `active`. Es `before delete` a propósito: el `set null` de la FK corre después y no debe ganarle.
- [ ] **Step 4:** `npx supabase migration up` (si falla, avisar al orquestador). `database.types.ts` a mano.
- [ ] **Step 5:** `npm run test:int -- scheduled` → PASS; `npm run test:int` completo; `npm run typecheck`.
- [ ] **Step 6:** `git commit -m "feat(db): acciones de pagos programados y borrado de movimiento a skipped"`.

### Task 5: Validación y Server Actions

**Files:**
- Create: `src/lib/validation/scheduled-payment.ts`, `src/lib/validation/scheduled-payment.test.ts`
- Create: `src/app/(app)/ajustes/pagos/actions.ts`, `src/app/(app)/ajustes/pagos/actions.test.ts`

**Interfaces:**
- Consumes: RPC de Task 4 (nombres y errores); `ActionResult`; el patrón de mocks de `src/app/(app)/ajustes/actions.test.ts`.
- Produces: `scheduledPaymentSchema` (Zod, unión por `type`), las 7 acciones de la sección de contratos.

- [ ] **Step 1: Pruebas que fallan.**
  - `scheduled-payment.test.ts`: válido sueldo quincenal `{ type: "salary", kind: "income", name: "Sueldo", amount: "12000", days: [15, 31], mode: "auto", accountId, categoryId, startsOn }` → `amountCents 1200000`. Errores con mensaje en español: nombre vacío → `Escribe un nombre`; monto 0 → `El monto debe ser mayor a 0`; sin días → `Elige al menos un día`; 3 días → `Máximo 2 días al mes`; día 32 → `Día inválido`; MSI con 2 días → `Un MSI se paga un solo día al mes`; MSI `meses` 1 o 61 → `De 2 a 60 meses`; MSI con `yaPagados >= meses` → `Los pagos hechos deben ser menos que los meses`; MSI sin total → `Escribe el total de la compra`; `startsOn` en el pasado (se compara con `today` inyectado) → `La fecha de inicio no puede ser pasada`; suscripción con `kind: income` → error.
  - `actions.test.ts` (mock de `createServerSupabase().rpc`): `savePayment` inválido → primer mensaje de Zod sin llamar a `rpc`; válido → `rpc("save_scheduled_payment", …)` con `p_days` como arreglo y `p_installments_*` nulos fuera de MSI; éxito → `revalidatePath` de `/`, `/ajustes/pagos`, `/movimientos`. Traducción de errores: `start_in_past` → `La fecha de inicio no puede ser pasada`; `occurrence_not_found` → `No encontramos ese pago`; `occurrence_not_pending` → `Ese pago ya se marcó como no pagado este mes`; `payment_has_paid` → `Ya tiene cobros anotados: cancélalo en lugar de borrarlo`; `23514` con mensaje `Vales solo para:` → el mismo mensaje; cualquier otro → `No se pudo guardar. Intenta de nuevo.`. `payOccurrence` con `already_paid` devuelve `{ ok: true }` (no es error). `id` no uuid → `No encontramos ese pago`.
- [ ] **Step 2:** `npx vitest run src/lib/validation/scheduled-payment.test.ts "src/app/(app)/ajustes/pagos"` → FAIL.
- [ ] **Step 3:** Implementar (`"use server"`; Zod 4 con `z.uuid()`; el monto llega en pesos como texto y se convierte con las utilidades de `src/lib/domain/money.ts`, igual que `transactionInputSchema`).
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: validación y acciones de pagos programados"`.

### Task 6: Capa de datos y paridad SQL/TS

**Files:**
- Create: `src/lib/data/scheduled-queries.ts`, `src/lib/data/scheduled.ts`, `src/lib/data/scheduled-view.ts`, `src/lib/data/scheduled-view.test.ts`
- Create: `tests/integration/scheduled-read.test.ts`, `tests/integration/scheduled-parity.test.ts`

**Interfaces:**
- Consumes: `SchedulablePayment`, `ScheduledOccurrence` (Task 2); tablas y RPC (Tasks 3–4); patrón de `vales.ts`/`vales-queries.ts` (`connection()` + cliente servidor).
- Produces: `listScheduled()` (ver contratos); `groupPayments(rows: ScheduledPaymentRow[]): { income: …[]; subscriptions: …[]; installments: …[] }`; `paymentSubtitle(row, hidden): string` ("Pago 4 de 12 · día 15", "Días 15 y 31 · automático"); `fetchScheduled(client)` en `scheduled-queries.ts`.

- [ ] **Step 1: Pruebas que fallan.**
  - `scheduled-view.test.ts`: `groupPayments` manda `kind income` a Ingresos, `installment` a MSI y el resto de gastos (incluye `other`) a Suscripciones; excluye `cancelled`; deja `paused` y `finished` dentro de su grupo; dentro de cada grupo, activos primero y luego por nombre. `paymentSubtitle` de un MSI con 3 hechas antes → `Pago 4 de 12 · día 15`; terminado → `12 de 12 · terminado`; pausado agrega `· en pausa`; con `hidden` no cambia el subtítulo (no lleva montos).
  - `scheduled-read.test.ts`: `fetchScheduled` como usuario con dos pagos (uno MSI) y ocurrencias devuelve `payments`/`occurrences`/`rows` con `isVoucherAccount` correcto (cuenta Vales vs Efectivo), `generatedThrough`, `installment: { total, paidBefore, totalCents }`, `paidCount`/`pendingCount`; otro usuario no ve nada.
  - `scheduled-parity.test.ts` (patrón de `period-parity.test.ts`): para 40 combinaciones (`days` de 1 y 2 valores incluidas 29, 30, 31; rangos que cruzan febrero normal y bisiesto y fin de año) `select * from public.scheduled_due_dates(...)` == `occurrenceDates(...)`.
- [ ] **Step 2:** `npx vitest run src/lib/data/scheduled-view.test.ts` y `npm run test:int -- scheduled-read scheduled-parity` → FAIL.
- [ ] **Step 3:** Implementar. `fetchScheduled` hace dos `select` (pagos con `accounts(type)`; ocurrencias con `due_date >= hoy - 62 días` y todas las `pending`) y los mapea. `listScheduled()` envuelve con `connection()` como `vales.ts`.
- [ ] **Step 4:** Mismos comandos → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: lectura de pagos programados y paridad de fechas SQL/TS"`.

### Task 7: Inicio — ventana "Por pagar" y "Disponible hoy"

**Files:**
- Create: `src/components/scheduled/PorPagarWindow.tsx`, `src/components/scheduled/PorPagarWindow.test.tsx`
- Modify: `src/lib/domain/layout.ts` (+ `layout.test.ts`) — agregar `"por_pagar"` a `INICIO_WINDOWS` en segunda posición (después de `habitos`)
- Modify: `src/lib/validation/layout.ts` si lista ids a mano (revisar)
- Modify: `src/app/(app)/InicioBoard.tsx` (título `por_pagar.dat`, prop `porPagar`, `omit` cuando es `null`), `src/app/(app)/page.tsx` (leer `listScheduled()`, calcular `committedCents`, armar la ventana)
- Test: `src/app/(app)/InicioBoard.test.tsx` (crear si no existe) o ampliar `InicioHero.test.tsx`

**Interfaces:**
- Consumes: `committedCents`, `upcomingItems` (Task 2); `listScheduled` (Task 6); `payOccurrence`, `skipOccurrence` (Task 5); `formatMXN(cents, { hidden })`.
- Produces: `PorPagarWindowProps = { items: PorPagarRow[]; windowProps? }` con `PorPagarRow = { key; occurrenceId: string | null; name; kind; amountLabel: string; dueLabel: string; overdue: boolean; actionable: boolean; mode }` (sin montos crudos).

- [ ] **Step 1: Pruebas que fallan.**
  - `layout.test.ts`: `INICIO_WINDOWS` contiene `por_pagar` y un layout guardado sin él lo recibe al final al normalizar.
  - `PorPagarWindow.test.tsx`: título `por_pagar.dat`; una fila de gasto manual vencido muestra `Hoy`/`Vencido` y los botones **YA LO PAGUÉ** y **NO ESTE MES** (≥ 44 px, `min-h-11`); un ingreso manual muestra **YA LO COBRÉ**; una fila automática futura no tiene botones y dice `AUTO`; al tocar YA LO PAGUÉ se abre una fila con un campo "Otro monto (opcional)" **vacío** y **CONFIRMAR** que llama `payOccurrence(id, undefined)`; con monto escrito llama `payOccurrence(id, cents)`; mientras la acción corre los botones quedan `disabled` (anti doble toque en cliente); sin pendientes ni próximos pero con pagos → texto `Nada por pagar en los próximos 7 días`; con `hidden` el `amountLabel` es `$■■■■` y en el HTML no aparece el monto real (Review Focus 5).
  - Prueba de servidor/vista en `InicioBoard`: sin ningún pago programado, la ventana se omite (`omit` incluye `por_pagar`).
- [ ] **Step 2:** `npx vitest run src/components/scheduled src/lib/domain/layout.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. En `page.tsx`: `committedCents({ payments, occurrences, period, today })` sustituye el `committedCents: 0` de `availableTodayCents`; `upcomingItems({ …, today })` → filas con `dueLabel` (`Hoy`, `Mañana`, `Vie 11 dic`; vencidos `Vencido · 7 dic`) y `amountLabel = formatMXN(cents, { hidden })`. Solo cuando `isCurrent`: en periodo cerrado no se muestran acciones ni se descuenta. El campo de otro monto convierte pesos a centavos con las utilidades de `money.ts`.
- [ ] **Step 4:** Mismo comando → PASS; `npm test`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: ventana Por pagar en Inicio y Disponible hoy descuenta compromisos"`.

### Task 8: `/ajustes/pagos`

**Files:**
- Create: `src/app/(app)/ajustes/pagos/page.tsx`, `src/app/(app)/ajustes/pagos/PaymentsEditor.tsx`, `src/app/(app)/ajustes/pagos/PaymentForm.tsx`, `src/app/(app)/ajustes/pagos/PaymentsEditor.test.tsx`
- Modify: `src/app/(app)/ajustes/page.tsx` (enlace `+ PAGO · EDITAR PAGOS PROGRAMADOS ›` en una ventana `pagos.dat`)

**Interfaces:**
- Consumes: `listScheduled`, `groupPayments`, `paymentSubtitle` (Task 6); `savePayment`, `pausePayment`, `resumePayment`, `cancelPayment`, `deletePayment` (Task 5); `listAccounts`, `listCategories`, `isPrivate`; patrón de `ajustes/cuentas/page.tsx` + `AccountsEditor.tsx` (en modo privado el monto no viaja y la etiqueta es `$■■■■`).
- Produces: pantalla `/ajustes/pagos`.

- [ ] **Step 1: Pruebas que fallan** (`PaymentsEditor.test.tsx`):
  - Tres grupos con encabezados `Ingresos`, `Suscripciones`, `Meses sin intereses`; un MSI muestra `Pago 4 de 12` y el aviso MSI exacto; pausado muestra `En pausa`.
  - **+ PAGO** abre el formulario con selector de tipo (Sueldo, Suscripción, MSI, Otro); elegir MSI muestra los campos total, meses, pagos ya hechos y un solo día; al elegir MSI aparece el aviso MSI antes de guardar; sueldo ofrece "cada quincena (15 y último)" = días `[15, 31]`, "una vez al mes" (un día) y "otros días" (dos días); `kind` se deriva del tipo (sueldo/otro-ingreso → ingreso).
  - Enviar válido llama `savePayment`; error del servidor se muestra en `role="alert"`.
  - Editar un pago existente no permite cambiar tipo ni los campos MSI (deshabilitados) y muestra "Los cambios aplican desde mañana".
  - **Pausar** ↔ **Reanudar**; **Cancelar** pide confirmación (`Cancelar este pago no borra lo ya anotado`); **Borrar** solo aparece si `paidCount === 0` (si no, solo Cancelar).
  - Privado: la fila lleva `$■■■■` y el campo monto de la edición llega vacío con `placeholder` (hay que reescribirlo); en el HTML no aparece el monto real (Review Focus 5).
  - Botones ≥ 44 px.
- [ ] **Step 2:** `npx vitest run "src/app/(app)/ajustes/pagos"` → FAIL.
- [ ] **Step 3:** Implementar con los componentes de `src/components/ui/` y `catalog-ui.tsx`. `page.tsx` con `Suspense` y `SettingsHeader title="Pagos programados"`. Elegir cuenta y rubro del mismo tipo: para gastos solo rubros de gasto; para cuentas Vales solo los rubros permitidos (ya viene en `listAccounts`/`account_categories`; si no está disponible, mostrar el error del trigger tal cual).
- [ ] **Step 4:** Mismo comando → PASS; `npm test`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: pantalla de pagos programados en Ajustes"`.

### Task 9: Etiqueta AUTO en Movimientos

**Files:**
- Modify: `src/lib/domain/transactions.ts:10` (`source: "web" | "api" | "scheduled"`), `src/lib/data/transactions-queries.ts:39` (mapear `scheduled`), `src/components/transactions/DayWindow.tsx:48`
- Test: `src/lib/domain/transactions.test.ts`, `src/components/transactions/DayWindow.test.tsx` (crear si no existe)

**Interfaces:**
- Produces: `TxRow.source` acepta `"scheduled"`. El filtro `iphone` no cambia (solo `api`).

- [ ] **Step 1: Pruebas que fallan:** un `TxRow` con `source: "scheduled"` renderiza la etiqueta `AUTO` (mismo estilo que `IPHONE`) y no `IPHONE`; con `source: "api"` sigue `IPHONE`; con `web` ninguna; `freeRows`/`totals` tratan `scheduled` igual que `web`; el filtro `iphone` no devuelve filas `scheduled`; el mapeo de `transactions-queries.ts` devuelve `"scheduled"` para `source = 'scheduled'`.
- [ ] **Step 2:** `npx vitest run src/lib/domain/transactions.test.ts src/components/transactions` → FAIL.
- [ ] **Step 3:** Implementar los tres cambios de una línea cada uno.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: etiqueta AUTO en movimientos anotados solos"`.

### Task 10: Seed, e2e + axe, documentación y PR

**Files:**
- Modify: `supabase/seeds/e2e.sql` (usuario `pagos@duckfi.test`, **no** en `seed.sql`)
- Modify: `tests/e2e/auth.ts` (`PAGOS_EMAIL`, `PAGOS_PASSWORD`, `loginAsPagos`)
- Create: `tests/e2e/pagos.spec.ts`
- Create: `docs/adr/0004-pagos-programados-con-pg-cron.md` (formato de `docs/adr/template.md`)
- Modify: `docs/setup/cloud.md`, `CLAUDE.md` (sección de comandos o Estructura: mención de `pg_cron` y `generate_scheduled_occurrences`), `docs/specs/2026-12-08-registro-y-bienvenida-design.md` (anotar las decisiones tomadas en este plan)

- [ ] **Step 1: Seed** (`d0c0f1d0-0000-4000-8000-000000000004`, contraseña `prefs-duckfi-local`, con `set local duckfi.skip_defaults = 'on'` y `onboarded_at = now()` como los otros bloques): cuenta Efectivo (default), cuenta Débito, rubros Comida/Otros/Suscripciones/Sueldo; presupuesto de la quincena `period_budget_cents = 1000000`; pagos: "Netflix" suscripción **manual**, día de hoy, con ocurrencia `pending` de hoy ($199); "Spotify" suscripción **automática** día dentro de 3 días (sin ocurrencia aún); "Tele Liverpool" MSI total $12,000, 12 meses, 3 hechas antes, manual, con una ocurrencia `pending` vencida hace 2 días; "Sueldo" automático `{15, 31}` con un movimiento `scheduled` ya anotado y su ocurrencia `paid`. Todas las fechas relativas a `(now() at time zone 'America/Mexico_City')::date`. Nota en el seed: lo muta solo `pagos.spec.ts`.
- [ ] **Step 2: E2E que falla** (`pagos.spec.ts`, en serie, patrón de `vales.spec.ts`; avisar al orquestador antes de correrlo):
  - `"Inicio: Por pagar lista lo pendiente y Ya lo pagué no mueve Disponible hoy"`: leer el texto de "Disponible hoy"; tocar YA LO PAGUÉ en Netflix y CONFIRMAR; la fila desaparece y "Disponible hoy" queda igual (pendiente pasó a gastado sin doble conteo).
  - `"No este mes saca la cuota de Por pagar"` con la cuota MSI vencida.
  - `"Movimientos: lo anotado solo lleva AUTO"` (el sueldo del seed) y el movimiento recién pagado a mano no lleva AUTO.
  - `"/ajustes/pagos: grupos, Pago 4 de 12 y aviso MSI"`; alta de una suscripción nueva con nombre único (`E2E-${randomUUID()}`), pausarla, reanudarla, cancelarla (limpiar en `finally`); borrar solo disponible sin cobros.
  - axe sin violaciones en Inicio y `/ajustes/pagos`, claro y oscuro (como `registro.spec.ts`).
  - Modo privado: con `private_on_open` el monto de Netflix no está en el HTML (`$■■■■`).
- [ ] **Step 3:** `npx playwright test tests/e2e/pagos.spec.ts` → primero FAIL sin Tasks 7–9; PASS con todo. Correr también `inicio.spec.ts`, `transactions.spec.ts`, `ajustes.spec.ts` y `vales.spec.ts` (tocan Inicio/Movimientos/Ajustes). Re-aplicar el seed al Supabase local sin `db:reset`: `psql`/`postgres` con el bloque nuevo del usuario (pedir al orquestador si no hay acceso).
- [ ] **Step 4: Docs.**
  - **ADR 0004:** contexto (cobros que deben anotarse aunque no se abra la app), decisión (una tabla de pagos + ocurrencias, `pg_cron` diario 06:00 CDMX con cursor `generated_through`, escritura solo por RPC), alternativas (tres tablas del spec base; generar al abrir la app; Vercel cron), consecuencias (si el cron falla no hay aviso; `p_today` permite recuperar días; sin horario de verano en México).
  - **`cloud.md`:** activar la extensión `pg_cron` (Database › Extensions) en qa y prod antes del deploy, comprobar `select jobname, schedule, active from cron.job;` y revisar `cron.job_run_details`; cómo correr a mano `select public.generate_scheduled_occurrences((now() at time zone 'America/Mexico_City')::date);` desde el SQL Editor.
  - **`CLAUDE.md`:** una línea bajo Edge Functions/BD: la generación diaria corre en `pg_cron`; en pruebas se llama la función con `p_today`, sin esperar al cron.
- [ ] **Step 5: Verificación final:** `npm run typecheck && npm run lint && npm test && npm run test:cov && npm run test:int` y los e2e tocados. Pegar el resultado en el PR.
- [ ] **Step 6:** `git commit -m "test: seed y e2e de pagos programados; docs: ADR 0004 y guía de nube"`; el orquestador hace `git push -u origin feat/pagos-programados` y `gh pr create --base dev` con la plantilla y "Asistencia de IA". Dejar anotado en el PR que el despliegue exige habilitar `pg_cron` en qa y prod.

---

## Decisiones abiertas

Cada una trae mi recomendación; el plan ya la usa.

1. **Pago creado hoy cuyo día cae hoy.** El spec dice `starts_on` default hoy y "editar/empezar nunca genera cobros de días pasados". **Recomendación:** la alta fija `generated_through = max(starts_on - 1, hoy)`: el cobro de hoy no se genera; el primero es mañana o la fecha futura elegida. Si el usuario quiere el de hoy, lo anota a mano. Alternativa: generarlo al instante en la alta (riesgo: cargo automático inesperado y doble conteo en MSI con "ya pagados").
2. **Fecha del movimiento al tocar "Ya lo pagué".** **Recomendación:** `due_date` a las 09:00 locales (igual que el automático), para que lo comprometido y lo gastado caigan en el mismo periodo. Alternativa: `now()`, más literal pero una cuota de la quincena anterior movería gasto al periodo siguiente.
3. **Pagos en cuenta de vales y "Disponible hoy".** `freeRows` ya saca los vales de lo gastado. **Recomendación:** `committedCents` también los excluye, para no restar dos veces lo que no es dinero libre.
4. **Cobro automático que falla** (rubro de vales ya no permitido, etc.). **Recomendación:** queda `pending` (se vuelve manual para esa fecha), sin abortar la corrida. No hay aviso al usuario hasta F5 (avisos push).
5. **Cancelar y ocurrencias `pending`.** Las ocurrencias solo se generan hasta hoy, así que no hay "futuras" `pending`. **Recomendación:** cancelar pasa todas sus `pending` a `skipped`; pausar las deja (siguen pendientes de confirmar o saltar).
6. **Ingresos en "Por pagar".** El spec habla de pagos. **Recomendación:** mostrar gastos y solo los ingresos manuales pendientes (botón "Ya lo cobré"); un sueldo automático no aparece. Los ingresos nunca suman a "Disponible hoy" (spec).
7. **Escritura solo por RPC.** El spec pide "Server Actions vía RPC con RLS". **Recomendación:** ambas tablas con política solo `select` y todas las escrituras en RPC `security definer` que validan `auth.uid()`, para que nadie rompa las invariantes (ocurrencia `paid` sin movimiento, cursor manipulado). Sigue cumpliendo "RLS `user_id = auth.uid()`".
8. **Grupo de un gasto de tipo `other`.** **Recomendación:** va en "Suscripciones". Los ingresos (`salary` y otros) en "Ingresos".
9. **Editar un MSI.** **Recomendación:** solo nombre, día, modo, cuenta y rubro; monto total, meses y pagos previos son inmutables (para cambiarlos se cancela y se crea otro), porque cambiarlos reescribe el residuo del último pago.
10. **`pg_cron` en la nube.** **Recomendación:** dejar `create extension if not exists pg_cron` en la migración y documentar en `cloud.md` que se habilite en el dashboard antes del primer deploy a qa y prod; sin tarjeta, plan Free lo permite. Si `db-migrate.yml` falla por permisos, habilitarla a mano y reintentar.
11. **Topes de validación.** Monto de un cobro ≤ $1,000,000; total de un MSI ≤ $10,000,000 y 2 a 60 meses (mismos órdenes de magnitud que el tope del presupuesto). Revisables.
12. **Posición de `por_pagar` en el layout por defecto.** **Recomendación:** segunda ventana (tras `habitos`) para cuentas nuevas; los layouts guardados la reciben al final por `normalizeLayout`.
13. **Sin aviso si el cron no corre.** **Recomendación:** aceptar en este PR (el cursor recupera los días al volver a correr); el monitoreo queda para F5 junto con los avisos.
