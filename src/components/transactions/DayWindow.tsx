import Link from "next/link";
import { Window } from "@/components/ui/Window";
import { formatMXN } from "@/lib/domain/money";
import { toDateTimeLocalInput, type LocalDate } from "@/lib/domain/period";
import { dayTitle, freeRows, totals, type TxRow } from "@/lib/domain/transactions";

function signed(r: TxRow, hidden: boolean): string {
  // Oculto: solo $■■■■, igual que los totales (formatMXN no pone signo al ocultar).
  if (hidden) return formatMXN(r.amountCents, { hidden });
  return r.kind === "expense" ? formatMXN(-r.amountCents) : `+${formatMXN(r.amountCents)}`;
}

/** One window per day (mockup): the bar carries the day net; rows link to the edit page. */
export function DayWindow({
  date,
  rows,
  hidden = false,
}: {
  date: LocalDate;
  rows: TxRow[];
  /** Modo privado: los montos salen como $■■■■ (resuelto en el servidor). */
  hidden?: boolean;
}) {
  const t = totals(freeRows(rows));
  return (
    <Window title={dayTitle(date)} aside={formatMXN(t.incomeCents - t.expenseCents, { hidden })}>
      <ul className="-my-3">
        {rows.map((r) => {
          const meta = [toDateTimeLocalInput(r.occurredAt).slice(11), r.accountName, r.note]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={r.id} className="border-b border-(--line) last:border-b-0">
              <Link
                href={`/movimientos/${r.id}`}
                className="flex min-h-14 items-center gap-2.5 py-1"
              >
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 border border-(--line)"
                  style={{ background: `var(--cat-${r.colorIndex})` }}
                />
                <span className="flex min-w-0 grow flex-col gap-0.5">
                  <span className="text-sm font-semibold">{r.categoryName}</span>
                  <span className="truncate text-xs text-(--muted)">{meta}</span>
                </span>
                {r.source === "api" && (
                  <span className="border border-(--line) px-1 py-0.5 font-mono text-[10px] font-bold">
                    IPHONE
                  </span>
                )}
                {r.voucher && (
                  <span className="border border-(--line) px-1 py-0.5 font-mono text-[10px] font-bold">
                    VALES
                  </span>
                )}
                <span
                  className={`text-[15px] font-bold whitespace-nowrap ${r.kind === "income" ? "text-(--up)" : ""}`}
                >
                  {signed(r, hidden)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Window>
  );
}
