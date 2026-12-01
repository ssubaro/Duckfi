# Guía del Atajo de iOS

Captura un gasto desde el Botón de Acción en unos 3 segundos. El Atajo llama a la Edge Function `capture` de Duckfi.

## Antes de empezar

1. En Duckfi abre **Ajustes › Atajo de iOS** y pulsa **Generar token nuevo**. Copia el token (`dfk_…`): solo se muestra una vez. Si lo pierdes, genera otro (el anterior queda revocado).
2. En **Ajustes › Cuentas** marca una cuenta predeterminada (★): ahí se registran los movimientos del Atajo.
3. Copia la URL del endpoint que aparece en la misma pantalla: `https://<proyecto>.supabase.co/functions/v1/capture`.

## Crear el Atajo

En la app Atajos, crea uno nuevo (por ejemplo «Duckfi · gasto rápido») con estas acciones, en orden:

1. **Pedir entrada**: texto «¿Cuánto gastaste?», tipo **Número**.
2. **Elegir de la lista**: una lista con el nombre exacto de tus rubros (Comida, Transporte…). No distingue mayúsculas.
3. **Obtener UUID** (o «Texto» con un UUID generado): será la `idempotency_key`, así un reintento no duplica el movimiento.
4. **Obtener contenido de URL**:
   - URL: el endpoint.
   - Método: **POST**.
   - Encabezados: `Authorization` = `Bearer <tu token>`; `Content-Type` = `application/json`.
   - Cuerpo de la solicitud: **JSON** con `amount` (Número, de la acción 1), `category` (Texto, de la acción 2) e `idempotency_key` (Texto, el UUID). Opcional: `note`.
5. **Mostrar notificación** con el resultado de la acción 4 (el texto ya viene listo, por ejemplo «✓ Comida −$145»).

## Asignarlo al Botón de Acción

Ajustes de iOS › **Botón de Acción** › **Atajo** › elige «Duckfi · gasto rápido».

## Si algo falla

- **401** «Token inválido»: el token se regeneró o está mal pegado. Genera uno nuevo en Duckfi y actualízalo en el encabezado `Authorization`.
- **422**: monto inválido (mayor a 0, hasta $100,000, máximo 2 decimales), rubro inexistente (el nombre debe coincidir) o sin cuenta predeterminada.
- **429**: demasiadas capturas seguidas (máx. 30 por minuto). Espera un minuto.
- **500** o sin conexión: vuelve a ejecutar el Atajo; la `idempotency_key` evita registrar dos veces lo mismo.
