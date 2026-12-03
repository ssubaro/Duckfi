"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { Account, Category } from "@/lib/data/catalog";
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
 * Cuenta tal como la manda la página: en modo privado el saldo y el monto mensual no viajan al
 * cliente (null) y la fila usa balanceLabel / monthlyLabel, ya formateados en el servidor.
 */
export type AccountRow = Omit<Account, "initial_balance_cents" | "monthly_amount_cents"> & {
  initial_balance_cents: number | null;
  monthly_amount_cents: number | null;
  balanceLabel: string;
  /** Monto mensual formateado (solo Vales). */
  monthlyLabel: string;
};

type AccountType = "cash" | "debit" | "credit" | "voucher";
const TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "debit", label: "Débito" },
  { value: "credit", label: "Crédito" },
  { value: "voucher", label: "Vales" },
];
const TYPE_LABEL: Record<string, string> = {
  cash: "Efectivo",
  debit: "Débito",
  credit: "Crédito",
  voucher: "Vales",
};

function toAccountType(value: string | undefined): AccountType {
  return value === "cash" || value === "credit" || value === "voucher" ? value : "debit";
}

function centsToInput(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const rest = abs % 100;
  return `${sign}${Math.floor(abs / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

function AccountForm({
  initial,
  categories,
  idPrefix,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: AccountRow;
  /** Rubros de gasto no archivados (más los ya vinculados a la cuenta). */
  categories: Category[];
  idPrefix: string;
  submitLabel: string;
  onSubmit: (input: {
    name: string;
    type: AccountType;
    initialBalance: string;
    keepBalance?: boolean;
    monthlyAmount: string;
    keepMonthly?: boolean;
    renewalDay: string;
    categoryIds: string[];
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
  // Igual para el monto mensual de Vales: oculto en modo privado, vacío = conservarlo.
  const [monthlyHidden] = useState(
    () => initial?.type === "voucher" && initial.monthly_amount_cents === null,
  );
  const [monthly, setMonthly] = useState(
    initial?.monthly_amount_cents != null ? centsToInput(initial.monthly_amount_cents) : "",
  );
  const [renewalDay, setRenewalDay] = useState(
    initial?.renewal_day != null ? String(initial.renewal_day) : "",
  );
  const [categoryIds, setCategoryIds] = useState<string[]>(initial?.allowedCategoryIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const choices = categories.filter(
    (c) => c.kind === "expense" && (!c.archived || initial?.allowedCategoryIds.includes(c.id)),
  );

  function toggleCategory(id: string) {
    setCategoryIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await onSubmit({
        name,
        type,
        initialBalance: type === "voucher" ? "" : balance,
        monthlyAmount: type === "voucher" ? monthly : "",
        renewalDay: type === "voucher" ? renewalDay : "",
        categoryIds: type === "voucher" ? categoryIds : [],
        ...(balanceHidden && { keepBalance: true }),
        ...(monthlyHidden && { keepMonthly: true }),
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
      {type === "voucher" && (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-mono text-xs font-bold uppercase">Rubros permitidos</legend>
          {choices.length === 0 ? (
            <p className="text-sm text-(--muted)">Primero crea un rubro de gasto.</p>
          ) : (
            choices.map((c) => (
              <label
                key={c.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 border-2 border-(--line) bg-(--surface) px-3 text-sm font-semibold"
              >
                <input
                  type="checkbox"
                  checked={categoryIds.includes(c.id)}
                  onChange={() => toggleCategory(c.id)}
                  className="size-5 shrink-0 accent-(--accent)"
                />
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 border border-(--line)"
                  style={{ background: `var(--cat-${c.color_index})` }}
                />
                <span className="min-w-0 truncate">{c.name}</span>
              </label>
            ))
          )}
        </fieldset>
      )}
      {type === "voucher" ? (
        <>
          <Field
            label="Monto mensual"
            htmlFor={`${idPrefix}-monthly`}
            hint="Lo que te dan de vales cada mes."
          >
            <input
              id={`${idPrefix}-monthly`}
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              placeholder={monthlyHidden ? "Oculto en modo privado" : "1,500"}
              inputMode="decimal"
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
          <Field
            label="Día de renovación"
            htmlFor={`${idPrefix}-renewal`}
            hint="Del 1 al 28: el día del mes en que se renuevan."
          >
            <input
              id={`${idPrefix}-renewal`}
              value={renewalDay}
              onChange={(e) => setRenewalDay(e.target.value)}
              placeholder="1"
              inputMode="numeric"
              maxLength={2}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
        </>
      ) : (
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
      )}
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
  categories,
  defaultAccountId,
}: {
  accounts: AccountRow[];
  /** Todos los rubros (incluye archivados: sus nombres se muestran en la fila). */
  categories: Category[];
  defaultAccountId: string | null;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const allowedNames = (a: AccountRow) =>
    a.allowedCategoryIds
      .map((id) => categoryName.get(id))
      .filter((n): n is string => n !== undefined)
      .sort((x, y) => x.localeCompare(y, "es"))
      .join(", ");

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
            categories={categories}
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
            {TYPE_LABEL[a.type] ?? a.type}
            {a.type === "voucher" && a.allowedCategoryIds.length > 0 && ` · ${allowedNames(a)}`}
            {a.type === "voucher"
              ? ` · ${a.monthlyLabel} al mes · renueva el día ${a.renewal_day}`
              : ` · ${a.balanceLabel}`}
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
              categories={categories}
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
