"use client";

export type KeypadKey = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "0" | "⌫";

const KEYS: KeypadKey[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const MAX_DIGITS = 8;
const MAX_DECIMALS = 2;

/** Aplica una tecla al texto del monto: máx. 8 dígitos, un punto, 2 decimales. */
export function pressKey(value: string, key: KeypadKey): string {
  if (key === "⌫") return value.slice(0, -1);
  if (key === ".") return value.includes(".") ? value : `${value || "0"}.`;
  const digits = value.replace(".", "").length;
  if (digits >= MAX_DIGITS) return value;
  const dot = value.indexOf(".");
  if (dot !== -1 && value.length - dot - 1 >= MAX_DECIMALS) return value;
  return value === "0" ? key : value + key;
}

/** Texto del teclado ("145.5", "145.", "") → centavos enteros (sin flotantes). */
export function draftToCents(value: string): number {
  const [units = "", decimals = ""] = value.split(".");
  return Number(units || "0") * 100 + Number(decimals.padEnd(2, "0") || "0");
}

const ARIA: Partial<Record<KeypadKey, string>> = { ".": "Punto decimal", "⌫": "Borrar dígito" };

/** Teclado propio 3×4 (mockup CapturaRetro): teclas de 52 px, DotGothic 24 px, sombra de 2 px. */
export function AmountKeypad({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={ARIA[key] ?? key}
          onClick={() => onChange(pressKey(value, key))}
          className="font-pixel h-[52px] cursor-pointer touch-manipulation border-2 border-(--line) bg-(--surface) text-2xl text-(--ink) shadow-[2px_2px_0_0_var(--shadow)] active:translate-x-px active:translate-y-px active:shadow-none"
        >
          {key}
        </button>
      ))}
    </div>
  );
}
