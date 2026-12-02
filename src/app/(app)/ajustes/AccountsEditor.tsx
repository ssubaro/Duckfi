"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { Account } from "@/lib/data/catalog";
import { createAccount, setAccountArchived, setDefaultAccount, updateAccount } from "./actions";
import {
  ACTION_BUTTON,
  ADD_BUTTON,
  Field,
  FIELD_INPUT,
  FormError,
  PRIMARY_BUTTON,
} from "./catalog-ui";

/**
 * Cuenta tal como la manda la página: en modo privado el saldo no viaja al cliente
 * (initial_balance_cents null) y la fila usa balanceLabel, ya formateado en el servidor.
 */
export type AccountRow = Omit<Account, "initial_balance_cents"> & {
  initial_balance_cents: number | null;
  balanceLabel: string;
};

type AccountType = "cash" | "debit" | "credit";
const TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "debit", label: "Débito" },
  { value: "credit", label: "Crédito" },
];
const TYPE_LABEL: Record<string, string> = { cash: "Efectivo", debit: "Débito", credit: "Crédito" };

function toAccountType(value: string | undefined): AccountType {
  return value === "cash" || value === "credit" ? value : "debit";
}

function centsToInput(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const rest = abs % 100;
  return `${sign}${Math.floor(abs / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

function AccountForm({
  initial,
  idPrefix,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: AccountRow;
  idPrefix: string;
  submitLabel: string;
  onSubmit: (input: {
    name: string;
    type: AccountType;
    initialBalance: string;
    keepBalance?: boolean;
  }) => Promise<ActionResult>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<AccountType>(toAccountType(initial?.type));
  // Editar en modo privado: el saldo guardado no llegó; vacío = conservarlo.
  // Congelado al montar: un refresh RSC con la privacidad apagada no debe quitar keepBalance.
  const [balanceHidden] = useState(
    () => initial !== undefined && initial.initial_balance_cents === null,
  );
  const [balance, setBalance] = useState(
    initial?.initial_balance_cents != null ? centsToInput(initial.initial_balance_cents) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await onSubmit({
        name,
        type,
        initialBalance: balance,
        ...(balanceHidden && { keepBalance: true }),
      });
      if (result.ok) onCancel();
      else setError(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      <Field label="Nombre" htmlFor={`${idPrefix}-name`}>
        <input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      <Field label="Tipo">
        <Segmented name="Tipo" options={TYPE_OPTIONS} value={type} onChange={setType} />
      </Field>
      <Field
        label="Saldo inicial"
        htmlFor={`${idPrefix}-balance`}
        hint="Opcional. En tarjeta de crédito, la deuda va en negativo (ej. -1,500)."
      >
        <input
          id={`${idPrefix}-balance`}
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          placeholder={balanceHidden ? "Oculto en modo privado" : "0"}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
          {submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={ACTION_BUTTON}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function AccountsEditor({
  accounts,
  defaultAccountId,
}: {
  accounts: AccountRow[];
  defaultAccountId: string | null;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);

  function run(action: () => Promise<ActionResult>) {
    setRowError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setRowError(result.error);
    });
  }

  function renderRow(a: AccountRow) {
    if (editing === a.id) {
      return (
        <li key={a.id} className="border-b border-(--grid) py-3 last:border-b-0">
          <AccountForm
            initial={a}
            idPrefix={`edit-${a.id}`}
            submitLabel="Guardar"
            onSubmit={(input) => updateAccount(a.id, input)}
            onCancel={() => setEditing(null)}
          />
        </li>
      );
    }
    const isDefault = a.id === defaultAccountId;
    return (
      <li key={a.id} className="flex flex-col gap-2 border-b border-(--grid) py-3 last:border-b-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-semibold">{a.name}</span>
          <span className="shrink-0 font-mono text-xs text-(--muted)">
            {TYPE_LABEL[a.type] ?? a.type} · {a.balanceLabel}
          </span>
        </div>
        {isDefault && (
          <span className="font-mono text-xs font-bold text-(--up)">★ Usada en el Atajo</span>
        )}
        <div className="flex flex-wrap gap-2">
          {!a.archived && (
            <button
              type="button"
              onClick={() => setEditing(a.id)}
              aria-label={`Editar ${a.name}`}
              className={ACTION_BUTTON}
            >
              Editar
            </button>
          )}
          {!a.archived && !isDefault && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setDefaultAccount(a.id))}
              aria-label={`Usar en el Atajo: ${a.name}`}
              className={ACTION_BUTTON}
            >
              Usar en el Atajo
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setAccountArchived(a.id, !a.archived))}
            aria-label={`${a.archived ? "Restaurar" : "Archivar"} ${a.name}`}
            className={ACTION_BUTTON}
          >
            {a.archived ? "Restaurar" : "Archivar"}
          </button>
        </div>
      </li>
    );
  }

  return (
    <>
      <Window title="cuentas.dat" variant="secondary">
        <div className="flex flex-col gap-4">
          {active.length === 0 ? (
            <p className="text-sm text-(--muted)">Sin cuentas activas.</p>
          ) : (
            <ul>{active.map(renderRow)}</ul>
          )}
          <FormError message={rowError} />
          {editing === "new" ? (
            <AccountForm
              idPrefix="new-account"
              submitLabel="Crear cuenta"
              onSubmit={createAccount}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <button type="button" onClick={() => setEditing("new")} className={ADD_BUTTON}>
              + CUENTA
            </button>
          )}
        </div>
      </Window>
      {archived.length > 0 && (
        <Window title="archivadas.dat" variant="secondary">
          <section aria-label="Archivadas">
            <h2 className="mb-1 font-mono text-xs font-bold uppercase">Archivadas</h2>
            <ul>{archived.map(renderRow)}</ul>
          </section>
        </Window>
      )}
    </>
  );
}
