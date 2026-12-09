import type { Metadata } from "next";
import Link from "next/link";
import { Window } from "@/components/ui/Window";

export const metadata: Metadata = { title: "Aviso de privacidad · Duckfi" };

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "Qué guardamos",
    body: "Tu correo, tu nombre y lo que registras en la app: movimientos, cuentas, rubros, presupuestos, metas y hábitos.",
  },
  {
    title: "Dónde",
    body: "En Supabase (la base de datos) y Vercel (donde vive la app).",
  },
  {
    title: "Quién puede verlo",
    body: "Tú. Quien administra Duckfi técnicamente puede acceder a la base de datos, pero no la revisa ni la comparte.",
  },
  {
    title: "Para qué",
    body: "Solo para que la app funcione. No se vende ni se usa para publicidad.",
  },
  {
    title: "Borrar tu cuenta",
    body: "Pídeselo a quien te dio tu código de invitación y se borra todo lo tuyo.",
  },
];

/** Pública: se ve con y sin sesión (routeAccess). */
export default function PrivacidadPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <h1 className="text-[26px] leading-tight font-bold">Aviso de privacidad</h1>
      <Window title="privacidad.txt" variant="secondary" collapsible={false}>
        <div className="flex flex-col gap-3">
          {SECTIONS.map((s) => (
            <section key={s.title} className="flex flex-col gap-1">
              <h2 className="text-sm font-bold">{s.title}</h2>
              <p className="text-sm leading-snug">{s.body}</p>
            </section>
          ))}
        </div>
      </Window>
      <Link
        href="/registro"
        className="inline-flex min-h-11 items-center self-start border-2 border-(--line) bg-(--surface) px-3 font-mono text-xs font-bold uppercase"
      >
        Volver
      </Link>
    </main>
  );
}
