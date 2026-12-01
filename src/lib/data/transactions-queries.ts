// Consulta pura (recibe el cliente): se prueba contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TxRow } from "@/lib/domain/transactions";
import type { Database } from "@/lib/supabase/database.types";

export async function fetchTransactionRows(
  client: SupabaseClient<Database>,
  range: { from: string; to: string },
): Promise<TxRow[]> {
  const { data, error } = await client
    .from("transactions")
    .select(
      "id, kind, amount_cents, occurred_at, note, source, categories(name, color_index), accounts(name)",
    )
    .gte("occurred_at", range.from)
    .lt("occurred_at", range.to)
    .order("occurred_at", { ascending: false });
  if (error) throw new Error(`No se pudieron cargar los movimientos: ${error.message}`);
  return data.map((t) => ({
    id: t.id,
    kind: t.kind === "income" ? "income" : "expense",
    amountCents: t.amount_cents,
    occurredAt: t.occurred_at,
    note: t.note,
    source: t.source === "api" ? "api" : "web",
    categoryName: t.categories?.name ?? "Sin rubro",
    colorIndex: t.categories?.color_index ?? 0,
    accountName: t.accounts?.name ?? "",
  }));
}
