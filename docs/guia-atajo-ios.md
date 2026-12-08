# Guía del Atajo de iOS

Captura un gasto desde el Botón de Acción en unos 3 segundos. El Atajo llama a la Edge Function `capture` de Duckfi.

Las listas de este archivo aparecen igual en Duckfi, en **Ajustes › Atajo de iOS** (desde el iPhone no puedes abrir este archivo). Mantenlas en sincronía con `src/app/(app)/ajustes/atajo/guide.ts`.

## Configuración rápida (Atajo ya armado)

El Atajo compartido no lleva ningún token: al instalarlo, el iPhone te pide el tuyo y la dirección de tu Duckfi. Tus rubros y cuentas los trae de Duckfi, y sin internet guarda el gasto en el iPhone y lo envía después con su fecha real. Cómo se arma y publica ese Atajo: [`atajo-compartido.md`](atajo-compartido.md). El enlace se configura en `NEXT_PUBLIC_SHORTCUT_URL`; mientras esté vacío, la pantalla avisa que el Atajo listo todavía no está disponible.

1. Toca «Generar token nuevo» y luego «Copiar». El token es la llave que deja al Atajo guardar tus gastos; solo se muestra una vez.
2. Toca «Abrir el Atajo». Se abre la app Atajos con el Atajo de Duckfi ya armado.
3. Cuando el iPhone te lo pida, pega el token. Vuelve a Duckfi, toca «Copiar dirección» y pégala también. Toca «Añadir atajo» y ábrelo una vez con internet para que traiga tus rubros y cuentas.
4. En Ajustes del iPhone › Botón de Acción › Atajo, elige el Atajo de Duckfi. Al presionarlo escribes el monto, eliges el rubro y la cuenta, y listo. Sin internet también funciona: lo guarda en tu iPhone y lo envía la próxima vez que lo uses con conexión.

### Si algo falla

El Atajo te avisa con un mensaje. Qué hacer según lo que diga:

- «Token inválido»: el token cambió o se pegó incompleto. Genera uno nuevo aquí y vuelve a instalar el Atajo.
- «Abre el Atajo con internet la primera vez»: necesita conexión una vez para traer tus rubros y cuentas.
- «Guardado sin conexión»: no había internet. El gasto quedó en tu iPhone y se envía solo la próxima vez que uses el Atajo con conexión; no lo registres otra vez.
- «Se enviará después»: Duckfi no pudo guardarlo en ese momento. Sigue en tu iPhone y se reintenta la próxima vez, sin duplicarse.
- «La fecha del gasto no es válida…»: ese gasto llevaba más de 30 días sin enviarse. Regístralo a mano en Duckfi con «+».
- «No existe el rubro …» o «No existe la cuenta …»: lo borraste u ocultaste en Duckfi antes de que el gasto se enviara. Regístralo a mano en Duckfi con «+».
- ¿No ves un rubro nuevo o una cuenta nueva? Aparece desde la siguiente vez que uses el Atajo con internet.

## Configuración manual

En la pantalla esta parte está plegada en «Configuración manual». Sirve para armar un Atajo sencillo a mano, paso a paso. Este no guarda gastos sin internet.

### Antes de empezar

1. En Duckfi abre **Ajustes › Atajo de iOS** y pulsa **Generar token nuevo**. Copia el token (`dfk_…`): solo se muestra una vez. Si lo pierdes, genera otro (el anterior queda revocado).
2. En **Ajustes › Cuentas** marca una cuenta predeterminada (★): ahí se registran los movimientos del Atajo cuando no eliges cuenta.
3. Copia la dirección (endpoint) que aparece en la misma pantalla con «Copiar dirección»: `https://<proyecto>.supabase.co/functions/v1/capture`.

### Crear el Atajo


En la app Atajos, crea uno nuevo (por ejemplo «Duckfi · gasto rápido») con estas acciones, en orden:

1. **Pedir entrada**: texto «¿Cuánto gastaste?», tipo **Número**.
2. **Elegir de la lista**: una lista con el nombre exacto de tus rubros (Comida, Transporte…). No distingue mayúsculas.
3. **Elegir de la lista** (opcional): tus cuentas con el nombre exacto que tienen en Duckfi (Efectivo, Crédito, Débito…). Si te saltas esta acción, se usa la cuenta ★.
4. **Fecha actual** y luego **Formatear fecha**: formato **ISO 8601** con «Incluir hora ISO 8601» activado (incluye segundos).
5. **Número aleatorio**: entre 1 y 999999999.
6. **Texto**: une la fecha formateada, un guion y el número aleatorio (por ejemplo `2026-12-01T09:30:15-06:00-48213907`). Es la `idempotency_key` y cambia en cada ejecución.
   - **No uses un texto fijo** (ni un UUID pegado en «Texto»): la clave se repetiría y, desde la segunda captura, Duckfi respondería «✓ Ya registrado: …» sin guardar el gasto nuevo.
7. **Obtener contenido de URL**:
   - URL: la dirección de arriba («Copiar dirección»).
   - Método: **POST**.
   - Encabezados: `Authorization` = `Bearer <tu token>`; `Content-Type` = `application/json`.
   - Cuerpo de la solicitud: **JSON** con `amount` (Número, de la acción 1), `category` (Texto, de la acción 2), `account` (Texto, de la acción 3; omítelo si no la usas) e `idempotency_key` (Texto, de la acción 6). Opcional: `note`.
   - Con dos listas, toca cada variable «Elemento elegido» y escoge la acción correcta.
8. **Mostrar notificación** con el resultado de la acción 7 (el texto ya viene listo, por ejemplo «✓ Comida −$145.50 · Débito»).

### Asignarlo al Botón de Acción

Ajustes de iOS › **Botón de Acción** › **Atajo** › elige «Duckfi · gasto rápido».

### Si falla (códigos de error)

- **401** «Token inválido»: el token se regeneró o está mal pegado. Genera uno nuevo en Duckfi y actualízalo en el encabezado `Authorization`.
- **422**: monto inválido (mayor a 0, hasta $100,000, máximo 2 decimales), rubro o cuenta inexistente (el nombre debe coincidir) o, si no eliges cuenta, sin cuenta predeterminada.
- **429**: demasiadas capturas seguidas (máx. 30 por minuto). Espera un minuto.
- **500** o sin conexión: **antes** de volver a ejecutar el Atajo revisa **MOVS › filtro iPhone**. Cada ejecución crea una `idempotency_key` nueva, así que si el gasto ya aparece, repetirlo lo registraría dos veces.
- «✓ Ya registrado: …»: esa `idempotency_key` ya se había usado y no se guardó nada nuevo. Revisa que la acción 6 cambie en cada ejecución.
