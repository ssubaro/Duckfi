"use client";

import { useId, useState, type ReactNode } from "react";

export interface WindowProps {
  title: string;
  /** Controlled state. If omitted, the window manages its own minimized state. */
  minimized?: boolean;
  onToggleMinimize?: () => void;
  children?: ReactNode;
  className?: string;
}

/** Retro OS-style window: title bar, 2px border, 4px solid shadow, minimizable. */
export function Window({ title, minimized, onToggleMinimize, children, className }: WindowProps) {
  const [internalMinimized, setInternalMinimized] = useState(false);
  const isControlled = minimized !== undefined;
  const isMinimized = isControlled ? minimized : internalMinimized;

  const id = useId();
  const titleId = `${id}-title`;
  const bodyId = `${id}-body`;

  function handleToggle() {
    if (!isControlled) setInternalMinimized((m) => !m);
    onToggleMinimize?.();
  }

  return (
    <section
      aria-labelledby={titleId}
      className={`border-2 border-(--line) bg-(--surface) text-(--ink) shadow-[4px_4px_0_0_var(--shadow)] ${className ?? ""}`}
    >
      <header className="flex items-center justify-between gap-2 border-b-2 border-(--line) bg-(--bar-primary) pl-3 text-(--bar-primary-ink)">
        <h2 id={titleId} className="truncate font-mono text-sm font-bold tracking-wide">
          {title}
        </h2>
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={!isMinimized}
          aria-controls={isMinimized ? undefined : bodyId}
          aria-label={isMinimized ? `Restaurar ${title}` : `Minimizar ${title}`}
          // The bar uses --bar-primary (= --accent), so the global accent ring would be invisible:
          // draw an inset ring in the bar's ink color instead.
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center font-mono text-lg font-bold focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-(--bar-primary-ink)"
        >
          <span aria-hidden="true">{isMinimized ? "+" : "−"}</span>
        </button>
      </header>
      {!isMinimized && (
        <div id={bodyId} className="p-3">
          {children}
        </div>
      )}
    </section>
  );
}
