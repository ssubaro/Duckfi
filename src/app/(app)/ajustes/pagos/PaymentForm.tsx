"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/data/catalog";
import type { PaymentKind, PaymentMode, PaymentStatus, PaymentType } from "@/lib/domain/scheduled";
import { ACTION_BUTTON, Field, FIELD_INPUT, FormError, PRIMARY_BUTTON } from "../catalog-ui";

/**
 * Pago tal como lo manda la página. En modo privado `amountCents` y `installment.totalCents`
 * son null (no viajan al cliente) y la fila usa `amountLabel` ("$■■■■"), formateado en el servidor.
 */
export interface PaymentItem {
  id: string;
  name: string;
  kind: PaymentKind;
  type: PaymentType;
  mode: PaymentMode;
  status: PaymentStatus;
  days: number[];
  accountId: string;
  categoryId: string;
  /** Cobros ya anotados: con alguno el pago no se puede borrar, solo cancelar. */
  paidCount: number;
  subtitle: string;
  amountLabel: string;
  amountCents: number | null;
  installment: { total: number; paidBefore: number; totalCents: number | null } | null;
}

export interface PaymentAccount {
  id: string;
  name: string;
  type: string;
  archived: boolean;
  allowedCategoryIds: string[];
}

/** Texto del aviso MSI (spec §3 "Aviso MSI"): el "Ojo:" va en negritas. */
export function MsiNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`border-2 border-dashed border-(--line) p-2 text-xs leading-snug ${className}`}>
      <strong>Ojo:</strong> tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el
      total de la compra aunque aquí solo cuente el pago de cada mes.
    </p>
  );
}

type Schedule = "quincena" | "month" | "other";

const TYPE_OPTIONS: { value: PaymentType; label: string }[] = [
  { value: "salary", label: "Sueldo" },
  { value: "subscription", label: "Suscripción" },
  { value: "installment", label: "MSI" },
  { value: "other", label: "Otro" },
];
const KIND_OPTIONS: { value: PaymentKind; label: string }[] = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
];
const SCHEDULE_OPTIONS: { value: Schedule; label: string }[] = [
  { value: "quincena", label: "Cada quincena (15 y último)" },
  { value: "month", label: "Una vez al mes" },
  { value: "other", label: "Otros días" },
];
const MODE_OPTIONS: { value: PaymentMode; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "auto", label: "Automático" },
];

const CHOICE =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--line) px-3 font-mono text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-60";

/** Grupo de opciones (radio) con botones ≥ 44 px; admite `disabled` (Segmented no lo trae). */
function Choice<T extends string>({
  name,
  options,
  value,
  onChange,
  disabled = false,
}: {
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`${CHOICE} ${on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function centsToInput(cents: number): string {
  const rest = cents % 100;
  return `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

function scheduleOf(days: readonly number[]): Schedule {
  if (days.length === 2 && days[0] === 15 && days[1] === 31) return "quincena";
  return days.length === 2 ? "other" : "month";
}

function kindOf(type: PaymentType, other: PaymentKind): PaymentKind {
  if (type === "salary") return "income";
  if (type === "other") return other;
  return "expense";
}

/** Texto del campo → número, o null si está vacío o no es entero (la validación del servidor decide). */
function dayOf(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

export interface PaymentFormInput {
  type: PaymentType;
  kind: PaymentKind;
  name: string;
  amount: string;
  days: number[];
  mode: PaymentMode;
  accountId: string;
  categoryId: string;
  installments?: { months: number; alreadyPaid: number; total: string };
}

export function PaymentForm({
  initial,
  accounts,
  categories,
  idPrefix,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: PaymentItem;
  accounts: PaymentAccount[];
  categories: Category[];
  idPrefix: string;
  submitLabel: string;
  onSubmit: (input: PaymentFormInput) => Promise<ActionResult>;
  onCancel: () => void;
}) {
  const editing = initial !== undefined;
  const [type, setType] = useState<PaymentType>(initial?.type ?? "subscription");
  const [otherKind, setOtherKind] = useState<PaymentKind>(initial?.kind ?? "expense");
  const [name, setName] = useState(initial?.name ?? "");
  // Editar en modo privado: el monto no llegó; el campo queda vacío y hay que reescribirlo.
  const [amountHidden] = useState(() => initial !== undefined && initial.amountCents === null);
  const [amount, setAmount] = useState(
    initial?.amountCents != null && initial.type !== "installment"
      ? centsToInput(initial.amountCents)
      : "",
  );
  const [schedule, setSchedule] = useState<Schedule>(scheduleOf(initial?.days ?? []));
  const [day1, setDay1] = useState(String(initial?.days[0] ?? 1));
  const [day2, setDay2] = useState(String(initial?.days[1] ?? 15));
  const [mode, setMode] = useState<PaymentMode>(initial?.mode ?? "manual");
  const [accountId, setAccountId] = useState(initial?.accountId ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [total, setTotal] = useState(
    initial?.installment?.totalCents != null ? centsToInput(initial.installment.totalCents) : "",
  );
  const [months, setMonths] = useState(
    initial?.installment ? String(initial.installment.total) : "",
  );
  const [alreadyPaid, setAlreadyPaid] = useState(
    initial?.installment ? String(initial.installment.paidBefore) : "0",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isMsi = type === "installment";
  const kind = kindOf(type, otherKind);
  const effectiveSchedule: Schedule = isMsi ? "month" : schedule;

  const account = accounts.find((a) => a.id === accountId);
  const accountChoices = accounts.filter((a) => !a.archived || a.id === initial?.accountId);
  const categoryChoices = categories.filter(
    (c) =>
      c.kind === kind &&
      (!c.archived || c.id === initial?.categoryId) &&
      (account?.type !== "voucher" || account.allowedCategoryIds.includes(c.id)),
  );
  // Si el rubro elegido ya no cuadra (cambió el tipo o la cuenta), no se manda a ciegas.
  const categoryValue = categoryChoices.some((c) => c.id === categoryId) ? categoryId : "";

  function changeType(next: PaymentType) {
    setType(next);
    // El sueldo suele caer cada quincena: se propone, y se puede cambiar.
    if (next === "salary") setSchedule("quincena");
    else if (type === "salary" && schedule === "quincena") setSchedule("month");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const days =
      effectiveSchedule === "quincena"
        ? [15, 31]
        : [dayOf(day1), ...(effectiveSchedule === "other" ? [dayOf(day2)] : [])].filter(
            (d): d is number => d !== null,
          );
    startTransition(async () => {
      const result = await onSubmit({
        type,
        kind,
        name,
        amount: isMsi ? "" : amount,
        days,
        mode,
        accountId,
        categoryId: categoryValue,
        ...(isMsi && {
          installments: {
            months: Number(months),
            alreadyPaid: alreadyPaid.trim() === "" ? 0 : Number(alreadyPaid),
            // Editar un MSI no cambia el total (la RPC lo ignora); en modo privado no llegó, y el
            // esquema pide un texto válido, así que va "1" de relleno.
            total: editing && total === "" ? "1" : total,
          },
        }),
      });
      if (result.ok) onCancel();
      else setError(result.error);
    });
  }

  const id = (suffix: string) => `${idPrefix}-${suffix}`;
  const lockedHint = editing ? "No se puede cambiar al editar." : undefined;
  let msiFields: ReactNode = null;
  if (isMsi) {
    msiFields = (
      <>
        <Field label="Total de la compra" htmlFor={id("total")} hint={lockedHint}>
          <input
            id={id("total")}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            disabled={editing}
            placeholder={editing && total === "" ? "Oculto en modo privado" : "Ej. 12,000"}
            inputMode="decimal"
            autoComplete="off"
            className={FIELD_INPUT}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Meses" htmlFor={id("months")}>
            <input
              id={id("months")}
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              disabled={editing}
              placeholder="Ej. 12"
              inputMode="numeric"
              maxLength={2}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
          <Field label="Pagos ya hechos" htmlFor={id("paid")}>
            <input
              id={id("paid")}
              value={alreadyPaid}
              onChange={(e) => setAlreadyPaid(e.target.value)}
              disabled={editing}
              inputMode="numeric"
              maxLength={2}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
        </div>
        <MsiNotice />
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      {editing && (
        <p className="text-xs font-semibold text-(--muted)">Los cambios aplican desde mañana</p>
      )}
      <Field label="Tipo">
        <Choice
          name="Tipo"
          options={TYPE_OPTIONS}
          value={type}
          onChange={changeType}
          disabled={editing}
        />
      </Field>
      {type === "other" && (
        <Field label="Es un">
          <Choice
            name="Es un"
            options={KIND_OPTIONS}
            value={otherKind}
            onChange={setOtherKind}
            disabled={editing}
          />
        </Field>
      )}
      <Field label="Nombre" htmlFor={id("name")}>
        <input
          id={id("name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      {msiFields}
      {!isMsi && (
        <Field label="Monto" htmlFor={id("amount")}>
          <input
            id={id("amount")}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={amountHidden ? "Oculto en modo privado" : "Ej. 199"}
            inputMode="decimal"
            autoComplete="off"
            className={FIELD_INPUT}
          />
        </Field>
      )}
      {!isMsi && (
        <Field label="Cuándo">
          <Choice
            name="Cuándo"
            options={SCHEDULE_OPTIONS}
            value={schedule}
            onChange={setSchedule}
          />
        </Field>
      )}
      {effectiveSchedule !== "quincena" && (
        <div className="grid grid-cols-2 gap-2">
          <Field
            label="Día del mes"
            htmlFor={id("day1")}
            hint={isMsi ? "Del 1 al 31; en meses cortos cae el último día." : undefined}
          >
            <input
              id={id("day1")}
              value={day1}
              onChange={(e) => setDay1(e.target.value)}
              inputMode="numeric"
              maxLength={2}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
          {effectiveSchedule === "other" && (
            <Field label="Segundo día" htmlFor={id("day2")}>
              <input
                id={id("day2")}
                value={day2}
                onChange={(e) => setDay2(e.target.value)}
                inputMode="numeric"
                maxLength={2}
                autoComplete="off"
                className={FIELD_INPUT}
              />
            </Field>
          )}
        </div>
      )}
      <Field
        label="Cómo se anota"
        hint={
          mode === "auto"
            ? "Se anota solo el día del cobro."
            : "Te avisamos en Inicio y tú confirmas con YA LO PAGUÉ."
        }
      >
        <Choice name="Cómo se anota" options={MODE_OPTIONS} value={mode} onChange={setMode} />
      </Field>
      <Field label="Cuenta" htmlFor={id("account")}>
        <select
          id={id("account")}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className={FIELD_INPUT}
        >
          <option value="">Elige una cuenta</option>
          {accountChoices.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label="Rubro"
        htmlFor={id("category")}
        hint={account?.type === "voucher" ? "Vales solo acepta los rubros permitidos." : undefined}
      >
        <select
          id={id("category")}
          value={categoryValue}
          onChange={(e) => setCategoryId(e.target.value)}
          className={FIELD_INPUT}
        >
          <option value="">Elige un rubro</option>
          {categoryChoices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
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
