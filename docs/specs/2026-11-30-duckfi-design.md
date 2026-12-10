# Duckfi — Documento de diseño técnico

Fecha: 2026-11-30 · Autor: Patricio (con Claude) · Estado: borrador para aprobación

Mockups de referencia (fuente de verdad visual): canvas **"Duckfi – Mockups v1"**
https://claude.ai/artifact/GmBRd4DzFaGaoBWd2rxyGs — fila "Duckfi · pantallas (iPhone 17, Dynamic Island)" y fila de Login/Atajo/Avisos. Las filas superiores (estilo verde original, Blueprint, opciones de pato y color) son históricas.

---

## 1. Intención

App web privada de **un solo usuario** para llevar finanzas personales (MXN, por quincena o mes) y hábitos diarios en un solo lugar, y **cruzar ambos** ("los días que no cocinas gastas 48% más en comida"). Se usa a diario desde un iPhone 17 como PWA, con captura de gastos en 3 segundos desde el Botón de Acción.

Doble propósito:
1. Uso diario real: abrirla, ver "¿cómo voy?" en 5 segundos, registrar sin fricción.
2. Portafolio público en GitHub: código limpio, pruebas automatizadas (perfil QA → dev) y un flujo de trabajo con IA documentado y verificable.

## 2. Metas, no-metas y anti-metas

**Metas**
- Funciona con la PC apagada (hosting en la nube) y cuesta **$0** al mes.
- Portable desde el día uno a un NAS casero (Docker Compose), sin reescribir.
- Captura desde iPhone en ≤ 3 s vía Atajo de iOS.
- Modo privado por defecto: montos ocultos al abrir.
- Repo público desde el primer commit sin exponer datos ni secretos.

**No-metas (v1)**
- Registro abierto a cualquiera, app nativa, sincronización con bancos, resumen semanal (descartado por el dueño).
- *Actualizado 2026-12-08:* ya no es de un solo usuario. Conocidos del dueño crean su cuenta con **código de invitación** (ADR 0003, `docs/specs/2026-12-08-registro-y-bienvenida-design.md`).
- Soporte para Android o escritorio más allá de "se ve bien".

**Anti-metas (sería un fracaso aunque funcione)**
- Que registrar un gasto tome más de unos segundos o requiera abrir la app.
- Que aparezcan montos reales en pantallas públicas (pantalla bloqueada, app recién abierta) sin que el usuario lo pida.
- Pagar cualquier servicio o depender de un plan que pide tarjeta.
- Que el repo público filtre datos reales, llaves o tokens.

## 3. Restricciones

- **Costo cero:** Vercel Hobby, Supabase Free, GitHub Free. Vercel Hobby es solo para uso personal no comercial (es el caso: el dueño y conocidos invitados, sin cobro).
- **Supabase Free pausa proyectos con poca actividad en 7 días** → mitigación en §11.
- **Cron en Vercel Hobby:** máximo una ejecución diaria y con precisión de ±59 min → los avisos programados se hacen con `pg_cron` en Supabase (ver §9).
- **Web Push en iOS:** solo funciona si la PWA está agregada a la pantalla de inicio (iOS 16.4+).
- **Passkeys en Supabase Auth:** existen en beta/experimental (desde mayo 2026), también en self-hosted → se dejan para una fase posterior.
- Repo **público**: `.env.example` con valores falsos, seed con datos ficticios.

## 4. Enfoques considerados

| Opción | Descripción | Veredicto |
|---|---|---|
| **A. Todo TypeScript** | Next.js en Vercel + Supabase (Postgres, Auth, Edge Functions) | **Elegida.** Un solo lenguaje, un despliegue, $0, mismo Supabase en la NAS. Diferencia al portafolio (el dueño ya usa .NET en su trabajo). |
| B. Next.js + ASP.NET Core en Cloud Run | API .NET en contenedor | Descartada: requiere tarjeta, dos despliegues, arranques en frío. |
| C. Blazor WASM + Supabase directo | .NET solo en frontend | Descartada: poco backend que mostrar; la lógica quedaría en SQL. |
| Render / Koyeb / Azure F1 / Oracle VM | Hosting .NET gratis | Descartados: spin-down de ~1 min (rompe la captura de 3 s), CPU mínima o límites recortados en 2026. |

## 5. Arquitectura

```
iPhone (PWA)  ──HTTPS──>  Vercel (Next.js 16, App Router, TS)
   │                          │  Server Components + Server Actions
   │                          ▼
   │                     Supabase Cloud (Free)
   │                      ├─ Postgres + RLS
   │                      ├─ Auth (email+password; passkeys en F7)
Atajo iOS ──POST──>       ├─ Edge Function `capture` (token)
                          ├─ Edge Function `notify` (Web Push, VAPID)
                          └─ pg_cron → llama `notify`
```

- **Frontend/servidor:** Next.js 16 (App Router, TypeScript estricto). Lectura con Server Components; escrituras con Server Actions validadas con Zod. Cliente Supabase vía `@supabase/ssr` (cookies).
- **Datos:** Supabase Postgres. Migraciones SQL en `supabase/migrations` (Supabase CLI). Tipos generados con `supabase gen types`.
- **Captura iOS:** Edge Function `capture` (Deno) — independiente del frontend, corre igual en la NAS.
- **Avisos:** `pg_cron` (cada hora en punto) → `pg_net` llama a Edge Function `notify`, que evalúa reglas y envía Web Push.
- **Exportar:** Route Handler `GET /api/export` que genera `.xlsx` (ExcelJS) o `.csv` en streaming.
- **Local:** `supabase start` (Docker) + `next dev`. **NAS (fase 7):** Supabase self-hosted (Docker Compose oficial) + Next.js `output: 'standalone'` en contenedor; acceso remoto con Tailscale (`tailscale serve` para HTTPS).

## 6. Sistema de diseño

Estilo **"Ventanas retro"**: tarjetas como ventanas de sistema operativo viejo (barra de título, borde 2 px, sombra sólida 4 px), número grande en fuente pixel, barra de navegación con efecto liquid glass.

**Tipografía:** DotGothic16 (solo números grandes: hero, KPIs, totales), Space Grotesk (texto UI), Space Mono (barras de título, etiquetas).

**Tokens de color**

| Token | Claro | Oscuro |
|---|---|---|
| bg | #EFEEE9 | #0E1D57 |
| surface | #FFFFFF | #13256A |
| ink | #111111 | #FFFFFF |
| muted | #4A4A4A | #B9C3E6 |
| placeholder (ejemplos en campos, en cursiva y con "Ej.") | #6B6B6B | #8794CC |
| line / shadow | #111111 / #111111 | #3A51A8 / #050C2E |
| accent (+ onAccent) | #2A2DFF (#FFFFFF) | #E4E86F (#0E1D57) |
| up (subidas buenas) | #15803D | #7EE2A8 |
| warn (alertas) | #A3360F | #F08A80 |
| gastos (totales) | #C0262D | #F27A70 |
| barra principal / texto | #2A2DFF / #FFFFFF | #E4E86F / #0E1D57 |
| barra secundaria / texto | #111111 / #EFEEE9 | #FFFFFF / #0E1D57 |
| rubros (6) | #2A2DFF #CDB8F5 #F2A23A #9FE3C9 #4A4A4A #F5A8D8 | #E4E86F #F08A80 #9FE3C9 #B9A4F0 #6E7FC0 #F5A8D8 |

Todas las combinaciones de texto pasan WCAG AA (verificado al definirlas).

**Reglas**
- Fuente pixel solo para números grandes; nada de cuerpo de texto en pixel.
- Botones táctiles ≥ 44 px (flechas de periodo 36 px por uso poco frecuente).
- Verde = mejora (ingreso ▲, gasto ▼); rojo = gasto/alerta. Nunca solo color: siempre texto ("cerca", "excedido").
- Áreas seguras: `viewport-fit=cover`, `env(safe-area-inset-top|bottom)` (Dynamic Island 59 pt arriba, 34 pt abajo en el mockup).
- `prefers-reduced-motion` detiene la cinta animada.
- Tema: Claro / Oscuro / Automático (sigue al iPhone), global para toda la app.

**Componentes base:** `Window` (minimizable, arrastrable en Inicio y Movimientos), `Segmented`, `PeriodNav` (‹ periodo ›), `PixelNumber` (respeta modo privado), `Toggle`, `GlassNav`, `Ticker`, `DuckMark` (pato 20×29 px; claro = contorno azul; oscuro = relleno amarillo), `BarCells`, `Heatmap`, `Sheet` (hoja inferior).

## 7. Pantallas y comportamiento

| Pantalla | Comportamiento clave |
|---|---|
| **Login** | Email + contraseña. Registro deshabilitado. 3 intentos fallidos → bloqueo 15 min (tabla `login_attempts`). Botón "Entrar con Face ID" visible solo cuando se habilite passkey (F7). Sesión larga. |
| **Inicio** | Cinta de avisos arriba (racha, proyección de meta, gastos hormiga, semana vs anterior, MSI pendientes, último registro iPhone) — pausable al tocar. Encabezado: ajustes, ojo (privado), tema. Selector QUINCENA/MES + ‹ periodo › (hasta 12 atrás). Hero: "Disponible hoy" (periodo actual) o "Resultado del periodo" + franja "PERIODO CERRADO" (pasado). Ventanas: hábitos_hoy (checklist + heatmap 12 sem), graficas.exe (Rubros dona / Tendencia 6 meses / Ahorro por quincena), resumen.dat (Ingresos, Gastos, Tasa de ahorro, Para metas), presupuestos.txt, por_pagar (7 días). Cada ventana se minimiza y se reordena arrastrando; orden y estado se guardan en `ui_prefs`. Pato de fondo al 16%. |
| **Movimientos** | Ojo, EXPORTAR, selector de periodo con historial, búsqueda, filtros (Todos/Gastos/Ingresos/iPhone), totales sin recuadro (gastos en rojo), ventanas por día minimizables con etiqueta IPHONE para `source='api'`. Alta/edición/borrado. Periodos cerrados editables con aviso. |
| **Exportar** | Hoja inferior: periodo actual / seleccionado / todos; Excel o CSV; hojas incluidas (Movimientos, Presupuestos, Metas, Hábitos). Aviso: el archivo lleva montos reales. |
| **Nuevo movimiento** | Gasto/Ingreso, monto en pixel (visible aunque esté en privado), fecha-hora, cuenta, rubro con color, nota, teclado, botón "GUARDAR EN {rubro} · {cuenta}". |
| **Hábitos** | Lista del día con rubros vinculados y racha, heatmap 12 semanas, récords, comparativo hábitos × dinero. |
| **Presupuestos y metas** | "Te quedan $X de $Y" + barra apilada por rubro. presupuestos.txt: una línea por rubro ordenada por % (alerta solo ≥ 80%). metas.exe: gráfica por meta (histórico + proyección punteada verde/roja + línea meta) y simulador de aporte extra. compromisos.dat: MSI (celdas de pagos) + recurrentes. |
| **Ajustes** | Cuenta (salir), apariencia (tema, periodo por defecto, privado al abrir, detener cinta), avisos ›, datos (Exportar, respaldo semanal\*), rubros, token del Atajo (ver guía, regenerar). |
| **Avisos** | Permiso, 5 tipos (presupuesto 80%, excedido, pago próximo 1 día antes 9:00, racha en riesgo 20:00, metas), privacidad (ocultar montos en avisos — **activado por defecto**; horario silencioso 22–08), bandeja 7 días. |
| **Atajo iOS** | Pide monto → elige rubro (o nota) → POST → notificación: "✓ Comida −$145 · Te quedan $267 hoy · Comida al 87% · Racha 22 días". Error: "No se guardó… nada se registró dos veces". |

\* Respaldo semanal: propuesto, pendiente de confirmar (ver §13).

**Reglas de negocio**
- **Periodo:** quincena = días 1–15 y 16–fin de mes; mes = mes calendario. Zona horaria `America/Mexico_City`.
- **Disponible hoy** = (presupuesto del periodo − gastado − pagos comprometidos restantes del periodo) ÷ días restantes (incluye hoy).
- **Tasa de ahorro** = (ingresos − gastos) ÷ ingresos del periodo.
- **Gastos hormiga:** gastos < umbral (default $50) del periodo; se muestran conteo y total.
- **Proyección de meta:** aporte promedio de las últimas 4 quincenas (+ simulador) → quincenas restantes; "tarde" si cae después de `target_date`.
- **Racha:** días consecutivos con `habit_logs.done = true` hasta ayer (+ hoy si ya está hecho).
- **Hábitos × dinero:** promedio de gasto diario en rubros vinculados, días con vs. sin el hábito (mínimo 14 días de datos para mostrarlo).

## 8. Modelo de datos (Postgres)

Montos en **centavos (`bigint`)** para evitar errores de redondeo. Toda tabla lleva `user_id uuid not null default auth.uid() references auth.users` y RLS `user_id = auth.uid()`.

| Tabla | Columnas principales |
|---|---|
| `profiles` | user_id PK, display_name, theme (`light/dark/auto`), default_period (`quincena/mes`), private_on_open bool, ticker_paused bool, ant_threshold_cents |
| `ui_prefs` | user_id, screen, window_order text[], minimized text[] |
| `accounts` | id, name, type (`cash/debit/credit/voucher`; etiqueta "Vales"), initial_balance_cents, archived |
| `account_categories` | account_id, category_id (PK compuesta) — rubros de gasto que una cuenta `voucher` puede pagar; un trigger en `transactions` rechaza otros (ver `docs/specs/2026-12-02-vales-design.md`) |
| `categories` | id, name, kind (`income/expense`), color_index (0–5), icon, archived |
| `transactions` | id, account_id, category_id, amount_cents (>0), kind (`income/expense`), occurred_at timestamptz, note, source (`web/api`), idempotency_key unique null, created_at |
| `budgets` | id, category_id, period_type, limit_cents, unique(user_id, category_id, period_type) |
| `goals` | id, name, target_cents, target_date, archived |
| `goal_contributions` | id, goal_id, amount_cents, contributed_at |
| `recurring_payments` | id, name, amount_cents, frequency (`monthly/biweekly/yearly`), next_due_date, category_id, account_id |
| `installment_purchases` | id, description, total_cents, installments, paid_installments, account_id, start_date |
| `habits` | id, name, active, sort_order |
| `habit_categories` | habit_id, category_id (PK compuesta) |
| `habit_logs` | habit_id, date, done — PK (habit_id, date) |
| `api_tokens` | id, name, token_hash (sha256), last_used_at, revoked_at |
| `push_subscriptions` | id, endpoint unique, p256dh, auth, created_at |
| `notifications` | id, kind, title, body, sent_at, dedupe_key unique |
| `login_attempts` | email, attempted_at, success |

Vistas/funciones SQL: `period_bounds(date, period_type)`, `period_summary(start, end)`, `available_today(...)`, `habit_streak(habit_id)`. Índices: `transactions(user_id, occurred_at desc)`, `habit_logs(habit_id, date)`.

**Seed (`supabase/seed.sql`):** usuario demo, 8 rubros, 3 cuentas, 6 meses de movimientos ficticios, 5 hábitos, 2 metas, 2 MSI, 4 recurrentes.

## 9. Interfaces

**Edge Function `capture`** — `POST /functions/v1/capture`
- Header `Authorization: Bearer <token del Atajo>`; se compara sha256 contra `api_tokens` no revocados.
- Body JSON: `{ "amount": 145.50, "category": "Comida", "note": "opcional", "idempotency_key": "<uuid del Atajo>" }`.
- Valida con Zod; `amount` > 0 y ≤ 100,000; `category` debe existir (sin distinguir mayúsculas).
- Idempotencia: si `idempotency_key` ya existe, devuelve la misma respuesta sin duplicar.
- Rate limit: 30 req/min por token (tabla o contador en Postgres).
- Respuesta 200 (texto plano para que el Atajo lo muestre tal cual): `✓ Comida −$145 · Te quedan $267 hoy · Comida al 87% · Racha 22 días`. Errores 401/422/429 con mensaje en español.
- Registra con `source='api'`, `occurred_at=now()`, cuenta por defecto del perfil.

**Edge Function `notify`** — invocada por `pg_cron` cada hora (`0 * * * *`); evalúa reglas de §7 Avisos respetando horario silencioso; usa `dedupe_key` para no repetir; envía Web Push (VAPID) con montos ocultos si el ajuste está activo; borra suscripciones que respondan 404/410.

**`GET /api/export?scope=current|selected|all&period=YYYY-MM-Q1&format=xlsx|csv&sheets=...`** — requiere sesión; genera archivo `duckfi_<periodo>.xlsx`.

**Server Actions:** CRUD de movimientos, rubros, cuentas, presupuestos, metas, hábitos (toggle de log), preferencias de UI, regenerar token (muestra el token en claro una sola vez).

## 10. Seguridad

- Supabase Auth: `disable_signup = true`; la única cuenta se crea con el CLI/Dashboard.
- RLS habilitado en **todas** las tablas; prueba automatizada que falla si una tabla no tiene RLS.
- Bloqueo de login: 3 fallos en 15 min por email → rechazo antes de llamar a Auth.
- Tokens del Atajo: generados con 32 bytes aleatorios, prefijo `dfk_`, guardados solo como hash.
- Encabezados de seguridad en Next (CSP, `X-Frame-Options: DENY`, `Referrer-Policy`); HTTPS siempre (Vercel).
- Secretos solo en variables de entorno (Vercel, GitHub Secrets); `.env.example` con valores falsos; `gitleaks` en CI.
- La llave `service_role` nunca llega al cliente; solo Edge Functions y CI.

## 11. Entornos y flujo de trabajo

| Entorno | Next.js | Supabase |
|---|---|---|
| Local | `next dev` | `supabase start` (Docker) con seed |
| Preview (cada PR) | Vercel Preview | Proyecto Supabase **staging** (2.º proyecto free) con seed |
| Producción | Vercel (rama `main`) | Proyecto Supabase **prod** |
| NAS (F7) | Contenedor `standalone` | Supabase self-hosted |

**Flujo por cambio:** rama `feat/<algo>` → commits convencionales → PR → GitHub Actions (typecheck, lint, unit, integración contra Supabase local en CI, E2E Playwright en viewport iPhone, axe, gitleaks) → Vercel Preview → revisión en el iPhone → merge → Action aplica migraciones a prod (`supabase db push`) y Vercel despliega.

**Evitar la pausa de Supabase Free:** GitHub Action programada diaria que hace una consulta ligera a prod y a staging (además del uso diario real).

## 12. Pruebas (valor de portafolio QA)

- **Unitarias (Vitest):** periodos (bordes: 15/16, fin de mes, febrero, cambio de año), disponible hoy, tasa de ahorro, rachas, proyección de metas, gastos hormiga, formateo MXN y modo privado.
- **Integración (Vitest + Supabase local):** RLS (usuario A no ve datos de B), `capture` (token válido/inválido/revocado, idempotencia, rate limit, rubro inexistente), export.
- **E2E (Playwright, viewport 402×874):** login + bloqueo, capturar movimiento, marcar hábito, cambiar periodo y ver periodo cerrado, minimizar/reordenar ventanas, exportar.
- **Accesibilidad:** `@axe-core/playwright` sin violaciones serias en cada pantalla.
- Cobertura mínima de 80% en `lib/domain`.

## 13. Trabajo con IA (para el CV)

Objetivo: que el repo **demuestre** un uso disciplinado de IA, no solo que se usó.
- **Spec-driven:** este documento → plan de implementación por fases → tareas pequeñas; todo versionado en `docs/`.
- **`CLAUDE.md` en la raíz:** stack, comandos, convenciones (TS estricto, Server Actions + Zod, montos en centavos, nombres en inglés en código y UI en español), reglas de seguridad (nunca commitear `.env`, siempre RLS), definición de "terminado" (pruebas verdes + axe + preview revisado).
- **TDD con Claude Code:** cada tarea empieza por la prueba que falla; Claude implementa; el humano revisa el diff.
- **ADRs** en `docs/adr/` para decisiones (stack, centavos, pg_cron vs Vercel cron, passkeys diferidas).
- **Plantilla de PR** con sección "Asistencia de IA" (qué generó la IA, qué se revisó/cambió a mano, cómo se verificó).
- **README** con sección "Cómo se construyó con IA" y métricas (PRs, cobertura, tiempos).
- Revisión automática por IA en PRs (Claude Code GitHub Action) queda **opcional**: consume API de pago → fuera de la restricción de costo cero.

## 14. Fases (cada una deja algo usable)

| Fase | Entregable |
|---|---|
| F0 Base | Repo público, Next.js 16 + TS, Supabase CLI, migración inicial + seed, CI, Vercel + 2 proyectos Supabase, tokens de diseño y componentes base (`Window`, `PixelNumber`, `GlassNav`), `CLAUDE.md`, ADR-001. |
| F1 Registrar | Login + bloqueo, Movimientos (lista por día, filtros, periodo), Nuevo movimiento, rubros y cuentas, Edge Function `capture` + guía del Atajo. **A partir de aquí se usa a diario.** |
| F2 Inicio | Disponible hoy, selector e historial de periodos, resumen, gráficas, modo privado, tema global, ventanas minimizables/arrastrables persistidas. |
| F3 Hábitos | CRUD hábitos, checklist, rachas, heatmap, hábitos × dinero. |
| F4 Presupuestos y metas | Presupuestos por periodo y alertas visuales, metas con aportes, gráfica y simulador. |
| F5 Compromisos y avisos | MSI, recurrentes, por pagar 7 días, Web Push + `pg_cron` + pantalla Avisos. |
| F6 Datos y detalles | Exportar Excel/CSV, cinta de avisos, gastos hormiga, PWA (manifest, ícono pato, offline básico). |
| F7 Extra | Passkeys (Face ID) si siguen estables, guía y `docker-compose` para la NAS con Tailscale. |

## 15. Decisiones tomadas por el diseñador (revisar)

- Montos en centavos `bigint`.
- `pg_cron` + Edge Function para avisos (Vercel Hobby solo permite cron diario).
- Passkeys diferidas a F7 (beta en Supabase).
- Avisos con montos ocultos por defecto; confirmación del Atajo con montos visibles.
- Captura muestra el monto aunque el modo privado esté activo.
- Periodos cerrados editables con aviso (no bloqueados).
- Respuesta del endpoint en texto plano.
- Cuenta por defecto del perfil para capturas del Atajo.

## 16. Abierto para el builder

- Librería de gráficas (recomendado: SVG propio para dona/barras/heatmap y Recharts solo para tendencia si hace falta).
- Librería de arrastre táctil (recomendado: dnd-kit con pulsación larga).
- Estructura interna de carpetas de Next.js.
