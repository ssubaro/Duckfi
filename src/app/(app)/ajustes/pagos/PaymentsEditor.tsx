"use client";

import { useState, useTransition } from "react";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/data/catalog";
import { cancelPayment, deletePayment, pausePayment, resumePayment, savePayment } from "./actions";
import { ACTION_BUTTON, ADD_BUTTON, FormError } from "../catalog-ui";
import { MsiNotice, PaymentForm, type PaymentAccount, type PaymentItem } from "./PaymentForm";

export type { PaymentAccount, PaymentItem } from "./PaymentForm";

type Confirm = { id: string; action: "cancel" | "delete" };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col">
      <h2 className="mb-1 font-mono text-xs font-bold uppercase">{title}</h2>
      {children}
    </section>
  );
}

export function PaymentsEditor({
  items,
  accounts,
  categories,
}: {
  /** Ya sin canceladas y en orden (activas primero); el monto va oculto en modo privado. */
  items: PaymentItem[];
  accounts: PaymentAccount[];
  categories: Category[];
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const income = items.filter((p) => p.kind === "income");
  const subscriptions = items.filter((p) => p.kind === "expense" && p.type !== "installment");
  const installments = items.filter((p) => p.kind === "expense" && p.type === "installment");

  function run(action: () => Promise<ActionResult>) {
    setRowError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setRowError(result.error);
      setConfirm(null);
    });
  }

  function renderRow(p: PaymentItem) {
    if (editing === p.id) {
      return (
        <li key={p.id} className="border-b border-(--grid) py-3 last:border-b-0">
          <PaymentForm
            initial={p}
            accounts={accounts}
            categories={categories}
            idPrefix={`edit-${p.id}`}
            submitLabel="Guardar"
            onSubmit={(input) => savePayment(p.id, input)}
            onCancel={() => setEditing(null)}
          />
        </li>
      );
    }
    const live = p.status === "active" || p.status === "paused";
    const confirming = confirm?.id === p.id ? confirm.action : null;
    return (
      <li key={p.id} className="flex flex-col gap-2 border-b border-(--grid) py-3 last:border-b-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-semibold">{p.name}</span>
          <span className="shrink-0 font-mono text-sm font-bold">{p.amountLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-(--muted)">{p.subtitle}</span>
          {p.status === "paused" && (
            <span className="border-2 border-(--line) px-1.5 font-mono text-[11px] font-bold uppercase">
              En pausa
            </span>
          )}
        </div>
        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">
              {confirming === "cancel"
                ? "Cancelar este pago no borra lo ya anotado. ¿Cancelarlo?"
                : "Borrar este pago no se puede deshacer. ¿Borrarlo?"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(() => (confirming === "cancel" ? cancelPayment(p.id) : deletePayment(p.id)))
                }
                className={`${ACTION_BUTTON} text-(--warn)`}
              >
                {confirming === "cancel" ? "Sí, cancelar" : "Sí, borrar"}
              </button>
              <button type="button" onClick={() => setConfirm(null)} className={ACTION_BUTTON}>
                Volver
              </button>
            </div>
          </div>
        ) : (
          live && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditing(p.id)}
                aria-label={`Editar ${p.name}`}
                className={ACTION_BUTTON}
              >
                Editar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(() => (p.status === "paused" ? resumePayment(p.id) : pausePayment(p.id)))
                }
                aria-label={`${p.status === "paused" ? "Reanudar" : "Pausar"} ${p.name}`}
                className={ACTION_BUTTON}
              >
                {p.status === "paused" ? "Reanudar" : "Pausar"}
              </button>
              <button
                type="button"
                onClick={() => setConfirm({ id: p.id, action: "cancel" })}
                aria-label={`Cancelar pago ${p.name}`}
                className={ACTION_BUTTON}
              >
                Cancelar
              </button>
              {p.paidCount === 0 && (
                <button
                  type="button"
                  onClick={() => setConfirm({ id: p.id, action: "delete" })}
                  aria-label={`Borrar ${p.name}`}
                  className={ACTION_BUTTON}
                >
                  Borrar
                </button>
              )}
            </div>
          )
        )}
      </li>
    );
  }

  return (
    <Window title="pagos.dat" variant="secondary">
      <div className="flex flex-col gap-4">
        {items.length === 0 && editing !== "new" && (
          <p className="text-sm text-(--muted)">Sin pagos programados.</p>
        )}
        {income.length > 0 && (
          <Group title="Ingresos">
            <ul>{income.map(renderRow)}</ul>
          </Group>
        )}
        {subscriptions.length > 0 && (
          <Group title="Suscripciones">
            <ul>{subscriptions.map(renderRow)}</ul>
          </Group>
        )}
        {installments.length > 0 && (
          <Group title="Meses sin intereses">
            <MsiNotice className="mb-1" />
            <ul>{installments.map(renderRow)}</ul>
          </Group>
        )}
        <FormError message={rowError} />
        {editing === "new" ? (
          <PaymentForm
            accounts={accounts}
            categories={categories}
            idPrefix="new-payment"
            submitLabel="Guardar pago"
            onSubmit={(input) => savePayment(null, input)}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <button type="button" onClick={() => setEditing("new")} className={ADD_BUTTON}>
            + PAGO
          </button>
        )}
      </div>
    </Window>
  );
}
