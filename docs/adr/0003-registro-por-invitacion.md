# ADR-0003: Registro por código de invitación

- Estado: aceptada
- Fecha: 2026-12-08

## Contexto

Duckfi nació para un solo usuario con el registro cerrado (spec §2). El dueño quiere que **conocidos** creen su propia cuenta, sin pantalla de administración y con costo $0. Cada tabla ya está aislada por `user_id` con RLS, así que lo nuevo es la entrada: que entre quien tiene un código y nadie más. Diseño: `docs/specs/2026-12-08-registro-y-bienvenida-design.md`.

## Decisión

- El registro se abre en Supabase Auth, pero el hook de Postgres **Before User Created** (`public.hook_before_user_created`) rechaza la alta si `user_metadata.invite_code` no coincide con un código activo de `public.invite_codes`.
- Los códigos se guardan como SHA-256 del código normalizado (mayúsculas, sin espacios), se crean y desactivan desde Supabase Studio.
- La confirmación de correo queda apagada: el código es la barrera.
- Recuperar contraseña queda fuera por ahora; el dueño la restablece desde Studio.
- Cada cuenta nueva nace con Efectivo, Comida, Otros y Sueldo (trigger `handle_new_user`).

## Consecuencias

- La llave secreta sigue fuera de Next.js: `/registro` usa `auth.signUp` con la llave publicable.
- `invite_codes` es la única tabla sin `user_id`: tiene RLS sin políticas para `anon` y `authenticated`; solo `supabase_auth_admin` la lee.
- El correo integrado de Supabase Free no alcanza para recuperar contraseñas de varias personas; agregar esa función exige un SMTP gratis sin tarjeta.
- Los seeds ponen `set local duckfi.skip_defaults = 'on'` para no duplicar sus datos.
- Las pruebas de integración crean usuarios con el código local y quitan los datos iniciales (`createTestUser`).

## Alternativas

- **Server Action que valida y crea el usuario con la API admin:** descartada, requiere la llave secreta en Next.js.
- **Invitación por correo desde un panel:** más cerrada, pero el conocido no crea su cuenta y depende del envío de correos.
- **Registro abierto con captcha:** cualquiera con la URL entraría.
- **Google / Facebook:** chocan con el código (no hay dónde pedirlo antes de crear la cuenta) y la sesión de OAuth no regresa bien a una PWA instalada en iOS. Se evaluará con una prueba en iPhone.
