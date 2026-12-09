// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import { type LocalDate, todayLocal } from "@/lib/domain/period";
import type {
  OccurrenceStatus,
  PaymentKind,
  PaymentMode,
  PaymentStatus,
  PaymentType,
  SchedulablePayment,
  ScheduledOccurrence,
} from "@/lib/domain/scheduled";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/** Un pago con los campos que necesita la pantalla /ajustes/pagos. */
export interface ScheduledPaymentRow extends SchedulablePayment {
  accountId: string;
  categoryId: string;
  startsOn: LocalDate;
  /** Cobros ya anotados (todo el historial). */
  paidCount: number;
  pendingCount: number;
}

export interface ScheduledData {
  payments: SchedulablePayment[];
  occurrences: ScheduledOccurrence[];
  rows: ScheduledPaymentRow[];
}

/** Ocurrencias de los últimos N días (más todas las pendientes) llegan a la app. */
const WINDOW_DAYS = 62;
// PostgREST corta cada respuesta en max_rows (1000): se pide por páginas de ese tamaño.
const PAGE_SIZE = 1000;

function shiftDays(date: LocalDate, delta: number): LocalDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export async function fetchScheduled(
  client: Client,
  today: LocalDate = todayLocal(),
): Promise<ScheduledData> {
  const since = shiftDays(today, -WINDOW_DAYS);

  const { data: paymentRows, error } = await client
    .from("scheduled_payments")
    .select("*, accounts(type)")
    .order("id");
  if (error) throw new Error(`No se pudieron cargar los pagos programados: ${error.message}`);

  const { data: occRows, error: occError } = await client
    .from("scheduled_occurrences")
    .select("id, scheduled_payment_id, due_date, amount_cents, status")
    .or(`due_date.gte.${since},status.eq.pending`)
    .order("due_date")
    .order("id");
  if (occError) {
    throw new Error(`No se pudieron cargar las ocurrencias: ${occError.message}`);
  }

  // Cobros anotados de todo el historial (no solo la ventana): decide si un pago se puede borrar.
  const paidByPayment = new Map<string, number>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error: paidError } = await client
      .from("scheduled_occurrences")
      .select("scheduled_payment_id")
      .eq("status", "paid")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (paidError) throw new Error(`No se pudieron contar los cobros: ${paidError.message}`);
    for (const r of data) {
      paidByPayment.set(
        r.scheduled_payment_id,
        (paidByPayment.get(r.scheduled_payment_id) ?? 0) + 1,
      );
    }
    if (data.length < PAGE_SIZE) break;
  }

  const occurrences: ScheduledOccurrence[] = occRows.map((o) => ({
    id: o.id,
    paymentId: o.scheduled_payment_id,
    dueDate: o.due_date,
    amountCents: o.amount_cents,
    status: o.status as OccurrenceStatus,
  }));
  const pendingByPayment = new Map<string, number>();
  for (const o of occurrences) {
    if (o.status === "pending") {
      pendingByPayment.set(o.paymentId, (pendingByPayment.get(o.paymentId) ?? 0) + 1);
    }
  }

  const payments: SchedulablePayment[] = paymentRows.map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind as PaymentKind,
    type: p.type as PaymentType,
    amountCents: p.amount_cents,
    days: p.days,
    mode: p.mode as PaymentMode,
    status: p.status as PaymentStatus,
    generatedThrough: p.generated_through,
    isVoucherAccount: p.accounts?.type === "voucher",
    installment:
      p.type === "installment" && p.installments_total !== null && p.total_cents !== null
        ? {
            total: p.installments_total,
            paidBefore: p.installments_paid_before ?? 0,
            totalCents: p.total_cents,
            // Todo el historial: la ventana de ocurrencias no basta para saber qué cuota sigue.
            generatedCount: (paidByPayment.get(p.id) ?? 0) + (pendingByPayment.get(p.id) ?? 0),
          }
        : null,
  }));
  const rows: ScheduledPaymentRow[] = payments.map((payment, i) => {
    const p = paymentRows[i]!;
    return {
      ...payment,
      accountId: p.account_id,
      categoryId: p.category_id,
      startsOn: p.starts_on,
      paidCount: paidByPayment.get(p.id) ?? 0,
      pendingCount: pendingByPayment.get(p.id) ?? 0,
    };
  });
  return { payments, occurrences, rows };
}
