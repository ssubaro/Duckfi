import type { Metadata } from "next";
import Link from "next/link";
import { DuckMark } from "@/components/ui/DuckMark";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Entrar · Duckfi" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-[22px] px-6 pt-[59px] pb-20">
      <div className="flex flex-col items-center gap-3">
        <DuckMark />
        <h1 className="font-pixel text-[44px] leading-none">DUCKFI</h1>
        <p className="text-[13px] text-(--muted)">Finanzas y hábitos · acceso privado</p>
      </div>
      <LoginForm />
      <p className="text-center text-[13px]">
        ¿Tienes un código de invitación?{" "}
        <Link
          href="/registro"
          className="inline-flex min-h-11 items-center font-bold text-(--accent) underline underline-offset-4"
        >
          Crea tu cuenta
        </Link>
      </p>
      <p className="text-center text-[11px] leading-normal text-(--muted)">
        Tras 3 intentos fallidos el acceso se bloquea 15 min.
      </p>
    </main>
  );
}
