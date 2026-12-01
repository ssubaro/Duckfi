import Link from "next/link";
import type { ReactNode } from "react";

interface BaseProps {
  label: string;
  shape: "round" | "square";
  children: ReactNode;
  className?: string;
}
type LinkProps = BaseProps & { href: string; onClick?: never };
type ButtonProps = BaseProps & { onClick: () => void; href?: never };
export type IconButtonProps = LinkProps | ButtonProps;

/** 44px icon button with a 2px border: round (eye, export) or square (back, close). */
export function IconButton(props: IconButtonProps) {
  const { label, shape, children, className } = props;
  const classes = `inline-flex size-11 shrink-0 cursor-pointer items-center justify-center border-2 border-(--line) bg-(--surface) text-(--ink) ${
    shape === "round" ? "rounded-full" : ""
  } ${className ?? ""}`;
  if (props.href !== undefined) {
    return (
      <Link href={props.href} aria-label={label} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} onClick={props.onClick} className={classes}>
      {children}
    </button>
  );
}
