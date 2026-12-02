# Hábitos: valores y decisiones de diseño

Desde la F4 la pantalla `/habitos` sigue el mockup `HabitosRetro` (claro y, con `dark: true`, oscuro), en `.claude/mockups/*.dc.html` (copia local, no versionada). La ventana `hábitos_hoy` de Inicio sigue a `DashRetro`/`DashOscuro`, sin cambios. Capturas revisadas en 402×874, en claro y en oscuro.

## `/habitos` (con mockup `HabitosRetro`)

Orden: encabezado, `hoy`, `constancia.exe`, `rachas.dat`, `habitos_x_dinero.dat` y el botón EDITAR HÁBITOS. Ventanas a 12 px entre sí y del encabezado. Ninguna se minimiza (`collapsible={false}`): barra fija de 32 px, sin `⠿` ni `_`.

| Pieza | Mockup | Implementación |
|---|---|---|
| Encabezado | `h1` "Hábitos" 26 px bold; debajo, a 2 px, la fecha en 13 px `muted` ("Lunes 30 de noviembre"); a la derecha, a 8 px, ojo y "+" redondos de 44 px | igual; la fecha sale de `todayLocal()` con `longDateLabel`; el "+" (`accent`, 22 px bold `onAccent`, `aria-label` "Nuevo hábito") lleva a `/habitos/editar?nuevo=1`, que abre el formulario de alta. Sin engrane ni botón de tema |
| `hoy · {hechos}/{total}` | barra principal, % hecho a la derecha; cuerpo con padding lateral de 12 px | igual (el conteo es el del servidor); sin hábitos, "—" |
| Fila | botón de ancho completo, `min-height 58px`, `gap 12px`, separador 1 px `grid` salvo la última | igual (`HabitChecklist variant="full"`), con 4 px de padding vertical por si los chips pasan a dos líneas |
| Casilla | 24×24, borde 2 px `line`; hecha = `accent` con palomita de 14 px en `onAccent` | igual |
| Nombre y rubros | nombre 15 px semibold; a 4 px, chips de 11 px con borde 1 px `line`, padding 1/5 y cuadro de 8 px en `cat-N`; "Sin rubro" con cuadro `grid` | igual |
| Racha | Space Mono 12 px bold, flama de 13 px y `{n}d`; `warn` si es mayor a 0, `muted` si es 0 | igual |
| `constancia.exe` | barra secundaria con el % a la derecha; rejilla de 12 columnas con `gap 3px` y celdas con borde 1 px `line`; pie de 11 px `muted` con el rango de meses y "Menos ■■■■ Más" (cuadros de 11 px en `heat-0…3`) | igual (`Heatmap variant="full"`); `aria-label` "Mapa de calor de 12 semanas, N% cumplido"; los días futuros tienen borde `grid` y fondo transparente |
| `rachas.dat` | barra principal; rejilla de 3 celdas sin padding exterior, padding 10 px, bordes derechos de 2 px `line`; valor DotGothic16 26 px (`line-height 1.1`) y etiqueta 11 px `muted` | igual: "Racha actual" (la mayor racha actual de los activos), "Récord" (el mayor récord) y "vs. mes ant." (`consistencyDelta`: "+8%", "−3%", "0%" o "—") |
| `habitos_x_dinero.dat` | barra secundaria; filas de 13 px "{rubro} · días que …" con el monto `/día` en bold a la derecha; debajo, barra de 12 px con borde 1 px y fondo `empty`, ancho relativo al mayor, `up` en el menor y `warn` en el mayor; frase de 13 px con el % en `<strong>` | igual por hábito vinculado: "{rubros} · días con «{hábito}»" y "… días sin «{hábito}»"; montos con `formatMXN(…, { hidden })` en el servidor; si los promedios son iguales, las dos barras van en `up` |

**Columnas del heatmap:** cada columna es una semana de **lunes a domingo** (7 filas, se llena columna por columna; decisión de la F3). El mockup llena por filas con datos ficticios, así que no define el orden. La última columna es la semana de hoy y los días que faltan quedan vacíos. Por eso el rango del pie termina en el mes de **hoy**, no en el de la última celda (con hoy 30 de noviembre dice "SEP → NOV", aunque la columna llegue al 6 de diciembre).

**"vs. mes ant.":** puntos entre el % de constancia del mes en curso (del día 1 a ayer) y el del mes anterior completo. Cuenta cada hábito activo desde el día en que se creó, como el heatmap. El día 1 o si el mes anterior no tiene días esperados se muestra "—".

### Desviaciones aceptadas

- **EDITAR HÁBITOS** no está en el mockup, pero se conserva al final: es la única entrada para renombrar, archivar o borrar.
- **Frase de `habitos_x_dinero.dat`:** el copy del mockup ("Los días que <strong>cocinas en casa</strong>…") conjuga el nombre del hábito y no se puede generar. Se conserva el texto de la F3 (`habitMoneyText`: "Los días sin «X» gastas N% más/menos en Y."), con el "N% más/menos" en `<strong>` (`up` si es "menos", `warn` si es "más"). Las etiquetas de las filas dicen "días con/sin «X»" por la misma razón.
- **Sin datos suficientes** (menos de 14 días o sin contraste): en lugar de las barras, una línea de 13 px semibold "{rubros} · «{hábito}»" y la frase de la F3, para saber a qué hábito se refiere.
- **Casilla:** `role="checkbox"` y `aria-checked` en vez del `aria-pressed` del mockup (mejor semántica). El `aria-label` lleva nombre, rubros y "racha de N días" (la "Nd" visible es abreviatura).
- **Sin engrane de Ajustes** en el encabezado, como en el mockup (y en `/metas`); Ajustes sigue en Inicio y Movimientos.
- **Varios hábitos en `habitos_x_dinero.dat`:** el mockup muestra uno; cada hábito vinculado va en su bloque, separados por 1 px `grid` y 12 px.

## `hábitos_hoy` de Inicio (con mockup `DashRetro`)

| Pieza | Mockup | Implementación |
|---|---|---|
| Barra | variante secundaria (`bar2`), 32 px, Space Mono 12 px bold, `⠿` y botón `_` de 18 px | `Window variant="secondary"`; título `hábitos_hoy · {hechos}/{total}` |
| Fila | botón de ancho completo, `min-height 44px`, `gap 12px`, 14 px | igual (`HabitChecklist variant="compact"`); además, debajo del nombre, los rubros vinculados en 12 px `--muted` |
| Casilla | 20×20, borde 2 px `line`; hecha = `accent` con palomita `onAccent` | igual (`role="checkbox"`, `aria-checked`) |
| Racha | 12 px `--muted` a la derecha (`N días`) | igual (`streakLabel`) |
| Constancia | divisor 1 px `grid`, `padding 10px 0 12px`, `gap 6px`; "Constancia · 12 semanas" semibold y "N% cumplido" en `muted`, 12 px | igual (`Heatmap variant="compact"`); sin datos muestra "—" |
| Heatmap | rejilla de 12 columnas, `gap 2px`, celdas cuadradas con borde 1 px `line` | igual; los días futuros tienen borde `grid` y fondo transparente |

## Decisiones sin mockup

### Editor (`/habitos/editar`)

- Mismo patrón que Ajustes › Rubros: encabezado `‹` + `h1` ("Editar hábitos", vuelve a `/habitos`), ventana `habitos.cfg` con los activos y el botón punteado "+ HÁBITO", y ventana `archivados.cfg` solo si hay archivados. Los hábitos archivados no tienen "Editar": primero se restauran (igual que los rubros).
- Cada fila: nombre 14 px semibold; chips de rubros (cuadrito de color 10 px + nombre, 12 px, borde 1 px); botones de 44 px EDITAR, ARCHIVAR/RESTAURAR y BORRAR en una fila aparte (no caben junto al nombre en 402 px).
- Con `?nuevo=1` (botón "+" de `/habitos`) el formulario de alta ya viene abierto.
- Borrar en dos pasos: aparece "Se borran también sus registros." y los botones CONFIRMAR BORRADO (borde y texto `warn`, como en el formulario de movimientos) y CANCELAR.
- Formulario: "Nombre" (campo de 44 px, 16 px de fuente para que iOS no haga zoom); grupo "Rubros vinculados" con chips de 44 px, `aria-pressed`, elegido en `tab-on` (como `Segmented`); solo rubros de gasto no archivados, más los ya vinculados aunque estén archivados (con "(archivado)"); nota "Sirve para comparar tu gasto los días con y sin el hábito." en 12 px `--muted`; GUARDAR (principal) y CANCELAR.
