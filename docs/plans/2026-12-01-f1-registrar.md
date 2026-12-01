# F1 Registrar — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que Duckfi se use a diario: login con bloqueo, Movimientos (lista por día, filtros, periodo), alta/edición/borrado, rubros y cuentas, y captura desde el Atajo de iOS vía Edge Function `capture`.

**Architecture:** Lógica pura (periodos, montos, agrupación) en `src/lib/domain` con TDD; escrituras con Server Actions + Zod sobre el cliente SSR (RLS hace cumplir la propiedad). Lo que no puede pasar por RLS con la llave publishable (bloqueo de login, captura por token) vive en funciones SQL `security definer` con `search_path = ''` y `execute` concedido solo al rol que las necesita. La Edge Function `capture` es delgada: valida, hashea el token y llama a `capture_transaction` con la llave secreta (solo existe dentro de la función).

**Tech Stack:** Next.js 16 (App Router, Server Actions), Supabase (Postgres, Auth, Edge Functions en Deno 2), Zod 4, Vitest, Playwright + axe.

**Spec:** `docs/specs/2026-11-30-duckfi-design.md` (§7 Login/Movimientos/Nuevo movimiento/Atajo, §8, §9 `capture`, §10, §12, §14 F1). Plan anterior: `docs/plans/2026-11-30-f0-base.md`.

## Global Constraints

- Montos en centavos (`bigint`); MXN; zona horaria `America/Mexico_City`.
- Periodo: quincena = días 1–15 y 16–fin de mes; mes = mes calendario. Historial hasta 12 periodos atrás.
- Toda tabla nueva: `user_id uuid not null default auth.uid() references auth.users` + RLS `user_id = (select auth.uid())`. Excepción justificada: `login_attempts` (anterior al login; sin políticas, solo funciones).
- La llave secreta nunca llega a Next.js; solo Edge Functions y CI.
- Registro deshabilitado; 3 fallos en 15 min por email → rechazo **antes** de llamar a Auth.
- Tokens del Atajo: 32 bytes aleatorios, prefijo `dfk_`, guardados solo como sha256.
- `capture`: `amount` > 0 y ≤ 100,000; `category` existe (sin distinguir mayúsculas); idempotente por `idempotency_key`; 30 req/min por token; respuesta en texto plano; errores 401/422/429 en español; `source='api'`, `occurred_at=now()`, cuenta por defecto del perfil.
- Botones táctiles ≥ 44 px; axe sin violaciones serious/critical en cada pantalla, claro y oscuro.
- Nombres en inglés en código; UI en español. TDD; commits convencionales; cobertura ≥ 80% en `src/lib/domain`.

**Fuera de alcance en F1** (spec §14): ojo/modo privado y tema global (F2), arrastrar ventanas y `ui_prefs` (F2), EXPORTAR (F6), Face ID (F7). La "sesión larga" de §7 es el comportamiento por defecto de Supabase Auth (refresh token); no requiere código.

## Review Focus

1. **Movimiento a las 23:30 (hora CDMX) del último día del periodo** (ya es el día siguiente en UTC) → debe aparecer en ese periodo y en ese día. Pruebas: Task 2 (`periodToUtcRange`, `localDateOf`) y Task 7 (`groupByLocalDay`).
2. **El Atajo reenvía la misma `idempotency_key` dos veces a la vez** (mala señal, reintento) → una sola fila y la misma respuesta 200 en ambas. Prueba: Task 8 (`Promise.all`).
3. **Montos raros desde el Atajo:** `145.5`, `"145.50"` como texto, `0.001`, `100000.01`, `-5`, `0` → 145.5 y "145.50" se aceptan; el resto 422 sin registrar nada. Prueba: Task 2 (`amountNumberToCents`) y Task 8.
4. **El email del bloqueo con otra capitalización o espacios** (`" Demo@Duckfi.test"`) cuenta como el mismo email. Prueba: Task 3 (integración).
5. **Rubro o cuenta archivados:** no se ofrecen en el formulario ni los acepta `capture`, pero los movimientos viejos que los usan se siguen mostrando y editando. Prueba: Task 5 y Task 8.

**Fidelidad visual:** los mockups mandan. Cada pantalla se construye contra su archivo en `.claude/mockups/` (copia local del canvas) y `docs/design/mockups-gap.md`; antes del commit, captura en 402×874 (claro y oscuro) y compárala con el mockup.

---

### Task 0: Alinear el sistema de diseño con los mockups

**Files:**
- Modify: `src/styles/tokens.css`, `src/components/ui/Window.tsx` (+ test), `src/components/ui/GlassNav.tsx` (+ test)
- Create: `src/components/ui/Segmented.tsx`, `src/components/ui/Toggle.tsx`, `src/components/ui/IconButton.tsx`, `src/components/ui/DuckMark.tsx` (+ tests)

**Interfaces:**
- Produces:
  - Tokens nuevos: `--grid`, `--tab-on`, `--tab-on-ink`, `--fab`, `--fab-ink`, `--glass-bg`, `--glass-edge`, `--glass-hi`, `--glass-lo`, `--glass-drop`, `--glass-spec`, `--glass-lens` (valores en `docs/design/mockups-gap.md`).
  - `Window({ title, variant?: "primary" | "secondary", aside?: ReactNode, minimized?, onToggleMinimize?, children, className })` — barra de 32 px que es en sí el botón de minimizar (`aria-expanded`, `aria-label` "Minimizar {title}" / "Restaurar {title}"); `aside` a la derecha de la barra.
  - `GlassNav({ items: { href: string; label: string }[], fab: { href: string; label: string } })` — píldora de vidrio; el FAB va al centro.
  - `Segmented<T extends string>({ name, options: { value: T; label: string }[], value: T, onChange?: (v: T) => void, hrefFor?: (v: T) => string })` — radiogroup (o enlaces si `hrefFor`), opciones 32 px dentro de una píldora de 44 px total.
  - `Toggle({ checked, onChange, label, description? })` — `role="switch"`, fila de 52 px.
  - `IconButton({ label, shape: "round" | "square", href? | onClick?, children })` — 44 px, borde 2 px.
  - `DuckMark({ size: "login" | "icon" })` — pixel art de los mockups (`LoginRetro`, `Icono`) en SVG `<rect>`, `role="img" aria-label="Pato de Duckfi"`.
- [ ] **Step 1: Failing tests:** `Window` (clic en la barra alterna `aria-expanded`; variante `secondary` usa `--bar-secondary`); `GlassNav` (`aria-current` en el activo; FAB con `aria-label`); `Segmented` (flechas cambian la opción; `aria-checked`); `Toggle` (`aria-checked`); `DuckMark` (role img).
- [ ] **Step 2: Implement** con los valores exactos de `mockups-gap.md`. La vitrina de F0 (`src/app/page.tsx`) se actualiza a los componentes nuevos hasta que Task 4 la reemplace.
- [ ] **Step 3:** `npm test && npm run test:e2e` → PASS; capturas claro/oscuro comparadas con `DashRetro`/`DashOscuro`. **Commit** `feat(ui): sistema de diseño alineado a los mockups`.

### Task 1: Endurecer el esquema (pendientes de F0)

**Files:**
- Create: `supabase/migrations/20261201090000_f1_hardening.sql`
- Modify: `src/lib/supabase/database.types.ts` (regenerado con `npm run db:types`)
- Test: `tests/integration/schema.test.ts`

**Interfaces:**
- Produces: perfil creado al alta de usuario; `transactions` con `unique (user_id, idempotency_key)`; grants explícitos; trigger que exige `transactions.kind = categories.kind`.

- [ ] **Step 1: Write the failing tests** en `tests/integration/schema.test.ts`, usando `createTestUser`/`adminClient`:
  - `crea el perfil al dar de alta un usuario`: tras `createTestUser`, `profiles` tiene 1 fila con `user_id` = el nuevo id, `theme = 'auto'`, `default_period = 'quincena'`.
  - `idempotency_key es única por usuario, no global`: usuarios A y B insertan cada uno un movimiento con `idempotency_key = 'k-1'` → ambos OK; A inserta otro con `'k-1'` → error con código `23505`.
  - `rechaza un movimiento cuyo kind no coincide con el rubro`: rubro `expense` + movimiento `kind = 'income'` → error (código `23514`).
  - `anon no tiene privilegios de tabla`: con `postgres` (como en `rls.test.ts`), `has_table_privilege('anon', 'public.<t>', 'select')` es `false` para `profiles, accounts, categories, transactions`, y `true` para `authenticated` con select/insert/update/delete.
- [ ] **Step 2:** `npm run db:reset && npm run test:int -- schema` → FAIL (no hay perfil; B choca con la `k-1` de A; el kind distinto se acepta; anon tiene privilegios).
- [ ] **Step 3: Write the migration.**
  - `public.handle_new_user()` `returns trigger language plpgsql security definer set search_path = ''`: `insert into public.profiles (user_id) values (new.id) on conflict do nothing`. Trigger `on_auth_user_created after insert on auth.users for each row`. Revocar `execute` de `public, anon, authenticated`.
  - Backfill: `insert into public.profiles (user_id) select id from auth.users on conflict do nothing;` (prod ya tiene un usuario sin perfil).
  - **Seed:** el trigger crea el perfil del demo antes de que `seed.sql` inserte el suyo, y hoy ese insert usa `on conflict (user_id) do nothing` → el demo se quedaría sin `default_account_id`. Cámbialo a `on conflict (user_id) do update set display_name = excluded.display_name, default_account_id = excluded.default_account_id`. Añade a `schema.test.ts`: el perfil del demo (`d0c0f1d0-…0001`) tiene `default_account_id = 'd0c0f1d0-0000-4000-8000-0000000000a2'`.
  - `alter table public.transactions drop constraint transactions_idempotency_key_key, add constraint transactions_user_idempotency_key unique (user_id, idempotency_key);` (verifica el nombre real con `\d public.transactions`).
  - `public.check_transaction_kind()` trigger `before insert or update of kind, category_id` que hace `raise exception using errcode = '23514'` si `kind <> (select kind from public.categories where id = new.category_id)`. `security invoker`, `search_path = ''`.
  - Grants: `revoke all on table public.profiles, public.accounts, public.categories, public.transactions from anon;` + `grant select, insert, update, delete on … to authenticated;` + `grant all … to service_role;`. Añade `alter default privileges in schema public revoke all on tables from anon;`.
- [ ] **Step 4:** `npm run db:reset && npm run db:types && npm run test:int` → PASS (incluida `rls.test.ts`).
- [ ] **Step 5: Commit** `feat(db): perfil al alta, idempotencia por usuario, grants explícitos y kind = rubro`.

### Task 2: Dominio — periodos y montos

**Files:**
- Create: `src/lib/domain/period.ts`, `src/lib/domain/period.test.ts`
- Modify: `src/lib/domain/money.ts`, `src/lib/domain/money.test.ts`
- Test: `tests/integration/period-parity.test.ts`

**Interfaces:**
- Produces (todas puras, sin React ni Supabase):
  - `type PeriodType = "quincena" | "mes"`; `type LocalDate = string` (`YYYY-MM-DD`); `interface Period { type: PeriodType; start: LocalDate; end: LocalDate }`.
  - `periodContaining(d: LocalDate, type: PeriodType): Period`
  - `shiftPeriod(p: Period, delta: number): Period` (delta negativo = atrás)
  - `periodLabel(p: Period): string` → `"1–15 dic 2026"`, `"16–31 dic 2026"`, `"diciembre 2026"` (en-dash U+2013, meses en español en minúsculas).
  - `periodToUtcRange(p: Period): { from: string; to: string }` — ISO UTC; `from` = inicio 00:00 CDMX, `to` = día siguiente al fin 00:00 CDMX (exclusivo).
  - `localDateOf(instant: string | Date): LocalDate` y `todayLocal(now?: Date): LocalDate` (vía `Intl.DateTimeFormat` con `timeZone: "America/Mexico_City"`, no offset fijo).
  - `isPeriodClosed(p: Period, today: LocalDate): boolean` (`p.end < today`).
  - `toDateTimeLocalInput(instant: string): string` (`YYYY-MM-DDTHH:mm` en CDMX) y `fromDateTimeLocalInput(value: string): string` (ISO UTC).
  - En `money.ts`: `parseAmountToCents(input: string): number | null` (acepta `"145"`, `"145.5"`, `"1,234.50"`, `"$1,234.50"`; `null` si vacío, ≤ 0, > 2 decimales o > 10,000,000.00) y `amountNumberToCents(n: number): number | null` (`null` si no finito, ≤ 0, > 100,000 o > 2 decimales).

- [ ] **Step 1: Write the failing tests** en `period.test.ts`: `periodContaining("2026-12-15","quincena")` → `{start:"2026-12-01", end:"2026-12-15"}`; `"2026-12-16"` → `16…31`; `"2028-02-20","quincena"` → `end "2028-02-29"`; `"2027-02-20"` → `end "2027-02-28"`; `shiftPeriod` de `1–15 ene 2027` con `-1` → `16–31 dic 2026`; `shiftPeriod` mes `dic 2026` `+1` → `ene 2027`; `periodLabel` de los tres formatos; `periodToUtcRange` de `16–31 dic 2026` → `{from:"2026-12-16T06:00:00.000Z", to:"2027-01-01T06:00:00.000Z"}`; `localDateOf("2027-01-01T05:30:00Z")` → `"2026-12-31"` (23:30 CDMX); `fromDateTimeLocalInput("2026-12-31T23:30")` → `"2027-01-01T05:30:00.000Z"` y su inversa; `isPeriodClosed`. En `money.test.ts`: la tabla de `parseAmountToCents` y `amountNumberToCents` (`145.5 → 14550`, `0.3 → 30`, `0.1 + 0.2 → 30`, `0.001 → null`, `100000 → 10000000`, `100000.01 → null`, `-5 → null`, `0 → null`, `NaN → null`).
- [ ] **Step 2:** `npm test -- period money` → FAIL.
- [ ] **Step 3: Implement** en `period.ts` y `money.ts`. Para 2 decimales compara `Math.round(n * 100)` contra `n * 100` con tolerancia `1e-9`.
- [ ] **Step 4: Paridad con SQL** en `tests/integration/period-parity.test.ts`: para 40 fechas (incluye 15/16, fin de mes, febreros 2027/2028, 31 dic) y ambos tipos, `periodContaining` coincide con `select * from public.period_bounds($1::date, $2)`.
- [ ] **Step 5:** `npm run test:cov && npm run test:int` → PASS, cobertura `lib/domain` ≥ 80%.
- [ ] **Step 6: Commit** `feat(domain): periodos en hora CDMX y parseo de montos`.

### Task 3: Login con bloqueo y protección de rutas

**Files:**
- Create: `supabase/migrations/20261201090100_login_attempts.sql`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/LoginForm.tsx`, `src/app/(auth)/login/actions.ts`, `tests/integration/login-lock.test.ts`, `tests/e2e/auth.ts` (helper), `tests/e2e/login.spec.ts`, `scripts/write-local-env.mjs`
- Modify: `src/proxy.ts`, `.github/workflows/ci.yml` (job `e2e`), `package.json`

**Interfaces:**
- Produces:
  - SQL: tabla `public.login_attempts (id bigint generated always as identity, email text not null, attempted_at timestamptz not null default now(), success boolean not null)` + índice `(email, attempted_at desc)`, RLS activado **sin políticas**, `revoke all` de `anon, authenticated`.
  - `public.login_locked_until(p_email text) returns timestamptz` — `null` si hay < 3 fallos con `attempted_at > now() - interval '15 minutes'`; si hay ≥ 3, `max(attempted_at) + interval '15 minutes'`. `execute` a `anon, authenticated`.
  - `public.record_login_failure(p_email text) returns void` — `execute` a `anon, authenticated`.
  - `public.clear_login_failures() returns void` — borra fallos de `lower(auth.jwt() ->> 'email')`; `execute` solo a `authenticated`.
  - Las tres normalizan con `lower(btrim(p_email))`; `security definer`, `search_path = ''`. No hay función para registrar éxitos (un anónimo no debe poder "desbloquear").
  - `signIn(prev: SignInState, formData: FormData): Promise<SignInState>` en `actions.ts`, con `type SignInState = { error: string | null }`. Mensajes exactos (copy de `LoginRetro`): `"Correo o contraseña incorrectos · quedan {n} intentos"` (`n` = 3 − fallos en la ventana; "1 intento" en singular) y `"Demasiados intentos. Intenta de nuevo en {mm:ss}"`. `SignInState` lleva además `lockedUntil: string | null` para que el botón diga "BLOQUEADO" y se deshabilite. Necesita `public.login_failures_count(p_email text) returns int` (mismas reglas y grants que `login_locked_until`).
  - `signOut(): Promise<void>` (en `src/app/(auth)/login/actions.ts`, redirige a `/login`).
  - `loginAsDemo(page: Page): Promise<void>` en `tests/e2e/auth.ts` (demo del seed: `demo@duckfi.test` / `demo-duckfi-local`).

- [ ] **Step 1: Write the failing integration tests** (`login-lock.test.ts`, cliente con la publishable sin sesión): 2 fallos → `login_locked_until` es `null`; 3 fallos → fecha ≈ ahora + 15 min; fallos registrados con `" Demo@Duckfi.test "` bloquean `"demo@duckfi.test"`; `clear_login_failures` como anon → error de permiso; anon no puede `select` de `login_attempts`.
- [ ] **Step 2:** FAIL; luego escribe la migración; `npm run db:reset && npm run test:int -- login-lock` → PASS.
- [ ] **Step 3: Server action `signIn`:** Zod (`email` válido, `password` 1–200) → `login_locked_until` → si bloqueado, devolver mensaje de bloqueo **sin** llamar a Auth → `signInWithPassword` → en fallo `record_login_failure` y, si ahora está bloqueado, mensaje de bloqueo; si no, el genérico → en éxito `clear_login_failures` y `redirect("/")`.
- [ ] **Step 4: Página `/login`** según `LoginRetro`: `DuckMark`, "DUCKFI", subtítulo, `Window` `login.exe`, Correo y Contraseña (`autoComplete` `email` / `current-password`), error en `role="alert"` color `--warn`, botón "ENTRAR" / "BLOQUEADO", pie de texto. Sin Face ID (F7) ni enlace de registro. `useActionState`.
- [ ] **Step 5: `proxy.ts`:** tras `getClaims()`, sin sesión y ruta ≠ `/login` → redirect a `/login`; con sesión en `/login` → redirect a `/`. Copia las cookies de `response` al redirect.
- [ ] **Step 6: E2E en CI:** `scripts/write-local-env.mjs` lee `npx supabase status -o json` y escribe `.env.local` con `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_ENV=local`. Script npm `env:local`. En `ci.yml` job `e2e`: `npx supabase start` + `npx supabase db reset` + `npm run env:local` en lugar de `cp .env.example .env.local`; `supabase stop` en `always()`.
- [ ] **Step 7: Write e2e** `login.spec.ts`: sin sesión `/movimientos` redirige a `/login`; demo entra y llega a `/`; con email inventado (`bloqueo-<uuid>@duckfi.test`), 3 contraseñas malas → el 3.er intento ya muestra `/Demasiados intentos/` y el 4.º también; axe claro/oscuro en `/login`. Mueve las pruebas de `smoke.spec.ts` que apliquen detrás de `loginAsDemo`.
- [ ] **Step 8:** `npm run test:e2e` → PASS. **Commit** `feat(auth): login con bloqueo de 3 intentos y rutas protegidas`.

### Task 4: Estructura de la app y navegación

**Files:**
- Create: `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx`, `src/components/ui/NavIcons.tsx`
- Delete: `src/app/page.tsx` (vitrina F0)
- Modify: `src/components/ui/GlassNav.test.tsx`, `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: layout autenticado con `GlassNav` como en los mockups: INICIO `/`, MOVS `/movimientos`, FAB + `/nuevo`, HÁBITOS `/habitos`, METAS `/metas`. `/habitos` y `/metas` son páginas provisionales con `h1` y "Llega en la Fase 3/4" (no hay 404). Ajustes se abre con un `IconButton` de engrane en el encabezado de Inicio y de Movimientos. `/nuevo` no muestra el nav (pantalla completa con ×, como `CapturaRetro`). `<main>` con `pb` que respeta el nav + `env(safe-area-inset-bottom)`. `EnvBadge` en el layout.

- [ ] **Step 1: Failing tests:** en `GlassNav.test.tsx`, con `usePathname` mockeado: `/movimientos/abc` marca MOVS con `aria-current="page"` y no INICIO. En e2e (tras `loginAsDemo`): el nav tiene 5 destinos ≥ 44 px y cada uno lleva a una página con `h1` (sin 404).
- [ ] **Step 2: Implement** el layout y un Inicio provisional: encabezado con engrane, `Window` `inicio.exe` con "El tablero llega en la Fase 2" y enlaces a Nuevo y Movimientos.
- [ ] **Step 3:** `npm test && npm run test:e2e` → PASS. **Commit** `feat(app): layout autenticado y navegación de F1`.

### Task 5: Rubros y cuentas (Ajustes)

**Files:**
- Create: `src/lib/validation/catalog.ts` (+ `.test.ts`), `src/lib/data/catalog.ts`, `src/app/(app)/ajustes/page.tsx`, `src/app/(app)/ajustes/rubros/page.tsx`, `src/app/(app)/ajustes/cuentas/page.tsx`, `src/app/(app)/ajustes/actions.ts`, `tests/e2e/catalog.spec.ts`

**Interfaces:**
- Produces:
  - Zod: `categoryInputSchema` `{ name: 1–40 tras trim, kind: "income"|"expense", colorIndex: 0–5 }`; `accountInputSchema` `{ name: 1–60, type: "cash"|"debit"|"credit", initialBalance: string → cents }`. El saldo usa `parseSignedAmountToCents(input: string): number | null`, nuevo en `money.ts`: como `parseAmountToCents` pero acepta `0` y negativos (`"-1,500"` → `-150000`; deuda de tarjeta).
  - Actions (`type ActionResult = { ok: true } | { ok: false; error: string }`): `createCategory`, `updateCategory(id, …)`, `setCategoryArchived(id, archived)`, `createAccount`, `updateAccount(id, …)`, `setAccountArchived(id, archived)`, `setDefaultAccount(id)`. Todas con `revalidatePath`.
  - Helpers de lectura en `src/lib/data/catalog.ts`: `listCategories(opts?: { includeArchived?: boolean }): Promise<Category[]>`, `listAccounts(…)`, `getProfile(): Promise<Profile>` (tipos derivados de `Database`).
- [ ] **Step 1: Failing tests:** schemas (nombre vacío/41 chars → error; `colorIndex` 6 → error); `parseSignedAmountToCents` (`"0"` → 0, `"-1,500"` → -150000, `"1.234"` → null).
- [ ] **Step 2: Implement** schemas, helpers, actions y páginas según `AjustesRetro`: `/ajustes` con ventanas `cuenta.usr` (SALIR), `rubros.txt` (chips → `/ajustes/rubros`), `cuentas.dat` (→ `/ajustes/cuentas`), `atajo_ios.lnk` (→ `/ajustes/atajo`); `/ajustes/rubros` lista por tipo con muestra del color `--cat-N`, alta, renombrar, archivar/restaurar; `/ajustes/cuentas` igual + "Usar en el Atajo" (marca `default_account_id`). Archivar la cuenta por defecto la quita como predeterminada.
- [ ] **Step 3: E2E** `catalog.spec.ts`: crear rubro "Prueba-<n>" de gasto, archivarlo y comprobar que ya no aparece en `/nuevo`; axe claro/oscuro en `/ajustes`, `/ajustes/rubros`, `/ajustes/cuentas`.
- [ ] **Step 4:** unit + e2e → PASS. **Commit** `feat(ajustes): rubros y cuentas`.

### Task 6: Nuevo movimiento, edición y borrado

**Files:**
- Create: `src/lib/validation/transaction.ts` (+ `.test.ts`), `src/components/transactions/TransactionForm.tsx` (+ `.test.tsx`), `src/app/(app)/nuevo/page.tsx`, `src/app/(app)/movimientos/[id]/page.tsx`, `src/app/(app)/movimientos/actions.ts`, `tests/e2e/transactions.spec.ts`

**Interfaces:**
- Consumes: `parseAmountToCents`, `fromDateTimeLocalInput`, `toDateTimeLocalInput`, `periodContaining`, `isPeriodClosed` (Task 2); `listCategories`, `listAccounts`, `getProfile` (Task 5); `Segmented` (Task 0).
- Produces:
  - `transactionInputSchema` → `{ kind, amountCents, occurredAt (ISO UTC), accountId (uuid), categoryId (uuid), note: string | null (≤ 280) }` a partir de los campos del form `kind, amount, occurredAt, accountId, categoryId, note`.
  - Actions: `createTransaction(prev, fd): Promise<ActionResult>` (redirige a `/movimientos?period=<start>` del periodo del movimiento), `updateTransaction(id, prev, fd)`, `deleteTransaction(id)`. `source` siempre `'web'`.
  - `TransactionForm({ categories, accounts, defaultAccountId, initial?, closedPeriodWarning?: boolean, action })`.
- [ ] **Step 1: Failing tests:** schema (`amount "0"` → error "Escribe un monto mayor a 0"; nota de 281 → error); `TransactionForm`: con Gasto solo lista rubros `expense` no archivados (más el rubro actual si se edita y está archivado); el botón dice `GUARDAR EN COMIDA · DÉBITO` y cambia al elegir otro rubro/cuenta; el monto usa `PixelNumber` y **no** se oculta (spec §15).
- [ ] **Step 2: Implement** según `CapturaRetro`: × cerrar; `Segmented` GASTO/INGRESO; monto DotGothic 58 px con **teclado propio** 3×4 (1–9 . 0 ⌫; máx. 8 dígitos; un solo punto; 2 decimales) en un componente `AmountKeypad({ value: string, onChange })` con su prueba; fecha-hora (botón "Hoy · HH:MM ▾" que abre un `datetime-local`, por defecto ahora en CDMX); chips de cuenta (por defecto la del perfil); ventana `rubro.sel` con rejilla de 4 columnas; nota; botón "GUARDAR EN {RUBRO} · {CUENTA}". El monto viaja como texto en un `<input type="hidden" name="amount">`. Edición: si el periodo está cerrado, aviso `"Este periodo está cerrado. Los cambios modifican su resultado."`; borrar en dos pasos ("Borrar" → "Confirmar borrado").
- [ ] **Step 3: E2E** `transactions.spec.ts`: capturar un gasto de `145.50` en Comida y verlo en Movimientos con `−$145.50`; editarlo a `150`; borrarlo; axe claro/oscuro en `/nuevo`.
- [ ] **Step 4:** PASS. **Commit** `feat(movimientos): alta, edición y borrado`.

### Task 7: Pantalla Movimientos

**Files:**
- Create: `src/lib/domain/transactions.ts` (+ `.test.ts`), `src/components/ui/PeriodNav.tsx` (+ `.test.tsx`), `src/app/(app)/movimientos/page.tsx`, `src/components/transactions/DayWindow.tsx`
- Modify: `tests/e2e/transactions.spec.ts`

**Interfaces:**
- Consumes: Task 2 (`periodContaining`, `shiftPeriod`, `periodLabel`, `periodToUtcRange`, `localDateOf`, `isPeriodClosed`, `todayLocal`), `formatMXN`, `Window`, `Segmented`.
- Produces:
  - `interface TxRow { id; kind: "income"|"expense"; amountCents: number; occurredAt: string; note: string | null; source: "web"|"api"; categoryName: string; colorIndex: number; accountName: string }`.
  - `type TxFilter = "todos" | "gastos" | "ingresos" | "iphone"`.
  - `filterTransactions(rows: TxRow[], filter: TxFilter, query: string): TxRow[]` — búsqueda en nota y rubro, sin distinguir mayúsculas ni acentos (`normalize("NFD")`).
  - `groupByLocalDay(rows: TxRow[]): { date: LocalDate; rows: TxRow[] }[]` — días descendentes, filas descendentes por hora.
  - `totals(rows: TxRow[]): { incomeCents: number; expenseCents: number }`.
  - `PeriodNav({ period: Period; minStart: LocalDate; maxStart: LocalDate; hrefFor: (p: Period) => string })` — flechas 36 px con `aria-label` "Periodo anterior"/"Periodo siguiente", deshabilitadas en los límites.
  - Query params de `/movimientos`: `type` (`quincena|mes`, por defecto `profiles.default_period`), `period` (fecha de inicio), `filter` (`TxFilter`), `q`.
- [ ] **Step 1: Failing tests:** `groupByLocalDay` con un movimiento `2027-01-01T05:30:00Z` → grupo `"2026-12-31"`; `filterTransactions` "cafe" encuentra nota "Café"; filtro `iphone` solo `source = 'api'`; `totals`; `PeriodNav` deshabilita "siguiente" en el periodo actual y "anterior" 12 periodos atrás.
- [ ] **Step 2: Implement** la página (Server Component): lee periodo de los params (fuera de rango → el actual), consulta `transactions` con join a `categories`/`accounts` entre `from`/`to`, aplica `filterTransactions` y agrupa. Encabezado: `Segmented` QUINCENA/MES, `PeriodNav`, búsqueda (`<input type="search">` en un `<form method="get">`), filtros Todos/Gastos/Ingresos/iPhone. Franja "PERIODO CERRADO" si `isPeriodClosed`. Totales sin recuadro: Ingresos (`--up`) y Gastos (`--expense`). Un `DayWindow` (`Window` minimizable) por día, título tipo `lun_14_dic`, filas enlazadas a `/movimientos/[id]`, etiqueta `IPHONE` si `source = 'api'`. Estado vacío: "Sin movimientos en este periodo."
- [ ] **Step 3: E2E:** con el seed demo, ir un periodo atrás muestra "PERIODO CERRADO"; filtro Gastos oculta ingresos; axe claro/oscuro en `/movimientos`.
- [ ] **Step 4:** PASS. **Commit** `feat(movimientos): lista por día con periodo, filtros y búsqueda`.

### Task 8: Captura desde el Atajo (backend)

**Files:**
- Create: `supabase/migrations/20261201090200_capture.sql`, `supabase/functions/capture/index.ts`, `supabase/functions/capture/deno.json`, `supabase/functions/_shared/money.ts`, `supabase/functions/_shared/capture-message.ts`, `supabase/functions/_shared/capture-message.test.ts`, `tests/integration/capture.test.ts`
- Modify: `supabase/config.jsonc` (`functions.capture.verify_jwt = false`), `tsconfig.json` (`"allowImportingTsExtensions": true`; excluir `supabase/functions/**/index.ts`), `eslint.config.mjs` (ignorar `supabase/functions/*/index.ts`), `vitest.config.ts` (incluir `supabase/functions/_shared/**/*.test.ts`)

**Interfaces:**
- Produces:
  - Tablas: `api_tokens (id, user_id, name text default 'Atajo iOS', token_hash text unique not null, last_used_at, revoked_at, created_at)` con RLS de dueño y grants a `authenticated`; `api_token_hits (token_id uuid references api_tokens on delete cascade, minute timestamptz, hits int, primary key (token_id, minute))` con RLS sin políticas.
  - `public.capture_transaction(p_token_hash text, p_amount_cents bigint, p_category text, p_note text, p_idempotency_key text) returns jsonb` — `security definer`, `search_path = ''`, `execute` solo a `service_role`. Orden: token no revocado → si no, `{"status":"unauthorized"}`; incrementa `api_token_hits` del minuto actual y si pasa de 30 → `{"status":"rate_limited"}` (borra hits de más de 1 h); si existe `(user_id, idempotency_key)` → `{"status":"duplicate", …datos de esa fila}`; rubro por `lower(name) = lower(btrim(p_category))` no archivado → si no, `{"status":"unknown_category"}`; `profiles.default_account_id` no archivada → si no, `{"status":"no_default_account"}`; inserta con `kind` del rubro, `source 'api'`, `occurred_at now()`; `on conflict (user_id, idempotency_key) do nothing` y relee (carrera). Actualiza `last_used_at`. Éxito: `{"status":"ok","category_name","amount_cents","kind"}`.
  - `formatCaptureMessage(r: { categoryName: string; amountCents: number; kind: "income"|"expense" }): string` → `"✓ Comida −$145.50"` / `"✓ Sueldo +$1,000"`. Los segmentos "Te quedan $X hoy", "Comida al N%" y "Racha N días" se agregan en F2–F4 cuando existan esos datos.
  - Mensajes de error exactos (`CAPTURE_ERRORS`): 401 `"Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS."`; 422 monto `"El monto debe ser mayor a 0 y hasta $100,000, con máximo 2 decimales."`; 422 rubro `"No existe el rubro «{category}»."`; 422 cuenta `"Elige una cuenta para el Atajo en Ajustes › Cuentas."`; 422 cuerpo `"Faltan datos: monto, rubro e idempotency_key."`; 429 `"Demasiadas capturas seguidas. Espera un minuto."`; 500 `"No se guardó. Intenta de nuevo: nada se registró dos veces."`.
  - `index.ts`: `Deno.serve`; solo `POST` (otro → 405); `Authorization: Bearer <token>`; Zod (`npm:zod@4`) `{ amount: number | string numérico, category: string 1–40, note?: string ≤ 280, idempotency_key: string 8–100 }`; `amountNumberToCents` (copia en `_shared/money.ts`); sha256 hex con `crypto.subtle`; llama la RPC con `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (inyectadas por Supabase); responde `text/plain; charset=utf-8`.
- [ ] **Step 1: Failing unit tests** (`capture-message.test.ts`): formato de gasto/ingreso; paridad: para 20 montos, `_shared/money.ts` `formatMXN` y `amountNumberToCents` dan lo mismo que `src/lib/domain/money.ts`.
- [ ] **Step 2: Failing integration tests** (`capture.test.ts`, HTTP a `${apiUrl}/functions/v1/capture`; el token se crea insertando su hash con `adminClient`): token válido → 200 y texto `"✓ Comida −$145.50"`, fila con `source 'api'`; sin token / token revocado → 401; `amount` `0`, `-5`, `0.001`, `100000.01` → 422 y sin fila; `"145.50"` como texto → 200; `category "comida"` → 200; rubro inexistente o archivado → 422; misma `idempotency_key` dos veces en paralelo (`Promise.all`) → ambas 200 con el mismo texto y 1 fila; 31 llamadas en el mismo minuto → la 31.ª 429; perfil sin cuenta por defecto → 422; `capture_transaction` llamada con la publishable → error de permiso.
- [ ] **Step 3:** FAIL; implementa migración, `_shared` e `index.ts`. Local: `npx supabase start` sirve las funciones; si no, `npx supabase functions serve` en otra terminal (documenta en CLAUDE.md lo que resulte).
- [ ] **Step 4:** `npm run test:cov && npm run db:reset && npm run test:int` → PASS. **Commit** `feat(capture): Edge Function del Atajo con token, idempotencia y rate limit`.

### Task 9: Token del Atajo, guía y despliegue de la función

**Files:**
- Create: `src/app/(app)/ajustes/atajo/page.tsx`, `src/app/(app)/ajustes/atajo/TokenPanel.tsx`, `src/lib/tokens.ts` (+ `.test.ts`), `docs/guia-atajo-ios.md`
- Modify: `src/app/(app)/ajustes/actions.ts`, `.github/workflows/db-migrate.yml`, `.github/workflows/ci.yml`, `CLAUDE.md`, `docs/setup/cloud.md`

**Interfaces:**
- Consumes: tabla `api_tokens` (Task 8).
- Produces:
  - `generateCaptureToken(): { token: string; hash: string }` en `src/lib/tokens.ts` (`dfk_` + base64url de 32 bytes de `crypto.randomBytes`; `hash` = sha256 hex) — solo servidor (`import "server-only"`).
  - Action `regenerateCaptureToken(): Promise<{ ok: true; token: string } | { ok: false; error: string }>`: marca `revoked_at = now()` en los activos del usuario e inserta el nuevo hash.
- [ ] **Step 1: Failing tests:** `generateCaptureToken` → `token` con `/^dfk_[A-Za-z0-9_-]{43}$/`, `hash` de 64 hex y `sha256(token) === hash`; dos llamadas dan tokens distintos.
- [ ] **Step 2: Implement** `/ajustes/atajo`: estado (activo, último uso), botón "Generar token nuevo" con confirmación (revoca el anterior), el token se muestra **una vez** con botón Copiar y el aviso "Guárdalo en el Atajo ahora; no se vuelve a mostrar.", la URL `${NEXT_PUBLIC_SUPABASE_URL}/functions/v1/capture` y enlace a la guía. `docs/guia-atajo-ios.md`: pasos del Atajo (Pedir número → Elegir de lista de rubros → Obtener contenido de URL POST con JSON y `idempotency_key` = UUID generado → Mostrar notificación con el resultado), asignación al Botón de Acción y qué hacer ante 401/422/429.
- [ ] **Step 3: Despliegue:** en `db-migrate.yml`, tras "Aplicar migraciones", paso `npx supabase functions deploy capture --yes` contra el proyecto enlazado (confirma con `npx supabase functions deploy --help` los flags de CLI 3 para proyecto remoto y `--no-verify-jwt`). Limpiezas pendientes: quitar `--password` de `supabase link`; `actions/checkout@v5` y `actions/setup-node@v5` en los tres workflows. En `ci.yml` job `quality`: `denoland/setup-deno@v2` + `deno check supabase/functions/capture/index.ts` + `deno lint supabase/functions`.
- [ ] **Step 4: Docs:** CLAUDE.md (rutas `(auth)/(app)`, `npm run env:local`, cómo servir funciones local); `cloud.md` (el token de Supabase necesita permiso de Edge Functions; se despliega solo).
- [ ] **Step 5: E2E:** generar token en `/ajustes/atajo` muestra un valor `dfk_…` una vez y al recargar ya no; axe claro/oscuro. Todo el set: `npm run typecheck && npm run lint && npm run test:cov && npm run test:int && npm run test:e2e` → PASS.
- [ ] **Step 6: Commit** `feat(ajustes): token del Atajo, guía y despliegue de capture`.
