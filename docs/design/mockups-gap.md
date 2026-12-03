# Diferencias entre la F0 y los mockups

Fuente: canvas "Duckfi – Mockups v1", fila **"Duckfi · pantallas (iPhone 17, Dynamic Island)"** y fila Login/Atajo/Avisos. Una copia local (no versionada) está en `.claude/mockups/*.dc.html`. Los valores de abajo son exactos y salen de esos archivos.

## Ya coincide

- Tokens de color §6 en claro y oscuro (`src/styles/tokens.css`).
- Fuentes: DotGothic16, Space Grotesk y Space Mono.
- Ventana: borde de 2 px y sombra sólida de 4 px.

## No coincide (se corrige en la Task 0 del plan F1)

| Pieza | Mockup | F0 |
|---|---|---|
| Tokens faltantes | `grid` #E2E1DB / #22357D (divisores, track vacío); `tabOn` #111111 → texto #FFFFFF / oscuro #E4E86F → #0E1D57 (segmento elegido); `fab` = accent; vidrio claro `bg rgba(255,255,255,.38)`, `edge rgba(255,255,255,.7)`, `hi rgba(255,255,255,.95)`, `lo rgba(0,0,0,.08)`, `drop rgba(17,17,17,.18)`, `spec rgba(255,255,255,.65)`, `lens rgba(255,255,255,.6)`; oscuro `bg rgba(19,37,106,.42)`, `edge rgba(255,255,255,.22)`, `hi rgba(255,255,255,.35)`, `lo rgba(0,0,0,.25)`, `drop rgba(0,0,0,.45)`, `spec rgba(255,255,255,.18)`, `lens rgba(255,255,255,.14)` | No existen |
| Barra de título de `Window` | 32 px de alto; Space Mono 12 px bold; padding 0 8 px; nombre tipo archivo (`resumen.dat`); a la derecha un texto opcional (p. ej. total del día); **toda la barra es el botón** de minimizar (`aria-expanded`); dos variantes de color: principal (accent) y secundaria (`bar-secondary`) | 44 px; botón −/+ aparte; solo variante principal |
| `GlassNav` | Píldora flotante `left/right 16px`, `bottom 34px` (+ safe area), radio 32, padding 6, `blur(18px) saturate(180%)`, borde 1 px `edge`, sombras `inset 0 1px 0 hi, inset 0 -1px 1px lo, 0 10px 30px drop`, reflejo superior (`spec`). Solo **texto** en Space Mono 11 px mayúsculas: INICIO · MOVS · **botón + circular 48 px** (`fab`) · HÁBITOS · METAS. Activo: fondo `lens`, borde `edge`, radio 22, bold | Íconos + etiqueta; activo con fondo accent; 5 enlaces iguales |
| Encabezado de pantalla | `h1` 26 px bold; botones redondos de 44 px con borde 2 px (ojo, exportar) o cuadrados (volver ‹, cerrar ×) | No existía |
| `Segmented` | Píldora borde 2 px, radio 22, padding 3; opciones 32 px de alto, radio 16, Space Mono 11 px bold mayúsculas; elegida `tabOn` | No existía |
| Flechas de periodo | Cuadradas de 36 px, borde 2 px, etiqueta 13 px semibold al centro | No existía |
| Interruptor | Cuadrado 44×24, borde 2 px, perilla 16 px cuadrada; encendido = accent | No existía |
| Pato | Pixel art 20×29 a 5 px (Login) y 14×11 (ícono); claro contorno azul, oscuro relleno lima | No existía |

## Pantallas de F1 (referencia para cada tarea)

- **Login** (`LoginRetro`): pato + "DUCKFI" en DotGothic 44 px + "Finanzas y hábitos · acceso privado"; ventana `login.exe`; Correo/Contraseña 44 px con fondo `bg`; error en `warn` bajo el campo: "Contraseña incorrecta · quedan N intentos" → usamos "Correo o contraseña incorrectos · quedan N intentos" (no revela cuál falló); bloqueo: "Demasiados intentos. Intenta de nuevo en MM:SS" y botón "BLOQUEADO" deshabilitado; botón "ENTRAR". Pie: "Registro cerrado: solo existe tu cuenta. / Tras 3 intentos fallidos el acceso se bloquea 15 min." El botón "Entrar con Face ID" se oculta hasta F7.
- **Movimientos** (`MovsRetro`): `h1` + ojo + EXPORTAR (ojo y exportar llegan en F2/F6); fila Segmented QUINCENA/MES + flechas; búsqueda "Buscar nota o rubro"; filtros en chips; totales en 3 columnas sin recuadro; una ventana por día con la barra como botón y el total del día a la derecha; filas de 56 px: cuadro de color 12 px, rubro 14 px semibold, meta 12 px `muted` (hora · cuenta · nota), etiqueta IPHONE (Space Mono 10 px, borde 1 px), monto 15 px bold.
- **Nuevo movimiento** (`CapturaRetro`): × cerrar 44 px; Segmented GASTO/INGRESO; monto DotGothic 58 px (`−$` gasto en `ink`, `+$` ingreso en `up`) + "Los montos se ven aquí aunque el modo privado esté activo"; fila de fecha ("Hoy · 18:24 ▾") y chips de cuenta; ventana `rubro.sel` con rejilla de 4 columnas (botones 44 px, cuadrito de color); nota; **teclado propio** 3×4 (52 px, DotGothic 24 px, sombra 2 px; teclas 1–9 . 0 ⌫); botón 56 px "GUARDAR EN {RUBRO} · {CUENTA}".
- **Ajustes** (`AjustesRetro`): ‹ volver + `h1`; ventanas `cuenta.usr` (inicial en DotGothic, nombre, SALIR en `warn`), `rubros.txt` (chips + "+ RUBRO" con borde punteado), `atajo_ios.lnk` (token enmascarado `dfk_••••••••3f9a`, último uso, VER GUÍA DEL ATAJO / REGENERAR). `apariencia.cfg`, `avisos.cfg` y `datos.exe` llegan en F2/F5/F6. Cuentas no tiene mockup: se hace como `cuentas.dat` con el mismo estilo.

## Pantallas de F2

Ajustes (`/ajustes`), ventanas `apariencia.cfg` y `presupuesto.cfg`. Referencia: `AjustesRetro.dc.html`.

- `apariencia.cfg` (barra secundaria): filas "Tema" y "Periodo por defecto" con la etiqueta a la izquierda (14 px, 600) y el `Segmented` a la derecha (pill de 44 px, opciones de 32 px, Space Mono 11 px); separación vertical de 10 px. Debajo, `Toggle` "Modo privado al abrir" de 52 px con descripción de 12 px en `--muted`.
- `presupuesto.cfg` (no está en el mockup; mismo estilo): etiqueta 14 px, campo de 44 px de alto con fondo `--bg` y borde de 2 px, nota de 12 px en `--muted`, botones GUARDAR (acento, sombra 3 px) y Quitar (superficie), ambos de 44 px.
- Orden: cuenta.usr, apariencia.cfg, presupuesto.cfg, rubros.txt, cuentas.dat, atajo_ios.lnk.

Inicio (`/`). Referencia: `DashRetro.dc.html` (claro) y `DashOscuro.dc.html` (oscuro).

- **Coincide:**
  - Encabezado: `h1` "DUCKFI" en Space Mono 13 px bold con `letter-spacing` de 2 px; a la derecha, a 8 px entre sí, Ajustes, ojo y tema (redondos de 44 px). El encabezado tiene 4 px más de margen lateral que las ventanas (20 px contra 16 px, como el mockup).
  - Fila de periodo a 6 px del encabezado: `Segmented` QUINCENA/MES y flechas de 36 px.
  - Franja "PERIODO CERRADO · SOLO LECTURA": borde de 2 px, superficie, padding 6/6/6/10, Space Mono 12 px bold; botón "VOLVER A HOY" en acento con Space Mono 11 px.
  - Hero: etiqueta de 15 px bold (10 px arriba en el periodo actual, 4 px en uno cerrado), valor en DotGothic de 54 px con `line-height: 1` y subtexto de 12 px en `--muted`. "Disponible hoy" en `--accent` (o `--warn` si es negativo); "Resultado del periodo" con signo en `--up` (o `--warn`).
  - Ventanas a 12 px entre sí, barra principal de 32 px con asa ⠿; `resumen.dat` en rejilla de 2×2 con bordes de 2 px, celdas con padding 8/10, etiqueta de 12 px en `--muted`, valor en DotGothic de 21 px y nota de 12 px semibold; el 4.º KPI es "Para metas" (F4).
  - `presupuestos.txt` (F4), última ventana (orden h, g, r, b): barra de 32 px, filas de 13 px con cuadro de color de 10 px y % en bold (`--warn` con "· cerca"/"· excedido"), barra de 10 celdas de 9 px a 3 px; las 5 líneas de mayor % y "y N más en Metas ›".
  - Pato oficial de fondo: celda de 13 px (260×377), `right: -28px`, `top: 96px`, opacidad 0.16, detrás de las ventanas y recortado sin scroll horizontal.
- **Diferencias aceptadas:**
  - "VOLVER A HOY" mide 44 px de alto (el mockup usa 32) por la regla de 44 px; la franja queda más alta.
  - El pato se coloca a 96 px del contenedor de la pantalla, que empieza debajo del espacio de la insignia de ambiente; en el mockup el marco empieza en la Dynamic Island y la cinta de avisos, así que el pato queda algo más abajo respecto al hero.
  - `Segmented` con opciones de 12 px de padding lateral (mockup 10 px) y etiqueta de periodo de 92 px mínimo (mockup 84 px): son los componentes compartidos con Movimientos.
- **Se difiere:** cinta de avisos (F6) y `por_pagar` (F5).

## Pantallas de F4

Presupuestos y metas (`/metas`) y sus editores. Referencia: `MetasRetro.dc.html` (claro y, con `dark: true`, oscuro). Valores medidos, desviaciones y editores sin mockup: ver [`metas.md`](metas.md).

- **Coincide:** encabezado (h1 26 px + ojo), píldora de periodo con la etiqueta a la derecha, hero "Te quedan" (DotGothic16 44 px en `accent`, % de 28 px, barra apilada de 14 px con fondo `empty`), `presupuestos.txt` (barra 32 px con "editar ›" de 32 px, filas de 40 px) y `metas.exe` (gráfica de 340×120, selector del simulador), ventanas a 12 px.
- **Diferencias aceptadas:** botones del simulador de 44 px; segmento "Sin presupuesto"; nombre de meta como enlace; "+ META" y "Metas archivadas (N)" al pie de `metas.exe`; etiqueta de periodo con año.
- **Se difiere:** `compromisos.dat` (F5).

### Hábitos

Pantalla `/habitos`, alineada en la F4 con `HabitosRetro.dc.html` (la F3 se hizo sin él). Valores medidos y desviaciones: ver [`habitos.md`](habitos.md).

- **Coincide:** encabezado (h1 26 px, fecha de 13 px en `muted`, ojo y "+" de 44 px en `accent`); `hoy · N/M` con barra principal y %, filas de 58 px con casilla de 24 px, nombre de 15 px semibold, chips de rubro de 11 px (o "Sin rubro") y racha "Nd" con flama en `warn`/`muted`; `constancia.exe` (barra secundaria con %, rejilla con `gap` de 3 px, pie "SEP → NOV" y "Menos … Más"); `rachas.dat` (3 celdas en DotGothic16 de 26 px: Racha actual, Récord, vs. mes ant.); `habitos_x_dinero.dat` (filas de 13 px con monto `/día` en bold, barras de 12 px `up`/`warn` y frase con el % en `<strong>`); ventanas fijas (sin minimizar) a 12 px.
- **Diferencias aceptadas:** se conserva EDITAR HÁBITOS al final; la frase y las etiquetas de `habitos_x_dinero.dat` usan el texto de la F3 ("días con/sin «X»") porque el del mockup conjuga el nombre del hábito; casilla con `role="checkbox"`/`aria-checked` en vez de `aria-pressed`; columnas del heatmap = semanas de lunes a domingo y el rango de meses termina en el mes de hoy; sin datos suficientes se muestra el hábito y la frase sin barras.
- **Se difiere:** nada.

## Vales (sin mockup)

Diseño completo en `docs/specs/2026-12-02-vales-design.md`. Se hace con los patrones existentes:

- **Ajustes › `cuentas.dat`:** tipo "Vales"; al elegirlo aparece una fila de casillas con los rubros de gasto permitidos (mínimo uno), de 44 px.
- **Inicio › `vales.dat`:** ventana minimizable y reordenable como las demás, solo si hay una cuenta Vales activa. Fila `Te quedan $X de $Y` con `Se renuevan el {d} {mes}` (monto mensual que se renueva el día configurado) y, por rubro de vales, gastado con vales (barra de 10 celdas si hay presupuesto, `$300 de $1,000`). Respeta el modo privado.
- **Etiqueta `VALES`** (mismo estilo que `IPHONE`) en las filas de Movimientos de cuentas Vales y en los rubros de vales de `presupuestos.txt` (Inicio, `/metas` y su editor).
- **Nuevo movimiento:** con cuenta Vales y GASTO, la rejilla `rubro.sel` muestra solo los rubros permitidos.
