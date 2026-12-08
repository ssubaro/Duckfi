# Atajo compartido de Duckfi

Cómo armar en el iPhone el Atajo que se publica con un enlace de iCloud. Quien lo instala solo pega su token y la dirección de su Duckfi. Sus rubros y cuentas llegan solos desde Duckfi, y sin internet el gasto se guarda en el iPhone y se envía después con su fecha real. La pantalla **Ajustes › Atajo de iOS** muestra el botón «Abrir el Atajo» cuando `NEXT_PUBLIC_SHORTCUT_URL` tiene el enlace.

> **El Atajo compartido nunca lleva un token real.** El enlace de iCloud es público y el repo también. El token vive en una acción **Texto** con el valor `PEGA_AQUI_TU_TOKEN` y una **pregunta al importar**: cada persona pega el suyo al instalarlo. Si alguna vez publicas un enlace con un token real, genera uno nuevo en Duckfi de inmediato (el anterior queda revocado).

## Cómo funciona

1. Revisa si hay Wi-Fi o datos móviles.
2. Lee tus rubros y cuentas de una copia guardada en el iPhone (`Duckfi/opciones.json`). La primera vez, sin copia, los pide a Duckfi; para eso necesita internet.
3. Pide el monto, el rubro y la cuenta (si solo hay una cuenta, no pregunta).
4. **Anota el gasto en `Duckfi/pendientes.txt` antes de intentar enviarlo**, con su fecha y su clave única.
5. Sin internet: avisa «Guardado sin conexión» y termina.
6. Con internet: envía **todos** los pendientes. Borra los que Duckfi confirma con «✓», conserva los que conviene reintentar y descarta (avisando) los que nunca van a entrar.
7. Actualiza la copia de rubros y cuentas para la siguiente vez y muestra el resultado.

Si la red falla a la mitad o el Atajo se cierra con un error, el gasto ya quedó anotado y sale en el siguiente uso. Cada gasto lleva su propia clave, así que **reenviarlo nunca lo duplica**: Duckfi responde «✓ Ya registrado: …» y el Atajo lo borra de pendientes.

Los archivos viven en iCloud Drive › Atajos › Duckfi y solo tienen montos, rubros, cuentas y fechas. **Nunca el token.**

## Antes de empezar

- Los nombres de las acciones pueden variar un poco según la versión de iOS. Busca cada acción con la lupa del editor.
- Al agregar **Si**, el editor pone solo «De lo contrario» y «Fin del si». Al agregar **Repetir con cada**, pone solo «Fin de repetir». Aquí aparecen numerados para que sepas dónde va cada acción, pero no se arrastran.
- Para usar una variable o el resultado de una acción, toca el campo y elígela en la barra de variables («Seleccionar variable»).
- En cada **Obtener archivo** desactiva «Mostrar selector de documentos» y **desactiva «Error si no se encuentra»**. En cada **Guardar archivo** desactiva «Preguntar dónde guardar» y **activa «Sobrescribir si el archivo existe»**.

## 1. Acciones, en orden

### A · Datos de instalación

| # | Acción | Configuración |
|---|---|---|
| 1 | **Texto** | `PEGA_AQUI_TU_TOKEN` |
| 2 | **Establecer variable** | `Token` = Texto (1) |
| 3 | **Texto** | `https://<tu-proyecto>.supabase.co/functions/v1/capture` (la dirección de producción; no es secreta) |
| 4 | **Establecer variable** | `Direccion` = Texto (3) |

### B · ¿Hay internet?

| # | Acción | Configuración |
|---|---|---|
| 5 | **Obtener detalles de la red** | Wi-Fi › Nombre de la red |
| 6 | **Si** | Detalles de la red (5) **tiene algún valor** |
| 7 | &nbsp;&nbsp;**Texto** | `sí` |
| 8 | **De lo contrario** | |
| 9 | &nbsp;&nbsp;**Obtener detalles de la red** | Red celular › Tecnología de radio |
| 10 | &nbsp;&nbsp;**Si** | Detalles de la red (9) **tiene algún valor** |
| 11 | &nbsp;&nbsp;&nbsp;&nbsp;**Texto** | `sí` |
| 12 | &nbsp;&nbsp;**De lo contrario** | |
| 13 | &nbsp;&nbsp;&nbsp;&nbsp;**Texto** | `no` |
| 14 | &nbsp;&nbsp;**Fin del si** | |
| 15 | **Fin del si** | |
| 16 | **Establecer variable** | `Conectado` = Resultado del Si (15) |

### C · Rubros y cuentas

| # | Acción | Configuración |
|---|---|---|
| 17 | **Obtener archivo** | Ruta `Duckfi/opciones.json` |
| 18 | **Si** | Archivo (17) **no tiene ningún valor** (primera vez) |
| 19 | &nbsp;&nbsp;**Si** | `Conectado` **es** `no` |
| 20 | &nbsp;&nbsp;&nbsp;&nbsp;**Mostrar notificación** | `Abre el Atajo con internet la primera vez.` |
| 21 | &nbsp;&nbsp;&nbsp;&nbsp;**Detener este atajo** | |
| 22 | &nbsp;&nbsp;**Fin del si** | (deja vacío su «De lo contrario») |
| 23 | &nbsp;&nbsp;**Obtener contenido de URL** | URL: `Direccion`. Método **GET**. Encabezado `Authorization` = `Bearer ` (con un espacio) + `Token` |
| 24 | &nbsp;&nbsp;**Obtener valor del diccionario** | Clave `categories` en Contenido de la URL (23) |
| 25 | &nbsp;&nbsp;**Si** | Valor del diccionario (24) **no tiene ningún valor** |
| 26 | &nbsp;&nbsp;&nbsp;&nbsp;**Mostrar notificación** | Contenido de la URL (23) (por ejemplo «Token inválido…») |
| 27 | &nbsp;&nbsp;&nbsp;&nbsp;**Detener este atajo** | |
| 28 | &nbsp;&nbsp;**Fin del si** | |
| 29 | &nbsp;&nbsp;**Guardar archivo** | Contenido de la URL (23) en `Duckfi/opciones.json` |
| 30 | **Fin del si** | |
| 31 | **Obtener archivo** | Ruta `Duckfi/opciones.json` |
| 32 | **Obtener diccionario de entrada** | Archivo (31) |
| 33 | **Establecer variable** | `Opciones` = Diccionario (32) |

### D · El gasto

| # | Acción | Configuración |
|---|---|---|
| 34 | **Pedir entrada** | Pregunta `¿Cuánto gastaste?`, tipo **Número** |
| 35 | **Establecer variable** | `Monto` = Entrada proporcionada (34) |
| 36 | **Obtener valor del diccionario** | Clave `categories` en `Opciones` |
| 37 | **Elegir de la lista** | Valor del diccionario (36). Mensaje `¿En qué?` |
| 38 | **Establecer variable** | `Rubro` = Elemento elegido (37) |
| 39 | **Obtener valor del diccionario** | Clave `accounts` en `Opciones` |
| 40 | **Establecer variable** | `Cuentas` = Valor del diccionario (39) |
| 41 | **Contar** | Elementos en `Cuentas` |
| 42 | **Si** | Recuento (41) **es** `1` |
| 43 | &nbsp;&nbsp;**Obtener elemento de la lista** | Primer elemento de `Cuentas` |
| 44 | **De lo contrario** | |
| 45 | &nbsp;&nbsp;**Elegir de la lista** | `Cuentas`. Mensaje `¿Con qué pagaste?` |
| 46 | **Fin del si** | |
| 47 | **Establecer variable** | `Cuenta` = Resultado del Si (46) |
| 48 | **Fecha actual** | |
| 49 | **Formatear fecha** | Fecha actual (48), formato **ISO 8601**, «Incluir hora ISO 8601» activado |
| 50 | **Número aleatorio** | Entre `1` y `999999999` |
| 51 | **Diccionario** | Ver abajo |
| 52 | **Establecer variable** | `Gasto` = Diccionario (51) |

**Acción 51 · Diccionario** (cinco elementos):

- `amount` (**Número**) = `Monto`
- `category` (**Texto**) = `Rubro`
- `account` (**Texto**) = `Cuenta`
- `occurred_at` (**Texto**) = Fecha formateada (49)
- `idempotency_key` (**Texto**) = Fecha formateada (49) + `-` + Número aleatorio (50), sin espacios (por ejemplo `2026-12-05T09:30:15-06:00-48213907`)

### E · Anotar en pendientes

| # | Acción | Configuración |
|---|---|---|
| 53 | **Obtener archivo** | Ruta `Duckfi/pendientes.txt` |
| 54 | **Texto** | Archivo (53) + `\|\|\|` + `Gasto`, todo junto y sin espacios |
| 55 | **Guardar archivo** | Texto (54) en `Duckfi/pendientes.txt` |
| 56 | **Si** | `Conectado` **es** `no` |
| 57 | &nbsp;&nbsp;**Mostrar notificación** | `Guardado sin conexión. Se enviará cuando haya internet.` |
| 58 | &nbsp;&nbsp;**Detener este atajo** | |
| 59 | **Fin del si** | (deja vacío su «De lo contrario») |

`|||` (tres barras verticales) separa un gasto de otro dentro del archivo.

### F · Enviar pendientes

| # | Acción | Configuración |
|---|---|---|
| 60 | **Dividir texto** | Texto (54) por **Personalizado** `\|\|\|` |
| 61 | **Repetir con cada** | Elemento de Texto dividido (60) |
| 62 | &nbsp;&nbsp;**Si** | Elemento de repetición **tiene algún valor** |
| 63 | &nbsp;&nbsp;&nbsp;&nbsp;**Obtener contenido de URL** | Ver abajo |
| 64 | &nbsp;&nbsp;&nbsp;&nbsp;**Si** | Contenido de la URL (63) **empieza con** `✓` |
| 65 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** | Contenido de la URL (63) a `Mensajes` |
| 66 | &nbsp;&nbsp;&nbsp;&nbsp;**De lo contrario** | |
| 67 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Coincidir texto** | Patrón `^(Demasiadas\|No se guardó\|Token inválido)` en Contenido de la URL (63) |
| 68 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Si** | Coincidencias (67) **tiene algún valor** (vale la pena reintentar) |
| 69 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** | Elemento de repetición a `Quedan` |
| 70 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Texto** | `Se enviará después: ` + Contenido de la URL (63) |
| 71 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** | Texto (70) a `Mensajes` |
| 72 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**De lo contrario** | (nunca va a entrar: se avisa y se descarta) |
| 73 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** | Contenido de la URL (63) a `Mensajes` |
| 74 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Fin del si** | |
| 75 | &nbsp;&nbsp;&nbsp;&nbsp;**Fin del si** | |
| 76 | &nbsp;&nbsp;**Fin del si** | (deja vacío su «De lo contrario») |
| 77 | **Fin de repetir** | |
| 78 | **Si** | `Quedan` **tiene algún valor** |
| 79 | &nbsp;&nbsp;**Combinar texto** | `Quedan` con **Personalizado** `\|\|\|` |
| 80 | &nbsp;&nbsp;**Guardar archivo** | Texto combinado (79) en `Duckfi/pendientes.txt` |
| 81 | **De lo contrario** | |
| 82 | &nbsp;&nbsp;**Obtener archivo** | Ruta `Duckfi/pendientes.txt` |
| 83 | &nbsp;&nbsp;**Eliminar archivos** | Archivo (82). Desactiva «Confirmar antes de eliminar» |
| 84 | **Fin del si** | |

**Acción 63 · Obtener contenido de URL** (toca «Mostrar más»):

- URL: `Direccion`. Método: **POST**.
- Encabezados: `Authorization` = `Bearer ` (con un espacio) + `Token`, y `Content-Type` = `application/json`.
- Cuerpo de la solicitud: **Archivo** = Elemento de repetición. Cada pendiente ya es el JSON completo del gasto.

Qué hace con cada respuesta:

| Duckfi responde | El Atajo |
|---|---|
| «✓ Comida −$145.50 · Débito» o «✓ Ya registrado: …» | Lo borra de pendientes |
| «Demasiadas capturas seguidas…», «No se guardó…», «Token inválido…» | Lo conserva para la próxima vez |
| Cualquier otro mensaje (rubro o cuenta borrados, fecha de más de 30 días…) | Lo avisa y lo borra, porque nunca va a entrar |

### G · Actualizar rubros y avisar

| # | Acción | Configuración |
|---|---|---|
| 85 | **Obtener contenido de URL** | URL: `Direccion`. Método **GET**. Encabezado `Authorization` = `Bearer ` + `Token` |
| 86 | **Obtener valor del diccionario** | Clave `categories` en Contenido de la URL (85) |
| 87 | **Si** | Valor del diccionario (86) **tiene algún valor** |
| 88 | &nbsp;&nbsp;**Guardar archivo** | Contenido de la URL (85) en `Duckfi/opciones.json` |
| 89 | **Fin del si** | (deja vacío su «De lo contrario») |
| 90 | **Combinar texto** | `Mensajes` con **Saltos de línea** |
| 91 | **Mostrar notificación** | Texto combinado (90) |

## 2. Preguntas al importar

En el editor del Atajo toca **ⓘ** (abajo) › **Configuración** › **Añadir pregunta** (Preguntas de importación). Agrega estas dos, **en este orden**: el token va primero porque en Duckfi solo se muestra una vez y, si la app se recarga al cambiar de app, se pierde. La dirección sigue en pantalla.

| Orden | Acción | Pregunta |
|---|---|---|
| 1 | Texto (acción 1) | `Pega tu token de Duckfi (Ajustes › Atajo de iOS › Copiar)` |
| 2 | Texto (acción 3) | `Pega la dirección de tu Duckfi (Ajustes › Atajo de iOS › Copiar dirección)` |

## 3. Probarlo antes de publicarlo

No se pudo probar el Atajo en un iPhone desde el repo. Revisa estos casos en qa antes de compartir el enlace:

1. **Primera vez sin internet** (modo avión): avisa «Abre el Atajo con internet la primera vez.».
2. **Primera vez con internet**: aparecen tus rubros y cuentas; el gasto llega a Duckfi y la notificación dice «✓ …».
3. **Sin internet** (modo avión) registra dos gastos: cada vez dice «Guardado sin conexión…».
4. **Vuelve la conexión** y registra otro: la notificación muestra los tres «✓ …». En Duckfi aparecen los tres, **con la fecha y hora en que los hiciste**.
5. **Repite el paso 4 sin internet a mitad** (por ejemplo, Wi-Fi sin salida a internet): si sale un error de iOS, vuelve a usarlo con internet. Nada se pierde ni se duplica.
6. **Crea un rubro nuevo en Duckfi**: aparece en el menú desde la segunda vez que usas el Atajo con internet.
7. **Token inválido** (genera uno nuevo en Duckfi sin actualizar el Atajo): los pendientes se conservan con «Se enviará después: Token inválido…». Al reinstalar con el token nuevo, salen.

Si algún nombre de acción o ajuste no coincide en tu iPhone, anótalo para corregir esta guía.

## 4. Publicarlo

1. Antes de compartir, revisa que la acción 1 diga exactamente `PEGA_AQUI_TU_TOKEN`.
2. Toca **Compartir › Copiar enlace de iCloud**. El enlace tiene la forma `https://www.icloud.com/shortcuts/<id>`.
3. Pon el enlace en `NEXT_PUBLIC_SHORTCUT_URL` en Vercel (Production y Preview) y vuelve a desplegar.
4. Instálalo tú mismo desde Duckfi siguiendo los pasos de la pantalla. El Atajo que armaste se queda con el texto de ejemplo; usa el que instalaste.

Si cambias el Atajo, vuelve a copiar el enlace: normalmente iCloud genera uno nuevo cada vez que compartes.
