# Guía del Atajo de iOS

Captura un gasto desde el Botón de Acción en unos 3 segundos. El Atajo llama a la Edge Function `capture` de Duckfi.

## Antes de empezar

1. En Duckfi abre **Ajustes › Atajo de iOS** y pulsa **Generar token nuevo**. Copia el token (`dfk_…`): solo se muestra una vez. Si lo pierdes, genera otro (el anterior queda revocado).
2. En **Ajustes › Cuentas** marca una cuenta predeterminada (★): ahí se registran los movimientos del Atajo cuando no eliges cuenta.
3. Copia la URL del endpoint que aparece en la misma pantalla: `https://<proyecto>.supabase.co/functions/v1/capture`.

## Crear el Atajo

La misma lista aparece en Duckfi, en **Ajustes › Atajo de iOS** (desde el iPhone no puedes abrir este archivo). Mantén ambas en sincronía (`src/app/(app)/ajustes/atajo/guide.ts`).

En la app Atajos, crea uno nuevo (por ejemplo «Duckfi · gasto rápido») con estas acciones, en orden:

1. **Pedir entrada**: texto «¿Cuánto gastaste?», tipo **Número**.
2. **Elegir de la lista**: una lista con el nombre exacto de tus rubros (Comida, Transporte…). No distingue mayúsculas.
3. **Elegir de la lista** (opcional): tus cuentas con el nombre exacto que tienen en Duckfi (Efectivo, Crédito, Débito…). Si te saltas esta acción, se usa la cuenta ★.
4. **Fecha actual** y luego **Formatear fecha**: formato **ISO 8601** con «Incluir hora ISO 8601» activado (incluye segundos).
5. **Número aleatorio**: entre 1 y 999999999.
6. **Texto**: une la fecha formateada, un guion y el número aleatorio (por ejemplo `2026-12-01T09:30:15-06:00-48213907`). Es la `idempotency_key` y cambia en cada ejecución.
   - **No uses un texto fijo** (ni un UUID pegado en «Texto»): la clave se repetiría y, desde la segunda captura, Duckfi respondería «✓ Ya registrado: …» sin guardar el gasto nuevo.
7. **Obtener contenido de URL**:
   - URL: el endpoint.
   - Método: **POST**.
   - Encabezados: `Authorization` = `Bearer <tu token>`; `Content-Type` = `application/json`.
   - Cuerpo de la solicitud: **JSON** con `amount` (Número, de la acción 1), `category` (Texto, de la acción 2), `account` (Texto, de la acción 3; omítelo si no la usas) e `idempotency_key` (Texto, de la acción 6). Opcional: `note`.
   - Con dos listas, toca cada variable «Elemento elegido» y escoge la acción correcta.
8. **Mostrar notificación** con el resultado de la acción 7 (el texto ya viene listo, por ejemplo «✓ Comida −$145.50 · Débito»).

## Asignarlo al Botón de Acción

Ajustes de iOS › **Botón de Acción** › **Atajo** › elige «Duckfi · gasto rápido».

## Si algo falla

- **401** «Token inválido»: el token se regeneró o está mal pegado. Genera uno nuevo en Duckfi y actualízalo en el encabezado `Authorization`.
- **422**: monto inválido (mayor a 0, hasta $100,000, máximo 2 decimales), rubro o cuenta inexistente (el nombre debe coincidir) o, si no eliges cuenta, sin cuenta predeterminada.
- **429**: demasiadas capturas seguidas (máx. 30 por minuto). Espera un minuto.
- **500** o sin conexión: **antes** de volver a ejecutar el Atajo revisa **MOVS › filtro iPhone**. Cada ejecución crea una `idempotency_key` nueva, así que si el gasto ya aparece, repetirlo lo registraría dos veces.
- «✓ Ya registrado: …»: esa `idempotency_key` ya se había usado y no se guardó nada nuevo. Revisa que la acción 6 cambie en cada ejecución.
