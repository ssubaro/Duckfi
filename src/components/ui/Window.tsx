"use client";

import { useId, useState, type ReactNode } from "react";
import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";

/** Grip that moves the window (WindowBoard passes what dnd-kit's useSortable returns). */
export interface WindowDragHandle {
  /** Accessible name, e.g. "Mover graficas.exe". */
  label: string;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  /** dnd-kit's setActivatorNodeRef, so keyboard focus returns to the grip after a drag. */
  bindActivator?: (element: HTMLElement | null) => void;
  /**
   * Pointer/touch listeners for the whole title bar (long press drags from anywhere on it).
   * Without onKeyDown: Space/Enter on the bar still minimize; the keyboard moves from the grip.
   */
  barListeners?: DraggableSyntheticListeners;
  /** True right after a drag ends, so the click that follows the drop does not toggle. */
  shouldIgnoreClick?: () => boolean;
}

/** dnd-kit listeners minus the keyboard one (the bar keeps Space/Enter for minimizing). */
export function withoutKeyDown(
  listeners: DraggableSyntheticListeners,
): DraggableSyntheticListeners {
  if (!listeners) return undefined;
  const rest = { ...listeners };
  delete rest.onKeyDown;
  return rest;
}

export interface WindowProps {
  title: string;
  /** "primary" uses --bar-primary (accent); "secondary" uses --bar-secondary. */
  variant?: "primary" | "secondary";
  /** Optional text on the right of the title bar (e.g. the day total). */
  aside?: ReactNode;
  /** Controlled state. If omitted, the window manages its own minimized state. */
  minimized?: boolean;
  onToggleMinimize?: () => void;
  /** Makes the ⠿ grip a real "Mover {title}" button, to the left of the toggle bar. */
  dragHandle?: WindowDragHandle;
  /**
   * Default true. With false the bar is a plain 32px div (title left, aside right; no ⠿,
   * no _ and no aria-expanded), the body is always shown and minimized / onToggleMinimize /
   * dragHandle are ignored. The aside may then be interactive (e.g. a link).
   */
  collapsible?: boolean;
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

const FOCUS_RING = "focus-visible:outline-3 focus-visible:-outline-offset-4";

/** The ⠿ grip as a button. touch-manipulation: a long press drags, a quick swipe still scrolls. */
function DragGrip({
  label,
  attributes,
  listeners,
  bindActivator,
  className,
  children,
}: Pick<WindowDragHandle, "label" | "attributes" | "listeners" | "bindActivator"> & {
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      ref={bindActivator}
      {...attributes}
      {...listeners}
      aria-label={label}
      className={className}
    >
      {children}
    </button>
  );
}

/**
 * Retro OS-style window: 2px border, 4px solid shadow, minimizable.
 *
 * The whole 32px title bar is the toggle button (mockups). Touch-target ruling: the bar is
 * full-width, so 32px of height is accepted instead of 44px (width makes it easy to hit);
 * the >=44px rule is intentionally not applied to it. With `dragHandle`, the ⠿ grip becomes
 * a separate 32px-wide button beside the toggle (buttons can't be nested), and the toggle bar
 * also drags on long press / mouse drag; a short tap or a click still minimizes.
 * With `collapsible={false}` (MetasRetro) the bar is a plain div and the window stays open.
 */
export function Window({
  title,
  variant = "primary",
  aside,
  minimized,
  onToggleMinimize,
  dragHandle,
  collapsible = true,
  children,
  className,
}: WindowProps) {
  const [internalMinimized, setInternalMinimized] = useState(false);
  const isControlled = minimized !== undefined;
  const isMinimized = collapsible && (isControlled ? minimized : internalMinimized);

  const bodyId = `${useId()}-body`;
  // WCAG 2.5.3: visible text must be part of the accessible name, so a text aside is appended.
  const asideText = typeof aside === "string" || typeof aside === "number" ? ` ${aside}` : "";
  const label = `${isMinimized ? "Restaurar" : "Minimizar"} ${title}${asideText}`;
  const barBorder = isMinimized ? "" : "border-b-2 border-(--line)";

  function handleToggle() {
    // The click that follows a drop (mouse up / touch end on the bar) is not a toggle.
    if (dragHandle?.shouldIgnoreClick?.()) return;
    if (!isControlled) setInternalMinimized((m) => !m);
    onToggleMinimize?.();
  }

  const grip = (
    <span aria-hidden="true" className="text-sm tracking-[-2px] opacity-80">
      ⠿
    </span>
  );
  const barContent = (
    <>
      <span className="truncate">{title}</span>
      {aside !== undefined && <span className="shrink-0">{aside}</span>}
      <span
        aria-hidden="true"
        className="ml-auto flex size-[18px] shrink-0 items-center justify-center border-2 border-(--line) bg-(--surface) text-[11px] leading-none text-(--ink)"
      >
        {isMinimized ? "□" : "_"}
      </span>
    </>
  );
  const toggleProps = {
    type: "button" as const,
    onClick: handleToggle,
    "aria-expanded": !isMinimized,
    "aria-controls": isMinimized ? undefined : bodyId,
    "aria-label": label,
  };

  return (
    <section
      aria-label={title}
      className={`border-2 border-(--line) bg-(--surface) text-(--ink) shadow-[4px_4px_0_0_var(--shadow)] ${className ?? ""}`}
    >
      {!collapsible ? (
        // Static bar (MetasRetro / HabitosRetro): not a button, so the aside can hold a link.
        <div
          className={`flex h-8 items-center justify-between gap-2 px-2 font-mono text-xs font-bold ${BAR[variant]} ${barBorder}`}
        >
          <span className="truncate">{title}</span>
          {aside !== undefined && (
            <span className="flex h-full shrink-0 items-center">{aside}</span>
          )}
        </div>
      ) : dragHandle ? (
        // 32px bar like the plain one, line included: the grip is 32x30 open, 32x32 minimized.
        <div className={`flex h-8 ${BAR[variant]} ${barBorder}`}>
          <DragGrip
            label={dragHandle.label}
            attributes={dragHandle.attributes}
            listeners={dragHandle.listeners}
            bindActivator={dragHandle.bindActivator}
            className={`flex h-full w-8 shrink-0 cursor-grab touch-manipulation items-center justify-center select-none [-webkit-touch-callout:none] active:cursor-grabbing ${FOCUS_RING} ${BAR[variant]}`}
          >
            {grip}
          </DragGrip>
          {/* touch-manipulation keeps a quick vertical swipe scrolling the page (the long press
              only drags after 250 ms without moving); select-none and no touch callout stop
              iOS from selecting the title or opening its menu during the long press. */}
          <button
            {...withoutKeyDown(dragHandle.barListeners)}
            {...toggleProps}
            className={`flex h-full min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-2 pr-2 text-left font-mono text-xs font-bold select-none [-webkit-touch-callout:none] ${FOCUS_RING} ${BAR[variant]}`}
          >
            {barContent}
          </button>
        </div>
      ) : (
        <button
          {...toggleProps}
          className={`flex h-8 w-full cursor-pointer items-center gap-2 px-2 text-left font-mono text-xs font-bold ${FOCUS_RING} ${BAR[variant]} ${barBorder}`}
        >
          {grip}
          {barContent}
        </button>
      )}
      {!isMinimized && (
        <div id={bodyId} className="p-3">
          {children}
        </div>
      )}
    </section>
  );
}
