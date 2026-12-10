"use client";

import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import type { ActionResult } from "@/lib/action-result";
import {
  ACTION_BUTTON,
  Field,
  FIELD_INPUT,
  FormError,
  PRIMARY_BUTTON,
} from "../ajustes/catalog-ui";
import { deleteGoalAndLeave, setGoalArchived } from "./actions";

const GENERIC_ERROR = "No se guardó. Intenta de nuevo.";

const CONFIRM_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-(--warn) bg-(--surface) px-3 font-mono text-xs font-bold uppercase text-(--warn) disabled:cursor-not-allowed disabled:opacity-60";

export interface GoalFormInput {
  name: string;
  target: string;
  targetDate: string;
  keepTarget?: boolean;
}

/**
 * Nombre, Meta y Fecha meta of /metas/nueva and /metas/[id]. `initial.target` null = private
 * mode: the saved target never reached the client and an empty field keeps it.
 */
export function GoalForm({
  action,
  initial,
}: {
  action: (input: GoalFormInput) => Promise<ActionResult>;
  initial?: { name: string; target: string | null; targetDate: string };
}) {
  const id = useId();
  const router = useRouter();
  // Congelado al montar: un refresh RSC con la privacidad apagada no debe quitar keepTarget.
  const [targetHidden] = useState(() => initial !== undefined && initial.target === null);
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial?.target ?? "");
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await action({
          name,
          target,
          targetDate,
          ...(targetHidden && { keepTarget: true }),
        });
        if (result.ok) router.push("/metas");
        else setError(result.error);
      } catch {
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      <Field label="Nombre" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </Field>
      <Field label="Meta" htmlFor={`${id}-target`}>
        <input
          id={`${id}-target`}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder={targetHidden ? "Oculto en modo privado" : "Ej. 14,600"}
          className={FIELD_INPUT}
        />
      </Field>
      <Field label="Fecha meta" htmlFor={`${id}-date`}>
        <input
          id={`${id}-date`}
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          className={FIELD_INPUT}
        />
      </Field>
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
          GUARDAR
        </button>
        <Link href="/metas" className={ACTION_BUTTON}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}

/** Archivar / Restaurar meta and the two-step Borrar meta of /metas/[id]. */
export function GoalStatusActions({ id, archived }: { id: string; archived: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        // undefined when the action redirected (deleteGoalAndLeave): the router navigates.
        const result: ActionResult | undefined = await action();
        if (result && !result.ok) setError(result.error);
      } catch (e) {
        // redirect() de deleteGoalAndLeave llega como rechazo: se deja pasar a Next.
        unstable_rethrow(e);
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {confirming ? (
        <>
          <p className="text-sm">Se borran también sus aportes.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => deleteGoalAndLeave(id))}
              className={CONFIRM_BUTTON}
            >
              Confirmar borrado
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={ACTION_BUTTON}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setGoalArchived(id, !archived))}
            className={ACTION_BUTTON}
          >
            {archived ? "Restaurar meta" : "Archivar meta"}
          </button>
          <button type="button" onClick={() => setConfirming(true)} className={ACTION_BUTTON}>
            Borrar meta
          </button>
        </div>
      )}
      <FormError message={error} />
    </div>
  );
}
