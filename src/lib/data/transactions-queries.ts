// Consulta pura (recibe el cliente): se prueba contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TxRow } from "@/lib/domain/transactions";
import type { Database } from "@/lib/supabase/database.types";

// PostgREST corta cada respuesta en max_rows (1000): se pide por páginas de ese tamaño.
const PAGE_SIZE = 1000;

export async function fetchTransactionRows(
  client: SupabaseClient<Database>,
  range: { from: string; to: string },
): Promise<TxRow[]> {
  const page = (offset: number) =>
    client
      .from("transactions")
      .select(
        "id, kind, amount_cents, occurred_at, note, source, category_id, categories(name, color_index), accounts(name, type)",
      )
      .gte("occurred_at", range.from)
      .lt("occurred_at", range.to)
      .order("occurred_at", { ascending: false })
      // Desempate por id: el orden debe ser total para que las páginas no se traslapen.
      .order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

  const data = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data: rows, error } = await page(offset);
    if (error) throw new Error(`No se pudieron cargar los movimientos: ${error.message}`);
    data.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return data.map((t) => ({
    id: t.id,
    kind: t.kind === "income" ? "income" : "expense",
    amountCents: t.amount_cents,
    occurredAt: t.occurred_at,
    note: t.note,
    source: t.source === "api" || t.source === "scheduled" ? t.source : "web",
    categoryId: t.category_id,
    categoryName: t.categories?.name ?? "Sin rubro",
    colorIndex: t.categories?.color_index ?? 0,
    accountName: t.accounts?.name ?? "",
    voucher: t.accounts?.type === "voucher",
  }));
}
