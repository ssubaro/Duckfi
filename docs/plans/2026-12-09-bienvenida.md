# Bienvenida — plan de implementación (PR 3 de 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que una cuenta recién registrada pase por `/bienvenida` (7 pasos opcionales: categorías → sueldo → vales → MSI → suscripciones → privacidad → presupuesto) y llegue a Inicio sabiendo con cuánto cuenta y qué tiene comprometido.

**Architecture:** una sola RPC (`apply_category_template`, `security invoker`) aplica la plantilla de categorías en una transacción. Todo lo demás reutiliza lo que ya existe: `savePayment` (PR 2) para sueldo, MSI y suscripciones; `createAccount` para Vales; `updatePreferences` y `updatePeriodBudget` para privacidad y presupuesto. Una columna nueva `profiles.onboarding_step` guarda el paso para que recargar no duplique sueldo ni suscripciones. Las plantillas y el presupuesto sugerido son dominio puro. La guardia que manda a `/bienvenida` mientras `onboarded_at` sea null vive en un helper de servidor usado por los layouts/páginas (no en el proxy, que no consulta la BD).

**Tech Stack:** Next.js 16 (App Router, Server Actions + Zod 4), Supabase (Postgres 17), Vitest + Testing Library, Playwright + axe.

**Spec:** `docs/specs/2026-12-08-registro-y-bienvenida-design.md` (sección "### 4. Bienvenida" con su tabla de pasos 0–6 y plantillas; Metas/Anti-metas; Pruebas; Entrega; "Decisiones tomadas por el diseño" y "Decisiones del plan del PR 2"). Base: `docs/specs/2026-11-30-duckfi-design.md` (§6 tokens). Formato tomado de `docs/plans/2026-12-09-pagos-programados.md`.

## Global Constraints

- Se construye **encima de la rama `feat/pagos-programados`** (PR 2). No cambiar de rama. Rama propia del PR 3: `feat/bienvenida` desde ahí (la crea el orquestador); PR a `dev` cuando el PR 2 ya esté en `dev` (si no, apilado sobre el PR 2). PR con la sección "Asistencia de IA".
- Leer `AGENTS.md` y `node_modules/next/dist/docs/` antes de escribir código de Next (Next 16: `redirect`, layouts, Server Actions, streaming).
- TDD: cada tarea empieza por la prueba que falla. Commits convencionales. Código en inglés, textos de UI y docs en español. Botones táctiles ≥ 44 px (`min-h-11`). Tokens y fuentes del spec §6 (Space Grotesk UI, Space Mono etiquetas/barras de título, DotGothic16 solo números grandes).
- Montos en centavos; zona `America/Mexico_City`; moneda MXN. Quincena = días 1–15 y 16–fin de mes.
- La llave secreta nunca en `src/`. RLS en toda tabla; `profiles` ya la tiene.
- Dominio puro (`src/lib/domain/welcome.ts`, `welcome-budget.ts`) con cobertura ≥ 80% (`npm run test:cov`).
- **Entorno compartido:** ninguna tarea corre `db:reset`, `db:stop` ni `db:start`. La migración se aplica con `npx supabase migration up`; si falla, el implementador se detiene y avisa al orquestador. No regenerar `database.types.ts`: se edita a mano. Los e2e no los corre un subagente: los corre el orquestador (Task 13).
- Migración nueva (posterior a `20261210090100_pagos_programados_rpc.sql`): `supabase/migrations/20261211090000_bienvenida.sql` (Task 3, la única).
- Reglas del spec que no se tocan: el paso 0 va primero; "Saltar" en cada paso; barra de progreso; al terminar o saltar el último, `onboarded_at = now()` y va a Inicio; no hay "Volver a ver la bienvenida"; el presupuesto sugerido no descuenta vales; el presupuesto es el tope total (pagos fijos incluidos); "de la quincena" = ingreso fijo mensual ÷ 2; ahorro 10%.
- Plantillas (nombres exactos, orden = colores 0→5):
  - **Básica** (recomendada, marcada por defecto): gastos Comida, Transporte, Casa, Salud, Salidas, Otros; ingresos Sueldo, Extras.
  - **Hogar y familia**: Súper, Comida fuera, Casa, Hijos y escuela, Transporte, Otros; ingresos Sueldo, Extras.
  - **Joven independiente**: Comida, Transporte, Salidas, Suscripciones, Ropa y cuidado, Otros; ingresos Sueldo, Extras.
  - **Crear mis categorías**: gastos Comida, Otros (+ las que agregue, máx. 6 en total); ingresos Sueldo.
- Texto del aviso MSI, exacto (componente `MsiNotice` ya existe en `src/app/(app)/ajustes/pagos/PaymentForm.tsx`): `Ojo: tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.`
- Textos del paso de presupuesto, exactos: `De esto, $X ya van a tus pagos fijos` y `Es todo lo que puedes gastar cada quincena; tus pagos fijos se descuentan solos`.
- Errores estables de la RPC de plantilla (campo `message`): `invalid_template`.

## Interfaces y dependencias entre tareas

| Tarea | Depende de | Toca migraciones / `database.types.ts` | Ola |
| --- | --- | --- | --- |
| 1 Dominio: plantillas, pasos y utilidades | — | no | 1 |
| 2 Dominio: presupuesto sugerido | — | no | 1 |
| 3 Migración: RPC de plantilla + `onboarding_step` | — | **sí** (`…20261211090000`, `database.types.ts`) | 1 |
| 4 Guardia de bienvenida y redirección tras registro | — | no | 1 |
| 5 Validación y Server Actions de bienvenida | 1, 3 | no | 2 |
| 6 Armazón del asistente (marco, progreso, contexto) | 1, 5 | no | 3 |
| 7 Paso 0: categorías | 1, 5, 6 | no | 4 |
| 8 Paso 1: sueldo | 5, 6 | no | 4 |
| 9 Paso 2: vales | 1, 6 | no | 4 |
| 10 Paso 3: meses sin intereses | 1, 5, 6 | no | 4 |
| 11 Paso 4: suscripciones | 1, 5, 6 | no | 4 |
| 12 Pasos 5 y 6: privacidad y presupuesto | 2, 6 | no | 4 |
| 13 Página `/bienvenida`, e2e + axe, docs y PR | 4, 7–12 | no | 5 (orquestador) |

Ola 1 en paralelo: 1, 2, 3, 4 (archivos disjuntos; solo 3 toca migraciones y tipos). Ola 2: 5. Ola 3: 6. Ola 4 en paralelo: 7–12 (cada una crea sus propios archivos bajo `src/app/bienvenida/steps/`; ninguna edita archivos de otra). Ola 5: 13. Solo la Task 3 toca `supabase/migrations/` y `database.types.ts`.

**Contratos compartidos** (los que cruzan tareas):

- **Dominio (Task 1, `src/lib/domain/welcome.ts`):**
  - `type TemplateId = "basic" | "home" | "young" | "custom"`; `interface CategoryTemplate { id: TemplateId; title: string; audience: string; recommended: boolean; expenses: readonly string[]; incomes: readonly string[] }`; `CATEGORY_TEMPLATES: readonly CategoryTemplate[]` (en el orden de la tabla); `DEFAULT_TEMPLATE_ID: TemplateId` (`"basic"`); `MAX_EXPENSE_CATEGORIES = 6`; `PROTECTED_EXPENSE = "Otros"`.
  - `normalizeTemplateNames(input: { expenses: readonly string[]; incomes: readonly string[] }): { ok: true; expenses: string[]; incomes: string[] } | { ok: false; error: string }` (recorta espacios; 1–40 caracteres; sin repetidos sin importar mayúsculas; gastos 1–6 y deben incluir "Otros"; ingresos 1–6).
  - `pickCategoryId(categories: readonly { id: string; name: string; kind: "income" | "expense"; archived: boolean }[], kind: "income" | "expense", preferredNames: readonly string[]): string | null` (primer nombre preferido que exista, sin importar mayúsculas, no archivado; si ninguno, la primera no archivada del tipo; si no hay, `null`).
  - `defaultVoucherCategoryIds(categories): string[]` (rubros de gasto no archivados llamados Comida, Súper o Comida fuera).
  - `SUBSCRIPTION_SUGGESTIONS: readonly string[]` = `["Netflix", "Spotify", "Disney+", "Amazon Prime", "Gimnasio", "Teléfono"]`.
  - `WELCOME_STEPS: readonly { id: "categorias" | "sueldo" | "vales" | "msi" | "suscripciones" | "privacidad" | "presupuesto"; title: string }[]` (7, en ese orden; el índice es el paso 0–6) y `WELCOME_STEP_COUNT = 7`.
- **Dominio (Task 2, `src/lib/domain/welcome-budget.ts`):**
  - `SAVINGS_PERCENT = 10`.
  - `fixedMonthlyCents(payments: readonly SchedulablePayment[], kind: "income" | "expense"): number` (suma `amountCents * days.length` de pagos `active` de ese `kind` y fuera de cuentas de vales).
  - `suggestBudgetCents(monthlyIncomeCents: number): number | null` (`ingreso ÷ 2 − 10%`, redondeado hacia abajo a múltiplos de $100; `null` si el ingreso es 0 o el resultado sería 0; tope $1,000,000 = `100_000_000`).
  - `fixedPerPeriodCents(monthlyCents: number): number` (÷ 2, hacia abajo).
- **SQL (Task 3):** `public.apply_category_template(p_expenses text[], p_incomes text[]) returns void` (`security invoker`, `search_path = ''`, `grant execute … to authenticated`, `revoke … from public, anon`); columna `profiles.onboarding_step smallint not null default 0 check (onboarding_step between 0 and 7)`.
- **Server Actions (Task 5, `src/app/bienvenida/actions.ts`, `"use server"`):**
  - `applyCategoryTemplate(input: unknown): Promise<ActionResult>` (`{ expenses: string[]; incomes: string[] }`).
  - `ensureWelcomeAccount(input: unknown): Promise<EnsureAccountResult>` con `type EnsureAccountResult = { ok: true; accountId: string } | { ok: false; error: string }`; entrada `{ name: string; type: "debit" | "credit" }`; reutiliza una cuenta no archivada del mismo nombre (sin importar mayúsculas) y tipo; si no, la crea con `save_account`.
  - `advanceOnboarding(step: number): Promise<ActionResult>` (monótono: solo sube `onboarding_step`; solo si `onboarded_at` es null).
  - `finishOnboarding(): Promise<ActionResult>` (marca `onboarded_at = now()` si es null y hace `redirect("/")`).
- **Guardia (Task 4):** `src/lib/data/onboarding.ts` exporta `requireOnboarded(): Promise<void>` (redirige a `/bienvenida` si `onboarded_at` es null) y `redirectIfOnboarded(): Promise<void>` (redirige a `/` si ya la vio).
- **Armazón (Task 6, `src/app/bienvenida/`):** `WelcomeWizard` (cliente) recibe `{ initialStep: number; views: ReactNode[] }` (una vista por paso, armadas por la página con componentes de paso y sus props). `StepFrame({ stepIndex, title, children, onSkipLabel? })`: barra de progreso, título, **SALTAR** y área de error. Hook `useWelcome(): { next: () => Promise<void>; skip: () => Promise<void>; isLast: boolean; step: number }`: `next()` avanza con `advanceOnboarding(step + 1)` y `router.refresh()` (para que los pasos siguientes vean datos nuevos); en el último paso llama `finishOnboarding()`. `skip()` hace lo mismo sin crear nada. Componentes compartidos en `src/app/bienvenida/fields.tsx`: `AmountField`, `DayField`, `AccountSelect`, `CategorySelect`, `StepButton` (todos ≥ 44 px).
- **Pasos (Tasks 7–12, `src/app/bienvenida/steps/`):** `CategoriesStep`, `SalaryStep`, `VouchersStep`, `InstallmentsStep`, `SubscriptionsStep`, `PrivacyStep`, `BudgetStep`. Props mínimas serializables (listas de `{ id, name, ... }`); cada uno llama `useWelcome().next()` al terminar y `skip()` en SALTAR.

## Review Focus

1. **Recargar o reintentar a medio camino no duplica:** `onboarding_step` guarda el paso (la página reanuda ahí) y `ensureWelcomeAccount` reutiliza la cuenta del mismo nombre y tipo. Pruebas en Tasks 3 y 5.
2. **Aplicar la plantilla dos veces (doble toque) o con movimientos ya registrados:** sin duplicados; con movimientos solo agrega los que faltan y no borra ni cambia ids de rubros en uso. Pruebas en Task 3.
3. **Guardia en las dos direcciones:** sin `onboarded_at`, `/`, `/nuevo`, `/movimientos`, `/ajustes` mandan a `/bienvenida`; con `onboarded_at`, `/bienvenida` manda a Inicio; sin sesión sigue yendo a `/login`. La captura del Atajo (API) no se ve afectada. Pruebas en Tasks 4 y 13.
4. **Saltar todo:** la persona termina con Efectivo, Comida, Otros y Sueldo, sin pagos programados y sin presupuesto (`period_budget_cents` null). Prueba e2e en Task 13.
5. **Nombres de rubros editados:** vacíos, repetidos con otra mayúscula, de más de 40 caracteres, más de 6 de gasto o sin "Otros" se rechazan en el cliente, en Zod y en la RPC. Pruebas en Tasks 1, 3, 5 y 7.

Otros bordes cubiertos dentro de las tareas: sueldo mensual deja una quincena con presupuesto sensato (Task 2); pagos fijos mayores que el sugerido avisan sin bloquear (Tasks 2 y 12); cuenta Vales y sueldo nunca se cuentan como "pago fijo" libre (Task 2); sin sueldo no hay sugerencia y el campo queda vacío (Tasks 2 y 12).

---

### Task 1: Dominio — plantillas, pasos y utilidades

**Files:**
- Create: `src/lib/domain/welcome.ts`, `src/lib/domain/welcome.test.ts`

**Interfaces:**
- Produces: todo lo listado bajo "Dominio (Task 1)". Reusa `CATEGORY_COLORS` de `src/lib/domain/categories.ts`.

- [ ] **Step 1: Pruebas que fallan** en `welcome.test.ts`:
  - `CATEGORY_TEMPLATES` tiene 4 plantillas con los ids `basic, home, young, custom` en ese orden; solo `basic` es `recommended` y `DEFAULT_TEMPLATE_ID` es `"basic"`.
  - Para toda plantilla: gastos ≤ `CATEGORY_COLORS` (6), ingresos ≤ 6, sin nombres repetidos (sin importar mayúsculas), "Otros" presente en gastos, longitud de cada nombre 1–40; y pasan `normalizeTemplateNames`.
  - Contenido exacto de `basic` (`["Comida","Transporte","Casa","Salud","Salidas","Otros"]` / `["Sueldo","Extras"]`) y de `custom` (`["Comida","Otros"]` / `["Sueldo"]`).
  - `normalizeTemplateNames`: recorta (`" Comida "` → `"Comida"`); vacío tras recortar → error `Escribe un nombre para cada rubro`; repetido (`"comida"` y `"Comida"`) → error `Hay rubros repetidos`; 41 caracteres → error `Máximo 40 caracteres`; 7 gastos → error `Máximo 6 rubros de gasto`; gastos sin "Otros" → error `Deja el rubro Otros`; 0 ingresos → error `Deja al menos un rubro de ingreso`; 7 ingresos → error `Máximo 6 rubros de ingreso`.
  - `pickCategoryId`: prefiere el primer nombre de la lista aunque venga después en el catálogo; ignora archivadas; sin coincidencia devuelve la primera no archivada del tipo; sin rubros del tipo devuelve `null`.
  - `defaultVoucherCategoryIds` con Básica (`Comida`…) → solo Comida; con Hogar → Súper y Comida fuera; con Joven → Comida; sin ninguno → `[]`.
  - `WELCOME_STEPS` tiene 7 ids en el orden del contrato y `WELCOME_STEP_COUNT === 7`; `SUBSCRIPTION_SUGGESTIONS` tiene los 6 nombres exactos.
- [ ] **Step 2:** `npx vitest run src/lib/domain/welcome.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `welcome.ts` con las firmas del contrato. Los mensajes de error son los de arriba, tal cual.
- [ ] **Step 4:** Mismo comando → PASS; `npm run test:cov` (archivo ≥ 80%); `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git add src/lib/domain/welcome.ts src/lib/domain/welcome.test.ts && git commit -m "feat: plantillas de categorías y pasos de la bienvenida en el dominio"` (con la línea Co-Authored-By del sistema).

### Task 2: Dominio — presupuesto sugerido

**Files:**
- Create: `src/lib/domain/welcome-budget.ts`, `src/lib/domain/welcome-budget.test.ts`

**Interfaces:**
- Consumes: `SchedulablePayment` de `src/lib/domain/scheduled.ts` (campos `kind`, `status`, `amountCents`, `days`, `isVoucherAccount`).
- Produces: `SAVINGS_PERCENT`, `fixedMonthlyCents`, `suggestBudgetCents`, `fixedPerPeriodCents` (ver contrato).

- [ ] **Step 1: Pruebas que fallan:**
  - `fixedMonthlyCents`: sueldo `{15, 31}` de $10,000 (`1000000`) → `2000000`; sueldo de un día de $15,000 → `1500000`; un MSI de un día de $1,000 → `100000`; pagos `paused`, `cancelled` y `finished` no cuentan; `isVoucherAccount: true` no cuenta; el filtro por `kind` separa ingresos de gastos.
  - `suggestBudgetCents`: `2000000` ($20,000 al mes) → `900000` ($9,000); `1500000` → `670000` ($6,750 baja a $6,700); `0` → `null`; `10000` ($100 al mes → $45 → 0) → `null`; `1_000_000_000` ($10,000,000) → `100000000` (tope).
  - `fixedPerPeriodCents(100000)` → `50000`; `(100001)` → `50000`.
  - Pagos fijos mayores que lo sugerido no lanzan error (la función solo devuelve números; la advertencia es de UI, Task 12).
- [ ] **Step 2:** `npx vitest run src/lib/domain/welcome-budget.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. `suggestBudgetCents`: aritmética entera `Math.floor(monthly * 9 / 20)` (es ÷ 2 y −10%), luego hacia abajo al múltiplo de `10_000`, luego tope.
- [ ] **Step 4:** Mismo comando → PASS; cobertura ≥ 80%; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: presupuesto sugerido de la bienvenida en el dominio"`.

### Task 3: Migración — RPC de plantilla de categorías y `onboarding_step`

**Files:**
- Create: `supabase/migrations/20261211090000_bienvenida.sql`
- Create: `tests/integration/welcome-template.test.ts`, `tests/integration/onboarding-step.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (agregar `onboarding_step` a `profiles` Row/Insert/Update y la función `apply_category_template` en `Functions`)

**Interfaces:**
- Produces (SQL): `apply_category_template(p_expenses text[], p_incomes text[]) returns void`; `profiles.onboarding_step`.

- [ ] **Step 1: Pruebas que fallan** (`createTestUser(email, { keepDefaults: true })` trae Efectivo, Comida, Otros y Sueldo; llamar con `client.rpc`):
  - `welcome-template.test.ts`:
    - `"sin movimientos: reemplaza los rubros iniciales y reusa Comida, Otros y Sueldo"`: aplicar Básica; los ids de Comida, Otros y Sueldo **no cambian**; quedan exactamente los 6 de gasto y 2 de ingreso de la plantilla; `color_index` 0→5 en el orden dado para gastos y 0→1 para ingresos.
    - `"Hogar y familia quita Comida"`: Comida inicial se borra (no tiene movimientos) y aparece Súper; Otros conserva id.
    - `"idempotente"`: llamarla dos veces seguidas (también con `Promise.all`) deja el mismo catálogo, sin duplicados (Review Focus 2).
    - `"con movimientos solo agrega"`: con un movimiento en Comida, aplicar Hogar → Comida sigue (id y color), se agregan Súper, Comida fuera, Casa, Hijos y escuela, Transporte con el primer color libre (0–5, el menos usado); nada se borra.
    - `"con pago programado, cuenta Vales o presupuesto por rubro usando un rubro: no se borra"` (un caso por tabla que referencia `categories`: `scheduled_payments`, `account_categories`, y el que corresponda a presupuestos; revisar `\d public.categories`/FKs reales y cubrir todas).
    - Errores (`message` = `invalid_template`, código `22023`): 7 gastos; sin "Otros"; nombre vacío; nombres repetidos con otra mayúscula; 0 ingresos; nombre de 41 caracteres.
    - `"ignora rubros archivados del mismo nombre"`: un "Casa" archivado no cuenta como existente; se crea uno nuevo activo.
    - `"aislamiento"`: aplicar como usuario A no cambia los rubros de B; `anon` → error de permiso.
  - `onboarding-step.test.ts`: un usuario nuevo (`keepDefaults`) tiene `onboarded_at` null y `onboarding_step` 0; el check rechaza -1 y 8; los perfiles existentes (backfill) siguen con `onboarded_at` no nulo (usuario del seed `demo@duckfi.test` por `adminClient()`).
- [ ] **Step 2:** `npm run test:int -- welcome-template onboarding-step` → FAIL.
- [ ] **Step 3: Migración** (aplicar `supabase-postgres-best-practices`: `search_path = ''`, `(select auth.uid())`, bloqueo de fila, revoke explícito):
  1. `alter table public.profiles add column onboarding_step smallint not null default 0 check (onboarding_step between 0 and 7);`
  2. `apply_category_template`: `language plpgsql security invoker set search_path = ''`. Primera línea: error si `auth.uid()` es null. Valida con las mismas reglas que `normalizeTemplateNames` (recortar, 1–40, sin repetidos sin importar mayúsculas, gastos 1–6 con "Otros", ingresos 1–6); si falla `raise exception 'invalid_template' using errcode = '22023'`. Serializa llamadas del mismo usuario con `select … from public.profiles where user_id = (select auth.uid()) for update`. **Modo reemplazo** solo si el usuario no tiene movimientos ni ninguna otra fila que referencie sus rubros (pagos programados, vínculos de vales, presupuestos por rubro, el resto de FKs a `categories` que encuentres): para cada tipo, rubro existente no archivado cuyo nombre coincide (sin importar mayúsculas) conserva su `id` y toma el nombre y `color_index` de la plantilla (posición 0–5 por tipo); los demás rubros no archivados de ese tipo se borran; los que faltan se insertan. **Modo agregar** (hay alguna referencia): no borra ni recolorea; inserta los que faltan con el primer `color_index` menos usado de los 6.
  3. `revoke execute … from public, anon; grant execute … to authenticated;`
- [ ] **Step 4:** `npx supabase migration up` (si falla, parar y avisar al orquestador). Editar `database.types.ts` a mano.
- [ ] **Step 5:** `npm run test:int -- welcome-template onboarding-step` → PASS; `npm run test:int` completo (anotar la falla conocida de `habits.test.ts` si persiste); `npm run typecheck`.
- [ ] **Step 6:** `git commit -m "feat(db): RPC de plantilla de categorías y paso de la bienvenida"`.

### Task 4: Guardia de bienvenida y redirección tras registro

**Files:**
- Create: `src/lib/data/onboarding.ts`, `src/lib/data/onboarding.test.ts`
- Modify: `src/app/(app)/layout.tsx` (llamar `requireOnboarded()` dentro del `Suspense` existente), `src/app/nuevo/page.tsx`, `src/app/movimientos/[id]/page.tsx` (ambas llaman `requireOnboarded()`)
- Modify: `src/app/(auth)/registro/actions.ts` (`redirect("/bienvenida")`), `src/app/(auth)/registro/actions.test.ts`
- Modify: `src/lib/domain/routes.test.ts` (solo prueba; `routes.ts` no cambia)

**Interfaces:**
- Consumes: `getProfile()` de `src/lib/data/catalog.ts` (cacheado por petición; `onboarded_at`).
- Produces: `requireOnboarded`, `redirectIfOnboarded` (ver contrato).

- [ ] **Step 1: Pruebas que fallan:**
  - `onboarding.test.ts` (mock de `getProfile` y de `next/navigation › redirect`, como otros tests de `src/lib/data`): `onboarded_at` null → `requireOnboarded()` llama `redirect("/bienvenida")`; con fecha → no redirige; `redirectIfOnboarded()` con fecha → `redirect("/")`; con null → no redirige.
  - `registro/actions.test.ts`: el registro exitoso redirige a `/bienvenida` (hoy espera `/`).
  - `routes.test.ts`: `routeAccess("/bienvenida", true)` → `"allow"`; `routeAccess("/bienvenida", false)` → `"/login"`.
- [ ] **Step 2:** `npx vitest run src/lib/data/onboarding.test.ts "src/app/(auth)/registro" src/lib/domain/routes.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Revisar en `node_modules/next/dist/docs/` cómo se comporta `redirect()` dentro de un componente bajo `Suspense` en un layout; si el redirect llega después de enviar el shell, comprobar que el cliente igual navega (si no, mover la llamada a un componente que se espera antes de los hijos). `routes.ts` no cambia: `/bienvenida` ya exige sesión por defecto.
- [ ] **Step 4:** Mismo comando → PASS; `npm test`; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: guardia que manda a la bienvenida y registro que entra a ella"`.

### Task 5: Validación y Server Actions de la bienvenida

**Files:**
- Create: `src/lib/validation/welcome.ts`, `src/lib/validation/welcome.test.ts`
- Create: `src/app/bienvenida/actions.ts`, `src/app/bienvenida/actions.test.ts`

**Interfaces:**
- Consumes: `normalizeTemplateNames` (Task 1); RPC `apply_category_template` y columna `onboarding_step` (Task 3); RPC `save_account` (ya existe, firma en `database.types.ts`); patrón de mocks de `src/app/(app)/ajustes/pagos/actions.test.ts`.
- Produces: `templateInputSchema`, `ensureAccountInputSchema` (Zod) y las 4 acciones del contrato.

- [ ] **Step 1: Pruebas que fallan.**
  - `welcome.test.ts`: `templateInputSchema` acepta Básica y devuelve nombres recortados; propaga el primer mensaje de `normalizeTemplateNames` (p. ej. `Hay rubros repetidos`); `ensureAccountInputSchema` acepta `{ name: "Débito Banco Ejemplo", type: "debit" }` y `{ name: "Tarjeta de crédito", type: "credit" }`; rechaza nombre vacío (`Escribe un nombre`), de más de 60 caracteres, y tipo `voucher` o `cash` (`Elige un tipo de cuenta`).
  - `actions.test.ts` (mock de `createServerSupabase` y `redirect`):
    - `applyCategoryTemplate` inválida → primer mensaje de Zod sin llamar a `rpc`; válida → `rpc("apply_category_template", { p_expenses, p_incomes })`; éxito → `revalidatePath("/", "layout")` y `{ ok: true }`; error de la RPC con `message: "invalid_template"` → `Revisa los nombres de tus categorías`; cualquier otro → `No se pudo guardar. Intenta de nuevo.`.
    - `ensureWelcomeAccount`: si ya existe una cuenta no archivada con ese nombre (comparación sin mayúsculas) y tipo → devuelve su `accountId` **sin** llamar `save_account` (Review Focus 1); si no existe → llama `save_account` con `p_type`, `p_initial_balance_cents: 0`, `p_category_ids: []`, y devuelve el id nuevo; error → mensaje genérico.
    - `advanceOnboarding(3)`: hace `update` de `onboarding_step` solo con `.lt("onboarding_step", 3)` y `.is("onboarded_at", null)` (monótono); `-1`, `8`, `1.5` o texto → error `Paso inválido` sin llamar a Supabase.
    - `finishOnboarding`: actualiza `onboarded_at` con `.is("onboarded_at", null)`, deja `onboarding_step = 7` y llama `redirect("/")`; si falla el update devuelve `{ ok: false, error: "No se pudo guardar. Intenta de nuevo." }` y no redirige; sin sesión → `Sesión expirada. Vuelve a entrar.`.
- [ ] **Step 2:** `npx vitest run src/lib/validation/welcome.test.ts src/app/bienvenida` → FAIL.
- [ ] **Step 3:** Implementar (`"use server"`; `z.uuid()` y Zod 4 como en `ajustes/pagos/actions.ts`; el usuario sale de `supabase.auth.getUser()` como en `updatePreferences`). `ensureWelcomeAccount` consulta `accounts` filtrando `archived = false` y `type`, y compara el nombre en el servidor sin importar mayúsculas.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: validación y acciones de la bienvenida"`.

### Task 6: Armazón del asistente

**Files:**
- Create: `src/app/bienvenida/WelcomeWizard.tsx`, `src/app/bienvenida/WelcomeWizard.test.tsx`
- Create: `src/app/bienvenida/StepFrame.tsx`, `src/app/bienvenida/useWelcome.ts` (contexto), `src/app/bienvenida/fields.tsx`, `src/app/bienvenida/fields.test.tsx`

**Interfaces:**
- Consumes: `advanceOnboarding`, `finishOnboarding` (Task 5); `WELCOME_STEPS`, `WELCOME_STEP_COUNT` (Task 1); `Window` y tokens de `src/components/ui`; `Field`, `FIELD_INPUT`, `FormError`, `PRIMARY_BUTTON` de `src/app/(app)/ajustes/catalog-ui.tsx` (reutilizar estilos).
- Produces: `WelcomeWizard`, `StepFrame`, `useWelcome`, `AmountField`, `DayField`, `AccountSelect`, `CategorySelect`, `StepButton` (ver contrato).

- [ ] **Step 1: Pruebas que fallan.**
  - `WelcomeWizard.test.tsx` (mock de acciones y de `next/navigation › useRouter`): muestra solo la vista de `initialStep`; barra de progreso con `role="progressbar"`, `aria-valuenow = paso + 1`, `aria-valuemax = 7` y texto `Paso 1 de 7`; **SALTAR** (≥ 44 px) llama `advanceOnboarding(1)`, luego `router.refresh()` y muestra el paso siguiente; `useWelcome().next()` hace lo mismo; mientras corre la acción el botón queda `disabled` (anti doble toque); si `advanceOnboarding` devuelve error, se queda en el paso y lo muestra en `role="alert"`; en el último paso `next()` y SALTAR llaman `finishOnboarding()` (no `advanceOnboarding`) y el botón se llama **TERMINAR** en lugar de SALTAR solo si el paso lo pide; `initialStep = 4` empieza en el quinto paso (reanudar, Review Focus 1); sin pantalla de nav (no renderiza `GlassNav`).
  - `fields.test.tsx`: `AmountField` tiene `inputMode="decimal"`, etiqueta asociada y acepta `placeholder`; `DayField` acepta 1–31 y marca error fuera de rango con `aria-invalid`; `AccountSelect` lista solo las cuentas recibidas y muestra el nombre; `CategorySelect` igual; todos ≥ 44 px.
- [ ] **Step 2:** `npx vitest run src/app/bienvenida` → FAIL.
- [ ] **Step 3:** Implementar. Pantalla completa sin nav (patrón visual de `src/app/nuevo/page.tsx`: `main` con `env(safe-area-inset-*)`); título en barra tipo ventana retro con `font-mono`; el `views[step]` se pinta dentro de `StepFrame`. El estado del paso vive en el cliente (`useState(initialStep)`); la persistencia es la de `advanceOnboarding`. `next`/`skip` comparten una función interna con `useTransition`.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: armazón del asistente de bienvenida con progreso y saltar"`.

### Task 7: Paso 0 — categorías

**Files:**
- Create: `src/app/bienvenida/steps/CategoriesStep.tsx`, `src/app/bienvenida/steps/CategoriesStep.test.tsx`

**Interfaces:**
- Consumes: `CATEGORY_TEMPLATES`, `DEFAULT_TEMPLATE_ID`, `normalizeTemplateNames`, `PROTECTED_EXPENSE`, `MAX_EXPENSE_CATEGORIES` (Task 1); `applyCategoryTemplate` (Task 5); `useWelcome`, `StepFrame`, `StepButton` (Task 6); colores de rubro como en `src/app/(app)/ajustes/CategoriesEditor.tsx`.
- Produces: `CategoriesStep` (sin props).

- [ ] **Step 1: Pruebas que fallan** (mock de `applyCategoryTemplate` y `useWelcome`):
  - Muestra las 4 tarjetas con título, "Para quién" y sus categorías con su color; **Básica** viene marcada y con la etiqueta `RECOMENDADA`; cada tarjeta es un `radio` ≥ 44 px.
  - Elegir **Hogar y familia** cambia la lista editable a sus rubros; quitar un rubro (botón con `aria-label="Quitar Casa"`) lo saca; renombrar edita el texto; **Otros** no se puede quitar ni renombrar (sin botón de quitar, campo `readOnly`).
  - **CONFIRMAR** llama `applyCategoryTemplate({ expenses, incomes })` con el estado actual y, si `ok`, `next()`; si devuelve error, lo muestra en `role="alert"` y no avanza; mientras corre, `disabled`.
  - En **Crear mis categorías**: parte con Comida y Otros; `+ Agregar rubro` agrega un campo y se oculta al llegar a 6 de gasto (`MAX_EXPENSE_CATEGORIES`); un nombre vacío o repetido bloquea CONFIRMAR con el mensaje de `normalizeTemplateNames` y no llama a la acción.
  - SALTAR llama `skip()` sin llamar a `applyCategoryTemplate` (deja Comida, Otros y Sueldo).
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/CategoriesStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. El estado inicial de la lista editable sale de la plantilla elegida; al cambiar de plantilla se reinicia (se avisa en una línea: "Al cambiar de plantilla se reinician tus cambios").
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: paso de categorías de la bienvenida"`.

### Task 8: Paso 1 — sueldo

**Files:**
- Create: `src/app/bienvenida/steps/SalaryStep.tsx`, `src/app/bienvenida/steps/SalaryStep.test.tsx`

**Interfaces:**
- Consumes: `savePayment(null, input)` y su forma de entrada (`PaymentFormInput`-compatible: `{ type, kind, name, amount, days, mode, accountId, categoryId }`; ver `src/lib/validation/scheduled-payment.ts` y `PaymentForm.tsx`); `ensureWelcomeAccount` (Task 5); `useWelcome`, `StepFrame`, `AmountField`, `DayField`, `AccountSelect`, `StepButton` (Task 6).
- Produces: `SalaryStep({ accounts: { id: string; name: string }[]; incomeCategoryId: string | null })` (la página calcula `incomeCategoryId` con `pickCategoryId(categories, "income", ["Sueldo"])`).

- [ ] **Step 1: Pruebas que fallan:**
  - Campos: monto por pago, frecuencia (`Cada quincena (15 y último)`, `Una vez al mes` con campo de día 1–31, `Otros días` con dos días), cuenta donde cae (Efectivo/cuentas recibidas **o** `+ Cuenta de débito nueva` con campo de nombre), modo: **Automático** seleccionado por defecto.
  - Quincena → `savePayment(null, { type: "salary", kind: "income", name: "Sueldo", amount: "8700", days: [15, 31], mode: "auto", accountId, categoryId })`; mensual día 30 → `days: [30]`; otros días 5 y 20 → `days: [5, 20]`.
  - Cuenta nueva: primero `ensureWelcomeAccount({ name, type: "debit" })` y con su `accountId` llama `savePayment`; si `ensureWelcomeAccount` falla no llama `savePayment` y muestra el error.
  - Si `savePayment` devuelve error (`role="alert"`), no avanza; con éxito → `next()`.
  - Aviso en una línea: `El primer pago se anota en su próxima fecha`.
  - Sin `incomeCategoryId` el botón guardar queda deshabilitado con texto `Primero crea un rubro de ingreso en Ajustes`.
  - SALTAR no llama nada y hace `skip()`.
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/SalaryStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. Reusar el mapa de frecuencias de `PaymentForm.tsx` solo como referencia (no importar privados; si hay algo exportable útil, importarlo sin editar ese archivo).
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: paso de sueldo de la bienvenida"`.

### Task 9: Paso 2 — vales

**Files:**
- Create: `src/app/bienvenida/steps/VouchersStep.tsx`, `src/app/bienvenida/steps/VouchersStep.test.tsx`

**Interfaces:**
- Consumes: `createAccount(input)` de `src/app/(app)/ajustes/actions.ts` (entrada del `accountInputSchema`: `{ name, type: "voucher", categoryIds, monthlyAmount, renewalDay }`); `useWelcome`, `StepFrame`, `AmountField`, `DayField`, `StepButton` (Task 6); `defaultVoucherCategoryIds` (Task 1, la usa la página).
- Produces: `VouchersStep({ expenseCategories: { id: string; name: string }[]; defaultCategoryIds: string[] })`.

- [ ] **Step 1: Pruebas que fallan:**
  - Pregunta inicial `¿Recibes vales de despensa?` con **SÍ** / **NO**; **NO** equivale a `skip()` sin llamar nada.
  - **SÍ** muestra monto mensual, día de renovación (1–28; 29–31 → error `El día de renovación va del 1 al 28` sin llamar la acción) y casillas de rubros permitidos con los de `defaultCategoryIds` ya marcados.
  - Guardar llama `createAccount({ name: "Vales", type: "voucher", categoryIds, monthlyAmount: "1130", renewalDay: "17" })` y, si `ok`, `next()`; error de la acción en `role="alert"`; sin rubros marcados → `Elige al menos un rubro para los vales` sin llamar la acción.
  - Las casillas son `checkbox` con área ≥ 44 px.
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/VouchersStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: paso de vales de la bienvenida"`.

### Task 10: Paso 3 — meses sin intereses

**Files:**
- Create: `src/app/bienvenida/steps/InstallmentsStep.tsx`, `src/app/bienvenida/steps/InstallmentsStep.test.tsx`

**Interfaces:**
- Consumes: `savePayment`, `ensureWelcomeAccount` (Task 5, la primera ya existente del PR 2); `MsiNotice` de `src/app/(app)/ajustes/pagos/PaymentForm.tsx`; `useWelcome`, `StepFrame`, `AmountField`, `DayField`, `AccountSelect`, `CategorySelect`, `StepButton` (Task 6).
- Produces: `InstallmentsStep({ accounts: { id: string; name: string; type: string }[]; expenseCategories: { id: string; name: string }[]; defaultCategoryId: string | null })` (`defaultCategoryId` = "Otros", cambiable).

- [ ] **Step 1: Pruebas que fallan:**
  - Pregunta `¿Tienes compras a meses sin intereses?` **SÍ** / **NO** (NO = `skip()`).
  - Formulario por compra: qué es (nombre), total, meses (2–60), cuántos llevas pagados, día de pago (1–31), tarjeta (`AccountSelect` con las cuentas no vales + opción `Tarjeta de crédito (nueva)` si no hay cuenta de tipo `credit`), rubro (`CategorySelect`, por defecto el recibido). `MsiNotice` visible (texto exacto del aviso).
  - Guardar llama (si la tarjeta es nueva, primero `ensureWelcomeAccount({ name: "Tarjeta de crédito", type: "credit" })`) `savePayment(null, { type: "installment", kind: "expense", name, amount: "", days: [day], mode: "auto", accountId, categoryId, installments: { months: 12, alreadyPaid: 3, total: "12000" } })`; mismas validaciones de Zod del servidor se muestran en `role="alert"` (p. ej. `Los pagos hechos deben ser menos que los meses`).
  - Tras guardar bien, la compra aparece en una lista "Ya agregadas" (solo nombre, `Pago 4 de 12`, sin montos) y el formulario se limpia con **+ OTRA COMPRA**; **LISTO** llama `next()` (si el formulario tiene datos sin guardar no los guarda en silencio: pide guardarlos o descartarlos con `role="alert"`).
  - Anti-doble-toque: el botón guardar queda `disabled` mientras corre y no llama dos veces `savePayment`.
  - La tarjeta nueva se crea una sola vez aunque se agreguen dos compras (la segunda reutiliza el `accountId` devuelto).
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/InstallmentsStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: paso de meses sin intereses de la bienvenida"`.

### Task 11: Paso 4 — suscripciones

**Files:**
- Create: `src/app/bienvenida/steps/SubscriptionsStep.tsx`, `src/app/bienvenida/steps/SubscriptionsStep.test.tsx`

**Interfaces:**
- Consumes: `savePayment` (PR 2); `SUBSCRIPTION_SUGGESTIONS` (Task 1); `useWelcome`, `StepFrame`, `AmountField`, `DayField`, `AccountSelect`, `CategorySelect`, `StepButton` (Task 6).
- Produces: `SubscriptionsStep({ accounts: { id: string; name: string }[]; expenseCategories: { id: string; name: string }[]; defaultCategoryId: string | null })` (la página manda "Suscripciones" si existe y si no "Otros", con `pickCategoryId(categories, "expense", ["Suscripciones", "Otros"])`).

- [ ] **Step 1: Pruebas que fallan:**
  - Muestra los 6 chips de sugerencia (≥ 44 px, `aria-label="Agregar Netflix"`); tocar uno rellena el nombre; también hay campo libre y **+ OTRA**.
  - Formulario: nombre, monto, día de cobro (1–31), cuenta, rubro (por defecto el recibido).
  - Guardar llama `savePayment(null, { type: "subscription", kind: "expense", name: "Netflix", amount: "199", days: [10], mode: "auto", accountId, categoryId })`; error en `role="alert"` y sin avanzar; con éxito la suscripción aparece en "Ya agregadas" (nombre y día, sin monto) y el chip usado desaparece.
  - **LISTO** llama `next()`; SALTAR → `skip()`; formulario con datos sin guardar → pide guardar o descartar.
  - Doble toque: un solo `savePayment`.
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/SubscriptionsStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: paso de suscripciones de la bienvenida"`.

### Task 12: Pasos 5 y 6 — privacidad y presupuesto

**Files:**
- Create: `src/app/bienvenida/steps/PrivacyStep.tsx`, `src/app/bienvenida/steps/PrivacyStep.test.tsx`
- Create: `src/app/bienvenida/steps/BudgetStep.tsx`, `src/app/bienvenida/steps/BudgetStep.test.tsx`

**Interfaces:**
- Consumes: `updatePreferences({ privateOnOpen })` y `updatePeriodBudget({ amount })` de `src/app/(app)/ajustes/actions.ts`; `useWelcome`, `StepFrame`, `AmountField`, `StepButton` (Task 6); `formatMXN` de `src/lib/domain/money.ts`. `suggestBudgetCents`/`fixedPerPeriodCents` los calcula la página (Task 13) y llegan como props.
- Produces: `PrivacyStep()`; `BudgetStep({ suggestedCents: number | null; fixedPerPeriodCents: number })`.

- [ ] **Step 1: Pruebas que fallan:**
  - `PrivacyStep`: pregunta `¿Ocultar tus montos cada vez que abras la app?`; **SÍ** llama `updatePreferences({ privateOnOpen: true })`, **NO** llama `updatePreferences({ privateOnOpen: false })`; con `ok` → `next()`; error en `role="alert"`; SALTAR → `skip()` sin llamar.
  - `BudgetStep`: con `suggestedCents = 900000` el campo viene precargado con `9000`; texto `De esto, $3,000 ya van a tus pagos fijos` (con `fixedPerPeriodCents = 300000`) y la explicación exacta `Es todo lo que puedes gastar cada quincena; tus pagos fijos se descuentan solos`; **TERMINAR** llama `updatePeriodBudget({ amount: "9000" })` y luego `next()` (que en el último paso termina la bienvenida); editar el monto manda el valor editado; con `suggestedCents = null` el campo queda vacío con `placeholder` y la línea `Sin sueldo registrado no podemos sugerir un monto`; campo vacío al terminar → no llama `updatePeriodBudget` (queda sin presupuesto) y termina; monto inválido (`abc`, `0`, mayor a $1,000,000) → error de la acción en `role="alert"` y no termina.
  - Advertencia: con `fixedPerPeriodCents` mayor que el monto del campo aparece `role="status"` con `Tus pagos fijos ya superan este monto`; no bloquea terminar.
  - SALTAR en el último paso → `skip()` (que termina) sin llamar `updatePeriodBudget`.
- [ ] **Step 2:** `npx vitest run src/app/bienvenida/steps/PrivacyStep.test.tsx src/app/bienvenida/steps/BudgetStep.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. El monto se muestra en pesos (`centsToInput`-style: `9000`, `6700.50`); el servidor revalida con `updatePeriodBudget`.
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** `git commit -m "feat: pasos de privacidad y presupuesto de la bienvenida"`.

### Task 13: Página `/bienvenida`, e2e + axe, documentación y PR

**Files:**
- Create: `src/app/bienvenida/page.tsx`
- Create: `tests/e2e/bienvenida.spec.ts`
- Modify: `tests/e2e/registro.spec.ts` (el primer test: tras registrarse llega a `/bienvenida`; saltar los 7 pasos lleva a `/` y entonces `/nuevo` muestra Comida y Otros)
- Modify: `docs/specs/2026-12-08-registro-y-bienvenida-design.md` (nueva sub-sección "Decisiones del plan del PR 3"), `CLAUDE.md` (Estructura de carpetas: `bienvenida/` y `lib/domain/welcome*.ts`)

**Interfaces:**
- Consumes: todo lo anterior. `getProfile`, `listCategories`, `listAccounts`, `listScheduled` (ya existen), `pickCategoryId`, `defaultVoucherCategoryIds`, `fixedMonthlyCents`, `suggestBudgetCents`, `fixedPerPeriodCents`, `WELCOME_STEPS`, `redirectIfOnboarded`.
- Produces: la ruta `/bienvenida`.

- [ ] **Step 1: Prueba de la página que falla** (`src/app/bienvenida/page.test.tsx`, mocks de datos como `InicioBoard.test.tsx`): llama `redirectIfOnboarded()`; arma 7 vistas en el orden de `WELCOME_STEPS`; pasa `initialStep = profile.onboarding_step` (acotado a 0–6); `SalaryStep` recibe `incomeCategoryId` de `pickCategoryId(…, "income", ["Sueldo"])`; `VouchersStep` recibe `defaultCategoryIds`; `SubscriptionsStep` recibe "Suscripciones" u "Otros" por defecto; `BudgetStep` recibe `suggestedCents = suggestBudgetCents(fixedMonthlyCents(payments, "income"))` y `fixedPerPeriodCents(fixedMonthlyCents(payments, "expense"))`; las cuentas Vales no se ofrecen como destino de sueldo, MSI ni suscripciones. Crear también `src/app/bienvenida/page.tsx` fuera del grupo `(app)` (sin nav) con `Suspense`, como `src/app/nuevo/page.tsx`.
- [ ] **Step 2: E2E que falla** (`bienvenida.spec.ts`, en serie; cada prueba registra un usuario nuevo con correo único `e2e-bienvenida-${randomUUID()}@duckfi.test` y el código `DUCKFI-LOCAL`, como `registro.spec.ts`; avisar al orquestador antes de correrlo):
  - `"flujo completo: de registro a Inicio con Por pagar y Disponible hoy descontado"`: elegir Hogar y familia, quitar un rubro y renombrar otro, CONFIRMAR; sueldo $8,700 quincenal automático; vales $1,130 día 17; un MSI (total $12,000, 12 meses, 3 pagados, día = hoy + 2); una suscripción (Netflix, $199, día = hoy + 2); privacidad NO; presupuesto sugerido aceptado; llega a `/`; la ventana **Por pagar** lista Netflix y el MSI (día hoy + 2 como día del mes, así cae siempre dentro de los 7 días) y "Disponible hoy" aparece con un monto; `/ajustes/pagos` muestra el sueldo, Netflix y el MSI con `Pago 4 de 12`; `/bienvenida` ya redirige a `/`.
  - `"saltar todo"` (Review Focus 4): SALTAR 7 veces → `/`; `/nuevo` ofrece Comida y Otros; `/ajustes/pagos` está vacío; `/ajustes` muestra el presupuesto sin definir.
  - `"reanuda en el paso donde se quedó"` (Review Focus 1): completar los pasos 0 y 1, recargar, ver `Paso 3 de 7` y un solo "Sueldo" en `/ajustes/pagos` tras terminar.
  - `"guardia"` (Review Focus 3): recién registrado, `goto("/nuevo")`, `goto("/movimientos")` y `goto("/ajustes")` terminan en `/bienvenida`; sin sesión `goto("/bienvenida")` va a `/login`; el usuario `demo@duckfi.test` (`loginAsDemo`) al ir a `/bienvenida` termina en `/`.
  - axe sin violaciones serious/critical en el paso 0 y en el paso del sueldo, claro y oscuro (como `registro.spec.ts`); touch targets ≥ 44 px de SALTAR y CONFIRMAR.
- [ ] **Step 3:** `npx vitest run src/app/bienvenida` → PASS tras implementar la página; luego `npx playwright test tests/e2e/bienvenida.spec.ts tests/e2e/registro.spec.ts` (orquestador) → PASS. Correr también `inicio.spec.ts`, `ajustes.spec.ts`, `pagos.spec.ts` y `vales.spec.ts` (el layout cambió). Los e2e crean usuarios que quedan en la BD local hasta el próximo `db:reset`.
- [ ] **Step 4: Documentación.** En el spec, sub-sección "Decisiones del plan del PR 3 (2026-12-09, revisables)" con las decisiones abiertas de abajo tal como queden. En `CLAUDE.md`, una línea en Estructura de carpetas (`app/bienvenida/` y `lib/domain/welcome*.ts`).
- [ ] **Step 5: Verificación final:** `npm run typecheck && npm run lint && npm test && npm run test:cov && npm run test:int` y los e2e tocados. Pegar el resultado en el PR.
- [ ] **Step 6:** `git commit -m "feat: página de bienvenida; test: e2e de la bienvenida; docs: decisiones del PR 3"`; el orquestador hace `git push -u origin feat/bienvenida` y `gh pr create --base dev` con la plantilla y "Asistencia de IA". Anotar en el PR que depende del PR 2 si este aún no está en `dev`.

---

## Decisiones abiertas

Cada una trae mi recomendación; el plan ya la usa.

1. **Dónde vive la redirección a `/bienvenida`.** El spec permite `proxy.ts` o el layout. **Recomendación:** helper `requireOnboarded()` en `(app)/layout.tsx`, `nuevo/page.tsx` y `movimientos/[id]/page.tsx`: el proxy no consulta la BD y agregarle una lectura por petición cuesta latencia en todas las rutas. Alternativa: cookie `onboarded` fijada por el proxy (más código y se desincroniza entre dispositivos).
2. **Persistir el paso (`profiles.onboarding_step`).** El spec no lo pide, pero sin él recargar o cerrar la app a medio camino reinicia en el paso 0 y duplica sueldo y suscripciones. **Recomendación:** columna nueva en la única migración; reanuda donde se quedó. Alternativa: sessionStorage (se pierde al cerrar la pestaña y no cubre otro dispositivo).
3. **`/bienvenida` fuera del grupo `(app)`.** El spec pide "pantalla completa sin nav". **Recomendación:** `src/app/bienvenida/` como `/nuevo`, con su propia guardia `redirectIfOnboarded`.
4. **"Otros" en la edición de plantillas.** El spec dice que "Otros siempre está presente" y que se pueden quitar o renombrar categorías. **Recomendación:** "Otros" no se quita ni se renombra en la bienvenida (la RPC lo exige); es el rubro de salida de MSI y suscripciones.
5. **Colores de ingresos.** El spec fija colores 0→5 solo para gastos. **Recomendación:** los ingresos toman 0, 1… por orden (Sueldo 0, Extras 1); en modo agregar, el primer color menos usado.
6. **Cuándo se reemplazan los rubros iniciales.** El spec: "si no hay movimientos". **Recomendación:** además exige que ningún rubro esté referenciado por pagos programados, vínculos de Vales o presupuestos por rubro; si alguno lo está, modo agregar (nunca se borra un rubro en uso).
7. **Modo de los MSI y las suscripciones.** El spec solo fija automático para el sueldo. **Recomendación:** automático también (el cargo a la tarjeta ocurre solo); se cambia a manual en Ajustes › Pagos. Alternativa: manual para que la persona confirme cada cobro.
8. **Redondeo del presupuesto sugerido.** **Recomendación:** hacia abajo a múltiplos de $100 (`$6,750 → $6,700`); sin ingreso fijo no se sugiere nada y el campo queda vacío.
9. **Pagos fijos del presupuesto.** **Recomendación:** gastos programados activos fuera de cuentas Vales (`amount × días al mes ÷ 2`); un sueldo o el monto de vales nunca cuentan como pago fijo. Si superan lo sugerido se avisa sin bloquear.
10. **Mensaje de privacidad en el momento.** Responder SÍ en el paso 5 guarda `private_on_open`, pero no oculta los montos del resto de la bienvenida. **Recomendación:** aceptarlo; aplica desde la próxima apertura.
11. **Sin "Quitar" lo ya agregado en la bienvenida.** Las compras y suscripciones agregadas se listan solo como confirmación; para editar o cancelar se usa Ajustes › Pagos programados. **Recomendación:** YAGNI; evita otra ruta de borrado.
12. **Idempotencia de cuentas.** `ensureWelcomeAccount` reutiliza por nombre y tipo (la tarjeta nueva se llama "Tarjeta de crédito"; el débito, el nombre que escriba la persona). **Recomendación:** suficiente para reintentos; dos cuentas con el mismo nombre escrito a propósito no se distinguen.
13. **"Crear mis categorías" y los ingresos.** **Recomendación:** parte solo con Sueldo; el paso no permite agregar ingresos extra (se agregan luego en Ajustes › Rubros). Los gastos sí, hasta 6.
14. **Orden de la ruta tras el registro.** `registro/actions.ts` redirige a `/bienvenida` aunque `onboarded_at` ya existiera (no ocurre con cuentas nuevas). **Recomendación:** dejarlo fijo; la guardia de la página la regresa a `/` si hace falta.
