"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { PixelNumber } from "@/components/ui/PixelNumber";
import { Segmented } from "@/components/ui/Segmented";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/data/catalog";
import type { FormAccount } from "@/lib/data/form-account";
import { formatMXN } from "@/lib/domain/money";
import { toDateTimeLocalInput, todayLocal } from "@/lib/domain/period";
import { AmountKeypad, draftToCents } from "./AmountKeypad";

type Kind = "expense" | "income";
type FormState = ActionResult | null;

export interface TransactionInitial {
  id: string;
  kind: Kind;
  /** Texto del monto como en el teclado ("145.5"). */
  amount: string;
  /** `YYYY-MM-DDTHH:mm`, hora de CDMX. */
  occurredAt: string;
  accountId: string;
  categoryId: string;
  note: string;
}

export interface TransactionFormProps {
  categories: Category[];
  accounts: FormAccount[];
  defaultAccountId: string | null;
  initial?: TransactionInitial;
  /** Hora de captura por defecto (`YYYY-MM-DDTHH:mm`, CDMX); la fija el servidor. */
  defaultOccurredAt?: string;
  closedPeriodWarning?: boolean;
  closeHref?: string;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** Solo al editar: borra el movimiento (en dos pasos en la UI). */
  onDelete?: () => Promise<FormState | void>;
}

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: "expense", label: "GASTO" },
  { value: "income", label: "INGRESO" },
];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function dateLabel(value: string): string {
  const [date = "", time = ""] = value.split("T");
  if (date === todayLocal()) return `Hoy · ${time}`;
  const [, month = "1", day = "1"] = date.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]} · ${time}`;
}

function amountSize(display: string): string {
  if (display.length <= 7) return "text-[58px]!";
  if (display.length <= 9) return "text-[46px]!";
  return "text-[36px]!";
}

const SETUP_LINK =
  "flex h-11 flex-1 items-center justify-center border-2 border-(--line) bg-(--accent) px-3 text-sm font-bold text-(--on-accent) shadow-[3px_3px_0_0_var(--shadow)]";

function SetupNeeded({
  kind,
  categories,
  accounts,
}: {
  kind: Kind;
  categories: boolean;
  accounts: boolean;
}) {
  const missing = [
    categories && `un rubro de ${kind === "expense" ? "gasto" : "ingreso"}`,
    accounts && "una cuenta",
  ].filter(Boolean);
  return (
    <div
      role="status"
      className="flex flex-col gap-2.5 border-2 border-(--line) bg-(--surface) p-3 shadow-[4px_4px_0_0_var(--shadow)]"
    >
      <p className="text-sm font-semibold text-(--ink)">
        Para registrar un movimiento necesitas {missing.join(" y ")}.
      </p>
      <div className="flex gap-2">
        {categories && (
          <Link href="/ajustes/rubros" className={SETUP_LINK}>
            Crear rubros
          </Link>
        )}
        {accounts && (
          <Link href="/ajustes/cuentas" className={SETUP_LINK}>
            Crear cuentas
          </Link>
        )}
      </div>
    </div>
  );
}

function TransactionFormBody({
  categories,
  accounts,
  defaultAccountId,
  initial,
  defaultOccurredAt,
  closedPeriodWarning,
  closeHref = "/",
  action,
  onDelete,
}: TransactionFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [deleting, startDelete] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [kind, setKind] = useState<Kind>(initial?.kind ?? "expense");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [occurredAt, setOccurredAt] = useState(
    () =>
      initial?.occurredAt ?? defaultOccurredAt ?? toDateTimeLocalInput(new Date().toISOString()),
  );
  const [pickingDate, setPickingDate] = useState(false);
  const [accountId, setAccountId] = useState(
    initial?.accountId ?? defaultAccountId ?? accounts[0]?.id ?? "",
  );
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");

  // Rubros del tipo elegido, sin archivados; al editar se conserva el actual aunque esté archivado.
  const selectedAccount = accounts.find((a) => a.id === accountId) ?? accounts[0];
  // Con cuenta Vales y GASTO, solo los rubros permitidos de esa cuenta.
  const allowedIds =
    selectedAccount?.type === "voucher" && kind === "expense"
      ? new Set(selectedAccount.allowedCategoryIds)
      : null;
  const visibleCategories = categories.filter(
    (c) =>
      c.kind === kind &&
      (!c.archived || c.id === initial?.categoryId) &&
      (allowedIds === null || allowedIds.has(c.id) || c.id === initial?.categoryId),
  );
  const selectedCategory =
    visibleCategories.find((c) => c.id === categoryId) ?? visibleCategories[0];

  const [units = "", fraction] = amount.split(".");
  const unitCents = draftToCents(units);
  const suffix = fraction === undefined ? "" : `.${fraction}`;
  const sign = kind === "expense" ? "−" : "+";
  const tone = kind === "expense" ? "default" : "up";
  const size = amountSize(`${sign}${formatMXN(unitCents)}${suffix}`);

  // Primer uso: sin rubros del tipo o sin cuentas no se puede guardar; se ofrece la salida.
  const missingCategories = visibleCategories.length === 0;
  const missingAccounts = accounts.length === 0;
  const needsSetup = missingCategories || missingAccounts;

  const canSave = Boolean(selectedCategory && selectedAccount) && !pending;
  const saveLabel =
    selectedCategory && selectedAccount
      ? `GUARDAR EN ${selectedCategory.name.toUpperCase()} · ${selectedAccount.name.toUpperCase()}`
      : "GUARDAR";

  function confirmDelete() {
    if (!onDelete) return;
    setDeleteError(null);
    startDelete(async () => {
      const result = await onDelete();
      if (result && !result.ok) {
        setDeleteError(result.error);
        setConfirming(false);
      }
    });
  }

  const error = state && !state.ok ? state.error : (deleteError ?? null);

  return (
    <form
      action={formAction}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-2.5 px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] pb-[calc(max(env(safe-area-inset-bottom),34px)+0.5rem)]"
    >
      <h1 className="sr-only">{initial ? "Editar movimiento" : "Nuevo movimiento"}</h1>

      <div className="flex items-center justify-between">
        <IconButton label="Cerrar" shape="square" href={closeHref}>
          <span aria-hidden="true" className="text-xl leading-none font-bold">
            ×
          </span>
        </IconButton>
        <Segmented
          name="Tipo de movimiento"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(next) => {
            setKind(next);
            setCategoryId("");
          }}
        />
        <span aria-hidden="true" className="w-11" />
      </div>

      <div className="flex flex-col items-center gap-1 py-1.5">
        <div
          data-testid="amount-display"
          className={`font-pixel flex items-baseline leading-none tabular-nums ${
            kind === "income" ? "text-(--up)" : "text-(--ink)"
          }`}
        >
          <span className={size}>{sign}</span>
          {/* PixelNumber nunca se oculta aquí: el monto de captura siempre se ve (spec §15). */}
          <PixelNumber cents={unitCents} tone={tone} className={`${size} leading-none!`} />
          {suffix && <span className={size}>{suffix}</span>}
        </div>
        <span className="text-xs text-(--muted)">
          Los montos se ven aquí aunque el modo privado esté activo
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={pickingDate}
          onClick={() => setPickingDate((v) => !v)}
          className="h-11 min-w-32 flex-1 cursor-pointer border-2 border-(--line) bg-(--surface) text-[13px] font-semibold text-(--ink)"
        >
          {dateLabel(occurredAt)} ▾
        </button>
        {accounts.map((a) => {
          const on = a.id === selectedAccount?.id;
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setAccountId(a.id);
                // Una cuenta Vales no admite el rubro elegido: se limpia la selección.
                if (
                  kind === "expense" &&
                  a.type === "voucher" &&
                  !a.allowedCategoryIds.includes(categoryId)
                ) {
                  setCategoryId("");
                }
              }}
              className={`h-11 max-w-40 cursor-pointer truncate border-2 border-(--line) px-2.5 text-xs font-semibold ${
                on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"
              }`}
            >
              {a.name}
            </button>
          );
        })}
      </div>
      {pickingDate && (
        <input
          type="datetime-local"
          aria-label="Fecha y hora"
          value={occurredAt}
          onChange={(e) => e.target.value && setOccurredAt(e.target.value)}
          className="h-11 border-2 border-(--line) bg-(--surface) px-3 text-base text-(--ink)"
        />
      )}

      <section
        aria-label="rubro.sel"
        className="border-2 border-(--line) bg-(--surface) shadow-[4px_4px_0_0_var(--shadow)]"
      >
        <div
          aria-hidden="true"
          className="flex h-8 items-center border-b-2 border-(--line) bg-(--bar-primary) px-2 font-mono text-xs font-bold text-(--bar-primary-ink)"
        >
          rubro.sel
        </div>
        <div className="grid grid-cols-4 gap-1.5 p-2">
          {visibleCategories.map((c) => {
            const on = c.id === selectedCategory?.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCategoryId(c.id)}
                className={`flex h-11 min-w-0 cursor-pointer flex-col items-center justify-center gap-[3px] border-2 border-(--line) px-0.5 text-[11px] font-bold ${
                  on ? "bg-(--accent) text-(--on-accent)" : "bg-(--surface) text-(--ink)"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 border border-(--line)"
                  style={{ background: `var(--cat-${c.color_index})` }}
                />
                <span className="max-w-full truncate">{c.name}</span>
              </button>
            );
          })}
          {visibleCategories.length === 0 && (
            <p className="col-span-4 text-sm text-(--muted)">No hay rubros de este tipo.</p>
          )}
        </div>
      </section>

      <label className="flex h-11 items-center gap-2 border-2 border-(--line) bg-(--surface) px-3">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
          className="shrink-0 text-(--muted)"
        >
          <path d="M4 20h4L19 9l-4-4L4 16z" />
        </svg>
        <input
          type="text"
          name="note"
          aria-label="Nota"
          placeholder="Nota (opcional)"
          maxLength={280}
          defaultValue={initial?.note ?? ""}
          className="w-full bg-transparent text-base text-(--ink) outline-0 placeholder:text-(--muted)"
        />
      </label>

      {closedPeriodWarning && (
        <p
          role="status"
          className="border-2 border-(--warn) bg-(--surface) px-3 py-2 text-xs font-bold text-(--warn)"
        >
          Este periodo está cerrado. Los cambios modifican su resultado.
        </p>
      )}

      <div role="alert" className="text-sm font-bold text-(--warn) empty:hidden">
        {error}
      </div>

      <div className="mt-auto flex flex-col gap-2.5 pt-1">
        {needsSetup ? (
          <SetupNeeded kind={kind} categories={missingCategories} accounts={missingAccounts} />
        ) : (
          <>
            <AmountKeypad value={amount} onChange={setAmount} />

            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="amount" value={amount.replace(/\.$/, "")} />
            <input type="hidden" name="occurredAt" value={occurredAt} />
            <input type="hidden" name="accountId" value={selectedAccount?.id ?? ""} />
            <input type="hidden" name="categoryId" value={selectedCategory?.id ?? ""} />

            <button
              type="submit"
              disabled={!canSave}
              className="h-14 cursor-pointer truncate border-2 border-(--line) bg-(--accent) px-3 text-[15px] font-bold text-(--on-accent) shadow-[3px_3px_0_0_var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "GUARDANDO…" : saveLabel}
            </button>
          </>
        )}

        {onDelete &&
          (confirming ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="h-11 flex-1 cursor-pointer border-2 border-(--warn) bg-(--surface) text-sm font-bold text-(--warn) disabled:opacity-60"
              >
                Confirmar borrado
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className="h-11 cursor-pointer border-2 border-(--line) bg-(--surface) px-4 text-sm font-bold text-(--ink)"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="h-11 cursor-pointer border-2 border-(--line) bg-(--surface) text-sm font-bold text-(--warn)"
            >
              Borrar
            </button>
          ))}
      </div>
    </form>
  );
}

/**
 * Con cacheComponents, Next conserva la pantalla anterior oculta (Activity) con su estado.
 * Al ocultarse corre la limpieza del efecto y cambia la key: el formulario se remonta limpio
 * (monto, nota, rubro, cuenta, fecha y error de la acción), así un movimiento nuevo no hereda
 * nada del anterior.
 */
export function TransactionForm(props: TransactionFormProps) {
  const [formKey, setFormKey] = useState(0);
  useEffect(() => () => setFormKey((k) => k + 1), []);
  return (
    <TransactionFormBody
      key={formKey}
      {...props}
      defaultOccurredAt={formKey === 0 ? props.defaultOccurredAt : undefined}
    />
  );
}
