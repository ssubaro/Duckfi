"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Window } from "@/components/ui/Window";
import { Field, FIELD_INPUT, FormError } from "../../(app)/ajustes/catalog-ui";
import { MsiNotice } from "../../(app)/ajustes/pagos/PaymentForm";
import { savePayment } from "../../(app)/ajustes/pagos/actions";
import { ensureWelcomeAccount } from "../actions";
import { AccountSelect, AmountField, CategorySelect, DayField, StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

const NEW_CARD = "__new_card__";
const NEW_CARD_NAME = "Tarjeta de crédito";
const GENERIC_ERROR = "No se pudo guardar. Intenta de nuevo.";
const UNSAVED_ERROR = "Tienes una compra sin guardar. Guárdala o descártala.";

interface Added {
  name: string;
  paymentNumber: number;
  months: number;
}

/** Paso 3: compras a meses sin intereses. Se guardan en modo automático (decisión 7 del plan). */
export function InstallmentsStep({
  accounts,
  expenseCategories,
  defaultCategoryId,
}: {
  accounts: { id: string; name: string; type: string }[];
  expenseCategories: { id: string; name: string }[];
  defaultCategoryId: string | null;
}) {
  const { next, skip, pending: wizardPending } = useWelcome();
  const cards = accounts.filter((a) => a.type !== "voucher");
  const needsNewCard = !cards.some((a) => a.type === "credit");
  const extraOptions = needsNewCard ? [{ value: NEW_CARD, label: `${NEW_CARD_NAME} (nueva)` }] : [];
  const initialAccount =
    cards.find((a) => a.type === "credit")?.id ?? (needsNewCard ? NEW_CARD : (cards[0]?.id ?? ""));
  const initialCategory = defaultCategoryId ?? expenseCategories[0]?.id ?? "";

  const [asked, setAsked] = useState(false);
  const [formOpen, setFormOpen] = useState(true);
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [months, setMonths] = useState("12");
  const [paid, setPaid] = useState("0");
  const [day, setDay] = useState("");
  const [accountId, setAccountId] = useState(initialAccount);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [added, setAdded] = useState<Added[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  // La tarjeta nueva se crea una sola vez; el ref también frena el doble toque.
  const newCardId = useRef<string | null>(null);
  const busy = useRef(false);
  const uid = useId();

  const dirty = name.trim() !== "" || total.trim() !== "";
  const disabled = saving || wizardPending;

  function resetForm() {
    setName("");
    setTotal("");
    setMonths("12");
    setPaid("0");
    setDay("");
    setAccountId(newCardId.current ?? initialAccount);
    setCategoryId(initialCategory);
    setError(null);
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
      let targetAccount = accountId;
      if (accountId === NEW_CARD) {
        if (newCardId.current === null) {
          const card = await ensureWelcomeAccount({ name: NEW_CARD_NAME, type: "credit" });
          if (!card.ok) {
            setError(card.error);
            return;
          }
          newCardId.current = card.accountId;
        }
        targetAccount = newCardId.current;
      }
      const monthsNumber = months.trim() === "" ? Number.NaN : Number(months);
      const paidNumber = paid.trim() === "" ? 0 : Number(paid);
      const dayNumber = /^\d{1,2}$/.test(day.trim()) ? Number(day.trim()) : null;
      const result = await savePayment(null, {
        type: "installment",
        kind: "expense",
        name,
        amount: "",
        days: dayNumber === null ? [] : [dayNumber],
        mode: "auto",
        accountId: targetAccount,
        categoryId,
        installments: { months: monthsNumber, alreadyPaid: paidNumber, total },
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setAdded((list) => [
        ...list,
        { name: name.trim(), paymentNumber: paidNumber + 1, months: monthsNumber },
      ]);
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

  if (!asked) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-base font-semibold">¿Tienes compras a meses sin intereses?</p>
        <div className="flex gap-2">
          <StepButton className="flex-1" disabled={wizardPending} onClick={() => setAsked(true)}>
            SÍ
          </StepButton>
          <StepButton
            className="flex-1"
            variant="secondary"
            disabled={wizardPending}
            onClick={() => void skip()}
          >
            NO
          </StepButton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {added.length > 0 && (
        <Window title="Ya agregadas" collapsible={false}>
          <ul className="flex flex-col gap-1">
            {added.map((a, i) => (
              <li
                key={`${a.name}-${i}`}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="font-semibold">{a.name}</span>
                <span className="text-(--muted)">{`Pago ${a.paymentNumber} de ${a.months}`}</span>
              </li>
            ))}
          </ul>
        </Window>
      )}
      {formOpen ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3" noValidate>
          <Field label="¿Qué compraste?" htmlFor={`${uid}-name`}>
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
            label="Total de la compra"
            value={total}
            onChange={setTotal}
            placeholder="12,000"
            disabled={disabled}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Meses" htmlFor={`${uid}-months`}>
              <input
                id={`${uid}-months`}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                disabled={disabled}
                inputMode="numeric"
                autoComplete="off"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Pagos ya hechos" htmlFor={`${uid}-paid`}>
              <input
                id={`${uid}-paid`}
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
                disabled={disabled}
                inputMode="numeric"
                autoComplete="off"
                className={FIELD_INPUT}
              />
            </Field>
          </div>
          <DayField label="Día de pago" value={day} onChange={setDay} disabled={disabled} />
          <AccountSelect
            label="Tarjeta"
            value={accountId}
            onChange={setAccountId}
            accounts={cards}
            extraOptions={extraOptions}
            disabled={disabled}
          />
          <CategorySelect
            label="Rubro"
            value={categoryId}
            onChange={setCategoryId}
            categories={expenseCategories}
            disabled={disabled}
          />
          <MsiNotice />
          <FormError message={error} />
          <StepButton type="submit" disabled={disabled}>
            GUARDAR COMPRA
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
          + OTRA COMPRA
        </StepButton>
      )}
      {unsaved && (
        <div className="flex flex-col gap-2">
          <FormError message={UNSAVED_ERROR} />
          <StepButton
            variant="secondary"
            disabled={disabled}
            onClick={() => {
              resetForm();
            }}
          >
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
