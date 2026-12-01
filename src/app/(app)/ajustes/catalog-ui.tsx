"use client";

import type { ReactNode } from "react";

export const CATEGORY_COLORS = [0, 1, 2, 3, 4, 5] as const;

/** Cuadrito del color de un rubro: sigue el tema vía --cat-N. */
export function Swatch({ index, size = 10 }: { index: number; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 border border-(--line)"
      style={{ width: size, height: size, background: `var(--cat-${index})` }}
    />
  );
}

export const FIELD_INPUT =
  "h-11 w-full border-2 border-(--line) bg-(--surface) px-3 text-base text-(--ink) placeholder:text-(--muted)";

export const ACTION_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--line) bg-(--surface) px-3 font-mono text-xs font-bold uppercase text-(--ink) disabled:cursor-not-allowed disabled:opacity-60";

export const PRIMARY_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--line) bg-(--accent) px-4 font-mono text-xs font-bold uppercase text-(--on-accent) shadow-[3px_3px_0_0_var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60";

export const ADD_BUTTON =
  "min-h-11 cursor-pointer border-2 border-dashed border-(--line) bg-transparent px-3 text-xs font-bold text-(--ink)";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <span className="text-xs text-(--muted)">{hint}</span>}
    </div>
  );
}

export function ColorPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (index: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
      {CATEGORY_COLORS.map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`Color ${i + 1}`}
          onClick={() => onChange(i)}
          className={`flex size-11 cursor-pointer items-center justify-center border-2 border-(--line) ${
            value === i ? "bg-(--tab-on)" : "bg-(--surface)"
          }`}
        >
          <Swatch index={i} size={24} />
        </button>
      ))}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-(--warn)">
      {message}
    </p>
  );
}
