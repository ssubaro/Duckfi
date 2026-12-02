import Link from "next/link";
import type { ReactNode } from "react";

interface BaseProps {
  label: string;
  shape: "round" | "square";
  children: ReactNode;
  className?: string;
}
type LinkProps = BaseProps & { href: string; onClick?: never; type?: never; pressed?: never };
type ButtonProps = BaseProps & {
  onClick: () => void;
  href?: never;
  type?: "button";
  /** Botón de alternar (aria-pressed). */
  pressed?: boolean;
};
/** Botón de envío dentro de un <form> (p. ej. una Server Action que funciona sin JS). */
type SubmitProps = BaseProps & {
  type: "submit";
  href?: never;
  onClick?: never;
  pressed?: boolean;
};
export type IconButtonProps = LinkProps | ButtonProps | SubmitProps;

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
    <button
      type={props.type === "submit" ? "submit" : "button"}
      aria-label={label}
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={classes}
    >
      {children}
    </button>
  );
}
