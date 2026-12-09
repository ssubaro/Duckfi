"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { payOccurrence, skipOccurrence } from "@/app/(app)/ajustes/pagos/actions";
import { Window, type WindowProps } from "@/components/ui/Window";
import { parseAmountToCents } from "@/lib/domain/money";
import type { PorPagarRow } from "./por-pagar-rows";

export type { PorPagarRow } from "./por-pagar-rows";

export interface PorPagarWindowProps {
  items: readonly PorPagarRow[];
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
}

const BUTTON =
  "flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--line) px-3 font-mono text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-50";

/** por_pagar.dat de Inicio: pagos vencidos y de los próximos 7 días, con "Ya lo pagué" / "No este mes". */
export function PorPagarWindow({ items, windowProps }: PorPagarWindowProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState("");
  const fieldId = useId();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError("");
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof action>>;
      try {
        result = await action();
      } catch {
        result = { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirming(null);
      setAmountText("");
      router.refresh();
    });
  }

  function confirm(occurrenceId: string) {
    const text = amountText.trim();
    let cents: number | undefined;
    if (text !== "") {
      const parsed = parseAmountToCents(text);
      if (parsed === null) {
        setError("Escribe un monto válido");
        return;
      }
      cents = parsed;
    }
    run(() => payOccurrence(occurrenceId, cents));
  }

  function open(key: string) {
    setError("");
    setAmountText("");
    setConfirming(key);
  }

  return (
    <Window title="por_pagar.dat" variant="secondary" {...windowProps}>
      {items.length === 0 ? (
        <p className="text-[13px] text-(--muted)">Nada por pagar en los próximos 7 días</p>
      ) : (
        <ul className="-my-1 flex flex-col">
          {items.map((r) => {
            const income = r.kind === "income";
            const open_ = confirming === r.key && r.occurrenceId !== null;
            return (
              <li
                key={r.key}
                className="flex flex-col gap-2 border-b border-(--grid) py-2 last:border-b-0"
              >
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="grow font-semibold">{r.name}</span>
                  <span className={`font-bold ${income ? "text-(--accent)" : "text-(--ink)"}`}>
                    {r.amountLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className={r.overdue ? "font-bold text-(--warn)" : "text-(--muted)"}>
                    {r.dueLabel}
                  </span>
                  {!r.actionable && r.mode === "auto" && (
                    <span className="border border-(--line) px-1 font-bold">AUTO</span>
                  )}
                </div>
                {r.actionable && r.occurrenceId !== null && !open_ && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => open(r.key)}
                      className={`${BUTTON} grow bg-(--accent) text-(--on-accent)`}
                    >
                      {income ? "YA LO COBRÉ" : "YA LO PAGUÉ"}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => skipOccurrence(r.occurrenceId!))}
                      className={`${BUTTON} bg-(--surface) text-(--ink)`}
                    >
                      NO ESTE MES
                    </button>
                  </div>
                )}
                {open_ && (
                  <div className="flex flex-col gap-2">
                    <label htmlFor={`${fieldId}-${r.key}`} className="text-xs text-(--muted)">
                      Otro monto (opcional)
                    </label>
                    <input
                      id={`${fieldId}-${r.key}`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={amountText}
                      onChange={(e) => setAmountText(e.target.value)}
                      disabled={pending}
                      className="min-h-11 border-2 border-(--line) bg-(--surface) px-2 text-[15px] text-(--ink)"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => confirm(r.occurrenceId!)}
                        className={`${BUTTON} grow bg-(--accent) text-(--on-accent)`}
                      >
                        CONFIRMAR
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setConfirming(null)}
                        className={`${BUTTON} bg-(--surface) text-(--ink)`}
                      >
                        VOLVER
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p role="alert" className="text-xs text-(--warn) empty:hidden">
        {error}
      </p>
    </Window>
  );
}
