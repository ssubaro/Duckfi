"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Window } from "@/components/ui/Window";
import { signUp, type SignUpState } from "./actions";

const initialState: SignUpState = { error: null };

const inputClass =
  "h-11 border-2 bg-(--bg) px-2.5 text-base text-(--ink) outline-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--accent)";
const labelClass = "flex flex-col gap-1 text-xs font-semibold";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(signUp, initialState);
  const border = state.error ? "border-(--warn)" : "border-(--line)";
  const v = state.values;
  // key: tras un error React limpia el formulario; se remonta con lo que la persona escribió.
  const key = v ? `${v.displayName}|${v.email}|${v.inviteCode}` : "";

  return (
    <Window title="registro.exe">
      <form key={key} action={formAction} className="flex flex-col gap-3 p-0.5">
        <label className={labelClass}>
          Nombre
          <input
            name="displayName"
            autoComplete="given-name"
            required
            maxLength={40}
            defaultValue={v?.displayName ?? ""}
            className={`${inputClass} ${border}`}
          />
        </label>
        <label className={labelClass}>
          Correo
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={v?.email ?? ""}
            className={`${inputClass} ${border}`}
          />
        </label>
        <label className={labelClass}>
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            aria-describedby="password-hint"
            className={`${inputClass} ${border}`}
          />
          <span id="password-hint" className="font-normal text-(--muted)">
            Mínimo 8 caracteres
          </span>
        </label>
        <label className={labelClass}>
          Código de invitación
          <input
            name="inviteCode"
            autoComplete="off"
            autoCapitalize="characters"
            required
            defaultValue={v?.inviteCode ?? ""}
            aria-describedby={state.error ? "register-error" : undefined}
            className={`${inputClass} ${border}`}
          />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            name="privacy"
            required
            className="size-5 shrink-0 accent-(--accent)"
          />
          <span>
            Leí el{" "}
            <Link href="/privacidad" className="font-bold text-(--accent) underline">
              aviso de privacidad
            </Link>
          </span>
        </label>
        <div
          role="alert"
          id="register-error"
          className="text-xs font-bold text-(--warn) empty:hidden"
        >
          {state.error}
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-12 cursor-pointer border-2 border-(--line) bg-(--accent) text-sm font-bold text-(--on-accent) shadow-[3px_3px_0_0_var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "CREANDO…" : "CREAR CUENTA"}
        </button>
      </form>
    </Window>
  );
}
