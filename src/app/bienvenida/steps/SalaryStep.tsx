"use client";

import { useState } from "react";
import { formatMXN, parseAmountToCents } from "@/lib/domain/money";
import { Field, FIELD_INPUT, FormError } from "../../(app)/ajustes/catalog-ui";
import { savePayment } from "../../(app)/ajustes/pagos/actions";
import { ensureWelcomeAccount } from "../actions";
import { AccountSelect, AmountField, DayField, StepButton } from "../fields";
import { useWelcome } from "../useWelcome";
import { SavedStep } from "./SavedStep";

type Schedule = "quincena" | "month" | "other";
type Mode = "auto" | "manual";

const NEW_DEBIT = "__new_debit__";
const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const DAY_ERROR = "Escribe un día del 1 al 31";

const SCHEDULES: { value: Schedule; label: string }[] = [
  { value: "quincena", label: "Cada quincena (15 y último)" },
  { value: "month", label: "Una vez al mes" },
  { value: "other", label: "Otros días" },
];
const MODES: { value: Mode; label: string }[] = [
  { value: "auto", label: "Automático" },
  { value: "manual", label: "Manual" },
];

const CHOICE =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--line) px-3 font-mono text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-60";

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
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
    </div>
  );
}

/** Cómo se dice cada pago en el resumen. */
const PER_PAYMENT: Record<Schedule, string> = {
  quincena: "cada quincena",
  month: "cada mes",
  other: "en cada pago",
};

/** Sueldo mensual → centavos por pago (la mitad si hay dos pagos al mes), o null si no es un monto. */
function perPaymentCents(monthly: string, schedule: Schedule): number | null {
  const cents = parseAmountToCents(monthly);
  if (cents === null) return null;
  return schedule === "month" ? cents : Math.floor(cents / 2);
}

/** Texto del campo → día entero 1–31, o null. */
function toDay(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 31 ? n : null;
}

/** Paso 1: sueldo como pago programado automático (ingreso) en la cuenta elegida. */
export function SalaryStep({
  accounts,
  incomeCategoryId,
  alreadySaved = false,
}: {
  accounts: { id: string; name: string }[];
  incomeCategoryId: string | null;
  /** Ya hay un sueldo registrado (recargó entre guardar y avanzar). */
  alreadySaved?: boolean;
}) {
  const { next, pending } = useWelcome();
  const [amount, setAmount] = useState("");
  const [schedule, setSchedule] = useState<Schedule>("quincena");
  const [day, setDay] = useState("");
  const [dayB, setDayB] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? NEW_DEBIT);
  const [newName, setNewName] = useState("");
  const [mode, setMode] = useState<Mode>("auto");
  const [saved, setSaved] = useState(alreadySaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disabled = busy || pending;
  const isNew = accountId === NEW_DEBIT;
  const perPayment = perPaymentCents(amount, schedule);

  function daysOf(): number[] | null {
    if (schedule === "quincena") return [15, 31];
    const a = toDay(day);
    if (a === null) return null;
    if (schedule === "month") return [a];
    const b = toDay(dayB);
    return b === null ? null : [a, b];
  }

  async function save() {
    if (disabled || !incomeCategoryId) return;
    const days = daysOf();
    if (!days) {
      setError(DAY_ERROR);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let targetAccount = accountId;
      if (isNew) {
        const account = await ensureWelcomeAccount({ name: newName, type: "debit" });
        if (!account.ok) {
          setError(account.error);
          return;
        }
        targetAccount = account.accountId;
      }
      const result = await savePayment(null, {
        type: "salary",
        kind: "income",
        name: "Sueldo",
        // Un monto inválido viaja tal cual: la validación de la acción da el mensaje.
        amount: perPayment === null ? amount : (perPayment / 100).toFixed(2),
        days,
        mode,
        accountId: targetAccount,
        categoryId: incomeCategoryId,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      await next();
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <SavedStep message="Tu sueldo ya quedó registrado. Lo puedes cambiar después en Ajustes › Pagos programados." />
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="text-sm text-(--muted)">
        Anota tu sueldo una vez y Duckfi lo registra cada vez que te toque.
      </p>
      <AmountField
        label="¿Cuánto ganas al mes?"
        hint="Lo que te depositan en total, ya con descuentos"
        value={amount}
        onChange={setAmount}
        placeholder="17,400"
        disabled={disabled}
      />
      <Choice
        label="¿Cada cuándo te pagan?"
        options={SCHEDULES}
        value={schedule}
        onChange={setSchedule}
        disabled={disabled}
      />
      {perPayment !== null && (
        <p role="status" className="text-sm font-semibold">
          {`Se anotan ${formatMXN(perPayment)} ${PER_PAYMENT[schedule]}`}
        </p>
      )}
      {schedule === "month" && (
        <DayField label="Día del mes" value={day} onChange={setDay} disabled={disabled} />
      )}
      {schedule === "other" && (
        <div className="grid grid-cols-2 gap-2">
          <DayField label="Primer día" value={day} onChange={setDay} disabled={disabled} />
          <DayField label="Segundo día" value={dayB} onChange={setDayB} disabled={disabled} />
        </div>
      )}
      <AccountSelect
        label="Cuenta donde cae"
        value={accountId}
        onChange={setAccountId}
        accounts={accounts}
        extraOptions={[{ value: NEW_DEBIT, label: "+ Cuenta de débito nueva" }]}
        disabled={disabled}
      />
      {isNew && (
        <Field label="Nombre de la cuenta" htmlFor="welcome-salary-account">
          <input
            id="welcome-salary-account"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ej. Débito principal"
            maxLength={60}
            disabled={disabled}
            autoComplete="off"
            className={FIELD_INPUT}
          />
        </Field>
      )}
      <Choice
        label="Cómo se anota"
        options={MODES}
        value={mode}
        onChange={setMode}
        disabled={disabled}
      />
      <p className="text-xs text-(--muted)">El primer pago se anota en su próxima fecha</p>
      {!incomeCategoryId && (
        <p className="text-sm font-semibold text-(--warn)">
          Primero crea un rubro de ingreso en Ajustes
        </p>
      )}
      <FormError message={error} />
      <StepButton type="submit" disabled={disabled || !incomeCategoryId}>
        GUARDAR SUELDO
      </StepButton>
    </form>
  );
}
