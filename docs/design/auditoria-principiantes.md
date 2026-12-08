# Auditoría de simplicidad para principiantes

Fecha: 2026-12-08 · Rama `dev` (`88cd5d7`) · Versión 2 (segunda pasada) · No se cambió código de la app.

**Principiante** aquí es alguien que nunca ha llevado un presupuesto y abre Duckfi por primera vez.

**Cómo se revisó:** lectura del código y capturas a 402 px en local, con la cuenta demo (tema claro y oscuro) y con cuentas nuevas desechables, borradas al final. En la segunda pasada se recorrió el primer uso completo como lo haría un principiante, solo con los botones que la app ofrece. No se probó en iPhone ni con personas reales: la gravedad es un juicio, no una medición.

## Qué cambió en la segunda pasada

- **Corregido (2):** dos de las tres cifras sí cuadran: $868.50 × 8 días = $6,948. El problema es cómo se presentan, no que no coincidan.
- **Más grave (3):** el presupuesto por rubros solo suma los límites, pero resta **todo** el gasto. Con un único límite de $500, "Disponible hoy" se vuelve negativo.
- **Corregido (4):** el editor por rubro ya guarda al salir de cada campo; los botones GUARDAR sobran.
- **Corregido (11):** la categoría preseleccionada es la primera creada, no la primera alfabética (en la demo coinciden).
- **Medido (1):** 21 toques y escrituras desde el login hasta guardar el primer gasto.
- **Nuevos:** 18 a 22.
- **Confirmados sin cambios:** 5, 6, 7, 8, 9, 10, 12, 13 (Movimientos mide 406 px en 402, también en vista Mes), 14–17.

## Resumen

Registrar un gasto es rápido **una vez configurada la app**. Los problemas están antes y alrededor:

1. Una cuenta nueva no trae cuentas ni categorías, y llegar al primer gasto cuesta 21 acciones.
2. El presupuesto tiene dos sistemas y el de rubros calcula mal "Disponible hoy" si no cubre todos los rubros.
3. El lenguaje es de sistema operativo y de técnico, no de finanzas.

El estilo de ventanas retro no es el problema y puede quedarse.

## Alta: bloquean o confunden

### 1. El primer uso es un callejón
Una cuenta nueva solo recibe el perfil (`handle_new_user`). Recorrido real hasta el primer gasto:

> **+** → "necesitas un rubro de gasto y una cuenta" → Crear rubros → + RUBRO → nombre → Crear (×2) → ‹ (vuelve a **Ajustes**, no al gasto) → + CUENTA · EDITAR CUENTAS → + CUENTA → nombre → Crear cuenta → ‹ → ‹ → **+** → teclear monto → Guardar.

Son **21 acciones**. Además:
- Todas las categorías nuevas salen del **mismo color** (`colorIndex` 0 por defecto), así que la dona y las barras no las distinguen.
- La cuenta nueva propone **Débito** y pide "Saldo inicial", con la nota "en crédito la deuda va en negativo".
- La opción **Vales** aparece para todos.

**Propuesta:** crear al inicio una cuenta "Efectivo" y categorías básicas con colores distintos, todo editable. Para categorías nuevas, proponer el siguiente color libre. Es el cambio con más impacto.

### 2. Tres cifras de "dinero que te queda" en dos pantallas
Con los datos demo, el mismo día:

| Dónde | Texto | Valor | Qué es |
|---|---|---|---|
| Inicio, arriba | Disponible hoy | $868.50 | lo que queda del presupuesto ÷ 8 días |
| Metas | Te quedan | $6,948.02 | lo que queda del presupuesto (= $868.50 × 8) |
| Inicio, resumen | Para metas · "Libre esta quincena" | $13,963.08 | ingresos − gastos − abonos |

Las dos primeras cuadran, pero nada dice que son la misma cuenta. La tercera usa "Libre" para algo distinto.

**Propuesta:** "Puedes gastar $868 al día · te quedan $6,948 para 8 días" en ambas pantallas. Renombrar "Para metas" a "Sobrante" y quitar "Libre".

### 3. El presupuesto tiene dos sistemas y el de rubros calcula mal
Hay un total por quincena (Ajustes) y límites por rubro (Metas). Si existe **un solo** límite por rubro:
- El total de Ajustes se ignora (`resolvePeriodBudget` en `src/lib/domain/budgets.ts`). En la demo hay $6,000 de total y se usan $7,484.94, la suma de rubros.
- El presupuesto pasa a ser **la suma de los límites**, pero se le resta **todo** el gasto, incluidos los rubros sin límite (`src/app/(app)/page.tsx`).

Ejemplo: total de $6,000 y límite de $500 en Transporte. Tras $1,000 en Comida, "Disponible hoy" es negativo, aunque el plan de $6,000 va bien.

**Propuesta:** el total manda siempre; los límites por rubro son un reparto opcional dentro de él.

### 4. "Define tu presupuesto" lleva al camino difícil
El enlace abre el editor por rubro: dos campos por rubro (quincena y mes) y la regla "mes = 2 × quincena". Ya guarda al salir de cada campo, pero además muestra un botón GUARDAR por rubro, lo que hace dudar de si hay que pulsarlo. Sin categorías solo dice "Aún no tienes rubros de gasto", sin enlace para crearlas.

**Propuesta:** pedir un solo número ("¿Cuánto quieres gastar esta quincena?") ahí mismo. En el editor, un campo por rubro según el periodo elegido y sin botones GUARDAR.

### 5. La app se estrena con los montos tapados
`private_on_open` es `true` por defecto. En una cuenta vacía, Ingresos y Gastos salen como `$■■■■`, que parece un error. Tras el primer gasto, la fila nueva también sale como `$■■■■`, así que no se puede comprobar lo guardado.

**Propuesta:** mostrar `$0` mientras no haya movimientos, o preguntar en el primer uso si se quieren ocultar. Cambiar el valor por defecto va contra la meta de privacidad del spec §2, así que es decisión tuya.

### 6. El Atajo de iOS exige saber programar
Son 10 pasos con token, encabezados, JSON, `idempotency_key` y códigos 401/422/429, en 2.2 pantallas.

**Propuesta:** publicar el Atajo ya armado (enlace de iCloud) que solo pida pegar la URL y el token. Dejar la guía actual plegada en "Configuración manual".

## Media: cuestan entender

### 7. Vocabulario

| Hoy | Propuesta |
|---|---|
| `hábitos_hoy`, `graficas.exe`, `resumen.dat`, `presupuestos.txt`, `vales.dat`, `meta.cfg`, `aportes.dat`… | Hábitos de hoy, Gráficas, Resumen, Presupuesto, Vales, Meta, Abonos |
| `habitos_x_dinero.dat` | Hábitos y gasto |
| `mar_8_dic` (título de cada día) | Martes 8 dic |
| `rubro.sel`, Rubros | Categoría |
| MOVS | Gastos o Historial |
| METAS (pantalla "Presupuestos y metas") | Plan, o título igual a la pestaña |
| Neto | Te sobró |
| Tasa de ahorro | Ahorraste |
| Meta (campo del monto en Nueva meta) | ¿Cuánto quieres juntar? |
| Aporte | Abono |
| Archivar | Ocultar |

Se puede conservar el aire retro con la barra de título y la fuente mono, sin extensiones de archivo. Las pruebas buscan estos nombres, así que habrá que actualizarlas.

### 8. Inicio muestra demasiado
Cuatro o cinco ventanas, tres pestañas de gráficas y un mapa de 84 cuadros. En la cuenta vacía, los hábitos y el mapa en blanco ocupan la primera pantalla de una app de finanzas.

**Propuesta:** por defecto, la cifra principal, presupuesto y últimos movimientos. Gráficas, resumen y mapa minimizados o fuera hasta que haya datos.

### 9. Comparaciones que engañan
- "▼ 92% vs. anterior" en verde compara una quincena a medias contra la anterior completa.
- "Tasa de ahorro 96%" justo después de cobrar.

**Propuesta:** comparar contra los mismos días del periodo anterior y mostrar el ahorro solo al cerrar el periodo.

### 10. "Hábitos y gasto" se lee al revés
"Los días sin «Cocinar en casa» gastas 11% menos en Comida", con "menos" en verde: parece que conviene no cocinar.

**Propuesta:** redactar siempre desde el hábito ("Cuando cocinas gastas 12% más en Comida"), con el color según si el hábito ahorra.

### 11. Nuevo movimiento preselecciona la categoría
Queda marcada la primera creada (en la demo, "Casa"). Es fácil guardar en la categoría equivocada sin notarlo. GUARDAR está activo con $0 y solo entonces avisa "Escribe un monto mayor a 0".

**Propuesta:** sin selección inicial (o la última usada) y GUARDAR activo solo con monto y categoría.

### 12. Simulador de metas
"Aporte extra por quincena +$0 / +$500 / +$1,000" y líneas punteadas sin leyenda aparecen antes que lo básico: cuánto falta y cuánto abonar.

**Propuesta:** por meta, "Llevas $X de $Y. Abona $Z por quincena para llegar a tiempo". Simulador y gráfica al abrir la meta.

### 18. Guardar no confirma nada *(nuevo)*
Al guardar un gasto la app salta a Movimientos sin ningún mensaje. No hay avisos de "Guardado" en ninguna pantalla.

**Propuesta:** un aviso breve ("✓ Comida −$120 · Efectivo") y volver a donde estaba la persona.

### 19. Abonar a una meta está escondido *(nuevo)*
En Metas no hay botón para abonar. Hay que tocar el nombre de la meta, que no parece enlace, y el formulario de abono queda debajo del de editar la meta.

**Propuesta:** botón "Abonar" en cada meta y, en el detalle, el abono arriba y la edición abajo.

## Baja: pulido

13. **Neto se sale de la pantalla** en Movimientos con cifras de cinco dígitos (406 px en 402, también en vista Mes).
14. Los botones de ajustes, ojo y tema son solo iconos, y no están igual en todas las pantallas (Metas y Hábitos solo tienen el ojo).
15. Hay dos "+" en Hábitos: el de arriba crea un hábito y el de abajo un gasto.
16. "Los montos se ven aquí aunque el modo privado esté activo" sale siempre; solo hace falta en modo privado.
17. Ajustes dice "Configúralo en Ajustes › Atajo de iOS" estando ya en Ajustes.
20. *(nuevo)* "Crear hábito" en Inicio abre el editor sin el formulario abierto (el "+" de Hábitos sí lo abre con `?nuevo=1`).
21. *(nuevo)* En cada cuenta aparece "Usar en el Atajo" aunque nunca se haya configurado el Atajo.
22. *(nuevo)* "Para metas" negativo sale en rojo, pero en modo privado el monto está tapado: se ve una alerta sin saber de qué.

## Revisado y sin problema

Modo oscuro legible; ninguna otra pantalla se desborda; editar y borrar un movimiento es claro (borrado en dos pasos); el teclado de monto es cómodo.

## Plan sugerido

| Fase | Incluye | Esfuerzo | Toca BD |
|---|---|---|---|
| A. Palabras y pulido | 7, 10, 11, 13–17, 20–22 | Bajo | No |
| B. Primer uso | 1, 4, 5, 18 | Medio | Sí (migración para datos iniciales) |
| C. Una sola cifra | 2, 3, 9 | Medio | No (cambia reglas del spec §7) |
| D. Menos en pantalla | 8, 12, 19 | Medio | No |
| E. Atajo | 6 | Medio | Quizá (`capture`) |

Orden recomendado: B, A, C, D, E. El punto 3 es un error de cálculo, no solo de claridad: conviene no dejarlo para el final.

## Fuera de esta auditoría

El registro está cerrado y la app es de un solo usuario. Si "principiantes" significa que **otras personas** la usen, hace falta además alta de cuentas, recuperación de contraseña y revisar el costo $0, y eso cambia el spec. Tampoco se revisaron vales con datos ni accesibilidad (ya cubierta por axe).
