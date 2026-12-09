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
- **Atajos llena solo el primer campo de cada acción nueva con el resultado de la acción anterior.** Por ejemplo, al agregar *Get File from Folder* después del *Dictionary*, la carpeta aparece como «Dictionary». Si la guía no te pide usar ese resultado, toca el campo › **Borrar** (*Clear*) y elige lo que indica la guía.
- **Crea la carpeta antes de empezar:** app **Archivos** › iCloud Drive › **Atajos** (*Shortcuts*) › nueva carpeta **Duckfi**.
- **Obtener archivo** (*Get File from Folder*): aparece como «Get *File Path* from *Shortcuts*». Deja la carpeta en **Atajos/Shortcuts**, escribe la ruta (por ejemplo `Duckfi/opciones.json`) y, con la flechita **›**, **desactiva «Error si no se encuentra» (*Error If Not Found*)**. La primera vez el archivo no existe y el Atajo no debe detenerse.
- **Guardar archivo** (*Save File*): desactiva «Preguntar dónde guardar» (*Ask Where to Save*), escribe la ruta en **Subruta** (*Subpath*) y **activa «Sobrescribir si el archivo existe» (*Overwrite If File Exists*)**.
- Cada acción trae su nombre en español y, en cursiva, en inglés, por si tu iPhone está en inglés. El glosario de abajo traduce las opciones y condiciones.

## Glosario (iPhone en inglés)

| En la guía | En inglés |
|---|---|
| tiene algún valor / no tiene ningún valor | has any value / does not have any value |
| es / empieza con | is / begins with |
| contiene / no contiene | contains / does not contain |
| Resultado del Si | If Result |
| Detalles de la red · Wi-Fi › Nombre de la red | Network Details · Wi-Fi › Network Name |
| Red celular › Tecnología de radio | Cellular › Radio Technology |
| Contenido de la URL | Contents of URL |
| Mostrar más · Método · Encabezados · Cuerpo de la solicitud · Archivo | Show More · Method · Headers · Request Body · File |
| Valor del diccionario · Clave | Dictionary Value · Key |
| Entrada proporcionada · Número | Provided Input · Number |
| Elemento elegido · Mensaje | Chosen Item · Prompt |
| Recuento · Primer elemento | Count · First Item |
| Fecha formateada · «Incluir hora ISO 8601» | Formatted Date · Include ISO 8601 Time |
| Texto dividido · Personalizado · Saltos de línea | Split Text · Custom · New Lines |
| Elemento de repetición | **Repeat Item** (no *Repeat Index*, que solo es el número de vuelta) |
| Coincidencias · Patrón | Matches · Pattern |
| Texto combinado | Combined Text |
| Eliminar inmediatamente (antes: Confirmar antes de eliminar) | Delete Immediately (antes: Confirm Before Deleting) |
| Archivos › iCloud Drive › Atajos | Files › iCloud Drive › Shortcuts |

## Cómo configurar las acciones de archivos

### Cómo configurar *Get File from Folder* (acciones 17, 31, 53 y 82)

Recién agregada se ve así: **Get file from** *[algo]* **at path** *example.txt*.

1. Toca lo que dice después de «Get file from». Si dice **Dictionary**, **Text** u otra acción, toca **Borrar** (*Clear*).
2. Toca el campo vacío y elige la carpeta **Shortcuts** (iCloud Drive › Shortcuts). Ahora dice: **Get file from** *Shortcuts* **at path** *example.txt*.
3. Toca **example.txt** y escribe la ruta de la guía, por ejemplo `Duckfi/pendientes.txt`.
4. Toca la flechita **›** y **desactiva «Error If Not Found»**.

Resultado: **Get file from** *Shortcuts* **at path** *Duckfi/pendientes.txt*.

### Cómo configurar *Save File* (acciones 29, 55, 80 y 88)

1. Revisa lo que se guarda (el primer campo): debe ser lo que dice la guía. Si no, tócalo › **Borrar** (*Clear*) y elige la variable correcta.
2. Toca la flechita **›** y **desactiva «Ask Where to Save»**.
3. En **Subpath** escribe la ruta de la guía, por ejemplo `Duckfi/pendientes.txt`.
4. **Activa «Overwrite If File Exists»**.

### Cómo armar la acción 54 (*Text*)

Une lo que ya estaba pendiente con el gasto nuevo:

1. Agrega **Text** y toca dentro del cuadro de texto.
2. En la barra de variables, encima del teclado, toca **Select Variable** y luego la acción 53 (*Get File from Folder*). Aparece la burbuja **File**.
3. Justo después, sin espacios, escribe `|||` (tres barras verticales; en el teclado: **123** › **#+=** › **|**).
4. Justo después, toca **Select Variable** y elige la variable **Gasto**.

Debe verse así: **File**`|||`**Gasto**. La primera vez *File* va vacío y no pasa nada: la acción 62 se salta lo vacío.

### Clave única en el *Dictionary* (acción 51)

`idempotency_key`: toca el valor, inserta **Formatted Date**, escribe `-` y luego inserta **Random Number**. Sin espacios: **Formatted Date**`-`**Random Number**.

## 1. Acciones, en orden

### A · Datos de instalación

| # | Acción | Configuración |
|---|---|---|
| 1 | **Texto** · *Text* | `PEGA_AQUI_TU_TOKEN` |
| 2 | **Establecer variable** · *Set Variable* | `Token` = Texto (1) |
| 3 | **Texto** · *Text* | `https://<tu-proyecto>.supabase.co/functions/v1/capture` (la dirección de producción; no es secreta) |
| 4 | **Establecer variable** · *Set Variable* | `Direccion` = Texto (3) |

### B · ¿Hay internet?

| # | Acción | Configuración |
|---|---|---|
| 5 | **Obtener detalles de la red** · *Get Network Details* | Wi-Fi › Nombre de la red |
| 6 | **Si** · *If* | Detalles de la red (5) **tiene algún valor** |
| 7 | &nbsp;&nbsp;**Texto** · *Text* | `sí` |
| 8 | **De lo contrario** · *Otherwise* | |
| 9 | &nbsp;&nbsp;**Obtener detalles de la red** · *Get Network Details* | Red celular › Tecnología de radio |
| 10 | &nbsp;&nbsp;**Si** · *If* | Detalles de la red (9) **tiene algún valor** |
| 11 | &nbsp;&nbsp;&nbsp;&nbsp;**Texto** · *Text* | `sí` |
| 12 | &nbsp;&nbsp;**De lo contrario** · *Otherwise* | |
| 13 | &nbsp;&nbsp;&nbsp;&nbsp;**Texto** · *Text* | `no` |
| 14 | &nbsp;&nbsp;**Fin del si** · *End If* | |
| 15 | **Fin del si** · *End If* | |
| 16 | **Establecer variable** · *Set Variable* | `Conectado` = Resultado del Si (15) |

### C · Rubros y cuentas

| # | Acción | Configuración |
|---|---|---|
| 17 | **Obtener archivo** · *Get File from Folder* | Ver **Cómo configurar *Get File from Folder***. Carpeta **Shortcuts**, ruta `Duckfi/opciones.json`, *Error If Not Found* **desactivado** |
| 18 | **Si** · *If* | Archivo (17) **no tiene ningún valor** (primera vez) |
| 19 | &nbsp;&nbsp;**Si** · *If* | `Conectado` **es** `no` |
| 20 | &nbsp;&nbsp;&nbsp;&nbsp;**Mostrar notificación** · *Show Notification* | `Abre el Atajo con internet la primera vez.` |
| 21 | &nbsp;&nbsp;&nbsp;&nbsp;**Detener este atajo** · *Stop This Shortcut* | |
| 22 | &nbsp;&nbsp;**Fin del si** · *End If* | (deja vacío su «De lo contrario») |
| 23 | &nbsp;&nbsp;**Obtener contenido de URL** · *Get Contents of URL* | URL: `Direccion`. Método **GET**. Encabezado `Authorization` = `Bearer ` (con un espacio) + `Token` |
| 24 | &nbsp;&nbsp;**Obtener texto de la entrada** · *Get Text from Input* | Entrada: *Contents of URL* (23). Convierte la respuesta en texto sin fallar, sea la lista (JSON) o un mensaje de error |
| 25 | &nbsp;&nbsp;**Si** · *If* | *Text* (24) **no contiene** (*does not contain*) `categories` |
| 26 | &nbsp;&nbsp;&nbsp;&nbsp;**Mostrar notificación** · *Show Notification* | *Text* (24): el mensaje de Duckfi (por ejemplo «Token inválido…») |
| 27 | &nbsp;&nbsp;&nbsp;&nbsp;**Detener este atajo** · *Stop This Shortcut* | |
| 28 | &nbsp;&nbsp;**Fin del si** · *End If* | |
| 29 | &nbsp;&nbsp;**Guardar archivo** · *Save File* | Ver **Cómo configurar *Save File***. Lo que se guarda: *Contents of URL* (23), la respuesta completa con rubros y cuentas; **no** *If Result* ni *Dictionary Value*. *Subpath* `Duckfi/opciones.json`, *Overwrite If File Exists* **activado** |
| 30 | **Fin del si** · *End If* | |
| 31 | **Obtener archivo** · *Get File from Folder* | Ver **Cómo configurar *Get File from Folder***. Carpeta **Shortcuts**, ruta `Duckfi/opciones.json`, *Error If Not Found* **desactivado** |
| 32 | **Obtener diccionario de entrada** · *Get Dictionary from Input* | Archivo (31) |
| 33 | **Establecer variable** · *Set Variable* | `Opciones` = Diccionario (32) |

### D · El gasto

| # | Acción | Configuración |
|---|---|---|
| 34 | **Pedir entrada** · *Ask for Input* | Pregunta `¿Cuánto gastaste?`, tipo **Número** |
| 35 | **Establecer variable** · *Set Variable* | `Monto` = Entrada proporcionada (34) |
| 36 | **Obtener valor del diccionario** · *Get Dictionary Value* | Clave `categories` en `Opciones` |
| 37 | **Elegir de la lista** · *Choose from List* | Valor del diccionario (36). Mensaje `¿En qué?` |
| 38 | **Establecer variable** · *Set Variable* | `Rubro` = Elemento elegido (37) |
| 39 | **Obtener valor del diccionario** · *Get Dictionary Value* | Clave `accounts` en `Opciones` |
| 40 | **Establecer variable** · *Set Variable* | `Cuentas` = Valor del diccionario (39) |
| 41 | **Contar** · *Count* | Elementos en `Cuentas` |
| 42 | **Si** · *If* | Recuento (41) **es** `1` |
| 43 | &nbsp;&nbsp;**Obtener elemento de la lista** · *Get Item from List* | Primer elemento de `Cuentas` |
| 44 | **De lo contrario** · *Otherwise* | |
| 45 | &nbsp;&nbsp;**Elegir de la lista** · *Choose from List* | `Cuentas`. Mensaje `¿Con qué pagaste?` |
| 46 | **Fin del si** · *End If* | |
| 47 | **Establecer variable** · *Set Variable* | `Cuenta` = Resultado del Si (46) |
| 48 | **Fecha actual** · *Current Date* | |
| 49 | **Formatear fecha** · *Format Date* | Fecha actual (48), formato **ISO 8601**, «Incluir hora ISO 8601» activado |
| 50 | **Número aleatorio** · *Random Number* | Entre `1` y `999999999` |
| 51 | **Diccionario** · *Dictionary* | Ver abajo |
| 52 | **Establecer variable** · *Set Variable* | `Gasto` = *Dictionary* (51). **No te la saltes:** la acción 54 usa esta variable |

**Acción 51 · Diccionario** (cinco elementos):

- `amount` (**Número**) = `Monto`
- `category` (**Texto**) = `Rubro`
- `account` (**Texto**) = `Cuenta`
- `occurred_at` (**Texto**) = Fecha formateada (49)
- `idempotency_key` (**Texto**) = Fecha formateada (49) + `-` + Número aleatorio (50), sin espacios (por ejemplo `2026-12-05T09:30:15-06:00-48213907`)

### E · Anotar en pendientes

| # | Acción | Configuración |
|---|---|---|
| 53 | **Obtener archivo** · *Get File from Folder* | Ver **Cómo configurar *Get File from Folder***. Carpeta **Shortcuts**, ruta `Duckfi/pendientes.txt`, *Error If Not Found* **desactivado** |
| 54 | **Texto** · *Text* | Ver **Cómo armar la acción 54**. Debe verse así: *File* `\|\|\|` *Gasto*, sin espacios |
| 55 | **Guardar archivo** · *Save File* | Ver **Cómo configurar *Save File***. Lo que se guarda: *Text* (54). *Subpath* `Duckfi/pendientes.txt`, *Overwrite If File Exists* **activado** |
| 56 | **Si** · *If* | `Conectado` **es** `no` |
| 57 | &nbsp;&nbsp;**Mostrar notificación** · *Show Notification* | `Guardado sin conexión. Se enviará cuando haya internet.` |
| 58 | &nbsp;&nbsp;**Detener este atajo** · *Stop This Shortcut* | |
| 59 | **Fin del si** · *End If* | (deja vacío su «De lo contrario») |

`|||` (tres barras verticales) separa un gasto de otro dentro del archivo.

### F · Enviar pendientes

| # | Acción | Configuración |
|---|---|---|
| 60 | **Dividir texto** · *Split Text* | Texto (54) por **Personalizado** `\|\|\|` |
| 61 | **Repetir con cada** · *Repeat with Each* | Elemento de Texto dividido (60) |
| 62 | &nbsp;&nbsp;**Si** · *If* | Elemento de repetición **contiene** (*contains*) `idempotency_key` (escríbelo a mano en el campo de texto: es una palabra, no una variable; si no aparece «contains», toca *Repeat Item* y elige el tipo **Text**). Así se salta el pedazo vacío que queda la primera vez, cuando todavía no hay pendientes; con «tiene algún valor» se enviaría y Duckfi respondería «Faltan datos…» |
| 63 | &nbsp;&nbsp;&nbsp;&nbsp;**Obtener contenido de URL** · *Get Contents of URL* | Ver abajo |
| 64 | &nbsp;&nbsp;&nbsp;&nbsp;**Si** · *If* | Contenido de la URL (63) **empieza con** `✓` |
| 65 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** · *Add to Variable* | Contenido de la URL (63) a `Mensajes` |
| 66 | &nbsp;&nbsp;&nbsp;&nbsp;**De lo contrario** · *Otherwise* | |
| 67 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Coincidir texto** · *Match Text* | Patrón `^(Demasiadas\|No se guardó\|Token inválido)` en Contenido de la URL (63) |
| 68 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Si** · *If* | Coincidencias (67) **tiene algún valor** (vale la pena reintentar) |
| 69 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** · *Add to Variable* | Elemento de repetición a `Quedan` |
| 70 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Texto** · *Text* | `Se enviará después: ` + Contenido de la URL (63) |
| 71 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** · *Add to Variable* | Texto (70) a `Mensajes` |
| 72 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**De lo contrario** · *Otherwise* | (nunca va a entrar: se avisa y se descarta) |
| 73 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Añadir a variable** · *Add to Variable* | Contenido de la URL (63) a `Mensajes` |
| 74 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;**Fin del si** · *End If* | |
| 75 | &nbsp;&nbsp;&nbsp;&nbsp;**Fin del si** · *End If* | |
| 76 | &nbsp;&nbsp;**Fin del si** · *End If* | (deja vacío su «De lo contrario») |
| 77 | **Fin de repetir** · *End Repeat* | |
| 78 | **Si** · *If* | `Quedan` **tiene algún valor** |
| 79 | &nbsp;&nbsp;**Combinar texto** · *Combine Text* | `Quedan` con **Personalizado** `\|\|\|` |
| 80 | &nbsp;&nbsp;**Guardar archivo** · *Save File* | Ver **Cómo configurar *Save File***. Lo que se guarda: *Combined Text* (79). *Subpath* `Duckfi/pendientes.txt`, *Overwrite If File Exists* **activado** |
| 81 | **De lo contrario** · *Otherwise* | |
| 82 | &nbsp;&nbsp;**Obtener archivo** · *Get File from Folder* | Ver **Cómo configurar *Get File from Folder***. Carpeta **Shortcuts**, ruta `Duckfi/pendientes.txt`, *Error If Not Found* **desactivado** |
| 83 | &nbsp;&nbsp;**Eliminar archivos** · *Delete Files* | Archivo: *File* (82). Toca **›** y **activa «Eliminar inmediatamente» (*Delete Immediately*)**. En versiones anteriores de iOS: desactiva «Confirmar antes de eliminar» (*Confirm Before Deleting*). Si la primera vez iOS pide permiso para borrar, elige **Permitir siempre** (*Always Allow*) |
| 84 | **Fin del si** · *End If* | |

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
| 85 | **Obtener contenido de URL** · *Get Contents of URL* | URL: `Direccion`. Método **GET**. Encabezado `Authorization` = `Bearer ` + `Token` |
| 86 | **Obtener texto de la entrada** · *Get Text from Input* | Entrada: *Contents of URL* (85) |
| 87 | **Si** · *If* | *Text* (86) **contiene** (*contains*) `categories` |
| 88 | &nbsp;&nbsp;**Guardar archivo** · *Save File* | Ver **Cómo configurar *Save File***. Lo que se guarda: *Contents of URL* (85), la respuesta completa con rubros y cuentas; **no** *Dictionary Value*. *Subpath* `Duckfi/opciones.json`, *Overwrite If File Exists* **activado** |
| 89 | **Fin del si** · *End If* | (deja vacío su «De lo contrario») |
| 90 | **Combinar texto** · *Combine Text* | `Mensajes` con **Saltos de línea** |
| 91 | **Mostrar notificación** · *Show Notification* | Texto combinado (90) |

## 2. Preguntas al importar

En el editor del Atajo toca **ⓘ** (abajo) › **Configuración** (*Setup*) › **Añadir pregunta** (*Add Question*, en Preguntas de importación / *Import Questions*). Agrega estas dos, **en este orden**: el token va primero porque en Duckfi solo se muestra una vez y, si la app se recarga al cambiar de app, se pierde. La dirección sigue en pantalla.

| Orden | Acción | Pregunta |
|---|---|---|
| 1 | Texto (acción 1) | `Pega tu token de Duckfi (Ajustes › Atajo de iOS › Copiar)` |
| 2 | Texto (acción 3) | `Pega la dirección de tu Duckfi (Ajustes › Atajo de iOS › Copiar dirección)` |

## 3. Probarlo antes de publicarlo

**Prueba con una copia.** El Atajo que compartes lleva `PEGA_AQUI_TU_TOKEN` y la dirección de producción, así que al ejecutarlo tal cual Duckfi responde «Token inválido». Mantén presionado el Atajo › **Duplicar** (*Duplicate*). En la copia pon tu token de **qa** en la acción 1 y la dirección de **qa** en la acción 3, y prueba siempre con ella. El original no se toca.

No se pudo probar el Atajo en un iPhone desde el repo. Revisa estos casos en qa antes de compartir el enlace:

1. **Primera vez sin internet** (modo avión): avisa «Abre el Atajo con internet la primera vez.».
2. **Primera vez con internet**: aparecen tus rubros y cuentas; el gasto llega a Duckfi y la notificación dice «✓ …».
3. **Sin internet** (modo avión) registra dos gastos: cada vez dice «Guardado sin conexión…». Usa modo avión con el Wi-Fi también apagado. Si solo apagas los datos móviles, iOS sigue reportando la red celular, el Atajo cree que hay conexión y sale el error de iOS «The Internet connection appears to be offline»; el gasto de todos modos ya quedó en pendientes (acción 55) y se envía la siguiente vez.
4. **Vuelve la conexión** y registra otro: la notificación muestra los tres «✓ …». En Duckfi aparecen los tres, **con la fecha y hora en que los hiciste**.
5. **Repite el paso 4 sin internet a mitad** (por ejemplo, Wi-Fi sin salida a internet): si sale un error de iOS, vuelve a usarlo con internet. Nada se pierde ni se duplica.
6. **Crea un rubro nuevo en Duckfi**: aparece en el menú desde la segunda vez que usas el Atajo con internet.
7. **Token inválido** (genera uno nuevo en Duckfi sin actualizar el Atajo): los pendientes se conservan con «Se enviará después: Token inválido…». Al reinstalar con el token nuevo, salen.

Si algún nombre de acción o ajuste no coincide en tu iPhone, anótalo para corregir esta guía.

## 4. Publicarlo

1. Antes de compartir, revisa que la acción 1 diga exactamente `PEGA_AQUI_TU_TOKEN`.
2. Toca **Compartir › Copiar enlace de iCloud** (*Share › Copy iCloud Link*). El enlace tiene la forma `https://www.icloud.com/shortcuts/<id>`.
3. Pon el enlace en `NEXT_PUBLIC_SHORTCUT_URL` en Vercel (Production y Preview) y vuelve a desplegar.
4. Instálalo tú mismo desde Duckfi siguiendo los pasos de la pantalla. El Atajo que armaste se queda con el texto de ejemplo; usa el que instalaste.

Si cambias el Atajo, vuelve a copiar el enlace: normalmente iCloud genera uno nuevo cada vez que compartes.
