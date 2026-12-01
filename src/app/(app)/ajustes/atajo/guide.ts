// Guía completa del Atajo de iOS: se muestra en /ajustes/atajo porque desde el iPhone no se
// puede abrir docs/. Mantener en sincronía con docs/guia-atajo-ios.md.

export const SHORTCUT_PREREQ =
  "Antes de empezar: genera el token arriba (solo se muestra una vez) y marca una cuenta predeterminada (★) en Ajustes › Cuentas; ahí se registran los gastos del Atajo cuando no eliges cuenta.";

export const SHORTCUT_STEPS = [
  "En la app Atajos pulsa + y nómbralo «Duckfi · gasto rápido».",
  "Pedir entrada: pregunta «¿Cuánto gastaste?», tipo Número.",
  "Elegir de la lista: escribe tus rubros con el nombre exacto que tienen en Duckfi (Comida, Transporte…). No distingue mayúsculas.",
  "Opcional · Elegir de la lista: escribe tus cuentas con el nombre exacto que tienen en Duckfi (Efectivo, Crédito, Débito…). Si te saltas este paso, se usa la cuenta ★.",
  "Fecha actual y luego Formatear fecha: formato ISO 8601 con «Incluir hora ISO 8601» activado (incluye segundos).",
  "Número aleatorio: entre 1 y 999999999.",
  "Texto: une la Fecha formateada, un guion y el Número aleatorio (por ejemplo 2026-12-01T09:30:15-06:00-48213907). Es la idempotency_key y cambia en cada ejecución. No uses un texto fijo: repetiría la clave y el segundo gasto no se guardaría.",
  "Obtener contenido de URL: la URL de arriba, método POST. Encabezados: Authorization = Bearer <tu token> y Content-Type = application/json. Cuerpo JSON: amount (Número, la entrada del paso 2), category (Texto, el rubro elegido en el paso 3), account (Texto, la cuenta elegida en el paso 4; omítelo si no usas ese paso) e idempotency_key (Texto, el del paso 7). Opcional: note. Con dos listas, toca cada variable «Elemento elegido» y escoge la acción correcta.",
  "Mostrar notificación con el Contenido de la URL: el texto ya viene listo, por ejemplo «✓ Comida −$145.50 · Débito».",
  "Ajustes de iOS › Botón de Acción › Atajo: elige «Duckfi · gasto rápido».",
] as const;

export const SHORTCUT_TROUBLESHOOTING = [
  "401 «Token inválido»: el token se regeneró o está mal pegado. Genera uno nuevo aquí y actualiza el encabezado Authorization.",
  "422: monto inválido (mayor a 0, hasta $100,000, máximo 2 decimales), rubro o cuenta inexistente (el nombre debe coincidir) o, si no eliges cuenta, sin cuenta predeterminada (Ajustes › Cuentas, ★).",
  "429: demasiadas capturas seguidas (máx. 30 por minuto). Espera un minuto.",
  "500 o sin conexión: antes de volver a ejecutar el Atajo revisa MOVS › filtro iPhone. Cada ejecución crea una clave nueva, así que si el gasto ya aparece, repetirlo lo registraría dos veces.",
  "«✓ Ya registrado: …»: esa idempotency_key ya se había usado y no se guardó nada nuevo. Revisa que el paso 7 cambie en cada ejecución.",
] as const;
