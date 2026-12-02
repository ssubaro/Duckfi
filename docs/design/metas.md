# Metas (F4): valores y decisiones de diseño

Referencia: `MetasRetro.dc.html` (claro; la paleta oscura está en su script, `dark: true`), en `.claude/mockups/` (copia local, no versionada). Capturas revisadas en 402×874, en claro y en oscuro, de `/metas` (quincena y mes), `/metas/presupuestos`, `/metas/nueva` y la página de una meta. `compromisos.dat` es de la F5 y no se construye.

## `/metas` (con mockup)

| Pieza | Mockup | Implementación |
|---|---|---|
| Encabezado | `h1` "Presupuestos y metas" de 26 px bold y el ojo redondo de 44 px a la derecha | igual (sin engrane ni botón de tema, como el mockup) |
| Periodo | píldora QUINCENA/MES (opciones de 32 px en una píldora de 44 px) y la etiqueta del periodo en 13 px semibold a la derecha | `Segmented` con enlaces `?type=`; la etiqueta es `periodLabel` ("1–15 dic 2026", con año, como Inicio y Movimientos) |
| Hero | "Te quedan" 13 px semibold; valor DotGothic16 de 44 px en `accent`; "de {total} · N días restantes" 12 px `muted`; % usado DotGothic16 de 28 px abajo a la derecha; separación 8 px | igual; el valor pasa a `warn` si es negativo. Siempre el periodo actual (los presupuestos no tienen historial) |
| Barra apilada | 14 px, borde 2 px `line`, fondo `empty` (`#FFFFFF` / `#0E1D57`), un segmento por rubro | `BudgetStackBar` (Task 4) con `--empty`; medida en el navegador: 14 px |
| `presupuestos.txt` | barra principal de 32 px con "editar ›"; filas de 40 px en rejilla `12px 1fr 96px 52px`, `gap 10px`; alerta de 11 px bold `warn` | `BudgetsWindow` (Task 4); medidos: barra 32, enlace 32, filas 40 |
| `metas.exe` | barra secundaria con el total ahorrado; selector "Aporte extra por quincena"; por meta nombre 15 px bold, % DotGothic16 26 px, gráfica de 340×120, etiquetas Space Mono 10 px y texto 13 px / 1.4 | `GoalsWindow` (Task 4) |
| Separación | 12 px entre filas del encabezado y entre ventanas | igual (`gap-3`; el `main` usa 20 px en las demás pantallas) |

Colores medidos del valor del hero: `rgb(42, 45, 255)` en claro y `rgb(228, 232, 111)` en oscuro (el `accent` de cada paleta). Sin scroll horizontal.

### Desviaciones aceptadas

- **Botones del simulador de 44 px** (el mockup usa 34 px), por la regla de 44 px. A 402 px, "+$1,000" pasa a una segunda línea (el mockup tiene `flex-wrap` y también se partiría con sus medidas).
- **Simulador en modo privado:** el selector de extras es público y los conteos de meses y los extremos de la gráfica se calculan con la meta y el promedio reales, así que alguien que conozca los extras puede inferir a grandes rasgos la meta y el promedio. Se acepta: el modelo de amenaza es mirar por encima del hombro, no un atacante que analice la gráfica.
- **Segmento "Sin presupuesto"** en la barra apilada, en `--muted`: es el gasto de rubros sin límite. El mockup no lo tiene porque allí todos los rubros tienen presupuesto; sin él la barra no cuadraría con "Te quedan", que resta todo el gasto del periodo (ruling de la fórmula conservadora).
- **Nombre de la meta como enlace** a `/metas/{id}` (44 px de alto, subrayado al pasar el puntero). En el mockup es texto; sin el enlace no habría cómo editar una meta ni registrar aportes.
- **"+ META"** al pie de `metas.exe`: enlace punteado de 44 px a `/metas/nueva`, con el estilo de "+ RUBRO" de Ajustes. No está en el mockup.
- **"Metas archivadas (N)"** al pie de `metas.exe`, a la derecha de "+ META" y solo si hay archivadas: enlace de 12 px bold en `accent`, subrayado, 44 px de alto, a `/metas/archivadas` (ruling del plan: las archivadas no salen en `metas.exe`).
- **Cada meta es un `article`** con el nombre como etiqueta, para que lectores de pantalla y pruebas la ubiquen como bloque.
- **Sin presupuesto alguno** (ni por rubro ni el del perfil): en lugar del valor, el enlace "Define tus presupuestos" (15 px bold `accent`, 44 px) a `/metas/presupuestos`, y sin % ni barra.
- **La gráfica empieza** en la quincena más antigua entre la creación de la meta y su primer aporte (Ruling 2), no en una fecha fija como el mockup.

## Editores (sin mockup)

Mismo patrón que Ajustes › Rubros y Editar hábitos: `SettingsHeader` (‹ de 44 px + `h1` de 26 px) que vuelve a `/metas`, ventanas retro, campos de 44 px con fuente de 16 px y botones `ACTION_BUTTON` / `PRIMARY_BUTTON` de 44 px.

### `/metas/presupuestos`

- Ventana `presupuestos.cfg` (barra secundaria) con una nota de 12 px `muted`: "Vacío quita el límite. Si solo pones uno, el otro se calcula: mes = 2 × quincena."
- Una fila por rubro de gasto activo, separada por 1 px `grid`: cuadrito del color (10 px) + nombre 14 px semibold y "GUARDAR" a la derecha; debajo, dos columnas "Quincena" y "Mes" (etiqueta de 12 px semibold, campo de 44 px, `inputMode="decimal"`, `px-2`).
- Un campo vacío muestra en el placeholder (13 px) el valor derivado ("Se calcula: $3,000") o "Sin límite".
- Cada campo guarda al salir si cambió desde lo último enviado; "GUARDAR" manda los campos cambiados de su fila. El error queda en la fila, en un párrafo `aria-live="polite"` de 14 px semibold `warn`.
- Nombres accesibles: "Quincena de {rubro}", "Mes de {rubro}" y "GUARDAR {rubro}" (el rubro va en `sr-only`).
- **Modo privado:** los límites propios no viajan al cliente. El campo llega vacío con el placeholder "Oculto en modo privado" y, sin cambios, no se guarda nada; escribir un monto lo reemplaza. Para **quitar** un límite hay que mostrar los montos primero (con el campo vacío no hay cambio que mandar).

### `/metas/nueva` y `/metas/[id]`

- Ventana `meta.cfg` (barra secundaria, sin minimizar) con "Nombre", "Meta" (`inputMode="decimal"`) y "Fecha meta" (`type="date"`), "GUARDAR" (principal) y "Cancelar" (enlace a `/metas`). Al guardar vuelve a `/metas`.
- En `[id]`: el `h1` es el nombre de la meta; la barra de `meta.cfg` lleva el % ahorrado; bajo un divisor de 1 px `grid`, "Archivar meta" / "Restaurar meta" y "Borrar meta" en dos pasos ("Se borran también sus aportes." + "Confirmar borrado" en `warn` y "Cancelar"). Borrar vuelve a `/metas` con `redirect` desde la acción, para no pintar el 404 de la meta borrada. Una meta archivada muestra "Meta archivada: no sale en metas.exe."
- **Modo privado en `[id]`:** la meta (monto) no viaja al cliente: el campo llega vacío con "Oculto en modo privado" y, vacío, se conserva (`keepTarget`, como el saldo inicial de Cuentas).
- Ventana `aportes.dat` (barra secundaria, total ahorrado a la derecha): "Monto" y "Fecha" en dos columnas (fecha de hoy por defecto, `max` hoy), "Registrar aporte" (principal) y la lista de aportes de 44 px (fecha "2 dic 2026", monto `formatMXN(…, { hidden })` semibold y "Borrar" con `aria-label` "Borrar aporte del {fecha}").
- Un `id` que no es uuid, o una meta ajena o inexistente, da `notFound()`. Como la página está dentro de `Suspense`, la respuesta llega con status 200 y la página 404.
- `[id]` exporta `instant = false`: es la primera ruta dinámica dentro de `(app)` y el `GlassNav` del layout lee `usePathname()`, que ahí solo existe en tiempo de ejecución.

### `/metas/archivadas`

- `SettingsHeader` "Metas archivadas" y ventana `archivadas.cfg` con un enlace de 44 px por meta (nombre 14 px semibold y "META {MES AÑO} ›" en Space Mono 11 px `muted`) a `/metas/{id}`, donde se restaura o se borra.
