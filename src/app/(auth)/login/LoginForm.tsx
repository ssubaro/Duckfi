"use client";

import { useActionState } from "react";
import { Window } from "@/components/ui/Window";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = { error: null, lockedUntil: null };

const inputClass =
  "h-11 border-2 bg-(--bg) px-2.5 text-[15px] text-(--ink) outline-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--accent)";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const locked = state.lockedUntil !== null;
  const hasError = state.error !== null;
  const borderClass = hasError ? "border-(--warn)" : "border-(--line)";

  return (
    <Window title="login.exe">
      <form action={formAction} className="flex flex-col gap-3 p-0.5">
        <label className="flex flex-col gap-1 text-xs font-semibold">
          Correo
          <input
            key={state.email ?? ""}
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.email ?? ""}
            className={`${inputClass} ${borderClass}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
            aria-describedby={hasError ? "login-error" : undefined}
            className={`${inputClass} ${borderClass}`}
          />
        </label>
        <div role="alert" id="login-error" className="text-xs font-bold text-(--warn) empty:hidden">
          {state.error}
        </div>
        <button
          type="submit"
          disabled={locked || pending}
          className={`h-12 cursor-pointer border-2 border-(--line) text-sm font-bold disabled:cursor-not-allowed ${
            locked ? "bg-(--grid) text-(--muted)" : "bg-(--surface) text-(--ink)"
          }`}
        >
          {locked ? "BLOQUEADO" : "ENTRAR"}
        </button>
      </form>
    </Window>
  );
}
