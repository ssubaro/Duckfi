# Hábitos (F3): valores y decisiones de diseño

No hay mockup de la pantalla Hábitos. La única referencia es la ventana `hábitos_hoy` de `DashRetro` (claro) y `DashOscuro` (oscuro), en `.claude/mockups/*.dc.html` (copia local, no versionada). Las demás ventanas siguen el mismo estilo retro. Capturas revisadas en 402×874, en claro y en oscuro.

## `hábitos_hoy` (con mockup)

| Pieza | Mockup | Implementación |
|---|---|---|
| Barra | variante secundaria (`bar2`), 32 px, Space Mono 12 px bold, `⠿` y botón `_` de 18 px | `Window variant="secondary"`; título `hábitos_hoy · {hechos}/{total}` |
| Fila | botón de ancho completo, `min-height 44px`, `gap 12px`, 14 px | igual; además, debajo del nombre, los rubros vinculados en 12 px `--muted` |
| Casilla | 20×20, borde 2 px `line`; hecha = `accent` con palomita `onAccent` | igual (`role="checkbox"`, `aria-checked`) |
| Racha | 12 px `--muted` a la derecha (`N días`) | igual (`streakLabel`) |
| Constancia | divisor 1 px `grid`, `padding 10px 0 12px`, `gap 6px`; "Constancia · 12 semanas" semibold y "N% cumplido" en `muted`, 12 px | igual; sin datos muestra "—" |
| Heatmap | rejilla de 12 columnas, `gap 2px`, celdas cuadradas con borde 1 px `line` | igual; los días futuros tienen borde `grid` y fondo transparente |

**Columnas del heatmap:** cada columna es una semana de **lunes a domingo** (7 filas, se llena columna por columna). La última columna es la semana de hoy, así que los días que faltan de esa semana quedan vacíos. El mockup no define el orden; elegimos lunes a domingo porque en México la semana laboral empieza en lunes.

## Decisiones sin mockup

### `rachas.dat`

- `Window variant="secondary"`, como `hábitos_hoy`, porque es el mismo tema.
- Una fila por hábito activo, `min-height 44px` (no es interactiva, pero mantiene el ritmo de `hábitos_hoy`), divisor 1 px `grid`.
- Nombre en 14 px a la izquierda. A la derecha, en dos líneas de 12 px `--muted`: "Racha N días" y "Récord N días".
- El récord es la racha más larga de todo el historial (incluye días antes de la ventana de 12 semanas).

### `habitos_x_dinero.dat`

- Variante principal (barra `accent`) para separarla de las ventanas de constancia.
- Una fila por hábito activo con rubros vinculados: nombre 14 px semibold, frase 14 px, y "Con/Sin el hábito $X/día" en 12 px `--muted`.
- La frase no lleva montos, para que funcione en modo privado (F2). En `/habitos`, `hidden={false}` hasta que exista el modo privado.
- Ventana de comparación: del primer día del heatmap (lunes de hace 11 semanas) a ayer.

### Botón "EDITAR HÁBITOS"

- Enlace con el estilo de `ACTION_BUTTON` (44 px, borde 2 px, Space Mono 12 px bold mayúsculas), al final de la pantalla.

### Editor (`/habitos/editar`)

- Mismo patrón que Ajustes › Rubros: encabezado `‹` + `h1` ("Editar hábitos", vuelve a `/habitos`), ventana `habitos.cfg` con los activos y el botón punteado "+ HÁBITO", y ventana `archivados.cfg` solo si hay archivados. Los hábitos archivados no tienen "Editar": primero se restauran (igual que los rubros).
- Cada fila: nombre 14 px semibold; chips de rubros (cuadrito de color 10 px + nombre, 12 px, borde 1 px); botones de 44 px EDITAR, ARCHIVAR/RESTAURAR y BORRAR en una fila aparte (no caben junto al nombre en 402 px).
- Borrar en dos pasos: aparece "Se borran también sus registros." y los botones CONFIRMAR BORRADO (borde y texto `warn`, como en el formulario de movimientos) y CANCELAR.
- Formulario: "Nombre" (campo de 44 px, 16 px de fuente para que iOS no haga zoom); grupo "Rubros vinculados" con chips de 44 px, `aria-pressed`, elegido en `tab-on` (como `Segmented`); solo rubros de gasto no archivados, más los ya vinculados aunque estén archivados (con "(archivado)"); nota "Sirve para comparar tu gasto los días con y sin el hábito." en 12 px `--muted`; GUARDAR (principal) y CANCELAR.
