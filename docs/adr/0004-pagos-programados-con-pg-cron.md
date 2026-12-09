# ADR-0004: Pagos programados con una tabla de ocurrencias y pg_cron

- Estado: aceptada
- Fecha: 2026-12-09

## Contexto

El sueldo, las suscripciones y las compras a meses sin intereses (MSI) se cobran en días fijos del mes. El dueño quiere que se anoten solos aunque nadie abra la app, con un modo manual por pago ("Ya lo pagué" / "No este mes"), y que lo pendiente del periodo se reste de "Disponible hoy". Un cobro nunca debe anotarse dos veces (cron repetido, reintento o doble toque). Restricción: costo $0 y la llave secreta de Supabase nunca llega a Next.js.

## Decisión

- Una sola tabla `scheduled_payments` para los tres tipos y una tabla `scheduled_occurrences` (una fila por fecha de cobro, `unique (scheduled_payment_id, due_date)`) con estado `pending` / `paid` / `skipped`.
- La función `generate_scheduled_occurrences(p_today, p_user_id default null)` es idempotente: genera desde el día siguiente al cursor `generated_through` (o `starts_on`) hasta `p_today` y avanza el cursor. Así recupera los días en que no corrió. En modo `auto` crea el movimiento (`source = 'scheduled'`) a las 09:00 locales; en `manual` deja la ocurrencia `pending`.
- `pg_cron` la llama todos los días a las 12:00 UTC (06:00 en CDMX; México ya no tiene horario de verano).
- Las tablas solo tienen política de lectura (`user_id = auth.uid()`); toda escritura va por RPC `security definer` que validan `auth.uid()`, para que nadie rompa las invariantes (ocurrencia `paid` sin movimiento, cursor manipulado).

## Consecuencias

- Se gana: una sola lógica para anotar, descontar, listar y cancelar; cobros que aparecen aunque no se abra la app; el SQL y `src/lib/domain/scheduled.ts` calculan las mismas fechas (prueba de paridad).
- Se paga: hay que habilitar `pg_cron` en qa y prod (`docs/setup/cloud.md`). Si el cron no corre, no hay aviso; la siguiente corrida recupera los días perdidos. Monitoreo y avisos quedan para F5.
- En pruebas no se espera al cron: se llama la función con `p_today` y `p_user_id`.

## Alternativas

- **Tres tablas como el spec base** (`recurring_payments`, `installment_purchases` y otra para el sueldo): la misma lógica escrita tres veces.
- **Generar al abrir la app:** el cargo no aparece si la persona no abre la app, y "Disponible hoy" quedaría mal hasta entonces.
- **Cron de Vercel o Edge Function programada:** necesita la llave secreta fuera de Postgres o un endpoint expuesto; `pg_cron` corre dentro de la BD sin credenciales extra.
