import type { Metadata } from "next";
import Link from "next/link";
import { Window } from "@/components/ui/Window";

export const metadata: Metadata = { title: "Aviso de privacidad · Duckfi" };

const INTRO =
  "Tu información es tuya. La guardamos de forma segura y la usamos solo para que Duckfi te funcione a ti.";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "No vendemos tu información",
    body: "Tampoco la compartimos con terceros para sus propios fines. Duckfi no tiene anuncios ni rastreadores de publicidad.",
  },
  {
    title: "Qué guardamos",
    body: "Tu nombre, tu correo y lo que tú registras: movimientos, cuentas, pagos programados, presupuestos, metas y hábitos. Nunca te pedimos las claves de tu banco.",
  },
  {
    title: "Para qué la usamos",
    body: "Para mostrarte tus cuentas, calcular cuánto te queda y proteger tu acceso. Para nada más.",
  },
  {
    title: "Cómo la protegemos",
    body: "Viaja cifrada y tu contraseña no se guarda en texto legible. Cada cuenta está separada: los demás usuarios no pueden ver lo tuyo.",
  },
  {
    title: "Quién tiene acceso",
    body: "Tú, desde tu cuenta. Quien administra Duckfi tiene acceso técnico a la base de datos para mantenerla, pero no revisa tus datos ni los comparte.",
  },
  {
    title: "Dónde se guarda",
    body: "Usamos dos servicios para operar la app: Supabase guarda los datos y Vercel publica la app. Solo los usamos para que Duckfi funcione.",
  },
  {
    title: "Tú decides cuándo irte",
    body: "Pide que borremos tu cuenta a quien te dio tu código de invitación. Se borra junto con todo lo que registraste.",
  },
];

/** Pública: se ve con y sin sesión (routeAccess). */
export default function PrivacidadPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <h1 className="text-[26px] leading-tight font-bold">Aviso de privacidad</h1>
      <Window title="privacidad.txt" variant="secondary" collapsible={false}>
        <div className="flex flex-col gap-4">
          <p className="text-base leading-snug font-semibold">{INTRO}</p>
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
