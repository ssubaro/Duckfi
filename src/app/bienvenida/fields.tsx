"use client";

import { useId, type ReactNode } from "react";
import { Field, FIELD_INPUT, ACTION_BUTTON, PRIMARY_BUTTON } from "../(app)/ajustes/catalog-ui";

/** Campos compartidos de los pasos de la bienvenida (controlados; todos ≥ 44 px). */

export function AmountField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  id,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Valor de ejemplo, sin "Ej.": el campo lo antepone. */
  placeholder?: string;
  hint?: string;
  id?: string;
  disabled?: boolean;
}) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <Field label={label} htmlFor={inputId} hint={hint}>
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder && `Ej. ${placeholder}`}
        disabled={disabled}
        inputMode="decimal"
        autoComplete="off"
        className={FIELD_INPUT}
      />
    </Field>
  );
}

function isValidDay(value: string, max: number): boolean {
  if (!/^\d{1,2}$/.test(value)) return false;
  const day = Number(value);
  return day >= 1 && day <= max;
}

export function DayField({
  label,
  value,
  onChange,
  max = 31,
  hint,
  id,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Último día válido (31 por defecto). */
  max?: number;
  hint?: string;
  id?: string;
  disabled?: boolean;
}) {
  const auto = useId();
  const inputId = id ?? auto;
  const invalid = value.trim() !== "" && !isValidDay(value.trim(), max);
  const errorId = `${inputId}-error`;
  return (
    <Field label={label} htmlFor={inputId} hint={hint}>
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        className={FIELD_INPUT}
      />
      {invalid && (
        <span id={errorId} className="text-xs font-semibold text-(--warn)">
          {`El día va del 1 al ${max}`}
        </span>
      )}
    </Field>
  );
}

interface Option {
  value: string;
  label: string;
}

function SelectField({
  label,
  value,
  onChange,
  options,
  id,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  id?: string;
  disabled: boolean;
}) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <Field label={label} htmlFor={selectId}>
      <select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={FIELD_INPUT}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function AccountSelect({
  label,
  value,
  onChange,
  accounts,
  extraOptions = [],
  id,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  accounts: { id: string; name: string }[];
  /** Opciones al final (p. ej. «+ Cuenta de débito nueva»): el paso decide qué hacer con su valor. */
  extraOptions?: Option[];
  id?: string;
  disabled?: boolean;
}) {
  return (
    <SelectField
      label={label}
      value={value}
      onChange={onChange}
      id={id}
      disabled={disabled}
      options={[...accounts.map((a) => ({ value: a.id, label: a.name })), ...extraOptions]}
    />
  );
}

export function CategorySelect({
  label,
  value,
  onChange,
  categories,
  id,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  categories: { id: string; name: string }[];
  id?: string;
  disabled?: boolean;
}) {
  return (
    <SelectField
      label={label}
      value={value}
      onChange={onChange}
      id={id}
      disabled={disabled}
      options={categories.map((c) => ({ value: c.id, label: c.name }))}
    />
  );
}

/** Botón táctil (≥ 44 px) de los pasos: `primary` es la acción principal; `secondary`, el resto. */
export function StepButton({
  children,
  onClick,
  disabled = false,
  variant = "primary",
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${variant === "primary" ? PRIMARY_BUTTON : ACTION_BUTTON} ${className}`}
    >
      {children}
    </button>
  );
}
