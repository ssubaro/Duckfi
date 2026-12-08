// Guía del Atajo de iOS: se muestra en /ajustes/atajo porque desde el iPhone no se puede abrir
// docs/. Mantener en sincronía con docs/guia-atajo-ios.md.

// Camino corto: el Atajo ya armado (docs/atajo-compartido.md) pide al instalarse el token y la
// dirección; los rubros y cuentas los trae de Duckfi. Sin internet guarda el gasto en el iPhone y
// lo envía después. Sin jerga técnica: guide.test.ts lo revisa.
export const SHORTCUT_QUICK_STEPS = [
  "Toca «Generar token nuevo» y luego «Copiar». El token es la llave que deja al Atajo guardar tus gastos; solo se muestra una vez.",
  "Toca «Abrir el Atajo». Se abre la app Atajos con el Atajo de Duckfi ya armado.",
  "Cuando el iPhone te lo pida, pega el token. Vuelve a Duckfi, toca «Copiar dirección» y pégala también. Toca «Añadir atajo» y ábrelo una vez con internet para que traiga tus rubros y cuentas.",
  "En Ajustes del iPhone › Botón de Acción › Atajo, elige el Atajo de Duckfi. Al presionarlo escribes el monto, eliges el rubro y la cuenta, y listo. Sin internet también funciona: lo guarda en tu iPhone y lo envía la próxima vez que lo uses con conexión.",
] as const;

export const SHORTCUT_QUICK_HELP = [
  "«Token inválido»: el token cambió o se pegó incompleto. Genera uno nuevo aquí y vuelve a instalar el Atajo.",
  "«Abre el Atajo con internet la primera vez»: necesita conexión una vez para traer tus rubros y cuentas.",
  "«Guardado sin conexión»: no había internet. El gasto quedó en tu iPhone y se envía solo la próxima vez que uses el Atajo con conexión; no lo registres otra vez.",
  "«Se enviará después»: Duckfi no pudo guardarlo en ese momento. Sigue en tu iPhone y se reintenta la próxima vez, sin duplicarse.",
  "«La fecha del gasto no es válida…»: ese gasto llevaba más de 30 días sin enviarse. Regístralo a mano en Duckfi con «+».",
  "«No existe el rubro …» o «No existe la cuenta …»: lo borraste u ocultaste en Duckfi antes de que el gasto se enviara. Regístralo a mano en Duckfi con «+».",
  "¿No ves un rubro nuevo o una cuenta nueva? Aparece desde la siguiente vez que uses el Atajo con internet.",
] as const;

// Configuración manual: el Atajo armado a mano, paso a paso (plegada en la pantalla).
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
  "Obtener contenido de URL: la dirección de arriba («Copiar dirección»), método POST. Encabezados: Authorization = Bearer <tu token> y Content-Type = application/json. Cuerpo JSON: amount (Número, la entrada del paso 2), category (Texto, el rubro elegido en el paso 3), account (Texto, la cuenta elegida en el paso 4; omítelo si no usas ese paso) e idempotency_key (Texto, el del paso 7). Opcional: note. Con dos listas, toca cada variable «Elemento elegido» y escoge la acción correcta.",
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
