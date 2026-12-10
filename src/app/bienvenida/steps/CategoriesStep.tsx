"use client";

import { useState } from "react";
import { CATEGORY_COLORS } from "@/lib/domain/categories";
import {
  CATEGORY_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  MAX_EXPENSE_CATEGORIES,
  MAX_INCOME_CATEGORIES,
  PROTECTED_EXPENSE,
  normalizeTemplateNames,
  type CategoryTemplate,
  type TemplateId,
} from "@/lib/domain/welcome";
import { ADD_BUTTON, FIELD_INPUT, FormError, Swatch } from "../../(app)/ajustes/catalog-ui";
import { applyCategoryTemplate } from "../actions";
import { StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

interface Row {
  key: number;
  name: string;
  /** El rubro "Otros" de la plantilla: no se quita ni se renombra. */
  fixed: boolean;
  /** Agregado por la persona: toma el foco al aparecer. */
  added: boolean;
}

interface Draft {
  expenses: Row[];
  incomes: Row[];
}

let rowKeys = 0;

function rowsOf(names: readonly string[]): Row[] {
  return names.map((name) => ({
    key: rowKeys++,
    name,
    fixed: name === PROTECTED_EXPENSE,
    added: false,
  }));
}

function draftOf(t: CategoryTemplate): Draft {
  return { expenses: rowsOf(t.expenses), incomes: rowsOf(t.incomes) };
}

/** Paso 0: elegir la plantilla de rubros y ajustarla antes de confirmar. */
export function CategoriesStep() {
  const { next, pending } = useWelcome();
  const [templateId, setTemplateId] = useState<TemplateId>(DEFAULT_TEMPLATE_ID);
  const [draft, setDraft] = useState<Draft>(() => {
    const t = CATEGORY_TEMPLATES.find((c) => c.id === DEFAULT_TEMPLATE_ID) ?? CATEGORY_TEMPLATES[0];
    return t ? draftOf(t) : { expenses: [], incomes: [] };
  });
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checked = normalizeTemplateNames({
    expenses: draft.expenses.map((r) => r.name),
    incomes: draft.incomes.map((r) => r.name),
  });

  function choose(t: CategoryTemplate) {
    if (t.id === templateId) return;
    setTemplateId(t.id);
    setDraft(draftOf(t));
    setChanged(true);
    setError(null);
  }

  function edit(kind: keyof Draft, key: number, name: string) {
    setDraft((d) => ({ ...d, [kind]: d[kind].map((r) => (r.key === key ? { ...r, name } : r)) }));
  }

  function remove(kind: keyof Draft, key: number) {
    setDraft((d) => ({ ...d, [kind]: d[kind].filter((r) => r.key !== key) }));
  }

  function add(kind: keyof Draft) {
    const row: Row = { key: rowKeys++, name: "", fixed: false, added: true };
    setDraft((d) => ({ ...d, [kind]: [...d[kind], row] }));
  }

  async function confirm() {
    if (!checked.ok || busy || pending) return;
    setBusy(true);
    setError(null);
    try {
      const result = await applyCategoryTemplate({
        expenses: checked.expenses,
        incomes: checked.incomes,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await next();
    } catch {
      setError("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || pending;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-(--muted)">
        Elige una opción y ajústala: quita, renombra o agrega rubros. Puedes cambiarlos cuando
        quieras en Ajustes.
      </p>

      <div role="radiogroup" aria-label="Plantilla de categorías" className="flex flex-col gap-2">
        {CATEGORY_TEMPLATES.map((t) => {
          const on = t.id === templateId;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t.title}
              disabled={disabled}
              onClick={() => choose(t)}
              className={`flex min-h-11 w-full cursor-pointer flex-col items-start gap-1 border-2 border-(--line) p-3 text-left disabled:cursor-not-allowed disabled:opacity-60 ${
                on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase">{t.title}</span>
                {t.recommended && (
                  <span className="border-2 border-current px-1 font-mono text-[10px] font-bold">
                    RECOMENDADA
                  </span>
                )}
              </span>
              <span className="text-xs opacity-80">{t.audience}</span>
              <span className="flex flex-wrap gap-x-2 gap-y-1 text-xs">
                {[...t.expenses, ...t.incomes].map((name, i) => (
                  <span key={`${name}-${i}`} className="inline-flex items-center gap-1">
                    <Swatch index={i < t.expenses.length ? i : i - t.expenses.length} size={8} />
                    {name}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {changed && (
        <p className="text-xs text-(--muted)">Al cambiar de plantilla se reinician tus cambios</p>
      )}

      <fieldset className="flex flex-col gap-2" aria-label="Gastos" role="group">
        <legend className="font-mono text-xs font-bold uppercase">Gastos</legend>
        {draft.expenses.map((row, i) => {
          const fixed = row.fixed;
          return (
            <div key={row.key} className="flex items-center gap-2">
              <Swatch index={i % CATEGORY_COLORS} size={14} />
              <input
                autoFocus={row.added}
                aria-label={`Rubro de gasto ${i + 1}`}
                value={row.name}
                readOnly={fixed}
                disabled={disabled}
                maxLength={40}
                onChange={(e) => edit("expenses", row.key, e.target.value)}
                className={FIELD_INPUT}
              />
              {!fixed && (
                <button
                  type="button"
                  aria-label={`Quitar ${row.name || "rubro"}`}
                  disabled={disabled}
                  onClick={() => remove("expenses", row.key)}
                  className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center border-2 border-(--line) bg-(--surface) font-mono text-sm font-bold disabled:opacity-60"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        {draft.expenses.length < MAX_EXPENSE_CATEGORIES ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => add("expenses")}
            className={ADD_BUTTON}
          >
            + Agregar rubro de gasto
          </button>
        ) : (
          <p className="text-xs text-(--muted)">
            Llegaste a {MAX_EXPENSE_CATEGORIES} rubros. Puedes agregar más después en Ajustes.
          </p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2" aria-label="Ingresos" role="group">
        <legend className="font-mono text-xs font-bold uppercase">Ingresos</legend>
        {draft.incomes.map((row, i) => (
          <div key={row.key} className="flex items-center gap-2">
            <Swatch index={i} size={14} />
            <input
              autoFocus={row.added}
              aria-label={`Rubro de ingreso ${i + 1}`}
              value={row.name}
              disabled={disabled}
              maxLength={40}
              onChange={(e) => edit("incomes", row.key, e.target.value)}
              className={FIELD_INPUT}
            />
            {draft.incomes.length > 1 && (
              <button
                type="button"
                aria-label={`Quitar ${row.name || "rubro"}`}
                disabled={disabled}
                onClick={() => remove("incomes", row.key)}
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center border-2 border-(--line) bg-(--surface) font-mono text-sm font-bold disabled:opacity-60"
              >
                ×
              </button>
            )}
          </div>
        ))}
        {draft.incomes.length < MAX_INCOME_CATEGORIES && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => add("incomes")}
            className={ADD_BUTTON}
          >
            + Agregar rubro de ingreso
          </button>
        )}
      </fieldset>

      {!checked.ok && (
        <p role="status" className="text-sm font-semibold text-(--warn)">
          {checked.error}
        </p>
      )}
      <FormError message={error} />
      <StepButton onClick={() => void confirm()} disabled={disabled || !checked.ok}>
        CONFIRMAR
      </StepButton>
    </div>
  );
}
