# Atajo compartido «Duckfi · gasto rápido»

Cómo armar en el iPhone el Atajo que se publica con un enlace de iCloud, para que cualquiera lo instale solo pegando su token y su dirección. La pantalla **Ajustes › Atajo de iOS** muestra el botón «Abrir el Atajo» cuando `NEXT_PUBLIC_SHORTCUT_URL` tiene ese enlace.

> **El Atajo compartido nunca lleva un token real.** El enlace de iCloud es público y el repo también. El token vive en una acción **Texto** con el valor `PEGA_AQUI_TU_TOKEN` y una **pregunta al importar**: cada persona pega el suyo al instalarlo. Si alguna vez publicas un enlace con un token real, genera uno nuevo en Duckfi de inmediato (el anterior queda revocado).

Los nombres de los menús pueden variar un poco según la versión de iOS.

## 1. Acciones, en orden

Crea un Atajo nuevo en la app Atajos y nómbralo **Duckfi · gasto rápido**.

| # | Acción | Configuración |
|---|---|---|
| 1 | **Texto** | `PEGA_AQUI_TU_TOKEN` |
| 2 | **Establecer variable** | Nombre `Token`, valor: *Texto* (acción 1) |
| 3 | **Texto** | `https://<tu-proyecto>.supabase.co/functions/v1/capture` (la dirección de Duckfi; no es secreta) |
| 4 | **Establecer variable** | Nombre `Direccion`, valor: *Texto* (acción 3) |
| 5 | **Texto** | `Comida,Otros` |
| 6 | **Dividir texto** | Divide *Texto* (acción 5) por **Personalizado** `,` |
| 7 | **Pedir entrada** | Pregunta `¿Cuánto gastaste?`, tipo **Número** |
| 8 | **Elegir de la lista** | Lista: *Texto dividido* (acción 6). Mensaje: `¿En qué?` |
| 9 | **Fecha actual** | — |
| 10 | **Formatear fecha** | *Fecha actual*, formato **ISO 8601**, «Incluir hora ISO 8601» activado |
| 11 | **Número aleatorio** | Entre `1` y `999999999` |
| 12 | **Texto** | *Fecha formateada* `-` *Número aleatorio* (sin espacios; ej. `2026-12-01T09:30:15-06:00-48213907`) |
| 13 | **Obtener contenido de URL** | Ver abajo |
| 14 | **Mostrar notificación** | *Contenido de la URL* (acción 13) |

**Acción 13 · Obtener contenido de URL** (toca «Mostrar más»):

- URL: la variable `Direccion`.
- Método: **POST**.
- Encabezados:
  - `Authorization` = `Bearer ` (con un espacio al final) seguido de la variable `Token`.
  - `Content-Type` = `application/json`.
- Cuerpo de la solicitud: **JSON**, con tres campos:
  - `amount` (tipo **Número**) = *Entrada proporcionada* (acción 7).
  - `category` (tipo **Texto**) = *Elemento elegido* (acción 8).
  - `idempotency_key` (tipo **Texto**) = *Texto* (acción 12).

No se manda `account`: el gasto va a la cuenta marcada con ★ en Ajustes › Cuentas. Quien quiera elegir la cuenta usa la configuración manual.

`capture` ignora espacios alrededor del rubro y no distingue mayúsculas, así que `Comida, Otros` también funciona.

## 2. Preguntas al importar

En el editor del Atajo toca **ⓘ** (abajo) › **Configuración** › **Añadir pregunta** (Preguntas de importación). Agrega estas tres, **en este orden**: el token va primero porque en Duckfi solo se muestra una vez y, si la app se recarga al cambiar de app, se pierde. La dirección sigue en pantalla.

| Orden | Acción | Pregunta |
|---|---|---|
| 1 | Texto (acción 1) | `Pega tu token de Duckfi (Ajustes › Atajo de iOS › Copiar)` |
| 2 | Texto (acción 3) | `Pega la dirección de tu Duckfi (Ajustes › Atajo de iOS › Copiar dirección)` |
| 3 | Texto (acción 5) | `Escribe tus rubros separados por comas, igual que en Duckfi` |

## 3. Probarlo y publicarlo

1. Antes de compartir, revisa que la acción 1 diga exactamente `PEGA_AQUI_TU_TOKEN`.
2. Toca **Compartir › Copiar enlace de iCloud**. El enlace tiene la forma `https://www.icloud.com/shortcuts/<id>`.
3. Pon el enlace en `NEXT_PUBLIC_SHORTCUT_URL`: en Vercel (qa y prod) y, si quieres, en tu `.env.local`. Vuelve a desplegar para que la pantalla muestre «Abrir el Atajo».
4. Instálalo tú mismo desde Duckfi siguiendo los 4 pasos de la pantalla. El Atajo que armaste se queda con el texto de ejemplo; usa el que instalaste. Comprueba que el iPhone pida las tres respuestas y que un gasto de prueba muestre «✓ …».

Si cambias el Atajo (por ejemplo, para corregir una acción), vuelve a copiar el enlace: normalmente iCloud genera uno nuevo cada vez que compartes.
