# Vales de despensa — diseño

**Fecha:** 2026-12-02 · **Spec base:** `docs/specs/2026-11-30-duckfi-design.md`

## Intención

Los vales de despensa son dinero que **solo sirve para Comida, Salidas y Supermercado**. No es
dinero libre: no debe inflar los ingresos, la tasa de ahorro ni "Para metas", y lo que se paga
con vales no debe gastar el presupuesto que sale del sueldo. El usuario quiere ver los vales
como un bolsillo aparte, con su propio saldo.

## Metas, no-metas y anti-metas

- **Meta:** registrar el depósito de vales y los gastos con vales sin que alteren los números
  del dinero libre; ver cuánto queda de vales.
- **Meta:** que sea imposible (web y Atajo) registrar con vales un gasto de un rubro no permitido.
- **No-meta:** caducidad de vales, varias tarjetas de vales con reglas distintas, pagos mixtos
  (parte vales, parte débito en un solo movimiento: se capturan como dos movimientos).
- **Anti-meta:** que un gasto con vales reduzca "Disponible hoy" o el presupuesto de Comida, o
  que el depósito de vales suba la tasa de ahorro.

## Enfoques considerados

1. **Tipo de cuenta "Vales" con rubros permitidos (elegido).** Nuevo tipo `voucher` en
   `accounts` y una tabla `account_categories` con los rubros de gasto que esa cuenta puede pagar.
   La regla vive en la base (trigger), así que web y Atajo la respetan igual. Las cuentas Vales
   quedan fuera de los cálculos del dinero libre.
2. **Marca "pagado con vales" en cada movimiento.** Más simple, pero no da saldo de vales ni
   impide usarlos en otros rubros, y obliga a acordarse de marcar cada gasto.
3. **Rubro "Vales".** Descartado: el gasto con vales sí es Comida/Salidas/Súper; un rubro aparte
   rompe el desglose por rubro y los hábitos × dinero.

## Diseño (enfoque 1)

### Datos
- `accounts.type` acepta `'voucher'` (etiqueta **Vales**).
- `account_categories (account_id, category_id, user_id)` con FKs compuestas por usuario, RLS
  `user_id = (select auth.uid())`, sin acceso para anon (mismo patrón que `habit_categories`).
- Trigger en `transactions`: si la cuenta es `voucher` y el movimiento es **gasto**, el rubro debe
  estar en `account_categories` de esa cuenta; si no, error `23514` con mensaje en español.
  Los **ingresos** a una cuenta Vales aceptan cualquier rubro de ingreso.
- `capture` (Atajo): el error del trigger se traduce a
  `"Vales solo para: Comida, Salidas, Súper"` (lista real de rubros permitidos).

### Dos bolsillos: dinero libre y vales
Decisión del usuario (2026-12-02): *"El presupuesto de comida es solo con la de vales; si pago
algo de comida con crédito o así, es un gasto."*

- **Rubro de vales** = rubro de gasto que aparece en `account_categories` de alguna cuenta Vales
  activa (p. ej. Comida, Salidas, Súper).
- **Presupuesto de un rubro de vales** = presupuesto **de vales**: solo lo consume lo pagado con
  vales. No forma parte del presupuesto del dinero libre (no se suma al total que alimenta
  "Disponible hoy" ni a la barra "Te quedan $X de $Y").
- **Gasto de un rubro de vales pagado con otra cuenta** (crédito, débito, efectivo) = gasto
  normal del dinero libre: cuenta en Gastos, tasa de ahorro, "Para metas" y reduce
  "Disponible hoy", pero **no** consume el presupuesto de vales de ese rubro.
- **Rubro que no es de vales** (Transporte, etc.): sin cambios.

### Qué excluye "Vales" (todo movimiento en una cuenta `voucher`)
- Inicio: Ingresos, Gastos, tasa de ahorro, "Para metas", resultado del periodo, gráficas
  (tendencia, ahorro por quincena, desglose por rubro), "Disponible hoy".
- Metas: el total del dinero libre (barra "Te quedan"). Lo gastado con vales sí se mide contra el
  presupuesto de vales de su rubro (ver arriba).
- Movimientos: los totales del periodo. Los movimientos sí aparecen en la lista, con etiqueta
  **VALES** (como la de IPHONE).
- Hábitos × dinero: **sí** cuenta el gasto con vales (el hábito es sobre el consumo, no sobre
  con qué se pagó).

### Presupuestos en pantalla
- `/metas` › `presupuestos.txt` y su editor: los rubros de vales llevan etiqueta **VALES**; su
  avance es gastado-con-vales / límite. El hero ("Te quedan $X de $Y") y su barra apilada solo
  usan los rubros de dinero libre.
- Inicio › `presupuestos.txt`: igual, con la etiqueta.

### Qué se agrega
- **Ajustes › Cuentas:** tipo "Vales"; al elegirlo aparece la selección de rubros de gasto
  permitidos (mínimo uno).
- **Nuevo movimiento:** si la cuenta elegida es Vales y es gasto, la rejilla de rubros muestra
  solo los permitidos; si el rubro elegido antes no está permitido, se deselecciona.
- **Inicio, ventana `vales.dat`** (solo si existe una cuenta Vales activa): saldo de vales
  (saldo inicial + ingresos − gastos de todas las cuentas Vales) y, por rubro de vales, lo
  gastado con vales en el periodo contra su presupuesto de vales (o solo lo gastado si el rubro
  no tiene presupuesto). Respeta el modo privado. Se puede minimizar y reordenar como las demás.

## Decisiones del implementador (mis llamadas, corregibles)
- Varias cuentas Vales se suman en una sola ventana.
- Si una cuenta Vales se archiva y no queda otra activa, sus rubros dejan de ser de vales y su
  presupuesto vuelve al dinero libre.
- Los rubros permitidos son por cuenta, no fijos en código; el seed demo crea una cuenta
  "Vales" con Comida, Salidas y Súper (o los rubros de gasto del demo más parecidos).

## Lo que queda al constructor
- Nombres internos, forma exacta de los helpers que filtran cuentas Vales, y el texto
  secundario de `vales.dat`, siguiendo `docs/design/` y los tokens existentes.

## Cambio 2026-12-03: monto mensual que se renueva

Decisión del usuario: *"Los vales se renuevan mes con mes"*; eligió **monto mensual fijo** y que
la renovación sea **otro día del mes** (configurable).

- La cuenta Vales ya no usa saldo inicial ni depósitos para su saldo. Tiene **Monto mensual**
  (> 0) y **Día de renovación** (1–31; si el mes no tiene ese día, el último.
  Hasta el 2026-12-09 era 1–28).
- **Mes de vales** (por cuenta): de su día de renovación hasta el día anterior a la siguiente
  renovación, en fecha local de Ciudad de México. Si hoy es antes del día de renovación, el mes
  empezó el mes calendario anterior.
- **Te quedan** = Σ monto mensual de las cuentas Vales activas − lo gastado con vales en el mes
  de vales de cada cuenta. Lo no gastado no pasa al siguiente mes. Puede ser negativo (aviso).
- Los ingresos que se registren en una cuenta Vales se ignoran para este cálculo (y siguen fuera
  del dinero libre).
- `vales.dat` siempre muestra el mes de vales en curso (no sigue al periodo elegido en Inicio):
  «Te quedan $X de $Y», «Se renuevan el {día mes}» (la próxima renovación) y, por rubro de vales,
  lo gastado en el mes de vales contra su presupuesto mensual (límite efectivo de tipo `mes`).
- Ajustes › Cuentas, tipo Vales: campos «Monto mensual» y «Día de renovación» en lugar de
  «Saldo inicial». Fila: `Vales · Comida, Salidas, Súper · $1,500 al mes · renueva el día 28`.
- Migración: las cuentas Vales existentes toman como monto mensual su saldo inicial si es > 0;
  si no, el último ingreso registrado en esa cuenta; si no hay, 0 (el usuario lo corrige). Día de
  renovación 1. Su saldo inicial pasa a 0.
