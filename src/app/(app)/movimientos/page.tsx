import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { formatMXN } from "@/lib/domain/money";
import { periodContaining, periodLabel, periodToUtcRange, todayLocal } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { ScreenHeader } from "../ScreenHeader";

// Provisional: la lista real de movimientos (filtros, agrupado por día) la construye la Tarea 7.
// Esta versión mínima lista el periodo para poder ver y abrir lo capturado.
async function Rows({ searchParams }: { searchParams: PageProps<"/movimientos">["searchParams"] }) {
  await connection();
  const { period } = await searchParams;
  const start = typeof period === "string" && /^\d{4}-\d{2}-\d{2}$/.test(period) ? period : null;
  const p = periodContaining(start ?? todayLocal(), "quincena");
  const range = periodToUtcRange(p);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("transactions")
    .select("id, kind, amount_cents, occurred_at, note, categories(name)")
    .gte("occurred_at", range.from)
    .lt("occurred_at", range.to)
    .order("occurred_at", { ascending: false });
  if (error) throw new Error(`No se pudieron cargar los movimientos: ${error.message}`);

  return (
    <Window title="movimientos.dat" aside={periodLabel(p)}>
      {data.length === 0 ? (
        <p className="text-sm">Aún no hay movimientos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.map((t) => (
            <li key={t.id}>
              <Link
                href={`/movimientos/${t.id}`}
                className="flex min-h-11 items-center justify-between gap-2 border-2 border-(--line) px-3 text-sm"
              >
                <span className="truncate">
                  {t.categories?.name ?? "Sin rubro"}
                  {t.note ? ` · ${t.note}` : ""}
                </span>
                <span className="font-bold">
                  {formatMXN(t.kind === "expense" ? -t.amount_cents : t.amount_cents)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Window>
  );
}

export default function MovimientosPage(props: PageProps<"/movimientos">) {
  return (
    <>
      <ScreenHeader title="Movimientos" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando…</p>}>
        <Rows searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
