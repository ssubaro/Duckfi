# Registro con invitación, pagos programados y bienvenida — diseño

**Fecha:** 2026-12-08 · **Spec base:** `docs/specs/2026-11-30-duckfi-design.md` · **Origen:** `docs/design/auditoria-principiantes.md` (fase B)

## Intención

Duckfi deja de ser de un solo usuario: el dueño quiere que **conocidos** creen su propia cuenta. Ellos son los "principiantes" de la auditoría: nunca han llevado un presupuesto y hoy una cuenta nueva es un callejón (21 acciones hasta el primer gasto).

Al terminar, alguien con el código de invitación se registra y una bienvenida corta le pregunta lo básico: sueldo, vales, compras a meses sin intereses (MSI) y suscripciones. Desde ese momento la app sabe con cuánto cuenta y qué tiene comprometido. Anota sola los cobros y pagos de cada mes y lo descuenta de lo que puede gastar.

## Metas, no-metas y anti-metas

**Metas**
- Registro propio con código de invitación; sin código no entra nadie.
- Una cuenta nueva ya trae lo mínimo para registrar un gasto.
- Bienvenida en pasos opcionales: categorías (plantillas a elegir) → sueldo → vales → MSI → suscripciones → ¿ocultar montos? → presupuesto sugerido.
- Pagos programados (sueldo, suscripciones, MSI) que se anotan solos cada fecha, con modo manual por pago y opción de cancelar.
- Lo pendiente de pagar en el periodo se resta de "Disponible hoy".

**No-metas (esta entrega)**
- Pantalla de administración para el dueño (el código se cambia desde Supabase Studio).
- Pagos anuales o semanales: solo pagos que caen en días fijos del mes (uno o dos días).
- Avisos push (siguen en F5 del spec).
- Compartir datos entre usuarios, cuentas de pareja.
- Arreglar el cálculo de presupuesto por rubros (punto 3 de la auditoría; es la fase C).

**Anti-metas**
- Que un desconocido con la URL pueda crear cuenta.
- Que un cobro se anote dos veces (cron repetido, reintento o doble toque en "Ya lo pagué").
- Que una compra a meses se cuente completa el día de la compra.
- Que la llave secreta de Supabase llegue a Next.js.
- Que la cuenta del dueño vea la bienvenida o pierda datos.

## Restricciones

- Costo $0, nada que pida tarjeta (Supabase Free, Vercel Hobby).
- `CLAUDE.md`: RLS en toda tabla, montos en centavos, zona `America/Mexico_City`, TDD, llave secreta nunca en Next.js.
- Cada usuario ya está aislado: todas las tablas tienen `user_id` y RLS; los tokens del Atajo (`api_tokens`) son por usuario.
- `transactions.source` solo acepta `web` y `api`.
- El correo integrado de Supabase Free manda muy pocos correos por hora.
- Quincena = días 1–15 y 16–fin de mes; mes = mes calendario.

## Enfoques considerados

### Pagos programados
1. **Un solo tipo de pago programado (elegido).** Una tabla para sueldo, suscripciones y MSI, más una tabla de ocurrencias (una por fecha de cobro, con estado). Una sola lógica para anotar, descontar, listar y cancelar.
2. **Tablas separadas como el spec** (`recurring_payments`, `installment_purchases` y otra para sueldo). Descartado: la misma lógica escrita tres veces.

### Validación del código
1. **Hook de Postgres `before_user_created` (elegido).** Supabase Auth llama a una función SQL antes de crear el usuario y rechaza si el código no coincide. La llave secreta no sale de Supabase.
2. **Server Action que valida y crea el usuario con la API admin.** Descartado: requiere la llave secreta en Next.js, prohibido por `CLAUDE.md`.

### Cargo automático
`pg_cron` una vez al día, decidido por el dueño en la conversación. Alternativa descartada: generar al abrir la app; el cargo no aparecería si no se abre.

## Diseño

### 1. Registro con código de invitación

**Datos**
- `invite_codes (id, code_hash text unique, active bool default true, note text, created_at)`. Sin `user_id`: es de configuración. RLS activado **sin políticas** para `anon` y `authenticated` (nadie la lee desde la app; la prueba de RLS debe aceptarla como excepción explícita). El dueño agrega o desactiva códigos desde Studio. El seed agrega un código ficticio para local.
- El código se guarda con hash (SHA-256), no en texto plano: el repo y la BD de qa son revisables.

**Hook** `public.before_user_created_hook(event jsonb)`:
- Lee `event->'user'->'user_metadata'->>'invite_code'`, lo normaliza (mayúsculas, sin espacios) y lo compara contra `invite_codes` activos.
- Si no coincide, responde el error del hook con mensaje en español ("El código de invitación no es válido").
- Los usuarios creados con la API admin (pruebas, seed) no pasan por el hook o se permiten: verificar en local cuál aplica y documentarlo.
- `config.jsonc`: `auth.enable_signup = true` y `auth.hook.before_user_created` apuntando a la función. En el proyecto de la nube el hook se activa en el dashboard; anotarlo en `docs/setup/cloud.md`.
- `handle_new_user` borra `invite_code` de `raw_user_meta_data` para no conservarlo.

**Pantalla `/registro`** (grupo `(auth)`, sin sesión):
- Campos: nombre, correo, contraseña, código de invitación. Casilla "Leí el aviso de privacidad" con enlace a `/privacidad`.
- Server Action + Zod → `supabase.auth.signUp({ email, password, options: { data: { display_name, invite_code } } })` con la llave publicable.
- Al registrarse con éxito entra directo (sin confirmación por correo) y va a `/bienvenida`.
- Enlaces cruzados: el login dice "¿Tienes un código? Crea tu cuenta" y el registro "¿Ya tienes cuenta? Entra".

**Correo**
- Confirmación de correo: **apagada**; el código es la barrera.
- Recuperar contraseña: **fuera de esta entrega** (decisión del dueño). Si alguien la olvida, el dueño la restablece desde Studio; documentarlo en `docs/setup/cloud.md`. Se agregará después con un SMTP gratis sin tarjeta.

**Textos a cambiar**
- Login: quitar "Registro cerrado: solo existe tu cuenta"; mantener el bloqueo tras 3 intentos.
- Ajustes › cuenta: quitar "Cuenta única · registros cerrados"; mostrar el correo.

**Aviso de privacidad** `/privacidad`: página corta en español. Qué se guarda, dónde (Supabase y Vercel), que el administrador técnicamente puede ver los datos, cómo pedir que se borre la cuenta (por correo al dueño). El texto final lo revisa el dueño.

**Spec y ADR**
- Actualizar §2: quitar "multiusuario, registro abierto" de no-metas y explicar el registro por invitación.
- ADR `docs/adr/0003-registro-por-invitacion.md`.

### 2. Datos iniciales de una cuenta nueva

`handle_new_user` (además del perfil) crea:
- Cuenta **Efectivo** (`cash`, saldo 0) y la marca como `default_account_id`.
- Rubros de gasto **Comida** (color 0) y **Otros** (color 1); de ingreso **Sueldo** (color 2).
- Perfil con `onboarded_at = null`.

Migración: backfill `onboarded_at = now()` para **todos los perfiles existentes**, para que el dueño y los usuarios del seed no vean la bienvenida.

Rubros creados después: el formulario propone el primer `color_index` (0–5) que el usuario aún no usa, en vez de siempre 0.

**Impacto en pruebas:** `tests/integration/helpers.ts › createTestUser` debe borrar los datos iniciales (quitar `default_account_id`, borrar cuenta y rubros) salvo que la prueba pida conservarlos (`createTestUser(email, { keepDefaults: true })`). Así las pruebas existentes, como `capture.test.ts` que crea su propio "Comida", siguen iguales. Una prueba nueva verifica los datos iniciales.

### 3. Pagos programados

**`scheduled_payments`**
| Columna | Notas |
|---|---|
| id, user_id | estándar + RLS |
| kind | `income` / `expense` |
| type | `salary`, `subscription`, `installment`, `other` (solo para mostrar y agrupar) |
| name | "Sueldo", "Netflix", "Tele Liverpool" |
| amount_cents | monto de **cada** cobro (> 0) |
| days | `smallint[]`, 1 o 2 días del mes entre 1 y 31 (31 = último día) |
| account_id, category_id | FKs compuestas por usuario; el rubro debe ser del mismo `kind`; una cuenta Vales solo con sus rubros permitidos (mismo trigger que transactions) |
| mode | `auto` / `manual` |
| status | `active`, `paused`, `cancelled`, `finished` |
| starts_on | primera fecha que cuenta (default hoy) |
| installments_total | solo `installment`: número de meses |
| installments_paid_before | solo `installment`: pagos hechos antes de registrarlo en Duckfi |
| total_cents | solo `installment`: precio total, para mostrar el aviso y el avance |
| created_at |  |

Reglas:
- Un día 29–31 en un mes más corto cae el último día del mes.
- MSI: `amount_cents` = `total_cents / installments_total` (el redondeo se ajusta en el último pago). Solo cuentan las cuotas `paid` más `installments_paid_before`: una cuota "No este mes" no cuenta y el plazo se alarga, porque la deuda sigue. Al llegar a `installments_total`, `status = finished`. Un MSI tiene un solo día al mes.
- Sueldo quincenal: un pago programado con `days = {15, 31}`.

**`scheduled_occurrences`**
| Columna | Notas |
|---|---|
| id, user_id | estándar + RLS |
| scheduled_payment_id | FK, `on delete cascade` |
| due_date | fecha local |
| amount_cents | copiado al generarse; editable al confirmar |
| status | `pending`, `paid`, `skipped` |
| transaction_id | FK a `transactions`, `on delete set null` |
| unique (scheduled_payment_id, due_date) | evita duplicados |

**Generación** (función SQL `public.generate_scheduled_occurrences(p_today date)`, idempotente):
- Para cada pago `active` crea las ocurrencias con `due_date` entre el día siguiente a la última generada (o `starts_on`) y `p_today`. Así se recuperan los días que el cron no corrió.
- Modo `auto`: crea el movimiento (`source = 'scheduled'`, nuevo valor permitido en el check) con la hora local 09:00 de `due_date` y marca la ocurrencia `paid`.
- Modo `manual`: deja la ocurrencia `pending`.
- Tras pagar la última cuota de un MSI, lo marca `finished`.
- `pg_cron` la llama cada día a las 06:00 de CDMX (12:00 UTC) para todos los usuarios. La función corre como `security definer` con `search_path = ''` y sin permiso de ejecución para `anon`/`authenticated`.

**Acciones del usuario** (Server Actions + Zod, vía RPC con RLS):
- **Ya lo pagué** en una ocurrencia `pending`: crea el movimiento con el monto (editable) y la marca `paid`, todo en una transacción. Si ya está `paid`, no hace nada (anti-doble toque).
- **No este mes:** `skipped`.
- **Borrar el movimiento** de una ocurrencia `paid`: la ocurrencia pasa a `skipped` (el usuario dijo que no hubo cobro).
- **Pausar / reanudar / cancelar** un pago programado. Cancelar no borra lo ya anotado; las ocurrencias `pending` futuras dejan de contar.
- **Editar** monto, días, modo, cuenta o rubro: aplica desde mañana; nunca genera cobros de días ya pasados.
- **Reanudar** un pago pausado empieza desde hoy: los días en pausa no se generan.
- `starts_on` no se puede poner en el pasado desde la UI; el historial de un MSI se expresa con `installments_paid_before`.
- **Borrar** un pago programado solo se permite si no tiene ocurrencias `paid`; si las tiene, se cancela. Los movimientos ya anotados nunca se borran por esto.
- El movimiento anotado es la verdad del monto: si el usuario lo edita, la ocurrencia no se toca (solo guarda el vínculo).

**"Disponible hoy"**
- `committedCents` = suma de ocurrencias de **gasto** `pending` cuya `due_date` cae en el periodo actual, **más** las que aún no se generan pero caerán en lo que queda del periodo (pagos `active`). Ambos modos cuentan: un pago automático futuro también está comprometido.
- Los ingresos pendientes no suman a "Disponible hoy" (se basa en el presupuesto).
- Lo calcula una función pura en `src/lib/domain` (cobertura ≥ 80%), con las ocurrencias y pagos como entrada.

**Dónde se ven**
- **Inicio:** ventana "Por pagar" con lo pendiente o próximo de los siguientes 7 días: nombre, monto, fecha y, si es manual y vence hoy o antes, los botones **Ya lo pagué** / **No este mes**. Agregarla al layout de ventanas existente (`ui_prefs`).
- **Ajustes › Pagos programados** (`/ajustes/pagos`): lista agrupada en Ingresos, Suscripciones y Meses sin intereses; alta, edición, pausa y cancelación. Los MSI muestran "Pago 4 de 12" y el aviso de tarjeta.
- En Movimientos, los anotados solos llevan la etiqueta **AUTO** (como hoy IPHONE).

**Aviso MSI** (al registrar un MSI y en su ficha):
> **Ojo:** tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.

### 4. Bienvenida (`/bienvenida`)

- `proxy.ts` o el layout de `(app)` redirige a `/bienvenida` mientras `onboarded_at` sea null.
- Pantalla completa sin nav, un paso por pantalla, con "Saltar" en cada uno y barra de progreso. Al terminar o saltar el último: `onboarded_at = now()` y va a Inicio.

| Paso | Qué pide | Qué crea |
|---|---|---|
| 0. Categorías | Elegir una plantilla (ver abajo), revisar sus categorías (quitar o renombrar) y confirmar. | Las categorías de la plantilla |
| 1. Sueldo | Sueldo mensual ya con descuentos (decisión del dueño, 2026-12-09; con dos pagos al mes se guarda la mitad en cada uno) y frecuencia: "cada quincena (15 y último)", "una vez al mes (día __)", "otros días". Cuenta donde cae (Efectivo o una cuenta nueva Débito con nombre). Modo: automático por defecto. | Pago programado `salary` en Sueldo |
| 2. Vales (opcional) | "¿Recibes vales de despensa?" Monto mensual, día de renovación, rubros permitidos (marcados: Comida, o Súper y Comida fuera con la plantilla Hogar). | Cuenta Vales (flujo existente) |
| 3. Meses sin intereses (opcional) | Por compra: qué es, total, meses, cuántos llevas pagados, día de pago, tarjeta (crea "Tarjeta de crédito" si no hay). Aviso MSI. "+ Otra compra". | Pagos `installment` en Otros (cambiable) |
| 4. Suscripciones (opcional) | Nombre, monto, día de cobro, cuenta. Sugerencias tocables: Netflix, Spotify, Disney+, Amazon Prime, gimnasio, teléfono. "+ Otra". | Pagos `subscription` en Suscripciones si la plantilla la tiene; si no, en Otros (cambiable) |
| 5. Privacidad | "¿Ocultar tus montos cada vez que abras la app?" Sí / No. | `private_on_open` |
| 6. Presupuesto | Sugerido = ingreso fijo de la quincena − 10% de ahorro, editable. Debajo: "De esto, $X ya van a tus pagos fijos". Explica: "Es todo lo que puedes gastar cada quincena; tus pagos fijos se descuentan solos". | `period_budget_cents` |

**Plantillas de categorías (paso 0)** — elegidas por el dueño a partir del análisis del 2026-12-08:

| Plantilla | Gastos (color 0 → 5) | Ingresos | Para quién |
|---|---|---|---|
| **Básica · RECOMENDADA** (marcada por defecto) | Comida, Transporte, Casa, Salud, Salidas, Otros | Sueldo, Extras | La mayoría |
| **Hogar y familia** | Súper, Comida fuera, Casa, Hijos y escuela, Transporte, Otros | Sueldo, Extras | Quien mantiene una casa |
| **Joven independiente** | Comida, Transporte, Salidas, Suscripciones, Ropa y cuidado, Otros | Sueldo, Extras | Quien no paga renta |
| **Crear mis categorías** | Comida, Otros + las que agregue | Sueldo | Quien ya sabe cómo organizarse |

- A cualquier plantilla se le pueden agregar rubros: hasta 12 de gasto y 6 de ingreso (decisión del dueño, 2026-12-09). Pasado el sexto, los 6 colores se repiten.
- Por qué así: 6 colores de categoría (spec §6) → cada plantilla trae máximo 6 de gasto; "Otros" siempre presente; comida y transporte son más de la mitad del gasto de un hogar (ENIGH, INEGI); palabras de todos los días. La plantilla "Mínima" se descartó.
- Cada tarjeta muestra sus categorías con color. Al elegir una, se pueden quitar, renombrar o agregar antes de **Confirmar**.
- Aplicar: como la cuenta es nueva y aún no tiene movimientos, se reemplazan los rubros iniciales por los de la plantilla (reusando Comida, Otros y Sueldo si coinciden, para no cambiar sus id) y se reasignan colores 0–5 en el orden de la tabla. Si ya hubiera movimientos, solo se agregan los que falten. Todo en una sola transacción (RPC).
- Saltar el paso deja los rubros iniciales (Comida, Otros, Sueldo).
- Las plantillas viven en código (`src/lib/domain`, con prueba de que ninguna pasa de 6 gastos ni repite nombre).
- El paso 0 va primero porque vales, MSI y suscripciones necesitan categorías.

- El presupuesto sugerido no descuenta vales (no son dinero libre).
- **El presupuesto es el tope total de gasto, pagos fijos incluidos** (decisión del dueño). No se restan dos veces: un cobro anotado cuenta en "gastado" y uno pendiente en `committedCents`, nunca en ambos.
- "De la quincena" = promedio: ingreso fijo del mes ÷ 2, para que un sueldo mensual no deje una quincena en cero. El 10% de ahorro es mi propuesta inicial.
- Si la persona salta todo, igual tiene Efectivo, Comida, Otros y Sueldo, y "Disponible hoy" la invita a definir presupuesto.
- No hay "Volver a ver la bienvenida": repetirla duplicaría sueldo y suscripciones. Todo se edita después en Ajustes › Pagos programados.

## Pruebas

- **Unitarias** (`src/lib/domain`): plantillas de categorías (≤ 6 gastos, sin nombres repetidos, "Otros" presente), fechas de ocurrencias (día 31, febrero, quincena), cuota de MSI con redondeo, compromisos del periodo, presupuesto sugerido.
- **Integración:** hook (código válido, inválido, desactivado, sin código); datos iniciales y `onboarded_at`; backfill; generación idempotente (correr dos veces el mismo día, días perdidos, auto vs manual, MSI que termina); "Ya lo pagué" doble; borrar movimiento → `skipped`; RLS de las tablas nuevas; `invite_codes` inaccesible desde la app.
- **E2E + axe:** registro con código → bienvenida completa → Inicio con "Por pagar" y "Disponible hoy" descontado; registro con código inválido; saltar toda la bienvenida.

## Entrega

Tres PRs a `dev`, en orden:
1. Registro con código + datos iniciales + aviso de privacidad + ADR.
2. Pagos programados (tablas, cron, Ajustes › Pagos, ventana Por pagar, "Disponible hoy").
3. Bienvenida.

## Decisiones tomadas por el diseño (revisables)

- Confirmación de correo apagada; el código basta.
- `invite_codes` con hash y gestionada desde Studio.
- `source = 'scheduled'` y etiqueta AUTO.
- Borrar el movimiento de un pago programado lo marca "no este mes".
- Los pagos automáticos futuros del periodo también se restan de "Disponible hoy".
- Cron a las 06:00 de CDMX.
- Reanudar, editar o empezar un pago nunca genera cobros de días pasados.
- Una cuota MSI omitida alarga el plazo.
- Presupuesto sugerido con el promedio mensual ÷ 2.
- Sin "Volver a ver la bienvenida".
- Plantillas de categorías: reemplazar los rubros iniciales solo si no hay movimientos; si los hay, solo agregar.
- El seed marca `onboarded_at` y borra los datos iniciales que duplicaría.

### Decisiones del plan del PR 2 (2026-12-09, revisables)

Tomadas en `docs/plans/2026-12-09-pagos-programados.md` mientras el dueño no estaba; detalle y alternativas ahí. ADR 0004.

- Un pago creado hoy no genera el cobro de hoy: el primero es mañana o la fecha futura elegida.
- "Ya lo pagué" anota el movimiento en la fecha de vencimiento a las 09:00, no en el momento del toque.
- Los pagos en una cuenta de vales no se restan de "Disponible hoy" (los vales no son dinero libre).
- Si falla un cobro automático, la ocurrencia queda pendiente (manual para esa fecha) y el cron sigue con los demás.
- Cancelar pasa las pendientes a `skipped`; pausar las deja.
- "Por pagar" muestra gastos y también ingresos manuales pendientes ("Ya lo cobré"); un sueldo automático no aparece.
- Las tablas son de solo lectura para la app; toda escritura va por RPC.
- Un gasto de tipo "otro" se agrupa en Suscripciones.
- De un MSI solo se editan nombre, día, modo, cuenta y rubro; total, meses y pagos previos no (se cancela y se crea otro).
- Topes: $1,000,000 por cobro; MSI hasta $10,000,000 y de 2 a 60 meses.
- "Por pagar" es la segunda ventana de Inicio para cuentas nuevas.
- Sin aviso si el cron no corre (queda para F5).

### Decisiones del plan del PR 3 (2026-12-09, revisables)

Tomadas en `docs/plans/2026-12-09-bienvenida.md` mientras el dueño no estaba; detalle y alternativas ahí.

- La guardia que manda a `/bienvenida` vive en el layout de `(app)`, `/nuevo` y la edición de movimientos, no en el proxy (el proxy no consulta la BD).
- El paso actual se guarda en `profiles.onboarding_step`: recargar o cerrar la app reanuda donde se quedó y no duplica sueldo ni suscripciones.
- `/bienvenida` vive fuera del grupo `(app)`, sin nav, como `/nuevo`.
- "Otros" no se quita ni se renombra en la bienvenida.
- Los ingresos toman los colores 0, 1… por orden.
- Los rubros iniciales se reemplazan solo si ninguno está en uso (movimientos, pagos programados, vales o presupuestos); si no, solo se agregan los que falten.
- MSI y suscripciones se crean en modo automático; se cambian a manual en Ajustes › Pagos.
- El presupuesto sugerido se redondea hacia abajo a múltiplos de $100; sin ingreso fijo no se sugiere nada.
- Los pagos fijos del presupuesto son los gastos programados fuera de cuentas Vales; si superan lo sugerido se avisa sin bloquear.
- Responder "Sí" a ocultar montos aplica desde la próxima apertura.
- Lo agregado en la bienvenida no tiene "Quitar": se edita en Ajustes › Pagos.
- Las cuentas que crea la bienvenida se reutilizan por nombre y tipo (reintentos sin duplicar).
- "Crear mis categorías" parte solo con Sueldo como ingreso.
- Tras registrarse siempre se entra a `/bienvenida`; su guardia regresa a Inicio si ya se terminó.

## Pendiente del dueño

- **Texto del aviso de privacidad:** revisión final.
- **Inicio de sesión con Google:** en evaluación, fuera de este diseño por ahora.

## Para el constructor

Nombres de archivos y componentes, diseño visual de cada paso dentro del sistema de ventanas retro y tokens del spec §6, y cómo se reparten las Server Actions.
