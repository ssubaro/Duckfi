"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface GlassNavItem {
  href: string;
  label: string;
}

export interface GlassNavProps {
  /** Text-only destinations; the FAB is rendered in the middle (after the first two). */
  items: GlassNavItem[];
  fab: GlassNavItem;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Items are 44px tall (the mockup draws 40px) to honor the >=44px touch-target rule;
// the 48px FAB still defines the pill height (48 + 2*6 padding).
const ITEM =
  "relative flex h-11 min-w-11 items-center justify-center font-mono text-[11px] uppercase text-(--ink)";

/**
 * Floating liquid-glass pill. Bottom offset = the mockup's 34px design offset, or the device
 * safe-area inset when larger, so on iPhone the pill always sits above the home indicator.
 */
export function GlassNav({ items, fab }: GlassNavProps) {
  const pathname = usePathname();
  const half = Math.ceil(items.length / 2);

  function renderItem(item: GlassNavItem) {
    const active = isActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`${ITEM} ${
          active
            ? "rounded-[22px] border border-(--glass-edge) bg-(--glass-lens) px-3 font-bold shadow-[inset_0_1px_0_var(--glass-hi)]"
            : "px-2"
        }`}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),34px)] z-40 mx-auto flex max-w-md items-center justify-between overflow-hidden rounded-[32px] border border-(--glass-edge) bg-(--glass-bg) p-1.5 shadow-[inset_0_1px_0_var(--glass-hi),inset_0_-1px_1px_var(--glass-lo),0_10px_30px_var(--glass-drop)] backdrop-blur-[18px] backdrop-saturate-[180%]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[10%] top-0 h-1/2 rounded-b-[50%] bg-gradient-to-b from-(--glass-spec) to-transparent"
      />
      {items.slice(0, half).map(renderItem)}
      <Link
        href={fab.href}
        aria-label={fab.label}
        className="relative flex size-12 touch-manipulation items-center justify-center rounded-full bg-(--fab) text-(--fab-ink) shadow-[inset_0_1px_0_rgb(255_255_255/0.5)]"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Link>
      {items.slice(half).map(renderItem)}
    </nav>
  );
}
