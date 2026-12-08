# Registro con código de invitación — plan de implementación (PR 1 de 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que un conocido con código de invitación cree su cuenta en `/registro`, entre directo y encuentre ya una cuenta Efectivo y los rubros Comida, Otros y Sueldo.

**Architecture:** Supabase Auth llama al hook de Postgres `public.hook_before_user_created` antes de crear cada usuario. El hook compara el código (`user_metadata.invite_code`) contra hashes en `invite_codes`. El trigger existente `handle_new_user` también crea los datos iniciales. Next.js solo llama `auth.signUp` con la llave publicable.

**Tech Stack:** Next.js 16 (Server Actions + Zod 4), Supabase (Postgres 17, Auth, pgcrypto en `extensions`), Vitest, Playwright + axe.

**Spec:** `docs/specs/2026-12-08-registro-y-bienvenida-design.md` (secciones 1 y 2). Base: `docs/specs/2026-11-30-duckfi-design.md`.

## Global Constraints

- Rama `feat/registro-invitacion` (ya existe, con el diseño commiteado). PR a `dev` con la plantilla y la sección "Asistencia de IA". `dev` no acepta push directo.
- TDD: cada tarea empieza por la prueba que falla. Commits convencionales.
- Código en inglés, textos de UI y docs en español. Botones táctiles ≥ 44 px.
- La llave secreta (`service_role`/`sb_secret_…`) nunca en `src/`.
- Migración nueva: `supabase/migrations/20261209090000_registro_invitacion.sql` (después de `20261208120000_capture_options.sql` del PR #29).
- **Entorno compartido:** otro agente usa el mismo Supabase local. Aplica la migración con `npx supabase migration up`; NO `db:reset`. Cambiar `config.jsonc` exige `npm run db:stop && npm run db:start`: **pide permiso al dueño antes de reiniciar**.
- Mensaje de código inválido, exacto: `El código de invitación no es válido`.
- Código local de pruebas (solo `supabase/seeds/e2e.sql`, nunca en `seed.sql`, que corre en qa): `DUCKFI-LOCAL`.

## Review Focus

1. **Seed y datos iniciales duplicados:** `seed.sql` y `seeds/e2e.sql` insertan en `auth.users` y el trigger se dispara. Demo, prefs y vales no deben ganar otro "Efectivo", "Comida" ni "Sueldo". Prueba en Task 2.
2. **Usuarios creados con la API admin:** si el hook también corre para `auth.admin.createUser`, todas las pruebas de integración fallarían. El helper siempre manda el código local. Prueba en Task 2.
3. **Código con mayúsculas o espacios** (`" duckfi-local "`) debe aceptarse. Prueba en Task 2.
4. **Correo ya registrado:** mensaje claro, sin revelar nada más. Prueba en Task 3.
5. **Usuario con sesión que abre `/registro`:** va a `/`. Y `/privacidad` abre con y sin sesión. Prueba en Task 1.

---

### Task 1: Reglas puras: acceso por ruta y color libre

**Files:**
- Create: `src/lib/domain/routes.ts`, `src/lib/domain/routes.test.ts`
- Create: `src/lib/domain/categories.ts`, `src/lib/domain/categories.test.ts`
- Modify: `src/proxy.ts` (usar `routeAccess`)

**Interfaces:**
- Produces: `routeAccess(pathname: string, isLoggedIn: boolean): "allow" | "/login" | "/"`
- Produces: `nextFreeColor(usedColorIndexes: readonly number[]): number` (0–5)

- [ ] **Step 1: Pruebas que fallan**

```ts
// routes.test.ts
it.each([
  ["/login", false, "allow"], ["/registro", false, "allow"], ["/privacidad", false, "allow"],
  ["/", false, "/login"], ["/nuevo", false, "/login"],
  ["/login", true, "/"], ["/registro", true, "/"], ["/privacidad", true, "allow"],
  ["/", true, "allow"],
])("routeAccess(%s, %s) → %s", (path, logged, expected) => {
  expect(routeAccess(path, logged)).toBe(expected);
});

// categories.test.ts
it("primer color sin usar", () => expect(nextFreeColor([0, 1, 3])).toBe(2));
it("vacío → 0", () => expect(nextFreeColor([])).toBe(0));
it("todos usados → el menos usado, el menor en empate", () =>
  expect(nextFreeColor([0, 0, 1, 2, 3, 4, 5, 1])).toBe(2));
it("ignora índices fuera de 0–5", () => expect(nextFreeColor([7, -1])).toBe(0));
```

- [ ] **Step 2:** `npx vitest run src/lib/domain/routes.test.ts src/lib/domain/categories.test.ts` → FAIL (módulos no existen).
- [ ] **Step 3:** Implementar ambas funciones. `/login` y `/registro` son solo sin sesión; `/privacidad` es pública. En `proxy.ts`, reemplazar `isLoginRoute` por `routeAccess` y redirigir a lo que devuelva (conservando el copiado de cookies y `cache-control` actual).
- [ ] **Step 4:** Mismo comando → PASS; `npm run typecheck`.
- [ ] **Step 5:** `git commit -m "feat: rutas públicas de registro y color libre para rubros"`

### Task 2: Migración: invitaciones, hook y datos iniciales

**Files:**
- Create: `supabase/migrations/20261209090000_registro_invitacion.sql`
- Modify: `supabase/config.jsonc` (`enable_signup: true`, `minimum_password_length: 8`, bloque `hook.before_user_created` con `"uri": "pg-functions://postgres/public/hook_before_user_created"`)
- Modify: `supabase/seed.sql`, `supabase/seeds/e2e.sql`
- Modify: `tests/integration/helpers.ts`
- Create: `tests/integration/signup.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (agregar a mano `invite_codes` y `profiles.onboarded_at`; no regenerar: BD compartida)

**Interfaces:**
- Produces (SQL): tabla `public.invite_codes (id uuid pk default gen_random_uuid(), code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'), active boolean not null default true, note text, created_at timestamptz not null default now())`
- Produces (SQL): `public.hook_before_user_created(event jsonb) returns jsonb`
- Produces (SQL): `profiles.onboarded_at timestamptz null`
- Produces (TS): `createTestUser(email: string, opts?: { keepDefaults?: boolean })`, `LOCAL_INVITE_CODE = "DUCKFI-LOCAL"` en `helpers.ts`

- [ ] **Step 1: Pruebas que fallan** en `signup.test.ts`, con un cliente publicable sin sesión (`client.auth.signUp`) y correos de `uniqueEmail("signup")`, borrados en `afterAll`:
  - `"crea la cuenta con código válido y los datos iniciales"`: `signUp({ email, password: "pw-segura-123", options: { data: { display_name: "Ana", invite_code: "DUCKFI-LOCAL" } } })` → `error` null y `session` no null. Como el usuario: `accounts` = `[{ name: "Efectivo", type: "cash" }]` y es `profiles.default_account_id`. `categories` ordenadas por `color_index` = `[["Comida","expense",0],["Otros","expense",1],["Sueldo","income",2]]`. `profiles.onboarded_at` null. Con admin: `raw_user_meta_data` sin la llave `invite_code`.
  - `"acepta el código con espacios y minúsculas"`: `invite_code: " duckfi-local "` → sin error.
  - `it.each([["incorrecto","NO-EXISTE"],["vacío",""],["desactivado","DUCKFI-OFF"]])` `"rechaza código %s"` → `error.message` contiene `El código de invitación no es válido` y `admin.auth.admin.listUsers` no tiene ese correo. (`DUCKFI-OFF` se inserta `active = false` en `beforeAll` con `postgres(dbUrl)` y se borra en `afterAll`.)
  - `"los usuarios del seed no tienen datos iniciales duplicados"`: con `postgres(dbUrl)`, para los ids `…0001` (demo) y `…0002` (prefs): `count(*) where name = 'Efectivo'` ≤ 1 y `onboarded_at is not null`.
  - `"createTestUser quita los datos iniciales salvo keepDefaults"`: sin opción → 0 cuentas y 0 rubros; con `keepDefaults: true` → 1 cuenta y 3 rubros.
  - `"invite_codes no se lee desde la app"`: `select` como `authenticated` → `data` vacío o `error` no nulo; como `anon` igual.
- [ ] **Step 2:** `npm run test:int -- signup` → FAIL.
- [ ] **Step 3: Migración**, en este orden:
  1. `invite_codes` con RLS activado, sin políticas para `anon`/`authenticated`; `grant select on public.invite_codes to supabase_auth_admin` y una política `for select to supabase_auth_admin using (true)`.
  2. `hook_before_user_created(event jsonb)`: `security definer`, `set search_path = ''`. Normaliza `upper(btrim(event->'user'->'user_metadata'->>'invite_code'))` y compara `encode(extensions.digest(<normalizado>, 'sha256'), 'hex')` con un `code_hash` activo. Coincide → `'{}'::jsonb`. Si no → `jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'El código de invitación no es válido'))`. `grant execute … to supabase_auth_admin`; `revoke … from public, anon, authenticated`.
  3. `alter table profiles add column onboarded_at timestamptz`; `update profiles set onboarded_at = now()` (backfill de todos los existentes).
  4. `create or replace function public.handle_new_user()` (misma firma y `security definer`): inserta el perfil; si `current_setting('duckfi.skip_defaults', true)` no es `'on'`, inserta Efectivo (`cash`, 0), Comida (expense, 0), Otros (expense, 1) y Sueldo (income, 2), y pone `default_account_id`. Siempre borra `invite_code` de `raw_user_meta_data` (`update auth.users set raw_user_meta_data = raw_user_meta_data - 'invite_code' where id = new.id`). Inserta con `user_id = new.id` explícito (`auth.uid()` es null aquí). Los íconos siguen el seed: `utensils`, `circle-dashed`, `briefcase`.
- [ ] **Step 4: Seeds.** Primera línea dentro del `begin;` de cada bloque que inserta en `auth.users`, en `seed.sql` y `seeds/e2e.sql`: `set local duckfi.skip_defaults = 'on';`. Cada bloque debe dejar `onboarded_at = now()` a su usuario. En `seeds/e2e.sql`, insertar el código local: `insert into public.invite_codes (code_hash, note) values (encode(extensions.digest('DUCKFI-LOCAL','sha256'),'hex'), 'solo local/CI') on conflict do nothing;`.
- [ ] **Step 5: Helper.** `createTestUser` manda `user_metadata: { invite_code: LOCAL_INVITE_CODE }` en `admin.createUser`. Salvo `keepDefaults`, con el admin pone `default_account_id = null` y borra las cuentas y rubros del usuario.
- [ ] **Step 6: Aplicar en local.** `npx supabase migration up`; luego `psql`/`postgres` con el `insert` del código local (la BD compartida no corrió el seed nuevo). Pedir permiso al dueño y `npm run db:stop && npm run db:start` para activar `config.jsonc`.
- [ ] **Step 7:** `npm run test:int` completo → todo PASS (la única falla conocida previa es `habits.test.ts › Cocinar en casa lleva 6 días`, que depende de la fecha del seed; anotar si persiste).
- [ ] **Step 8:** `git commit -m "feat(db): códigos de invitación y datos iniciales de cuenta nueva"`

### Task 3: Pantalla `/registro`

**Files:**
- Create: `src/lib/validation/signup.ts`, `src/lib/validation/signup.test.ts`
- Create: `src/app/(auth)/registro/page.tsx`, `src/app/(auth)/registro/RegisterForm.tsx`, `src/app/(auth)/registro/actions.ts`, `src/app/(auth)/registro/actions.test.ts`
- Modify: `src/app/(auth)/login/page.tsx` (enlace)

**Interfaces:**
- Consumes: `routeAccess` (Task 1) ya protege la ruta; la BD de Task 2.
- Produces: `signupSchema` (Zod), `signUp(prev: SignUpState, formData: FormData): Promise<SignUpState>`, `type SignUpState = { error: string | null; values?: { displayName: string; email: string; inviteCode: string } }`

- [ ] **Step 1: Pruebas que fallan.**
  - `signup.test.ts`: válido con `{ displayName: "Ana", email: "ana@x.mx", password: "12345678", inviteCode: "ABC", privacy: "on" }`. Errores y mensajes: nombre vacío → `Escribe tu nombre`; nombre de más de 40 → `Máximo 40 caracteres`; correo mal → `Escribe un correo válido`; contraseña de 7 → `Mínimo 8 caracteres`; código vacío → `Escribe tu código de invitación`; sin `privacy` → `Acepta el aviso de privacidad`.
  - `actions.test.ts` (mismo patrón de mocks que `login/actions.test.ts`):
    - datos inválidos → `error` = primer mensaje de Zod, sin llamar `auth.signUp`.
    - `signUp` llamado con `options.data = { display_name, invite_code }`.
    - éxito → `redirect("/")`.
    - error cuyo mensaje contiene `El código de invitación no es válido` → ese mismo texto.
    - `code: "user_already_exists"` → `Ese correo ya tiene cuenta. Entra con tu contraseña.`
    - `code: "weak_password"` → `Elige una contraseña más segura.`
    - cualquier otro → `No se pudo crear la cuenta. Intenta de nuevo en un momento.`
    - En todos los errores conserva `values` sin la contraseña.
- [ ] **Step 2:** `npx vitest run src/lib/validation/signup.test.ts "src/app/(auth)/registro"` → FAIL.
- [ ] **Step 3:** Implementar. Al éxito, igual que `signIn`: borrar `PRIVACY_COOKIE` antes del `redirect("/")`. Formulario en `Window title="registro.exe"` con el estilo de `LoginForm`: Nombre, Correo, Contraseña (`autoComplete="new-password"`), Código de invitación (`autoCapitalize="characters"`), casilla "Leí el [aviso de privacidad](/privacidad)", botón **CREAR CUENTA** (h-12) y debajo "¿Ya tienes cuenta? **Entra**" → `/login`. Error en `role="alert"`.
- [ ] **Step 4:** Login: cambiar el pie a "¿Tienes un código de invitación? **Crea tu cuenta**" (enlace ≥ 44 px a `/registro`) y mantener "Tras 3 intentos fallidos el acceso se bloquea 15 min.". Quitar "Registro cerrado: solo existe tu cuenta.".
- [ ] **Step 5:** Mismo comando de Step 2 → PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 6:** `git commit -m "feat: registro con código de invitación"`

### Task 4: Aviso de privacidad, textos de Ajustes y color libre en el editor

**Files:**
- Create: `src/app/privacidad/page.tsx` (fuera de los grupos: se ve con y sin sesión)
- Modify: `src/app/(app)/ajustes/page.tsx` (`AccountWindow`)
- Create: `src/lib/data/session.ts` (`getUserEmail(): Promise<string | null>` con `supabase.auth.getUser()`)
- Modify: `src/app/(app)/ajustes/CategoriesEditor.tsx` (`CategoryForm` recibe `defaultColorIndex`)
- Test: `src/app/(app)/ajustes/CategoriesEditor.test.tsx` (crear)

**Interfaces:**
- Consumes: `nextFreeColor` (Task 1).

- [ ] **Step 1: Prueba que falla** `"el alta propone el primer color libre del mismo tipo"`: `CategoriesEditor` con gastos de color 0 y 1 y un ingreso de color 2. Al tocar `+ RUBRO`, el `ColorPicker` tiene marcado el 2 (gasto); al cambiar Tipo a Ingreso, marca el 0.
- [ ] **Step 2:** `npx vitest run "src/app/(app)/ajustes/CategoriesEditor.test.tsx"` → FAIL.
- [ ] **Step 3:** En el alta, `colorIndex` inicial = `nextFreeColor` de los rubros activos del tipo elegido; se recalcula al cambiar el tipo mientras el usuario no haya tocado el color. La edición conserva el color actual.
- [ ] **Step 4:** `AccountWindow`: debajo del nombre, el correo de `getUserEmail()` en lugar de "Cuenta única · registros cerrados".
- [ ] **Step 5:** `/privacidad`, en `Window title="privacidad.txt"`, con título "Aviso de privacidad" y estas secciones:
  - Qué guardamos: correo, nombre y lo que registras (movimientos, cuentas, rubros, hábitos, metas).
  - Dónde: Supabase (base de datos) y Vercel (la app).
  - Quién puede verlo: tú. El administrador de Duckfi técnicamente puede acceder a la base de datos; no la revisa ni la comparte.
  - Para qué: solo para que la app funcione. No se vende ni se usa para publicidad.
  - Borrar tu cuenta: pídelo a quien te dio el código y se borra todo.

  Enlace "Volver" a `/registro`. El texto final lo revisa el dueño en el PR.
- [ ] **Step 6:** Step 2 → PASS; `npm test`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 7:** `git commit -m "feat: aviso de privacidad, correo en Ajustes y color libre al crear rubro"`

### Task 5: E2E, documentación y PR

**Files:**
- Create: `tests/e2e/registro.spec.ts`
- Modify: `tests/e2e/login.spec.ts` y `tests/e2e/ajustes.spec.ts` (solo si buscan los textos quitados)
- Create: `docs/adr/0003-registro-por-invitacion.md` (formato de `docs/adr/template.md`)
- Modify: `docs/specs/2026-11-30-duckfi-design.md` §2 y §3, `docs/setup/cloud.md`, `CLAUDE.md` (primera línea: "un solo usuario" → "usuarios por invitación"; agregar la excepción de `invite_codes` a la regla "Toda tabla: user_id")

- [ ] **Step 1: E2E que falla** (`registro.spec.ts`, correo `e2e-registro-${randomUUID()}@duckfi.test`):
  - `"registro con código válido llega a Inicio"`: llenar con `DUCKFI-LOCAL`, marcar la casilla, CREAR CUENTA → URL `/`; en `/nuevo` hay botones Comida y Otros y la cuenta Efectivo.
  - `"código inválido muestra el error"` → `El código de invitación no es válido` y sigue en `/registro`.
  - `"login enlaza al registro"`.
  - axe sin violaciones en `/registro` y `/privacidad`, claro y oscuro.
- [ ] **Step 2:** Avisar al dueño antes de correr e2e (entorno compartido). `npx playwright test tests/e2e/registro.spec.ts` → FAIL antes de Task 3/4 o PASS después; correr también `login.spec.ts` y `ajustes.spec.ts`.
- [ ] **Step 3: Docs.**
  - **ADR 0003:** contexto (conocidos, sin pantalla de admin), decisión (hook + `invite_codes` con hash, confirmación de correo apagada, sin recuperar contraseña por ahora), consecuencias (RLS sin `user_id` en `invite_codes`, el dueño restablece contraseñas desde Studio).
  - **`cloud.md`:**
    - Activar *Allow new users to sign up*.
    - Desactivar *Confirm email*.
    - Mínimo de contraseña 8.
    - Activar el hook *Before User Created* → `public.hook_before_user_created`.
    - SQL para crear un código (≥ 10 caracteres al azar): `insert into public.invite_codes (code_hash, note) values (encode(extensions.digest(upper('<CÓDIGO>'),'sha256'),'hex'), 'conocidos');`. Desactivarlo: `update … set active = false`.
    - Restablecer una contraseña desde Authentication › Users.
- [ ] **Step 4: Verificación final:** `npm run typecheck && npm run lint && npm test && npm run test:int`; e2e de los tres specs tocados. Pegar el resultado en el PR.
- [ ] **Step 5:** `git commit -m "docs: ADR de registro por invitación y guía de nube"`, `git push -u origin feat/registro-invitacion`, `gh pr create --base dev` con la plantilla. Dejar en "Asistencia de IA" que el texto de `/privacidad` lo revisa el dueño.
