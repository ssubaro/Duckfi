"use client";

import { useId } from "react";

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

/** Switch row (52px): label + optional description on the left, 44x24 square switch on the right. */
export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const descId = `${id}-desc`;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={description ? descId : undefined}
      onClick={() => onChange(!checked)}
      className="flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 text-left text-(--ink)"
    >
      <span className="flex flex-col">
        <span id={labelId} className="text-sm font-semibold">
          {label}
        </span>
        {description && (
          <span id={descId} className="text-xs text-(--muted)">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={`flex h-6 w-11 shrink-0 items-center border-2 border-(--line) px-px ${
          checked ? "justify-end bg-(--accent)" : "justify-start bg-(--surface)"
        }`}
      >
        <span className={`size-4 ${checked ? "bg-(--on-accent)" : "bg-(--ink)"}`} />
      </span>
    </button>
  );
}
