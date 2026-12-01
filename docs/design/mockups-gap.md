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
