"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export interface GlassNavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

export interface GlassNavProps {
  items: GlassNavItem[];
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Bottom navigation with a liquid-glass effect, respecting the home-indicator safe area. */
export function GlassNav({ items }: GlassNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around gap-1 rounded-3xl border border-[color-mix(in_srgb,var(--line)_35%,transparent)] bg-[color-mix(in_srgb,var(--surface)_75%,transparent)] p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.35)] backdrop-blur-xl backdrop-saturate-150">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1 text-xs font-medium ${
                  active ? "bg-(--accent) text-(--on-accent)" : "text-(--ink)"
                }`}
              >
                <span aria-hidden="true" className="flex size-5 items-center justify-center">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
