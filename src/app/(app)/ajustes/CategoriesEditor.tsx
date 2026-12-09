"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/data/catalog";
import { nextFreeColor } from "@/lib/domain/categories";
import { createCategory, setCategoryArchived, updateCategory } from "./actions";
import {
  ACTION_BUTTON,
  ADD_BUTTON,
  ColorPicker,
  Field,
  FIELD_INPUT,
  FormError,
  PRIMARY_BUTTON,
  Swatch,
} from "./catalog-ui";

type Kind = "income" | "expense";
const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
];

function CategoryForm({
  initial,
  usedColors,
  idPrefix,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Category;
  /** Solo en el alta: colores de los rubros activos por tipo, para proponer uno libre. */
  usedColors?: Record<Kind, number[]>;
  idPrefix: string;
  submitLabel: string;
  onSubmit: (input: { name: string; kind: Kind; colorIndex: number }) => Promise<ActionResult>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<Kind>(initial?.kind === "income" ? "income" : "expense");
  const freeColor = (k: Kind) => nextFreeColor(usedColors?.[k] ?? []);
  const [colorIndex, setColorIndex] = useState(initial?.color_index ?? freeColor(kind));
  // Mientras la persona no elija color, el alta sigue proponiendo el libre del tipo elegido.
  const [colorTouched, setColorTouched] = useState(false);

  function changeKind(next: Kind) {
    setKind(next);
    if (!initial && !colorTouched) setColorIndex(freeColor(next));
  }

  function changeColor(index: number) {
    setColorTouched(true);
    setColorIndex(index);
  }
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await onSubmit({ name, kind, colorIndex });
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
          maxLength={40}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      {!initial && (
        <Field label="Tipo">
          <Segmented name="Tipo" options={KIND_OPTIONS} value={kind} onChange={changeKind} />
        </Field>
      )}
      <Field label="Color">
        <ColorPicker value={colorIndex} onChange={changeColor} />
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

export function CategoriesEditor({ categories }: { categories: Category[] }) {
  // "new" = alta abierta; un id = fila en edición; null = nada abierto.
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);

  function toggleArchived(c: Category) {
    setRowError(null);
    startTransition(async () => {
      const result = await setCategoryArchived(c.id, !c.archived);
      if (!result.ok) setRowError(result.error);
    });
  }

  function renderRow(c: Category) {
    if (editing === c.id) {
      return (
        <li key={c.id} className="border-b border-(--grid) py-3 last:border-b-0">
          <CategoryForm
            initial={c}
            idPrefix={`edit-${c.id}`}
            submitLabel="Guardar"
            onSubmit={(input) => updateCategory(c.id, input)}
            onCancel={() => setEditing(null)}
          />
        </li>
      );
    }
    return (
      <li
        key={c.id}
        className="flex min-h-13 items-center gap-2 border-b border-(--grid) last:border-b-0"
      >
        <Swatch index={c.color_index} size={14} />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
        {!c.archived && (
          <button
            type="button"
            onClick={() => setEditing(c.id)}
            aria-label={`Editar ${c.name}`}
            className={ACTION_BUTTON}
          >
            Editar
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => toggleArchived(c)}
          aria-label={`${c.archived ? "Restaurar" : "Archivar"} ${c.name}`}
          className={ACTION_BUTTON}
        >
          {c.archived ? "Restaurar" : "Archivar"}
        </button>
      </li>
    );
  }

  const groups: { kind: Kind; title: string }[] = [
    { kind: "expense", title: "Gastos" },
    { kind: "income", title: "Ingresos" },
  ];

  return (
    <>
      <Window title="rubros.txt" variant="secondary">
        <div className="flex flex-col gap-4">
          {groups.map(({ kind, title }) => {
            const rows = active.filter((c) => c.kind === kind);
            return (
              <section key={kind} aria-label={title}>
                <h2 className="mb-1 font-mono text-xs font-bold uppercase">{title}</h2>
                {rows.length === 0 ? (
                  <p className="text-sm text-(--muted)">Sin rubros de {title.toLowerCase()}.</p>
                ) : (
                  <ul>{rows.map(renderRow)}</ul>
                )}
              </section>
            );
          })}
          <FormError message={rowError} />
          {editing === "new" ? (
            <CategoryForm
              usedColors={{
                expense: active.filter((c) => c.kind === "expense").map((c) => c.color_index),
                income: active.filter((c) => c.kind === "income").map((c) => c.color_index),
              }}
              idPrefix="new-category"
              submitLabel="Crear rubro"
              onSubmit={createCategory}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <button type="button" onClick={() => setEditing("new")} className={ADD_BUTTON}>
              + RUBRO
            </button>
          )}
        </div>
      </Window>
      {archived.length > 0 && (
        <Window title="archivados.txt" variant="secondary">
          <section aria-label="Archivados">
            <h2 className="mb-1 font-mono text-xs font-bold uppercase">Archivados</h2>
            <ul>{archived.map(renderRow)}</ul>
          </section>
        </Window>
      )}
    </>
  );
}
