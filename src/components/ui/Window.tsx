"use client";

import { useId, useState, type ReactNode } from "react";

export interface WindowProps {
  title: string;
  /** "primary" uses --bar-primary (accent); "secondary" uses --bar-secondary. */
  variant?: "primary" | "secondary";
  /** Optional text on the right of the title bar (e.g. the day total). */
  aside?: ReactNode;
  /** Controlled state. If omitted, the window manages its own minimized state. */
  minimized?: boolean;
  onToggleMinimize?: () => void;
  children?: ReactNode;
  className?: string;
}

// Each variant carries its own focus ring: the bar background equals --accent (primary),
// so the global accent ring would be invisible. The ring is inset, in the bar's ink color.
const BAR = {
  primary: "bg-(--bar-primary) text-(--bar-primary-ink) focus-visible:outline-(--bar-primary-ink)",
  secondary:
    "bg-(--bar-secondary) text-(--bar-secondary-ink) focus-visible:outline-(--bar-secondary-ink)",
} as const;

/**
 * Retro OS-style window: 2px border, 4px solid shadow, minimizable.
 *
 * The whole 32px title bar is the toggle button (mockups). Touch-target ruling: the bar is
 * full-width, so 32px of height is accepted instead of 44px (width makes it easy to hit);
 * the >=44px rule is intentionally not applied to it.
 */
export function Window({
  title,
  variant = "primary",
  aside,
  minimized,
  onToggleMinimize,
  children,
  className,
}: WindowProps) {
  const [internalMinimized, setInternalMinimized] = useState(false);
  const isControlled = minimized !== undefined;
  const isMinimized = isControlled ? minimized : internalMinimized;

  const bodyId = `${useId()}-body`;
  // WCAG 2.5.3: visible text must be part of the accessible name, so a text aside is appended.
  const asideText = typeof aside === "string" || typeof aside === "number" ? ` ${aside}` : "";
  const label = `${isMinimized ? "Restaurar" : "Minimizar"} ${title}${asideText}`;

  function handleToggle() {
    if (!isControlled) setInternalMinimized((m) => !m);
    onToggleMinimize?.();
  }

  return (
    <section
      aria-label={title}
      className={`border-2 border-(--line) bg-(--surface) text-(--ink) shadow-[4px_4px_0_0_var(--shadow)] ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={!isMinimized}
        aria-controls={isMinimized ? undefined : bodyId}
        aria-label={label}
        className={`flex h-8 w-full cursor-pointer items-center gap-2 px-2 text-left font-mono text-xs font-bold focus-visible:outline-3 focus-visible:-outline-offset-4 ${BAR[variant]} ${
          isMinimized ? "" : "border-b-2 border-(--line)"
        }`}
      >
        <span aria-hidden="true" className="text-sm tracking-[-2px] opacity-80">
          ⠿
        </span>
        <span className="truncate">{title}</span>
        {aside !== undefined && <span className="shrink-0">{aside}</span>}
        <span
          aria-hidden="true"
          className="ml-auto flex size-[18px] shrink-0 items-center justify-center border-2 border-(--line) bg-(--surface) text-[11px] leading-none text-(--ink)"
        >
          {isMinimized ? "□" : "_"}
        </span>
      </button>
      {!isMinimized && (
        <div id={bodyId} className="p-3">
          {children}
        </div>
      )}
    </section>
  );
}
