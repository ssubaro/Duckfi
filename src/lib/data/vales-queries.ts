// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import { localRangeToUtc, type LocalDate } from "@/lib/domain/period";
import { valesMonth } from "@/lib/domain/vales";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/** Rubros ligados a cuentas Vales no archivadas ("rubros de vales"). */
export async function fetchVoucherCategoryIds(client: Client): Promise<Set<string>> {
  const { data, error } = await client
    .from("account_categories")
    .select("category_id, accounts!inner(type, archived)")
    .eq("accounts.type", "voucher")
    .eq("accounts.archived", false);
  if (error) throw new Error(`No se pudieron cargar los rubros de vales: ${error.message}`);
  return new Set(data.map((r) => r.category_id));
}

export interface ValesMonth {
  /** Σ monto mensual de las cuentas Vales activas. */
  monthlyCents: number;
  /** Σ gastado con vales, cada cuenta en su propio mes de vales. */
  spentCents: number;
  /** La renovación más próxima entre las cuentas (fin exclusivo del mes en curso). */
  nextRenewal: LocalDate;
  spentByCategory: Map<string, number>;
}

// PostgREST corta cada respuesta en max_rows (1000): se pide por páginas de ese tamaño.
const PAGE_SIZE = 1000;

/**
 * Mes de vales en curso: por cada cuenta Vales activa, sus gastos con fecha local (Ciudad de
 * México) en [inicio del mes de vales, próxima renovación). Los ingresos en Vales se ignoran.
 * null si no hay cuentas Vales activas.
 */
export async function fetchValesMonth(
  client: Client,
  today: LocalDate,
): Promise<ValesMonth | null> {
  const { data: accounts, error } = await client
    .from("accounts")
    .select("id, monthly_amount_cents, renewal_day")
    .eq("type", "voucher")
    .eq("archived", false);
  if (error) throw new Error(`No se pudieron cargar las cuentas de vales: ${error.message}`);
  if (accounts.length === 0) return null;

  let monthlyCents = 0;
  let spentCents = 0;
  let nextRenewal: LocalDate | null = null;
  const spentByCategory = new Map<string, number>();
  for (const a of accounts) {
    monthlyCents += a.monthly_amount_cents ?? 0;
    const month = valesMonth(today, a.renewal_day ?? 1);
    if (nextRenewal === null || month.nextRenewal < nextRenewal) nextRenewal = month.nextRenewal;
    const range = localRangeToUtc(month.start, month.nextRenewal);
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data: rows, error: txError } = await client
        .from("transactions")
        .select("category_id, amount_cents")
        .eq("account_id", a.id)
        .eq("kind", "expense")
        .gte("occurred_at", range.from)
        .lt("occurred_at", range.to)
        .order("id")
        .range(offset, offset + PAGE_SIZE - 1);
      if (txError) throw new Error(`No se pudo cargar el gasto de vales: ${txError.message}`);
      for (const t of rows) {
        spentCents += t.amount_cents;
        spentByCategory.set(
          t.category_id,
          (spentByCategory.get(t.category_id) ?? 0) + t.amount_cents,
        );
      }
      if (rows.length < PAGE_SIZE) break;
    }
  }
  return { monthlyCents, spentCents, nextRenewal: nextRenewal ?? today, spentByCategory };
}
