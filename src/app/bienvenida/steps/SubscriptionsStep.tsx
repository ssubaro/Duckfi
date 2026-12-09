"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Window } from "@/components/ui/Window";
import { SUBSCRIPTION_SUGGESTIONS } from "@/lib/domain/welcome";
import { Field, FIELD_INPUT, FormError } from "../../(app)/ajustes/catalog-ui";
import { savePayment } from "../../(app)/ajustes/pagos/actions";
import { AccountSelect, AmountField, CategorySelect, DayField, StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

const GENERIC_ERROR = "No se pudo guardar. Intenta de nuevo.";
const UNSAVED_ERROR = "Tienes una suscripción sin guardar. Guárdala o descártala.";

const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center border-2 border-(--line) bg-(--surface) px-3 text-sm font-bold text-(--ink) disabled:cursor-not-allowed disabled:opacity-60";

interface Added {
  name: string;
  day: number;
}

/** Paso 4: suscripciones. Se guardan en modo automático (decisión 7 del plan). */
export function SubscriptionsStep({
  accounts,
  expenseCategories,
  defaultCategoryId,
}: {
  accounts: { id: string; name: string }[];
  expenseCategories: { id: string; name: string }[];
  defaultCategoryId: string | null;
}) {
  const { next, pending: wizardPending } = useWelcome();
  const initialAccount = accounts[0]?.id ?? "";
  const initialCategory = defaultCategoryId ?? expenseCategories[0]?.id ?? "";

  const [formOpen, setFormOpen] = useState(true);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [accountId, setAccountId] = useState(initialAccount);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [added, setAdded] = useState<Added[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const busy = useRef(false);
  const uid = useId();

  const dirty = name.trim() !== "" || amount.trim() !== "";
  const disabled = saving || wizardPending;
  const addedNames = new Set(added.map((a) => a.name.toLowerCase()));
  const chips = SUBSCRIPTION_SUGGESTIONS.filter((s) => !addedNames.has(s.toLowerCase()));

  function resetForm() {
    setName("");
    setAmount("");
    setDay("");
    setAccountId(initialAccount);
    setCategoryId(initialCategory);
    setError(null);
    setUnsaved(false);
  }

  function pickChip(suggestion: string) {
    setFormOpen(true);
    setName(suggestion);
    setUnsaved(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    setUnsaved(false);
    try {
      const dayNumber = /^\d{1,2}$/.test(day.trim()) ? Number(day.trim()) : null;
      const result = await savePayment(null, {
        type: "subscription",
        kind: "expense",
        name,
        amount,
        days: dayNumber === null ? [] : [dayNumber],
        mode: "auto",
        accountId,
        categoryId,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setAdded((list) => [...list, { name: name.trim(), day: dayNumber ?? 0 }]);
      resetForm();
      setFormOpen(false);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function done() {
    if (formOpen && dirty) {
      setUnsaved(true);
      return;
    }
    void next();
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base font-semibold">¿Pagas alguna suscripción?</p>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={`Agregar ${s}`}
              disabled={disabled}
              onClick={() => pickChip(s)}
              className={CHIP}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {added.length > 0 && (
        <Window title="Ya agregadas" collapsible={false}>
          <ul className="flex flex-col gap-1">
            {added.map((a, i) => (
              <li
                key={`${a.name}-${i}`}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="font-semibold">{a.name}</span>
                <span className="text-(--muted)">{`Día ${a.day}`}</span>
              </li>
            ))}
          </ul>
        </Window>
      )}
      {formOpen ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3" noValidate>
          <Field label="Nombre" htmlFor={`${uid}-name`}>
            <input
              id={`${uid}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={disabled}
              maxLength={60}
              autoComplete="off"
              className={FIELD_INPUT}
            />
          </Field>
          <AmountField
            label="Monto"
            value={amount}
            onChange={setAmount}
            placeholder="199"
            disabled={disabled}
          />
          <DayField label="Día de cobro" value={day} onChange={setDay} disabled={disabled} />
          <AccountSelect
            label="Cuenta"
            value={accountId}
            onChange={setAccountId}
            accounts={accounts}
            disabled={disabled}
          />
          <CategorySelect
            label="Rubro"
            value={categoryId}
            onChange={setCategoryId}
            categories={expenseCategories}
            disabled={disabled}
          />
          <FormError message={error} />
          <StepButton type="submit" disabled={disabled}>
            GUARDAR
          </StepButton>
        </form>
      ) : (
        <StepButton
          variant="secondary"
          disabled={disabled}
          onClick={() => {
            resetForm();
            setFormOpen(true);
          }}
        >
          + OTRA
        </StepButton>
      )}
      {unsaved && (
        <div className="flex flex-col gap-2">
          <FormError message={UNSAVED_ERROR} />
          <StepButton variant="secondary" disabled={disabled} onClick={resetForm}>
            DESCARTAR
          </StepButton>
        </div>
      )}
      <StepButton variant={formOpen ? "secondary" : "primary"} disabled={disabled} onClick={done}>
        LISTO
      </StepButton>
    </div>
  );
}
