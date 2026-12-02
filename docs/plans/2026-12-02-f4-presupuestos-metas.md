# F4 Presupuestos y metas — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Presupuestos por rubro y periodo con alertas visuales, metas con aportes, gráfica de proyección y simulador de aporte extra. Disponible hoy pasa a usar los presupuestos por rubro, "Para metas" reemplaza a "Neto" y `presupuestos.txt` llega a Inicio. De paso: arrastrar ventanas desde toda la barra (pedido del iPhone), saldo oculto en `cuentas.dat` y `/habitos` alineado con su mockup.

**Architecture:**
- **Cálculos:** presupuestos, "Para metas", proyección e historial de metas y la geometría de la gráfica son funciones puras en `src/lib/domain/budgets.ts` y `src/lib/domain/goals.ts`, hechas con TDD.
- **SQL:** tres tablas nuevas (`budgets`, `goals`, `goal_contributions`) con FKs compuestas `(…_id, user_id)`; sin funciones SQL nuevas.
- **Privacidad:** todo se formatea en el servidor. La gráfica de metas y el simulador reciben **solo geometría y textos ya armados** (los 3 escenarios del simulador se calculan en el servidor), así que ningún monto en centavos viaja al cliente.
- **UI:** `/metas` según `MetasRetro.dc.html`; editores en `/metas/presupuestos`, `/metas/nueva` y `/metas/[id]`. El `presupuestos.txt` de Inicio es el de `DashRetro` (celdas de 10).

**Tech Stack:** Next.js 16 (App Router, Server Actions, `cacheComponents`), Supabase (Postgres + RLS), Zod 4, `@dnd-kit/core` 6.3.1, Vitest, Playwright + axe.

**Spec:** `docs/specs/2026-11-30-duckfi-design.md`, secciones:
- §6 (componentes, "nunca solo color: cerca / excedido");
- §7 (Inicio: `presupuestos.txt` y "Para metas"; fila Presupuestos y metas; reglas **Disponible hoy** y **Proyección de meta**);
- §8 (`budgets`, `goals`, `goal_contributions`; seed con 2 metas);
- §9 (Server Actions de presupuestos y metas);
- §12 (unitarias de proyección de metas, RLS, axe);
- §14 F4.

Planes anteriores: `docs/plans/2026-12-01-f2-inicio.md`, `docs/plans/2026-12-01-f3-habitos.md` (ambos ya en `origin/dev`).

## Global Constraints

- Montos en centavos; MXN; zona horaria `America/Mexico_City`; quincena = días 1–15 y 16–fin de mes.
- **Presupuesto del periodo** (decisión del usuario, 2026-12-02):
  - Si el usuario tiene al menos un presupuesto por rubro **activo**, el presupuesto del periodo es la suma de los límites de sus rubros para el tipo de periodo. Si no, se usa `profiles.period_budget_cents` como en la F2 (×2 en mes). Si tampoco hay, no hay presupuesto.
  - `budgets` guarda un límite por rubro y `period_type` (`'quincena' | 'mes'`), `unique (user_id, category_id, period_type)` (ruling: clave por usuario, evita oráculo entre usuarios).
  - Si un rubro solo tiene límite del otro tipo, se deriva: mes = 2 × quincena; quincena = `floor(mes / 2)`. El límite propio siempre gana al derivado.
  - *Ruling:* los presupuestos de rubros **archivados** no se muestran ni se suman, pero se conservan (al restaurar el rubro vuelven). Si todos los rubros con presupuesto están archivados, aplica el respaldo del perfil.
  - *Ruling:* solo se presupuestan rubros de gasto (la acción rechaza los de ingreso).
  - *Ruling:* los presupuestos no tienen historial. Un periodo cerrado se compara con los límites de hoy.
- **Disponible hoy** = (presupuesto del periodo − gastado − comprometidos) ÷ días restantes. *Ruling:* "gastado" son **todos** los gastos del periodo, también los de rubros sin presupuesto (fórmula de la spec, conservadora). Comprometidos sigue en 0 hasta la F5.
- **Uso por rubro:** `pct = floor(gastado × 100 / límite)`.
  - **Excedido** si `gastado > límite`; **cerca** si `gastado × 100 ≥ 80 × límite`.
  - *Ruling:* con `gastado = límite` exacto es "100% · cerca", no excedido. Así "Excedido por $X" nunca muestra $0 ni un negativo.
  - La alerta solo aparece con 80% o más y siempre lleva texto, nunca solo color.
- **"Para metas"** (KPI de `resumen.dat`, reemplaza a "Neto") = ingresos − gastos − aportes a metas del periodo.
  - Nota: "Libre esta quincena" / "Libre este mes". Tono `up` si es ≥ 0 y `warn` si es < 0.
  - Cuentan los aportes de metas archivadas: el dinero sí se apartó en ese periodo.
- **Aportes:** tabla propia, no son movimientos y no mueven saldos de cuentas. `contributed_at` es una **fecha local** (`date`), no un instante, porque el formulario solo pide la fecha y el agrupado es por quincena. No se aceptan fechas futuras.
- **Proyección de meta** (spec §7):
  - Promedio de aportes de las **4 quincenas cerradas** anteriores a la actual, más el extra del simulador.
  - *Ruling:* la quincena en curso no entra al promedio (para no diluirlo los primeros días). Sus aportes sí bajan lo que falta.
  - Quincenas restantes `N = ceil(falta / (promedio + extra))`. Fecha proyectada = fin de la quincena `N` después de la actual (los aportes futuros empiezan en la siguiente). "tarde" si cae después de `target_date`; si no, "a tiempo".
  - Meta cumplida (`ahorrado ≥ meta`) → "¡Meta cumplida!", falta 0 y sin proyección.
  - Promedio 0 y sin extra → "Sin aportes recientes" y sin proyección. *Ruling:* con extra > 0, el simulador sí proyecta solo con el extra.
- **Simulador** (mockup): un solo selector "Aporte extra por quincena" para todas las metas, con +$0 / +$500 / +$1,000 (0, 50000, 100000 centavos).
  - *Ruling de privacidad:* esas etiquetas son montos hipotéticos, no datos del usuario. Se ven aun en modo privado y las pruebas de privacidad excluyen ese grupo.
  - *Ruling de accesibilidad:* los botones miden 44 px de alto, no los 34 px del mockup. Se anota en `docs/design/metas.md`.
- **Modo privado:** todo monto pasa por `formatMXN(…, { hidden })` en el servidor; los porcentajes, fechas y meses sí se ven.
- **Toda tabla nueva:** `user_id uuid not null default auth.uid() references auth.users on delete cascade`, RLS `"<tabla>: solo el dueño" for all to authenticated using/with check (user_id = (select auth.uid()))`, `revoke all … from anon`, grants solo a `authenticated` y `service_role`. Montos `bigint` con `check (> 0)` y tope.
- **Migración** `supabase/migrations/20261204090000_f4_presupuestos_metas.sql` (después de la F3, `20261203090000`).
- **Accesibilidad:** botones táctiles de 44 px o más. Excepciones aceptadas: barra de ventana de 32 px y asa; flechas de periodo de 36 px; y, nuevo, el enlace "editar ›" dentro de la barra de `presupuestos.txt`, que mide 32 px de alto como la barra. axe sin violaciones serious/critical en claro y oscuro.
- **E2E** (regla de `tests/e2e/auth.ts`: un archivo en serie por cada usuario semilla que muta):
  - Presupuestos y metas se prueban en `metas.spec.ts` con el **demo**, usando rubros y metas con nombres únicos (`unique("Rub")`, `unique("Meta")`), y limpian en `try/finally`, como `habits.spec.ts` y `catalog.spec.ts`. Las pruebas que mutan corren en serie y solo en chromium.
  - *Justificación:* no se usa `prefs` porque `inicio.spec.ts` prueba ahí "Define tu presupuesto", que depende de que `prefs` **no** tenga presupuestos por rubro (con presupuestos, la regla 1 los haría ganar). Un rubro nuevo del demo no cambia ninguna aserción de solo lectura.
  - Ninguna prueba afirma totales globales del demo ("Te quedan", "Para metas", total de metas), porque cambian mientras corren las demás.
  - Se agrega la línea correspondiente al comentario de `auth.ts`.
- **Convenciones:** nombres en inglés en el código y UI en español; TDD; commits convencionales con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; cobertura de 80% o más en `src/lib/domain`.

**Fuera de alcance en F4:**

| Pieza | Fase |
|---|---|
| Ventana `compromisos.dat` (MSI + recurrentes) de `MetasRetro`; pagos comprometidos en Disponible hoy | F5 |
| Ventana `por_pagar` en Inicio | F5 |
| Avisos de presupuesto 80% / excedido y de metas | F5 |
| Proyección de meta en la cinta de avisos | F6 |
| Hojas "Presupuestos" y "Metas" en Exportar | F6 |
| Historial de límites de presupuesto | — |

## Review Focus

1. **Presupuesto del periodo: por rubro, derivado o respaldo del perfil.**
   - Con presupuestos por rubro **y** `period_budget_cents`, ganan los rubros.
   - En mes con solo límites de quincena se usa el doble; en quincena con solo límite de mes, `floor(mes/2)` (120001 → 60000).
   - Un rubro archivado no se suma; si solo quedan archivados, vuelve el respaldo del perfil.
   - Prueba: Task 1 (`effectiveLimits`, `budgetLines`, `resolvePeriodBudget`) y Task 6 (e2e: el demo, que tiene ambos, muestra Disponible hoy con los rubros).
2. **Meta cumplida, fecha meta pasada o sin aportes recientes.**
   - Cumplida: `remainingCents` es 0, nunca negativo, y no hay proyección ni línea punteada.
   - Fecha ya pasada y sin cumplir: "tarde", y la gráfica no dibuja proyección más allá del borde.
   - Sin aportes en las 4 quincenas cerradas: "Sin aportes recientes", nunca `Infinity` ni `NaN`. Con el simulador en +$500 sí proyecta.
   - Prueba: Task 1 (`goalProjection`, `goalChartGeometry`, `goalStatusText`).
3. **Modo privado en `/metas`, en el simulador y en Inicio.**
   - Ningún monto real en el HTML ni en el payload RSC: hero, alertas "Quedan / Excedido por", total de `metas.exe`, etiquetas "META", formularios de lista.
   - La gráfica recibe solo coordenadas; los escenarios del simulador vienen ya calculados del servidor.
   - Los porcentajes y las fechas sí se ven. Las etiquetas del simulador son la única excepción, y es deliberada.
   - Prueba: Task 4 (componentes con `hidden`) y Task 5 (e2e: `FORMATTED_AMOUNT` contra regiones y contra `page.content()`).
4. **Integridad entre usuarios y borrados.**
   - A no puede presupuestar un rubro de B ni aportar a una meta de B (`23503`, FK compuesta).
   - `limit_cents = 0` → `23514`; un segundo límite del mismo rubro y tipo → `23505`.
   - Borrar un rubro borra sus presupuestos; borrar una meta borra sus aportes.
   - La acción rechaza presupuestar un rubro de ingreso.
   - Prueba: Task 2 (integración) y Task 3 (acciones).
5. **Arrastrar desde toda la barra sin romper el minimizar.**
   - Un toque corto en la barra minimiza o restaura.
   - Una pulsación larga (250 ms) arrastra, y el clic que llega al soltar se ignora.
   - `Space` sobre la barra minimiza, no arrastra; el teclado sigue reordenando desde el asa.
   - Las pruebas existentes de `Window`, `WindowBoard` y la de reordenar con teclado en e2e siguen en verde.
   - Prueba: Task 0 (`WindowBoard.test.tsx` y e2e con toques CDP en `inicio.spec.ts`).

**Fidelidad visual:**
- **Los mockups mandan.**
  - `/metas`: `.claude/mockups/MetasRetro.dc.html`. Es un solo archivo; el tema oscuro sale de su prop `dark`, con la paleta `D` en su script.
  - `presupuestos.txt` de Inicio: `DashRetro.dc.html` / `DashOscuro.dc.html`.
  - `/habitos` (Task 7): `HabitosRetro.dc.html`.
- Los editores (`/metas/presupuestos`, `/metas/nueva`, `/metas/[id]`) **no** tienen mockup y siguen el estilo de los editores de Ajustes (`catalog-ui`).
- Antes de cada commit con UI, toma capturas en 402×874 en claro y en oscuro y compáralas.
- Anota los valores y desviaciones en `docs/design/metas.md`, un archivo nuevo, y los de la Task 7 en `docs/design/habitos.md`.

**Valores exactos de `MetasRetro`:**
- **Encabezado:** `h1` "Presupuestos y metas" de 26 px bold y, a la derecha, solo el `EyeButton` de 44 px (sin engrane ni tema). Debajo, a 12 px, una fila con `Segmented` QUINCENA/MES a la izquierda y la etiqueta del periodo (13 px semibold, `periodLabel`) a la derecha.
- **Hero:**
  - A la izquierda, "Te quedan" (13 px semibold), el monto en DotGothic16 de 44 px color `--accent` (`--warn` si es negativo, con "−$") y "de {total} · {N días restantes}" (12 px `--muted`).
  - A la derecha, el % usado en DotGothic16 de 28 px.
  - Debajo, a 8 px, la barra apilada de 14 px de alto con borde de 2 px `--line` y fondo `--surface`. Lleva un segmento por rubro en su color `--cat-N` y `role="img"` con `aria-label` "Usado N% del presupuesto total, dividido por rubro".
- **`presupuestos.txt`:**
  - Barra principal; a su derecha, el enlace "editar ›" a `/metas/presupuestos`.
  - Cuerpo con `padding: 4px 12px 8px`.
  - Filas en rejilla `12px | 1fr | 96px | 52px`, `gap: 10px`, `min-height: 40px`:
    - cuadro de color de 10 px;
    - nombre de 14 px, y debajo, solo con 80% o más, una línea de alerta de 11 px bold `--warn`: "Excedido por $X" o "Quedan $X";
    - barra de 6 px sobre `--grid`, con ancho `min(pct,100)%`, en `--warn` con 80% o más y si no en el color del rubro;
    - pct en Space Mono 13 px bold a la derecha, `--warn` con 80% o más.
  - Ordenadas por % de mayor a menor.
- **`metas.exe`:**
  - Barra secundaria; a su derecha, el total ahorrado en las metas activas.
  - Cuerpo con `padding: 12px` y `gap: 16px`.
  - Fila "Aporte extra por quincena" (12 px `--muted`) con 3 botones `aria-pressed`, borde de 2 px, 12 px bold; el elegido va en `--tab-on`.
  - **Por meta:**
    - nombre (15 px bold) y pct en DotGothic16 de 26 px;
    - SVG `viewBox="0 0 340 120"` (`preserveAspectRatio="none"`, 100% × 120 px):
      - línea meta punteada `3 4` en y=14, color `--muted`;
      - área `--accent` con `fill-opacity: 0.14`;
      - polilínea histórica `--accent` de 3 px;
      - proyección punteada `6 5` de 3 px en `--up` (a tiempo) o `--warn` (tarde);
      - línea vertical "hoy" de 1 px `--line` de y=10 a y=116;
      - cuadro de 8 px al final de la proyección;
    - fila de etiquetas en Space Mono 10 px `--muted`: "{INICIO}", "HOY" y "META {MES AÑO}";
    - texto de 13 px con `line-height: 1.4`.
- **Ventanas:** las barras de `MetasRetro` y `HabitosRetro` son `div`, no botones, así que esas ventanas no se minimizan (prop `collapsible={false}`, Task 4).

---

### Task 0: Arreglos — arrastrar desde toda la barra y saldo oculto en `cuentas.dat`

Pedido del usuario tras probar la F2 en el iPhone: mover una ventana con pulsación larga en **cualquier parte** de la barra, no solo en el `⠿`.

**Files:**
- Modify:
  - `src/components/ui/Window.tsx` (+ test);
  - `src/components/ui/WindowBoard.tsx` (+ test);
  - `src/app/(app)/ajustes/AccountsEditor.tsx`;
  - `src/app/(app)/ajustes/cuentas/page.tsx`;
  - `src/app/(app)/ajustes/actions.ts`;
  - `src/lib/validation/catalog.ts` (+ test).
- Test:
  - `tests/e2e/inicio.spec.ts` (grupo en serie de `prefs`);
  - `tests/e2e/catalog.spec.ts`.

**Interfaces:**
- Consumes: `WindowDragHandle`, `TOUCH_CONSTRAINT { delay: 250, tolerance: 8 }`, `MouseAndPenSensor { distance: 6 }` (F2); `isPrivate` (F2).
- Produces:
  - `WindowDragHandle` gana dos campos:
    - `barListeners?: DraggableSyntheticListeners`: los `listeners` de dnd-kit **sin** `onKeyDown`, para que `Space`/`Enter` en la barra sigan minimizando.
    - `shouldIgnoreClick?: () => boolean`.
  - La barra (el botón que alterna) recibe `{...barListeners}` y las clases `touch-manipulation select-none [-webkit-touch-callout:none]`.
  - En su `onClick`, si `shouldIgnoreClick?.()` devuelve `true`, no alterna.
  - El asa `⠿` queda igual (`attributes`, todos los `listeners` y `bindActivator`), así que el teclado y el foco siguen saliendo de ahí.
  - `WindowBoard` guarda `lastDragEndRef` en `onDragEnd`/`onDragCancel`. `shouldIgnoreClick` devuelve `true` si el clic llega 400 ms o menos después de terminar un arrastre (`DRAG_CLICK_GUARD_MS = 400`).
  - Privacidad en cuentas:
    - `AccountsEditor({ accounts, defaultAccountId, hidden })`. Cuando `hidden`, la página manda cada cuenta con `initial_balance_cents: null` y un `balanceLabel` ya formateado (`formatMXN(…, { hidden })`).
    - La lista muestra `{tipo} · $■■■■`.
    - Al editar en privado, el campo "Saldo inicial" empieza vacío con el placeholder "Oculto en modo privado".
    - `accountInputSchema` acepta `keepBalance?: boolean`. Con `true` y el campo vacío, `updateAccount` no toca `initial_balance_cents`.
- [ ] **Step 1: Failing tests.**
  - `WindowBoard.test.tsx` (con `vi.useFakeTimers()`):
    - `"una pulsación larga en la barra arrastra y el clic al soltar no minimiza"`:
      - `touchStart` en el botón "Minimizar resumen.dat" con `touches: [{ clientX: 10, clientY: 10 }]`;
      - `advanceTimersByTime(300)` → el contenedor `[data-window-id="resumen"]` tiene `opacity: 0.45`;
      - `touchEnd` y `click` → `aria-expanded` sigue en `"true"` y `saveLayout` no se llamó.
    - `"un toque corto en la barra minimiza"`: `touchStart`, `advanceTimersByTime(100)`, `touchEnd`, `click` → `aria-expanded="false"` y `saveLayout` se llamó con `minimized: ["resumen"]`.
    - `"Space en la barra minimiza y no arrastra"`: el asa no recibe `aria-pressed="true"`.
    - Las pruebas existentes de teclado y reversión no cambian.
  - `Window.test.tsx`:
    - con `dragHandle.shouldIgnoreClick = () => true`, el clic no llama `onToggleMinimize`;
    - la barra no recibe `onKeyDown` de `barListeners` (un `onKeyDown` espía no se llama con `Space`).
  - `catalog.test.ts`: `{ name: "X", type: "debit", initialBalance: "", keepBalance: true }` → `initialBalanceCents: undefined`.
  - E2E `inicio.spec.ts`, en el grupo en serie de `prefs` (`test.skip(browserName !== "chromium")`):
    - Con `page.context().newCDPSession(page)` e `Input.dispatchTouchEvent`:
      - `touchStart` al centro de la barra de `resumen.dat`, espera 400 ms;
      - `touchMove` en 10 pasos hasta el centro de la barra de `hábitos_hoy`;
      - `touchEnd`.
    - Resultado: `windowOrder` empieza con `"resumen"`, `resumen.dat` sigue abierta y el orden se mantiene tras recargar.
    - `page.tap()` en la barra de `graficas.exe` → `aria-expanded="false"`.
    - El `afterAll` existente restaura `ui_prefs`.
  - E2E `catalog.spec.ts` (demo, nombre único, como las demás pruebas de cuentas):
    - crear "Cuenta …" con saldo `1,500`;
    - activar el ojo → `/ajustes/cuentas` no coincide con `FORMATTED_AMOUNT` y la fila dice `$■■■■`;
    - editar solo el nombre y guardar;
    - quitar el ojo → la fila muestra `$1,500`;
    - archivarla al final.
- [ ] **Step 2:** `npx vitest run src/components/ui src/lib/validation` → FAIL.
- [ ] **Step 3:** implementa.
- [ ] **Step 4:** `npm test && npm run test:e2e -- inicio catalog` → PASS (incluida la prueba de reordenar con teclado). Prueba manual en el iPhone (Vercel Preview): pulsación larga en la barra y un toque corto. **Commit** `fix(ui): arrastrar ventanas desde toda la barra y saldo oculto en cuentas`.

### Task 1: Dominio de presupuestos y metas (cálculos puros)

**Files:**
- Create:
  - `src/lib/domain/budgets.ts` (+ `budgets.test.ts`);
  - `src/lib/domain/goals.ts` (+ `goals.test.ts`).
- Modify: `src/lib/domain/dashboard.ts`: exporta `quincenaLabel(p: Period): string` (hoy privado dentro de `quincenaSavings`) y `monthLabel`.

**Interfaces:**
- Consumes: `Period`, `PeriodType`, `LocalDate`, `periodContaining`, `shiftPeriod` (F1); `periodBudgetCents` (F2); `formatMXN` (F1).
- Produces (`budgets.ts`):
  - `interface BudgetRow { categoryId: string; periodType: PeriodType; limitCents: number }`.
  - `interface BudgetCategory { id: string; name: string; colorIndex: number; archived: boolean }`.
  - `effectiveLimits(rows: readonly BudgetRow[], type: PeriodType): Map<string, { limitCents: number; derived: boolean }>`.
  - `type BudgetStatus = "ok" | "cerca" | "excedido"`.
  - `interface BudgetLine { categoryId; name; colorIndex; limitCents; spentCents; pct: number; status: BudgetStatus; derived: boolean }`.
  - `budgetLines(input: { rows: readonly BudgetRow[]; categories: readonly BudgetCategory[]; spentByCategory: ReadonlyMap<string, number>; type: PeriodType }): BudgetLine[]`:
    - solo rubros presentes en `categories` y no archivados;
    - orden: `pct` de mayor a menor y, en empate, por nombre (`localeCompare(…, "es")`).
  - `budgetLabel(line: BudgetLine): string`: para Inicio, `"104% · excedido"`, `"82% · cerca"` o `"45%"`.
  - `budgetAlert(line: BudgetLine, hidden: boolean): string | null`: para `/metas`, `"Excedido por $X"`, `"Quedan $X"` o `null` si está por debajo de 80%.
  - `budgetCells(pct: number): number` = `Math.round(Math.min(pct, 100) / 10)` (celdas llenas de 10; mockup).
  - `resolvePeriodBudget(input: { lines: readonly BudgetLine[]; profileQuincenaCents: number | null; type: PeriodType }): { cents: number | null; source: "categories" | "profile" | "none" }`.
  - `budgetStack(input: { lines: readonly BudgetLine[]; totalExpenseCents: number; budgetCents: number }): { segments: { label: string; colorIndex: number | null; widthPct: number }[]; remainingCents: number; usedPct: number }`:
    - la base es `max(budgetCents, totalExpenseCents)`;
    - un segmento por línea con gasto, en el orden de `lines`;
    - al final, "Sin presupuesto" (`colorIndex: null`, color `--muted`) con el gasto de rubros sin límite, si es mayor a 0;
    - `widthPct` a 1 decimal;
    - `remainingCents = budgetCents − totalExpenseCents`;
    - `usedPct = floor(totalExpenseCents × 100 / budgetCents)`.
  - `paraMetasCents(incomeCents: number, expenseCents: number, contributedCents: number): number`.
- Produces (`goals.ts`):
  - `interface Contribution { date: LocalDate; amountCents: number }`.
  - `GOAL_AVG_QUINCENAS = 4`; `SIMULATOR_EXTRAS = [0, 50000, 100000] as const`.
  - `contributedInPeriod(cs: readonly Contribution[], p: Period): number`.
  - `averageContributionCents(cs: readonly Contribution[], today: LocalDate): number`: `Math.round(suma / 4)` de las 4 quincenas cerradas anteriores a la actual.
  - `type GoalProjection`:
    - `{ status: "done"; savedCents: number; remainingCents: 0 }`;
    - `{ status: "no-recent"; savedCents: number; remainingCents: number }`;
    - `{ status: "on-time" | "late"; savedCents: number; remainingCents: number; perQuincenaCents: number; quincenasLeft: number; projectedDate: LocalDate }`.
  - `goalProjection(input: { targetCents: number; targetDate: LocalDate; contributions: readonly Contribution[]; today: LocalDate; extraPerQuincenaCents?: number }): GoalProjection`: ignora aportes con fecha mayor a `today`.
  - `goalHistory(cs: readonly Contribution[], today: LocalDate, max = 12): { label: string; cumulativeCents: number }[]`:
    - un punto por quincena, desde la del primer aporte hasta la actual, con el acumulado al cierre de cada una;
    - si hay más de `max`, se conservan las últimas `max` y lo anterior se suma al primer punto;
    - sin aportes devuelve `[]`.
  - `goalChartGeometry(input: { history: …; projection: GoalProjection; targetCents: number; targetDate: LocalDate; startQuincena: Period; today: LocalDate }): { hist: string; area: string; proj: string | null; nowX: number; dot: { x: number; y: number } | null; startLabel: string; targetLabel: string }`:
    - `totalQ` = quincenas de `startQuincena` a la de `targetDate`; `pastQ` = de `startQuincena` a la actual. Si `totalQ ≤ pastQ`, `totalQ = pastQ` y no hay proyección.
    - `x(i) = round(i / max(totalQ, 1) × 340)`; `y(v) = round(116 − min(v, meta) / meta × 102)`.
    - `area = "0,116 " + hist + " " + nowX + ",116"`.
    - Proyección:
      - a tiempo: de `(nowX, y(ahorrado))` a `(x(pastQ + N), 14)`;
      - tarde: de `(nowX, y(ahorrado))` a `(340, y(ahorrado + per × (totalQ − pastQ)))`;
      - `dot` = punto final − 4.
    - Etiquetas: `"SEP 2026"` y `"JUN 2027"`.
  - `goalStatusText(p: GoalProjection, targetDate: LocalDate, extraCents: number): string` (copy del mockup):
    - a tiempo: `Llegas en 4 meses, a tiempo.`;
    - tarde: `Al ritmo actual llegas en 7 meses, después de jun 2027.`;
    - con extra se agrega ` Con +$500 extra por quincena.`;
    - meses = `ceil(N / 2)`, con "1 mes" en singular;
    - cumplida: `¡Meta cumplida!`;
    - sin aportes recientes: `Sin aportes recientes. Registra un aporte para ver cuándo llegas.`
  - `goalPct(saved: number, target: number): number` = `floor(saved × 100 / target)`.

- [ ] **Step 1: Failing tests**, con estos valores exactos.

  **`budgets.test.ts`**
  - Filas:
    - Comida `c1` quincena 300000;
    - Transporte `c2` mes 120000;
    - Súper `c3` quincena 200000 y mes 500000;
    - Salud `c6` (archivada) quincena 100000.
  - `effectiveLimits(…, "quincena")`: Comida 300000 (`derived: false`), Transporte 60000 (`derived: true`), Súper 200000.
  - `effectiveLimits(…, "mes")`: Comida 600000 (derivado), Transporte 120000, Súper 500000 (el propio gana a 2×200000).
  - Mes de 120001 → quincena 60000.
  - `budgetLines` en quincena con gasto Comida 312000, Transporte 49200 y Súper 90000:
    - orden Comida (104, `"excedido"`), Transporte (82, `"cerca"`), Súper (45, `"ok"`);
    - Salud no aparece aunque tenga gasto.
  - `budgetLabel` → `"104% · excedido"`, `"82% · cerca"`, `"45%"`.
  - Límite 60000: con gasto 60000 → `"100% · cerca"`; con 60001 → `"100% · excedido"`.
  - `budgetAlert`:
    - Comida → `"Excedido por $120"`;
    - Transporte → `"Quedan $108"`;
    - Súper → `null`;
    - con `hidden` → `"Excedido por $■■■■"`.
  - `budgetCells`: 104 → 10, 82 → 8, 45 → 5, 5 → 1, 4 → 0.
  - `resolvePeriodBudget`:
    - con esas 3 líneas y perfil 600000 → `{ cents: 560000, source: "categories" }`;
    - sin líneas: quincena → `{ 600000, "profile" }`, mes → `1200000`;
    - sin líneas ni perfil → `{ null, "none" }`.
  - `budgetStack` con presupuesto 560000 y gasto total 500000 (48800 sin presupuesto):
    - anchos `[55.7, 8.8, 16.1, 8.7]`;
    - el último es `"Sin presupuesto"`;
    - `remainingCents: 60000`, `usedPct: 89`.
    - Sobregasto: presupuesto 100000 y gasto 150000 → `remainingCents: -50000` y `usedPct: 150`; los anchos suman 100.
  - `paraMetasCents(1850000, 984000, 300000) === 566000`; `paraMetasCents(500000, 450000, 100000) === -50000`.

  **`goals.test.ts`** (hoy `"2026-12-02"`, quincena actual 1–15 dic)
  - Aportes de 50000 en `2026-09-20`, `10-05`, `10-20`, `11-05`, `11-20` y `12-01`.
  - `averageContributionCents === 50000`: solo cuentan del 1 oct al 30 nov, ni septiembre ni la quincena actual.
  - `contributedInPeriod` con la quincena 16–30 nov → 50000.
  - `goalProjection` con meta 1000000 y fecha `2027-06-30`:
    - `{ status: "late", savedCents: 300000, remainingCents: 700000, perQuincenaCents: 50000, quincenasLeft: 14, projectedDate: "2027-07-15" }`;
    - con `extraPerQuincenaCents: 50000` → `"on-time"`, `quincenasLeft: 7`, `projectedDate: "2027-03-31"`.
  - Meta 300000 → `"done"`; meta 250000 → `"done"` con `remainingCents: 0`.
  - Fecha meta `2026-11-30` sin cumplir → `"late"`.
  - Solo el aporte de `2026-09-20` → `"no-recent"`; con extra 50000 → `quincenasLeft: 19`.
  - Un aporte de `2026-12-10` (futuro) no cambia `savedCents`.
  - `goalHistory`: 6 puntos de `"Q2 SEP"` a `"Q1 DIC"` con acumulados `[50000, 100000, 150000, 200000, 250000, 300000]`. Con `max = 3` → `[200000, 250000, 300000]`. `[]` → `[]`.
  - `goalChartGeometry` (inicio en la quincena 16–30 sep, meta 1000000 al `2027-06-30`):
    - `nowX: 94`; el primer punto de `hist` es `"0,111"`;
    - proyección tarde `"94,85 340,19"`; con extra 50000, `"94,85 227,14"`;
    - `startLabel: "SEP 2026"`, `targetLabel: "JUN 2027"`;
    - cumplida → `proj: null` y `dot: null`;
    - con fecha meta pasada → `nowX: 340` y `proj: null`.
  - `goalStatusText`:
    - `"Al ritmo actual llegas en 7 meses, después de jun 2027."`;
    - con extra 50000: `"Llegas en 4 meses, a tiempo. Con +$500 extra por quincena."`;
    - `quincenasLeft: 1` → "1 mes";
    - y las frases de cumplida y sin aportes.
- [ ] **Step 2:** `npx vitest run src/lib/domain` → FAIL.
- [ ] **Step 3:** implementa. Las quincenas se recorren con `shiftPeriod`, nunca sumando 15 días.
- [ ] **Step 4:** `npm run test:cov` → PASS, cobertura de `src/lib/domain` de 80% o más. **Commit** `feat(domain): presupuestos por rubro, para metas y proyección de metas`.

### Task 2: Esquema — `budgets`, `goals`, `goal_contributions` y seed

**Files:**
- Create:
  - `supabase/migrations/20261204090000_f4_presupuestos_metas.sql`;
  - `tests/integration/budgets-goals.test.ts`.
- Modify:
  - `supabase/seed.sql`: solo agregar al final, en un bloque `begin; … commit;` propio comentado "F4 · Presupuestos y metas del demo";
  - `src/lib/supabase/database.types.ts` (`npm run db:types`);
  - `tests/integration/rls.test.ts`.

**Interfaces:**
- Produces:
  - `public.budgets (id uuid pk default gen_random_uuid(), user_id …, category_id uuid not null, period_type text not null check (period_type in ('quincena','mes')), limit_cents bigint not null check (limit_cents > 0 and limit_cents <= 100000000), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (user_id, category_id, period_type), foreign key (category_id, user_id) references categories (id, user_id) on delete cascade)` (ruling: clave por usuario, evita oráculo entre usuarios; su índice cubre `user_id`).
  - `public.goals (id uuid pk default gen_random_uuid(), user_id …, name text not null check (char_length(name) between 1 and 40), target_cents bigint not null check (target_cents > 0 and target_cents <= 1000000000), target_date date not null, archived boolean not null default false, created_at timestamptz not null default now(), unique (id, user_id))` + índice `(user_id, archived)`.
  - `public.goal_contributions (id uuid pk default gen_random_uuid(), user_id …, goal_id uuid not null, amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 1000000000), contributed_at date not null default ((now() at time zone 'America/Mexico_City')::date), created_at timestamptz not null default now(), foreign key (goal_id, user_id) references goals (id, user_id) on delete cascade)` + índices `(user_id, contributed_at)` y `(goal_id, contributed_at)`.
  - RLS, `revoke` y grants según Global Constraints (`grant select, insert, update, delete … to authenticated`, `grant all … to service_role`).
  - **Seed:**
    - Presupuestos del demo:
      - **Comida** (`…c1`), quincena, **excedido**: límite = `greatest(round(base × 100 / 115), 1)`.
      - **Transporte** (`…c2`), quincena, **cerca**: límite = `greatest(round(base × 100 / 88), 1)`.
      - En los dos, `base` es el gasto del rubro en la quincena actual al correr el seed, o el de la quincena anterior si va en 0.
      - **Súper** (`…c3`), quincena, 400000.
      - **Casa** (`…c4`), **solo mes**, 600000; así el demo prueba el derivado de quincena (300000).
      - *Ruling:* Comida y Transporte se calculan del gasto real porque los movimientos del seed dependen de la fecha (no hay un monto fijo que garantice ≥80% en cualquier día).
    - Metas del demo:
      - "Fondo de emergencia" (`…f1`): 3000000 al `hoy + 300 días`, aportes de 160000 → **a tiempo** (13 quincenas, unos 195 días).
      - "Viaje a Oaxaca" (`…f2`): 1000000 al `hoy + 90 días`, aportes de 50000 → **tarde** (14 quincenas).
      - Los aportes van en los días 2 y 17 de las 6 quincenas cerradas más recientes: `generate_series(inicio_quincena_actual − 100, inicio_quincena_actual − 1)` filtrado a los días 2 y 17, los 6 más recientes.
    - Reejecutable: `on conflict do nothing`, ids fijos `d0c0f1d0-0000-4000-8000-0000000000f1`/`f2` y aportes solo si la meta no tiene ninguno.
- [ ] **Step 1: Failing tests** en `budgets-goals.test.ts` (`createTestUser`, `adminClient`):
  - **RLS:** A no ve los presupuestos, metas ni aportes de B; A no puede insertar un presupuesto con el rubro de B ni un aporte a la meta de B (`23503`).
  - **Restricciones:**
    - `limit_cents = 0` → `23514`; `100000001` → `23514`;
    - dos presupuestos del mismo rubro y tipo → `23505`;
    - `period_type = 'semana'` → `23514`;
    - nombre de meta de 41 caracteres → `23514`;
    - `amount_cents = 0` → `23514`.
  - **Borrados:** borrar un rubro sin movimientos borra sus presupuestos; borrar una meta borra sus aportes.
  - **Seed** (con `todayLocal()` y las funciones de la Task 1):
    - el demo tiene exactamente 4 filas de `budgets` (Comida, Transporte y Súper en quincena; Casa en mes), 2 metas y 12 aportes;
    - `goalProjection` da `"on-time"` para "Fondo de emergencia" y `"late"` para "Viaje a Oaxaca";
    - si el demo tiene gasto de Comida en la quincena actual, Comida queda en `"excedido"`; si tiene gasto de Transporte, Transporte queda en `"cerca"`. *Ruling:* la condición evita falsos rojos en las primeras horas del día 1 o 16, o en fin de semana para Transporte.
  - `rls.test.ts`: `has_table_privilege('anon', 'public.<t>', 'select')` es `false` para las 3 tablas. RLS en todas ya se exige por `pg_tables`.
- [ ] **Step 2:** `npm run db:reset && npm run test:int -- budgets-goals rls` → FAIL.
- [ ] **Step 3:** migración (encabezado: "F4 · Presupuestos y metas (spec §8). Solo crea objetos nuevos.") y bloque de seed.
- [ ] **Step 4:** `npm run db:reset && npm run db:types && npm run test:int` → PASS. **Commit** `feat(db): presupuestos por rubro, metas y aportes`.

### Task 3: Datos y Server Actions

**Files:**
- Create:
  - `src/lib/data/budgets-queries.ts`, `src/lib/data/goals-queries.ts` (consultas puras que reciben el cliente);
  - `src/lib/data/budgets.ts`, `src/lib/data/goals.ts` (envoltorios con `connection()`);
  - `src/lib/validation/budget.ts`, `src/lib/validation/goal.ts` (+ tests);
  - `src/app/(app)/metas/actions.ts`.
- Modify:
  - `src/lib/domain/transactions.ts`: `TxRow` gana `categoryId: string`;
  - `src/lib/data/transactions-queries.ts`: selecciona `category_id`;
  - los fixtures de `dashboard.test.ts`, `transactions.test.ts` y `DayWindow.test.tsx`.
- Test: `tests/integration/budgets-goals-data.test.ts`.

**Interfaces:**
- Consumes: Task 1 y Task 2; `parseAmountToCents`, `todayLocal` (F1); `ActionResult`.
- Produces:
  - `fetchBudgets(client): Promise<BudgetRow[]>`.
  - `interface Goal { id: string; name: string; targetCents: number; targetDate: LocalDate; archived: boolean; createdOn: LocalDate }`.
  - `fetchGoals(client, opts?: { includeArchived?: boolean }): Promise<Goal[]>`: ordenadas por `created_at`.
  - `fetchContributions(client, opts: { goalIds?: string[]; from?: LocalDate; to?: LocalDate }): Promise<(Contribution & { id: string; goalId: string })[]>`: pagina de 1000 en 1000 con `.range()`; `goalIds: []` devuelve `[]` sin llamar.
  - Envoltorios: `listBudgets()`, `listGoals(opts?)`, `listContributions(opts)`.
  - Zod:
    - `budgetInputSchema` → `{ categoryId: uuid, periodType: "quincena" | "mes", amount: string }`. Vacío = quitar el límite. Si no, `parseAmountToCents` y de 1 a 100,000,000; error "Escribe un monto mayor a $0 y hasta $1,000,000.".
    - `goalInputSchema` → `{ name (trim, 1–40, "Escribe un nombre de 1 a 40 caracteres"), target: string (1 a 1,000,000,000 centavos, "Escribe una meta mayor a $0 y hasta $10,000,000."), targetDate: /^\d{4}-\d{2}-\d{2}$/ válida }`. *Ruling:* se acepta una fecha pasada, y entonces la meta sale "tarde".
    - `contributionInputSchema` → `{ goalId: uuid, amount: string (> 0), date: LocalDate }`.
  - Actions (`"use server"`; todas hacen `revalidatePath("/metas", "layout")` y `revalidatePath("/")`):
    - `setBudget(input)`: vacío → `delete`. Si no, verifica que el rubro sea de gasto y no archivado ("Solo puedes presupuestar rubros de gasto.") y hace `upsert` con `onConflict: "user_id,category_id,period_type"`.
    - `createGoal(input)` / `updateGoal(id, input)`: con 0 filas → "Meta no encontrada".
    - `setGoalArchived(id, archived)`.
    - `deleteGoal(id)`.
    - `addContribution(input)`: si `date > todayLocal()` → "La fecha no puede ser futura.".
    - `deleteContribution(id)`.
    - Error genérico: "No se guardó. Intenta de nuevo."
- [ ] **Step 1: Failing tests.**
  - Validación:
    - `amount "0"` → el error exacto;
    - `"1,000,000.01"` → error;
    - `""` → `{ cents: null }`;
    - `targetDate "2027-02-30"` → error;
    - nombre `"  "` → error.
  - Integración:
    - `fetchContributions` con 1,005 aportes insertados con `adminClient` → 1,005;
    - `from`/`to` filtran por fecha local;
    - `TxRow.categoryId` llega en `fetchTransactionRows`;
    - `setBudget` sobre un rubro de ingreso → el error exacto. Prueba la consulta de verificación directamente con un usuario de prueba.
- [ ] **Step 2:** FAIL → **Step 3:** implementa (ids con `z.uuid()` como en `ajustes/actions.ts`) → **Step 4:** `npm run typecheck && npm test && npm run test:int` → PASS. **Commit** `feat(metas): consultas y acciones de presupuestos y metas`.

### Task 4: Componentes — ventanas de presupuestos, barra apilada y gráfica de metas

**Files:**
- Create:
  - `src/components/budgets/BudgetStackBar.tsx`;
  - `src/components/budgets/BudgetsWindow.tsx` (versión `/metas`);
  - `src/components/budgets/BudgetCellsWindow.tsx` (versión Inicio);
  - `src/components/goals/GoalChart.tsx`;
  - `src/components/goals/GoalsWindow.tsx`;
  - pruebas de cada uno.
- Modify: `src/components/ui/Window.tsx` (+ test).

**Interfaces:**
- Consumes: Task 1; `Window`, `WindowProps`; tokens `--cat-0…5`, `--warn`, `--up`, `--grid`, `--tab-on`.
- Produces:
  - `Window` gana `collapsible?: boolean = true`. Con `false`, la barra es un `div` de 32 px (sin `⠿` ni `_`, sin `aria-expanded`), con el título a la izquierda y `aside` a la derecha. `aside` puede ser un enlace.
  - `BudgetStackBar({ segments, usedPct })`: el contenedor lleva `role="img"` y el `aria-label` del mockup. Los segmentos son `span` con `width: {widthPct}%` y `--cat-N`, o `--muted` para "Sin presupuesto".
  - `BudgetsWindow({ rows: { categoryId; name; colorIndex; widthPct: number; pctLabel: string; alert: string | null; tone: "warn" | "ink" }[] })`:
    - `Window collapsible={false}` con título `presupuestos.txt` y `aside` = enlace "editar ›" a `/metas/presupuestos`, con nombre accesible "Editar presupuestos";
    - filas con la rejilla del mockup;
    - sin filas: "Aún no tienes presupuestos por rubro." y el enlace "Definir presupuestos" (44 px).
  - `BudgetCellsWindow({ rows: { name; colorIndex; cells: number; label: string; alert: boolean }[]; more: number; windowProps })`:
    - el `presupuestos.txt` de `DashRetro`: barra principal, cuerpo `padding: 10px 12px` con `gap: 9px`;
    - fila de 13 px con cuadro de 10 px, nombre y `label` en bold (`--warn` si `alert`);
    - rejilla de 10 celdas de 9 px de alto con `gap: 3px` y borde 1 px `--line`; las llenas en `--cat-N` y las vacías en `--surface`;
    - el `aria-label` de cada rejilla dice "{nombre}: {label}";
    - si `more > 0`: enlace "y {more} más en Metas ›" a `/metas`;
    - sin filas: "Sin presupuestos por rubro." y el enlace "Definir" a `/metas/presupuestos`.
  - `GoalChart({ geometry, tone: "up" | "warn", ariaLabel })`: el SVG del mockup, más la fila de etiquetas `startLabel` / "HOY" / `META {targetLabel}`.
  - `GoalsWindow({ totalLabel, goals: { id; name; pctLabel; scenarios: Record<"0" | "50000" | "100000", { geometry; tone; text; ariaLabel }> }[] })`, componente cliente:
    - selector de 3 botones `aria-pressed` (44 px) con un estado `extra` compartido;
    - por meta: enlace con el nombre a `/metas/{id}` (`min-h-11`), pct, `GoalChart` y texto del escenario elegido;
    - pie con el enlace punteado "+ META" a `/metas/nueva`;
    - sin metas: "Aún no tienes metas." y "+ META".
    - *Ruling:* no recibe centavos, solo los escenarios ya calculados en el servidor.
- [ ] **Step 1: Failing tests** (Testing Library):
  - `Window` con `collapsible={false}` no tiene botón "Minimizar" y muestra el `aside` enlace.
  - `BudgetsWindow`:
    - una fila con `alert: "Excedido por $■■■■"` muestra ese texto;
    - con filas en privado, el texto no coincide con `/\$\d/` y sí con `/104%/`;
    - sin filas aparece "Definir presupuestos".
  - `BudgetCellsWindow`: con `cells: 8` hay 8 celdas llenas de 10; "82% · cerca" va en `--warn`; con `more: 2` aparece "y 2 más en Metas ›".
  - `BudgetStackBar`: `aria-label` = "Usado 89% del presupuesto total, dividido por rubro".
  - `GoalsWindow`:
    - al elegir "+$500", `aria-pressed` se mueve y el texto cambia al del escenario `"50000"`;
    - la línea de proyección usa `--warn` si `tone` es `"warn"`.
- [ ] **Step 2:** FAIL → **Step 3:** implementa con SVG y CSS propios, sin librería de gráficas → **Step 4:** `npm test` → PASS. **Commit** `feat(ui): ventanas de presupuestos, barra apilada y gráfica de metas`.

### Task 5: Pantallas `/metas` y editores

**Files:**
- Create:
  - `src/lib/data/metas-view.ts`;
  - `src/app/(app)/metas/MetasHero.tsx`;
  - `src/app/(app)/metas/presupuestos/page.tsx` + `BudgetsEditor.tsx`;
  - `src/app/(app)/metas/nueva/page.tsx`;
  - `src/app/(app)/metas/[id]/page.tsx`;
  - `src/app/(app)/metas/GoalForm.tsx`, `ContributionsEditor.tsx`;
  - `tests/e2e/metas.spec.ts`;
  - `docs/design/metas.md`.
- Modify:
  - `src/app/(app)/metas/page.tsx` (reemplaza el placeholder);
  - `tests/e2e/auth.ts` (comentario de la regla);
  - `tests/e2e/smoke.spec.ts` solo si busca "Llega en la Fase 4".

**Interfaces:**
- Consumes: Tasks 1–4; `Segmented`, `EyeButton`, `isPrivate`, `periodLabel`, `daysRemaining`, `parsePeriodType`, `listTransactionRows`, `listCategories`; `SettingsHeader` y `catalog-ui` (solo importados).
- Produces:
  - `getBudgetsView(period: Period, today: LocalDate, hidden: boolean)`:
    - una llamada a `listTransactionRows` del periodo, `listBudgets()` y `listCategories({ includeArchived: true })`;
    - devuelve `{ lines, stack, budget: { cents, source }, hero: { leftLabel, totalLabel, usedPct, negative } }`, con todos los montos ya formateados.
  - `getGoalsView(today: LocalDate, hidden: boolean)`:
    - metas activas más sus aportes; arma los 3 escenarios por meta (`SIMULATOR_EXTRAS`);
    - `ariaLabel` = "{nombre}: {pct}% ahorrado; proyección antes de la fecha meta" o "… después de la fecha meta", o "… sin proyección";
    - `totalLabel` = suma de lo ahorrado en las metas activas, formateada.
  - **`/metas`** (`?type=quincena|mes`; sin `type` usa `profile.default_period`; siempre el periodo actual):
    - encabezado y hero del mockup;
    - con `source: "none"`, el hero muestra el enlace "Define tus presupuestos" a `/metas/presupuestos`;
    - debajo, `BudgetsWindow` y `GoalsWindow`.
  - **`/metas/presupuestos`:**
    - `SettingsHeader title="Presupuestos" backHref="/metas" backLabel="Volver a Metas"`;
    - ventana `presupuestos.cfg` con una fila por rubro de gasto activo: nombre con `Swatch` y dos campos (`inputMode="decimal"`, 44 px) "Quincena" y "Mes";
    - un campo vacío muestra en el placeholder el valor derivado ("Se calcula: $1,500");
    - cada campo guarda al salir (`onBlur`) o con "GUARDAR" (un botón por fila); vacío quita el límite;
    - el error se muestra en la fila con `aria-live`.
  - **`/metas/nueva`** y **`/metas/[id]`:**
    - `GoalForm` con "Nombre", "Meta" (monto) y "Fecha meta" (`type="date"`), y botones "GUARDAR" y "Cancelar";
    - en `[id]`, además: "Archivar meta" / "Restaurar meta" y "Borrar meta" en dos pasos ("Confirmar borrado", nota "Se borran también sus aportes.");
    - ventana `aportes.dat` con "Registrar aporte" (monto + fecha, con hoy por defecto) y la lista de aportes (fecha y `formatMXN(…, { hidden })`), cada uno con "Borrar aporte del {fecha}";
    - `[id]` con un uuid inválido o ajeno → `notFound()`.
    - Las metas archivadas no salen en `metas.exe`. *Ruling:* se llega a ellas desde un enlace "Metas archivadas (N)" al pie de `metas.exe`, que abre `/metas/archivadas`, una lista simple con enlaces a `[id]`.
- [ ] **Step 1: Failing e2e** `tests/e2e/metas.spec.ts`:
  - **Solo lectura (demo):**
    - se ven "Te quedan", `presupuestos.txt` y `metas.exe` con "Fondo de emergencia" y "Viaje a Oaxaca";
    - los pct de `presupuestos.txt` van en orden de mayor a menor;
    - toda fila con 80% o más tiene línea de alerta ("Quedan" o "Excedido por");
    - "Viaje a Oaxaca" dice "después de" y "Fondo de emergencia" dice "a tiempo";
    - "+$1,000" cambia el texto de "Viaje a Oaxaca" y `aria-pressed`;
    - MES cambia la URL a `type=mes`.
  - **Privacidad** (ojo activo): el hero, `presupuestos.txt` y cada bloque de meta no coinciden con `FORMATTED_AMOUNT`, y `page.content()` no contiene el `limit_cents` formateado del Súper del demo (`$4,000`).
  - **En serie y solo chromium, demo con nombres únicos:**
    - crear el rubro `unique("Rub")` en `/ajustes/rubros`;
    - en `/metas/presupuestos`, "Quincena" `"1,500"` → en `/metas` aparece la fila con "0%";
    - `"0"` → el error exacto;
    - vaciar el campo → la fila desaparece;
    - `finally`: quitar el límite y archivar el rubro.
  - **Meta:**
    - crear `unique("Meta")` con $10,000 a un año → sale en `metas.exe` con "Sin aportes recientes";
    - registrar un aporte de `"2,000"` con fecha de hoy → `20%`;
    - una fecha de mañana → "La fecha no puede ser futura.";
    - archivar → ya no está en `metas.exe`;
    - `finally`: borrarla.
  - axe en claro y oscuro en `/metas`, `/metas/presupuestos` y `/metas/nueva`. Todos los controles miden 43.5 px o más, salvo "Editar presupuestos" (32 px).
- [ ] **Step 2:** FAIL → **Step 3:** implementa. Los datos se leen con `connection()` dentro de componentes envueltos en `Suspense`, como `habitos/page.tsx`.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm test && npm run test:e2e` → PASS. Toma capturas de `/metas` en claro y oscuro, compáralas con `MetasRetro` (con `dark` en `true` y en `false`) y anota en `docs/design/metas.md` los valores, las desviaciones (botones de 44 px, segmento "Sin presupuesto", enlaces de nombre de meta, "+ META", archivadas) y los editores sin mockup. **Commit** `feat(metas): pantalla de presupuestos y metas con editores`.

### Task 6: Inicio — Disponible hoy por rubros, "Para metas" y `presupuestos.txt`

**Files:**
- Modify:
  - `src/lib/domain/layout.ts` (+ test);
  - `src/app/(app)/page.tsx`, `InicioBoard.tsx`;
  - `SummaryWindow.tsx` (+ test), `InicioHero.tsx` (+ test);
  - `src/app/(app)/ajustes/BudgetSetting.tsx` (+ test);
  - `tests/e2e/inicio.spec.ts`, `tests/e2e/ajustes.spec.ts`.

**Interfaces:**
- Consumes: `budgetLines`, `resolvePeriodBudget`, `budgetLabel`, `budgetCells`, `paraMetasCents`, `contributedInPeriod` (Task 1); `listBudgets`, `listContributions` (Task 3); `BudgetCellsWindow` (Task 4).
- Produces:
  - `INICIO_WINDOWS = ["habitos", "graficas", "resumen", "presupuestos"]` (orden del mockup h, g, r, b; `por_pagar` es de la F5).
  - `page.tsx`:
    - agrega `listBudgets()`, `listCategories({ includeArchived: true })` y `listContributions({ from: period.start, to: period.end })` al `Promise.all`;
    - `spentByCategory` sale de `inPeriod(rows, period)` (`categoryId`);
    - el presupuesto de Disponible hoy = `resolvePeriodBudget(…).cents`;
    - `presupuestos.txt` sigue el periodo elegido, también si está cerrado;
    - muestra las 5 líneas de mayor % (`more` = las demás).
  - `buildSummaryKpis({ current, previous, type, hidden, contributedCents })`: el 4.º KPI es `{ label: "Para metas", value: formatMXN(paraMetasCents(…), { hidden }), note: "Libre esta quincena" | "Libre este mes", tone: ≥ 0 ? "up" : "warn" }`.
  - `InicioHero`: el enlace "Define tu presupuesto" ahora va a `/metas/presupuestos`.
  - `BudgetSetting`: la nota pasa a "El mes usa el doble. Se usa solo si no tienes presupuestos por rubro (Metas › Presupuestos)."
- [ ] **Step 1: Failing tests:**
  - `layout.test.ts`: `normalizeLayout({ order: ["habitos","graficas","resumen"], minimized: [] }, INICIO_WINDOWS)` → `[…, "presupuestos"]`.
  - `SummaryWindow.test.tsx`:
    - ingresos 1850000, gastos 984000 y aportes 300000 → "Para metas" `"$5,660"`, tono `up`;
    - con aportes 1000000 → `"−$1,340"` y `warn`;
    - con `hidden` → `"$■■■■"`.
  - `InicioHero.test.tsx` y `BudgetSetting.test.tsx`: el href y la nota nuevos.
  - E2E `inicio.spec.ts`:
    - demo: `presupuestos.txt` muestra filas con `/\d+%/`, y toda fila con 80% o más dice "cerca" o "excedido";
    - el KPI "Para metas" reemplaza a "Neto";
    - con el ojo activo, `presupuestos.txt` sigue mostrando `%` y `main` no coincide con `/\$\d/`.
  - Actualiza las pruebas de `prefs` que cuentan ventanas:
    - `windowOrder` inicial `["habitos","graficas","resumen","presupuestos"]`;
    - la prueba de teclado espera "de 4" y queda `["resumen","habitos","graficas","presupuestos"]`;
    - la de long-press de la Task 0 se ajusta igual;
    - la barra de `presupuestos.txt` mide 32 px.
  - `ajustes.spec.ts`: el href esperado es `/metas/presupuestos`. `prefs` no tiene presupuestos por rubro, así que el enlace sigue apareciendo.
- [ ] **Step 2:** FAIL → **Step 3:** implementa → **Step 4:** `npm run typecheck && npm run lint && npm test && npm run test:int && npm run test:e2e` → PASS. Toma capturas de Inicio en claro y oscuro y compara `presupuestos.txt` con `DashRetro`/`DashOscuro`. **Commit** `feat(inicio): presupuestos por rubro en Disponible hoy, Para metas y presupuestos.txt`.

### Task 7: Alinear `/habitos` con `HabitosRetro`

La F3 se hizo sin este mockup. Esta tarea es solo de estructura, títulos, copy y medidas: los datos y la lógica no cambian, salvo un agregado puro para "vs. mes ant.".

**Files:**
- Modify:
  - `src/app/(app)/habitos/page.tsx`, `StreaksWindow.tsx`;
  - `src/components/habits/HabitChecklist.tsx` (+ test);
  - `src/components/habits/HabitsMoneyWindow.tsx` (+ test);
  - `src/components/ui/Heatmap.tsx` (+ test);
  - `src/lib/domain/habits.ts` (+ test);
  - `tests/e2e/habits.spec.ts`;
  - `docs/design/habitos.md`.
- Create: `src/components/habits/ConsistencyWindow.tsx`.

**Diferencias concretas a corregir** (actual → mockup):
1. **Encabezado:**
   - `ScreenHeader` con ojo y tema → `h1` "Hábitos" de 26 px con la fecha debajo (13 px `--muted`, "Lunes 30 de noviembre", de `todayLocal()`).
   - A la derecha, el ojo y el botón "+" de 44 px en `--accent`, con `aria-label` "Nuevo hábito", que lleva a `/habitos/editar?nuevo=1` y abre el formulario. El botón de tema no está en el mockup y sale.
2. **Ventana del día:**
   - Hoy es `hábitos_hoy · 2/4` con barra secundaria y el heatmap adentro.
   - En el mockup se titula `hoy · {hechos}/{total}`, con barra **principal**, el % hecho a la derecha de la barra, sin minimizar (`collapsible={false}`) y **sin** heatmap.
   - La ventana `hábitos_hoy` de Inicio (DashRetro) **no cambia**.
3. **Filas del checklist** (`HabitChecklist variant="full"`; Inicio sigue con `"compact"`):
   - `min-height: 58px` y separador de 1 px `--grid` (hoy 44 px sin separador);
   - casilla de 24×24 con palomita de 14 (hoy 20/12);
   - nombre de 15 px semibold (hoy 14 px);
   - rubros como chips de 11 px con borde de 1 px y cuadro de 8 px en `--cat-N`, y "Sin rubro" con cuadro `--grid` si no hay (hoy texto de 12 px `--muted` o nada);
   - racha a la derecha en Space Mono 12 px bold, con icono de flama SVG de 13 px y formato `"{n}d"`, en `--warn` si es mayor a 0 y `--muted` si es 0 (hoy "5 días" de 12 px `--muted`).
   - Se mantienen `role="checkbox"` y `aria-checked` (mejor semántica que el `aria-pressed` del mockup); `aria-label` incluye "racha de 5 días".
4. **`constancia.exe`** (ventana nueva, barra secundaria, % a la derecha):
   - el heatmap sale de la ventana del día;
   - `gap: 3px` (hoy 2);
   - pie de 11 px `--muted`, con el rango de meses a la izquierda ("SEP → NOV", primer y último mes de las 84 celdas) y la leyenda "Menos ■■■■ Más" (cuadros de 11 px en `--heat-0…3`) a la derecha;
   - `aria-label` "Mapa de calor de 12 semanas, 74% cumplido".
   - Las columnas siguen siendo semanas de lunes a domingo (decisión de la F3, se anota).
5. **`rachas.dat`:**
   - barra principal, sin minimizar;
   - en lugar de una lista por hábito, una rejilla de 3 celdas con bordes derechos de 2 px `--line`;
   - cada celda tiene un valor en DotGothic16 de 26 px y una etiqueta de 11 px `--muted`:
     - "Racha actual" = la mayor racha actual de los activos;
     - "Récord" = el mayor récord;
     - "vs. mes ant." = `consistencyDelta`.
   - La racha por hábito ya se ve en cada fila del checklist.
6. **`habitos_x_dinero.dat`:**
   - barra secundaria, sin minimizar;
   - por hábito, dos filas de 13 px: "{rubros} · días con «{hábito}»" y "{rubros} · días sin «{hábito}»", con el valor `"{formatMXN}/día"` en bold a la derecha;
   - debajo de cada fila, una barra de 12 px con borde de 1 px, ancho relativo al mayor de los dos y color `--up` en el promedio menor y `--warn` en el mayor;
   - después, la frase de `habitMoneyText` con el % en `<strong>` (`--up` si es "menos" y `--warn` si es "más").
   - *Ruling:* el copy del mockup ("Los días que cocinas en casa…") conjuga el nombre del hábito y no se puede generar; se conserva el texto de la F3.
7. **Orden y botón final:**
   - el orden queda `hoy`, `constancia.exe`, `rachas.dat`, `habitos_x_dinero.dat`;
   - "EDITAR HÁBITOS" no está en el mockup, pero se **conserva** al final (*ruling*: sin él no hay forma de archivar o renombrar); se anota como desviación.

**Interfaces:**
- Produces:
  - `consistencyDelta(habits: readonly HabitInfo[], logs: readonly DoneLog[], today: LocalDate): number | null`: puntos de diferencia entre el % de constancia del mes actual (del día 1 a ayer) y el del mes anterior completo; `null` si alguno no tiene días esperados. Se muestra `"+8%"` / `"−3%"` / `"—"`.
  - `HabitChecklist({ items, today, variant?: "compact" | "full" = "compact" })`.
  - `ConsistencyWindow({ cells, pct })`.
  - `StreaksWindow({ current: number; best: number; delta: number | null })`.
- [ ] **Step 1: Failing tests:**
  - `consistencyDelta`: con hoy `"2026-12-10"`, un hábito creado el `"2026-10-01"`, hecho 27 de 30 días de noviembre y 9 de 9 de diciembre → `10` (100 − 90). El 1 de diciembre (sin días esperados en el mes) → `null`.
  - `HabitChecklist variant="full"`: muestra el chip "Sin rubro" y `"5d"`; la fila mide 58 px de alto mínimo (clase).
  - `Heatmap`: muestra "Menos" y "Más" y `"SEP → NOV"` con hoy `"2026-11-30"`.
  - E2E `habits.spec.ts`:
    - los nombres de región pasan a `/^hoy · \d+\/\d+$/`, `constancia.exe`, `rachas.dat` (con "Racha actual" y "Récord") y `habitos_x_dinero.dat`;
    - "Nuevo hábito" abre el formulario;
    - el resto de los flujos de la F3 sigue igual.
- [ ] **Step 2:** FAIL → **Step 3:** implementa → **Step 4:** `npm test && npm run test:e2e -- habits inicio` → PASS. Toma capturas de `/habitos` en claro y oscuro y compáralas con `HabitosRetro`. Reescribe en `docs/design/habitos.md` la tabla "con mockup", con las desviaciones. **Commit** `fix(habitos): alinear la pantalla con el mockup HabitosRetro`.

### Cierre

- [ ] Todo el set: `npm run typecheck && npm run lint && npm run test:cov && npm run db:reset && npm run test:int && npm run test:e2e` → PASS.
- [ ] `git merge-tree --write-tree origin/dev HEAD` sin conflictos; en `database.types.ts` se acepta conflicto, porque se regenera.
- [ ] Push de la rama y PR a `dev` con la sección "Asistencia de IA", la lista de pruebas y las desviaciones de mockup (`docs/design/metas.md`, `docs/design/habitos.md`). CI en verde y revisión en el iPhone del arrastre desde la barra.
