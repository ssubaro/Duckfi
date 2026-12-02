// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contribution } from "@/lib/domain/goals";
import { localDateOf, type LocalDate } from "@/lib/domain/period";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

// PostgREST corta cada respuesta en max_rows (1000): se pide por páginas de ese tamaño.
const PAGE_SIZE = 1000;

export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  targetDate: LocalDate;
  archived: boolean;
  /** Fecha local (CDMX) en que se creó la meta. */
  createdOn: LocalDate;
}

export type ContributionRow = Contribution & { id: string; goalId: string };

export async function fetchGoals(
  client: Client,
  opts: { includeArchived?: boolean } = {},
): Promise<Goal[]> {
  let query = client
    .from("goals")
    .select("id, name, target_cents, target_date, archived, created_at");
  if (!opts.includeArchived) query = query.eq("archived", false);
  const { data, error } = await query.order("created_at").order("id");
  if (error) throw new Error(`No se pudieron cargar las metas: ${error.message}`);
  return data.map((g) => ({
    id: g.id,
    name: g.name,
    targetCents: g.target_cents,
    targetDate: g.target_date,
    archived: g.archived,
    createdOn: localDateOf(g.created_at),
  }));
}

/** `from` y `to` son fechas locales, ambos inclusivos. `goalIds: []` no consulta. */
export async function fetchContributions(
  client: Client,
  opts: { goalIds?: string[]; from?: LocalDate; to?: LocalDate },
): Promise<ContributionRow[]> {
  if (opts.goalIds && opts.goalIds.length === 0) return [];
  const page = (offset: number) => {
    let query = client
      .from("goal_contributions")
      .select("id, goal_id, amount_cents, contributed_at");
    if (opts.goalIds) query = query.in("goal_id", opts.goalIds);
    if (opts.from) query = query.gte("contributed_at", opts.from);
    if (opts.to) query = query.lte("contributed_at", opts.to);
    return (
      query
        .order("contributed_at", { ascending: false })
        // Desempate por id: el orden debe ser total para que las páginas no se traslapen.
        .order("id", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1)
    );
  };
  const data = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data: rows, error } = await page(offset);
    if (error) throw new Error(`No se pudieron cargar los aportes: ${error.message}`);
    data.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return data.map((c) => ({
    id: c.id,
    goalId: c.goal_id,
    amountCents: c.amount_cents,
    date: c.contributed_at,
  }));
}
