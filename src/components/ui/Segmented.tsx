"use client";

import Link from "next/link";
import { useRef, type KeyboardEvent } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  name: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange?: (value: T) => void;
  /** When given, options render as links (server-driven navigation) instead of radios. */
  hrefFor?: (value: T) => string;
  /** Serializable alternative to `hrefFor` for Server Components (functions cannot cross to the client). */
  hrefs?: Record<T, string>;
}

const ITEM =
  "flex h-8 cursor-pointer items-center justify-center rounded-2xl px-3 font-mono text-[11px] font-bold uppercase";
const PILL =
  "inline-flex items-center gap-0.5 rounded-[22px] border-2 border-(--line) bg-(--surface) p-[3px]";

function tone(on: boolean): string {
  return on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-transparent text-(--ink)";
}

/** Pill (44px total: 2px border + 3px padding + 32px options); the chosen one uses --tab-on. */
export function Segmented<T extends string>({
  name,
  options,
  value,
  onChange,
  hrefFor,
  hrefs,
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const linkFor = hrefFor ?? (hrefs ? (v: T) => hrefs[v] : undefined);
  if (linkFor) {
    return (
      <nav aria-label={name} className={PILL}>
        {options.map((o) => (
          <Link
            key={o.value}
            href={linkFor(o.value)}
            aria-current={o.value === value ? "true" : undefined}
            className={`${ITEM} ${tone(o.value === value)}`}
          >
            {o.label}
          </Link>
        ))}
      </nav>
    );
  }

  function onKeyDown(e: KeyboardEvent, index: number) {
    let step = 0;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") step = 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") step = -1;
    if (step === 0) return;
    e.preventDefault();
    const next = (index + step + options.length) % options.length;
    const nextOption = options[next];
    if (!nextOption) return;
    onChange?.(nextOption.value);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={name} className={PILL}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`${ITEM} ${tone(on)}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
