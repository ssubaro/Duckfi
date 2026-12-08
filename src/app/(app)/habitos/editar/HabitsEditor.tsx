"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/data/catalog";
import type { Habit } from "@/lib/data/habits";
import {
  ACTION_BUTTON,
  ADD_BUTTON,
  Field,
  FIELD_INPUT,
  FormError,
  PRIMARY_BUTTON,
  Swatch,
} from "../../ajustes/catalog-ui";
import { createHabit, deleteHabit, setHabitActive, updateHabit } from "../actions";

const CONFIRM_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--warn) bg-(--surface) px-3 font-mono text-xs font-bold uppercase text-(--warn) disabled:cursor-not-allowed disabled:opacity-60";

const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 border-2 border-(--line) px-3 text-sm font-semibold";

const GENERIC_ERROR = "No se guardó. Intenta de nuevo.";

type HabitInput = { name: string; categoryIds: string[] };

function HabitForm({
  initial,
  categories,
  idPrefix,
  onSubmit,
  onCancel,
}: {
  initial?: Habit;
  categories: Category[];
  idPrefix: string;
  onSubmit: (input: HabitInput) => Promise<ActionResult>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [selected, setSelected] = useState<string[]>(initial?.categoryIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const groupId = useId();

  // Rubros de gasto vigentes, más los ya vinculados aunque se hayan archivado después.
  const linked = new Set(initial?.categoryIds ?? []);
  const options = categories.filter(
    (c) => c.kind === "expense" && (!c.archived || linked.has(c.id)),
  );

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await onSubmit({ name, categoryIds: selected });
        if (result.ok) onCancel();
        else setError(result.error);
      } catch {
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      <Field label="Nombre" htmlFor={`${idPrefix}-name`}>
        <input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      <div className="flex flex-col gap-1">
        <span id={`${groupId}-label`} className="text-sm font-semibold">
          Rubros vinculados
        </span>
        <div
          role="group"
          aria-labelledby={`${groupId}-label`}
          aria-describedby={`${groupId}-hint`}
          className="flex flex-wrap gap-2"
        >
          {options.length === 0 && (
            <span className="text-sm text-(--muted)">Sin rubros de gasto.</span>
          )}
          {options.map((c) => {
            const on = selected.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c.id)}
                className={`${CHIP} ${on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"}`}
              >
                <Swatch index={c.color_index} />
                {c.archived ? `${c.name} (archivado)` : c.name}
              </button>
            );
          })}
        </div>
        <span id={`${groupId}-hint`} className="text-xs text-(--muted)">
          Sirve para comparar tu gasto los días con y sin el hábito.
        </span>
      </div>
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
          GUARDAR
        </button>
        <button type="button" onClick={onCancel} className={ACTION_BUTTON}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function HabitsEditor({
  habits,
  categories,
  startNew = false,
}: {
  habits: Habit[];
  categories: Category[];
  /** Abre el alta al cargar (botón "Nuevo hábito" de /habitos). */
  startNew?: boolean;
}) {
  // "new" = alta abierta; un id = fila en edición; null = nada abierto.
  const [editing, setEditing] = useState<string | null>(startNew ? "new" : null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const byId = new Map(categories.map((c) => [c.id, c]));
  const active = habits.filter((h) => h.active);
  const archived = habits.filter((h) => !h.active);

  function run(action: () => Promise<ActionResult>) {
    setRowError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setRowError(result.error);
      } catch {
        setRowError(GENERIC_ERROR);
      }
    });
  }

  function open(id: string | null) {
    setConfirmingDelete(null);
    setEditing(id);
  }

  function renderRow(h: Habit) {
    if (editing === h.id) {
      return (
        <li key={h.id} className="border-b border-(--grid) py-3 last:border-b-0">
          <HabitForm
            initial={h}
            categories={categories}
            idPrefix={`edit-${h.id}`}
            onSubmit={(input) => updateHabit(h.id, input)}
            onCancel={() => open(null)}
          />
        </li>
      );
    }
    const linked = h.categoryIds.flatMap((id) => byId.get(id) ?? []);
    return (
      <li key={h.id} className="flex flex-col gap-2 border-b border-(--grid) py-3 last:border-b-0">
        <span className="text-sm font-semibold">{h.name}</span>
        {linked.length > 0 && (
          <ul aria-label={`Rubros de ${h.name}`} className="flex flex-wrap gap-1.5">
            {linked.map((c) => (
              <li
                key={c.id}
                className="inline-flex items-center gap-1.5 border border-(--line) px-1.5 py-0.5 text-xs"
              >
                <Swatch index={c.color_index} />
                {c.name}
              </li>
            ))}
          </ul>
        )}
        {confirmingDelete === h.id ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm">Se borran también sus registros.</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => deleteHabit(h.id))}
                className={CONFIRM_BUTTON}
              >
                Confirmar borrado
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(null)}
                className={ACTION_BUTTON}
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {h.active && (
              <button
                type="button"
                onClick={() => open(h.id)}
                aria-label={`Editar ${h.name}`}
                className={ACTION_BUTTON}
              >
                Editar
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setHabitActive(h.id, !h.active))}
              aria-label={`${h.active ? "Archivar" : "Restaurar"} ${h.name}`}
              className={ACTION_BUTTON}
            >
              {h.active ? "Archivar" : "Restaurar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setConfirmingDelete(h.id);
              }}
              aria-label={`Borrar ${h.name}`}
              className={ACTION_BUTTON}
            >
              Borrar
            </button>
          </div>
        )}
      </li>
    );
  }

  return (
    <>
      <Window title="habitos.cfg" variant="secondary">
        <div className="flex flex-col gap-3">
          {active.length === 0 ? (
            <p className="text-sm text-(--muted)">Aún no tienes hábitos activos.</p>
          ) : (
            <ul className="-mt-3">{active.map(renderRow)}</ul>
          )}
          <FormError message={rowError} />
          {editing === "new" ? (
            <HabitForm
              categories={categories}
              idPrefix="new-habit"
              onSubmit={createHabit}
              onCancel={() => open(null)}
            />
          ) : (
            <button type="button" onClick={() => open("new")} className={ADD_BUTTON}>
              + HÁBITO
            </button>
          )}
        </div>
      </Window>
      {archived.length > 0 && (
        <Window title="archivados.cfg" variant="secondary">
          <ul className="-my-3">{archived.map(renderRow)}</ul>
        </Window>
      )}
    </>
  );
}
